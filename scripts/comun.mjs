// MIG-03 · Utilidades compartidas por los scripts de migración.
// Solo usan Node.js 18 o superior (fetch incluido); no requieren dependencias.

import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

/** Lee SUPABASE_URL y SUPABASE_ANON_KEY desde las variables de entorno o el archivo .env. */
export function leerConfiguracion() {
  const archivo = resolve(process.cwd(), '.env');
  const desdeArchivo = {};
  if (existsSync(archivo)) {
    for (const linea of readFileSync(archivo, 'utf8').split(/\r?\n/)) {
      const m = linea.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m) desdeArchivo[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
  const url = (process.env.SUPABASE_URL ?? desdeArchivo.SUPABASE_URL ?? '').replace(/\/+$/, '');
  const clave = process.env.SUPABASE_ANON_KEY ?? desdeArchivo.SUPABASE_ANON_KEY ?? '';
  if (!url || !clave || url.includes('TU-PROYECTO')) {
    throw new Error('Falta la configuración. Copia .env.example como .env y escribe SUPABASE_URL y SUPABASE_ANON_KEY.');
  }
  return { url, clave };
}

/** Cliente mínimo para la API REST de Supabase (PostgREST). */
export function crearClienteRest({ url, clave }) {
  const base = `${url}/rest/v1`;
  async function peticion(ruta, { method = 'GET', body, prefer } = {}) {
    const headers = { apikey: clave, 'Content-Type': 'application/json' };
    // Las claves anon antiguas son JWT y también van como Bearer; las nuevas
    // claves "publishable" (sb_publishable_...) solo van en el encabezado apikey.
    if (clave.startsWith('eyJ')) headers.Authorization = `Bearer ${clave}`;
    if (prefer) headers.Prefer = prefer;
    const respuesta = await fetch(`${base}${ruta}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const texto = await respuesta.text();
    const datos = texto ? JSON.parse(texto) : null;
    if (!respuesta.ok) {
      const detalle = datos?.message ?? texto;
      throw new Error(`HTTP ${respuesta.status} en ${method} ${ruta}: ${detalle}`);
    }
    return datos;
  }
  return { peticion };
}

/** Lee y valida un respaldo JSON generado por la HU-05 (mismas reglas que js/backup.js). */
export function leerRespaldo(ruta) {
  let datos;
  try {
    datos = JSON.parse(readFileSync(ruta, 'utf8'));
  } catch (error) {
    throw new Error(`No se pudo leer el respaldo ${ruta}: ${error.message}`);
  }
  const obligatorios = ['id', 'titulo', 'descripcion', 'solicitante', 'prioridad', 'tipo', 'estado', 'creadoEn'];
  if (!datos || datos.aplicacion !== 'mesa-ayuda' || !Array.isArray(datos.tickets)) {
    throw new Error('El archivo no es un respaldo de Mesa de Ayuda.');
  }
  datos.tickets.forEach((t, i) => {
    const faltantes = obligatorios.filter((c) => !(c in t));
    if (faltantes.length) throw new Error(`El ticket en la posición ${i + 1} no tiene: ${faltantes.join(', ')}.`);
  });
  return datos;
}

/**
 * Reglas del esquema destino (supabase/migrations/001_esquema_tickets.sql).
 * Se revisan antes de enviar los datos para reportar con claridad qué registro
 * del origen no cumple y por qué, en lugar de que la base de datos rechace el lote.
 * @returns {string[]} Motivos de rechazo; vacío si el ticket es válido.
 */
export function validarContraEsquema(t) {
  const motivos = [];
  const texto = (v) => String(v ?? '').trim();
  if (!Number.isInteger(Number(t.id)) || Number(t.id) <= 0) motivos.push('id no es un entero positivo');
  const largoTitulo = texto(t.titulo).length;
  if (largoTitulo < 5 || largoTitulo > 80) motivos.push(`título con ${largoTitulo} caracteres (se exige de 5 a 80)`);
  if (texto(t.descripcion).length < 10) motivos.push('descripción con menos de 10 caracteres');
  if (!texto(t.solicitante)) motivos.push('sin solicitante');
  if (!['baja', 'media', 'alta', 'critica'].includes(t.prioridad)) motivos.push(`prioridad "${t.prioridad}" no válida`);
  if (!['correctivo', 'adaptativo', 'perfectivo', 'preventivo'].includes(t.tipo)) motivos.push(`tipo "${t.tipo}" no válido`);
  if (!['abierto', 'en_progreso', 'resuelto', 'cerrado'].includes(t.estado)) motivos.push(`estado "${t.estado}" no válido`);
  if (t.estado === 'en_progreso' && !texto(t.tecnico)) motivos.push('en progreso sin técnico asignado');
  if (Number.isNaN(Date.parse(t.creadoEn))) motivos.push('fecha de creación no válida');
  return motivos;
}

/** Transforma un ticket del formato de localStorage (camelCase) a una fila de la tabla (snake_case). */
export function aFila(t) {
  return {
    id: Number(t.id),
    titulo: String(t.titulo).trim(),
    descripcion: String(t.descripcion).trim(),
    solicitante: String(t.solicitante).trim(),
    prioridad: t.prioridad,
    tipo: t.tipo,
    estado: t.estado,
    tecnico: String(t.tecnico ?? '').trim() || null,
    creado_en: new Date(t.creadoEn).toISOString(),
    actualizado_en: new Date(t.actualizadoEn ?? t.creadoEn).toISOString(),
  };
}

/** Representación canónica de una fila para comparar origen y destino campo por campo. */
export function huella(fila) {
  return JSON.stringify([
    Number(fila.id),
    fila.titulo,
    fila.descripcion,
    fila.solicitante,
    fila.prioridad,
    fila.tipo,
    fila.estado,
    fila.tecnico ?? null,
    new Date(fila.creado_en).toISOString(),
    new Date(fila.actualizado_en).toISOString(),
  ]);
}

/** Separa los tickets del respaldo en válidos y rechazados. */
export function clasificar(tickets) {
  const validos = [];
  const rechazados = [];
  const vistos = new Set();
  for (const t of tickets) {
    const motivos = validarContraEsquema(t);
    if (vistos.has(Number(t.id))) motivos.push('id duplicado en el respaldo');
    vistos.add(Number(t.id));
    if (motivos.length) rechazados.push({ id: t.id, titulo: t.titulo, motivos });
    else validos.push(aFila(t));
  }
  return { validos, rechazados };
}

export const linea = (c = '-', n = 64) => c.repeat(n);
