// Mesa de Ayuda - Lógica principal
// Versión 2.0.0: validación (HU-01), persistencia (HU-02), estado y técnico (HU-03),
// filtros (HU-04) y respaldo/restauración (HU-05).
// MIG-02: los datos ya no viven en localStorage sino en Supabase (PostgreSQL).
// Las operaciones de datos ahora son asíncronas y pasan por js/storage.js.

const PRIORIDADES = {
  baja: { etiqueta: 'Baja', clase: 'bg-slate-100 text-slate-700' },
  media: { etiqueta: 'Media', clase: 'bg-sky-100 text-sky-700' },
  alta: { etiqueta: 'Alta', clase: 'bg-amber-100 text-amber-800' },
  critica: { etiqueta: 'Crítica', clase: 'bg-red-100 text-red-700' },
};

const TIPOS = {
  correctivo: 'Correctivo',
  adaptativo: 'Adaptativo',
  perfectivo: 'Perfectivo',
  preventivo: 'Preventivo',
};

// HU-03: estados del ticket y técnicos disponibles
const ESTADOS = {
  abierto: { etiqueta: 'Abierto', clase: 'bg-emerald-100 text-emerald-700' },
  en_progreso: { etiqueta: 'En progreso', clase: 'bg-indigo-100 text-indigo-700' },
  resuelto: { etiqueta: 'Resuelto', clase: 'bg-teal-100 text-teal-700' },
  cerrado: { etiqueta: 'Cerrado', clase: 'bg-slate-200 text-slate-600' },
};

const TECNICOS = ['Laura Méndez', 'Carlos Ruiz', 'Andrea Torres', 'Julián Pérez'];

let tickets = [];
let cargando = true;

const form = document.getElementById('ticket-form');
const lista = document.getElementById('ticket-list');
const contador = document.getElementById('ticket-count');
const aviso = document.getElementById('aviso');
const filtroTexto = document.getElementById('filtro-texto');
const filtroEstado = document.getElementById('filtro-estado');
const filtroPrioridad = document.getElementById('filtro-prioridad');
const botonLimpiar = document.getElementById('limpiar-filtros');
const botonExportar = document.getElementById('exportar');
const inputImportar = document.getElementById('importar');

function escaparHTML(texto) {
  const mapa = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(texto ?? '').replace(/[&<>"']/g, (c) => mapa[c]);
}

function formatearFecha(iso) {
  return new Date(iso).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' });
}

let temporizadorAviso;
function mostrarAviso(mensaje, tipo = 'error') {
  const clases = tipo === 'error' ? 'bg-red-50 text-red-700 border-red-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200';
  aviso.className = `mb-3 text-sm border rounded-lg px-3 py-2 ${clases}`;
  aviso.textContent = mensaje;
  clearTimeout(temporizadorAviso);
  temporizadorAviso = setTimeout(() => aviso.classList.add('hidden'), 4000);
}

function mostrarEstadoConexion(texto, ok) {
  const indicador = document.getElementById('conexion');
  indicador.textContent = texto;
  indicador.className = `text-xs px-2 py-1 rounded ${ok ? 'bg-emerald-500/20 text-emerald-100' : 'bg-red-500/30 text-red-100'}`;
}

async function cargarTickets() {
  cargando = true;
  render();
  try {
    tickets = await Almacen.listar();
    mostrarEstadoConexion('Supabase: conectado', true);
  } catch (error) {
    mostrarEstadoConexion('Supabase: sin conexión', false);
    mostrarAviso(error.message);
  } finally {
    cargando = false;
    render();
  }
}

async function crearTicket(datos) {
  const ticket = await Almacen.crear({
    titulo: datos.titulo.trim(),
    descripcion: datos.descripcion.trim(),
    solicitante: datos.solicitante.trim(),
    prioridad: datos.prioridad,
    tipo: datos.tipo,
    estado: 'abierto',
    tecnico: '',
  });
  tickets.unshift(ticket);
  return ticket;
}

async function eliminarTicket(id) {
  await Almacen.eliminar(id);
  tickets = tickets.filter((t) => t.id !== id);
}

/**
 * HU-03: actualiza el estado o el técnico de un ticket aplicando las reglas de negocio.
 * Las reglas se validan aquí (respuesta inmediata) y también en la base de datos
 * (restricción CHECK y trigger), que ahora es la fuente de verdad.
 * @returns {Promise<string|null>} Mensaje de error, o null si el cambio se aplicó.
 */
async function actualizarTicket(id, cambios) {
  const ticket = tickets.find((t) => t.id === id);
  if (!ticket) return 'El ticket no existe.';
  if (ticket.estado === 'cerrado') return 'Un ticket cerrado no se puede modificar.';

  const nuevo = { ...ticket, ...cambios };
  if (!(nuevo.estado in ESTADOS)) return 'Estado no válido.';
  if (nuevo.tecnico && !TECNICOS.includes(nuevo.tecnico)) return 'Técnico no válido.';
  if (nuevo.estado === 'en_progreso' && !nuevo.tecnico) {
    return 'Asigna un técnico antes de pasar el ticket a "En progreso".';
  }

  try {
    const actualizado = await Almacen.actualizar(id, cambios);
    Object.assign(ticket, actualizado);
    return null;
  } catch (error) {
    return error.message;
  }
}

function opciones(valores, seleccionado) {
  return valores
    .map(([valor, etiqueta]) => `<option value="${escaparHTML(valor)}" ${valor === seleccionado ? 'selected' : ''}>${escaparHTML(etiqueta)}</option>`)
    .join('');
}

function renderTicket(t) {
  const prioridad = PRIORIDADES[t.prioridad] ?? PRIORIDADES.media;
  const estado = ESTADOS[t.estado] ?? ESTADOS.abierto;
  const cerrado = t.estado === 'cerrado';
  const bloqueo = cerrado ? 'disabled' : '';
  const opcionesEstado = opciones(Object.entries(ESTADOS).map(([k, v]) => [k, v.etiqueta]), t.estado);
  const opcionesTecnico = opciones([['', 'Sin asignar'], ...TECNICOS.map((n) => [n, n])], t.tecnico || '');

  return `
    <article class="bg-white rounded-xl shadow p-4 ${cerrado ? 'opacity-70' : ''}">
      <div class="flex items-start justify-between gap-3">
        <div>
          <p class="text-xs text-slate-400">#${t.id} &middot; ${formatearFecha(t.creadoEn)}</p>
          <h3 class="font-semibold">${escaparHTML(t.titulo)}</h3>
        </div>
        <div class="flex gap-2">
          <span class="text-xs font-medium px-2 py-1 rounded ${estado.clase}">${estado.etiqueta}</span>
          <span class="text-xs font-medium px-2 py-1 rounded ${prioridad.clase}">${prioridad.etiqueta}</span>
        </div>
      </div>
      <p class="text-sm text-slate-600 mt-2">${escaparHTML(t.descripcion)}</p>
      <div class="grid sm:grid-cols-2 gap-2 mt-3">
        <label class="text-xs text-slate-500">Estado
          <select data-campo="estado" data-id="${t.id}" class="mt-1 w-full border rounded-lg px-2 py-1 text-sm bg-white disabled:bg-slate-100" ${bloqueo}>${opcionesEstado}</select>
        </label>
        <label class="text-xs text-slate-500">Técnico asignado
          <select data-campo="tecnico" data-id="${t.id}" class="mt-1 w-full border rounded-lg px-2 py-1 text-sm bg-white disabled:bg-slate-100" ${bloqueo}>${opcionesTecnico}</select>
        </label>
      </div>
      <div class="flex flex-wrap items-center justify-between gap-2 mt-3 text-xs text-slate-500">
        <span>Solicitante: <strong>${escaparHTML(t.solicitante)}</strong> &middot; Tipo: ${TIPOS[t.tipo] ?? escaparHTML(t.tipo)}
          &middot; Actualizado: ${formatearFecha(t.actualizadoEn ?? t.creadoEn)}</span>
        <button data-accion="eliminar" data-id="${t.id}" class="text-red-600 hover:underline">Eliminar</button>
      </div>
    </article>`;
}

function mostrarErrores(errores) {
  form.querySelectorAll('[data-error]').forEach((p) => {
    const campo = p.dataset.error;
    const input = form.elements[campo];
    if (errores[campo]) {
      p.textContent = errores[campo];
      p.classList.remove('hidden');
      input?.classList.add('border-red-500');
    } else {
      p.textContent = '';
      p.classList.add('hidden');
      input?.classList.remove('border-red-500');
    }
  });
}

function criteriosActuales() {
  return {
    texto: filtroTexto.value,
    estado: filtroEstado.value,
    prioridad: filtroPrioridad.value,
  };
}

function render() {
  if (cargando) {
    contador.textContent = '';
    lista.innerHTML = '<p class="text-center text-slate-400 bg-white rounded-xl shadow p-6">Cargando tickets desde Supabase…</p>';
    return;
  }
  const visibles = Filtros.aplicar(tickets, criteriosActuales());
  contador.textContent = `Mostrando ${visibles.length} de ${tickets.length}`;
  if (tickets.length === 0) {
    lista.innerHTML = '<p class="text-center text-slate-400 bg-white rounded-xl shadow p-6">No hay tickets registrados.</p>';
    return;
  }
  if (visibles.length === 0) {
    lista.innerHTML = '<p class="text-center text-slate-400 bg-white rounded-xl shadow p-6">Ningún ticket coincide con los filtros.</p>';
    return;
  }
  lista.innerHTML = visibles.map(renderTicket).join('');
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const datos = Object.fromEntries(new FormData(form));
  const errores = Validacion.validarTicket(datos);
  mostrarErrores(errores);
  if (!Validacion.esValido(errores)) return;
  const boton = form.querySelector('button[type="submit"]');
  boton.disabled = true;
  try {
    const ticket = await crearTicket(datos);
    form.reset();
    mostrarAviso(`Ticket #${ticket.id} registrado.`, 'ok');
  } catch (error) {
    mostrarAviso(error.message);
  } finally {
    boton.disabled = false;
    render();
  }
});

lista.addEventListener('click', async (e) => {
  const boton = e.target.closest('[data-accion]');
  if (!boton) return;
  const id = Number(boton.dataset.id);
  if (boton.dataset.accion === 'eliminar') {
    try {
      await eliminarTicket(id);
      mostrarAviso(`Ticket #${id} eliminado.`, 'ok');
    } catch (error) {
      mostrarAviso(error.message);
    }
    render();
  }
});

// HU-03: cambios de estado y de técnico
lista.addEventListener('change', async (e) => {
  const control = e.target.closest('[data-campo]');
  if (!control) return;
  const id = Number(control.dataset.id);
  const error = await actualizarTicket(id, { [control.dataset.campo]: control.value });
  if (error) {
    mostrarAviso(error);
  } else {
    mostrarAviso(`Ticket #${id} actualizado.`, 'ok');
  }
  render();
});

// HU-04: búsqueda y filtros
filtroTexto.addEventListener('input', render);
filtroEstado.addEventListener('change', render);
filtroPrioridad.addEventListener('change', render);
botonLimpiar.addEventListener('click', () => {
  filtroTexto.value = '';
  filtroEstado.value = '';
  filtroPrioridad.value = '';
  render();
});

// HU-05: respaldo y restauración
botonExportar.addEventListener('click', () => {
  if (tickets.length === 0) {
    mostrarAviso('No hay tickets para exportar.');
    return;
  }
  Respaldo.exportar(tickets);
  mostrarAviso(`Respaldo exportado con ${tickets.length} ticket(s).`, 'ok');
});

inputImportar.addEventListener('change', async () => {
  const archivo = inputImportar.files[0];
  inputImportar.value = '';
  if (!archivo) return;
  try {
    const importados = await Respaldo.importar(archivo);
    const mensaje = `Se reemplazarán los ${tickets.length} ticket(s) actuales por ${importados.length} del respaldo. ¿Continuar?`;
    if (tickets.length > 0 && !confirm(mensaje)) return;
    tickets = await Almacen.reemplazarTodo(importados);
    render();
    mostrarAviso(`Respaldo importado: ${importados.length} ticket(s).`, 'ok');
  } catch (error) {
    mostrarAviso(error.message);
  }
});

// MIG-02: conexión con Supabase al iniciar
try {
  Almacen.iniciar();
  cargarTickets();
} catch (error) {
  cargando = false;
  mostrarEstadoConexion('Supabase: sin configurar', false);
  render();
  mostrarAviso(error.message);
}
