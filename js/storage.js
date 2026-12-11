// MIG-02 · Capa de acceso a datos sobre Supabase (mantenimiento adaptativo)
// Reemplaza la persistencia en localStorage de la HU-02 (v1.1.0 a v1.4.0).
//
// El resto de la aplicación sigue trabajando con los mismos objetos de la
// v1.4.0 (camelCase). Este módulo es el único que conoce la base de datos:
// traduce los nombres de las columnas (snake_case) y convierte los errores
// de PostgreSQL en mensajes para el usuario.

const Almacen = {
  TABLA: 'tickets',
  cliente: null,

  /**
   * Crea el cliente de Supabase con la configuración de js/config.js.
   * @throws {Error} Si falta la configuración o la librería.
   */
  iniciar() {
    const config = window.CONFIG_SUPABASE;
    if (!config || !config.url || !config.anonKey || config.url.includes('TU-PROYECTO')) {
      throw new Error('Falta la configuración de Supabase. Copia js/config.example.js como js/config.js y escribe la URL y la clave pública del proyecto.');
    }
    if (!window.supabase || typeof window.supabase.createClient !== 'function') {
      throw new Error('No se pudo cargar la librería de Supabase. Revisa la conexión a internet.');
    }
    this.cliente = window.supabase.createClient(config.url, config.anonKey);
  },

  /** Fila de la base de datos -> objeto de la aplicación. */
  aTicket(fila) {
    return {
      id: Number(fila.id),
      titulo: fila.titulo,
      descripcion: fila.descripcion,
      solicitante: fila.solicitante,
      prioridad: fila.prioridad,
      tipo: fila.tipo,
      estado: fila.estado,
      tecnico: fila.tecnico ?? '',
      creadoEn: fila.creado_en,
      actualizadoEn: fila.actualizado_en,
    };
  },

  /** Objeto de la aplicación -> fila de la base de datos (solo columnas presentes). */
  aFila(ticket) {
    const mapa = {
      id: 'id',
      titulo: 'titulo',
      descripcion: 'descripcion',
      solicitante: 'solicitante',
      prioridad: 'prioridad',
      tipo: 'tipo',
      estado: 'estado',
      tecnico: 'tecnico',
      creadoEn: 'creado_en',
      actualizadoEn: 'actualizado_en',
    };
    const fila = {};
    Object.entries(mapa).forEach(([campo, columna]) => {
      if (campo in ticket) fila[columna] = ticket[campo];
    });
    if ('tecnico' in fila) fila.tecnico = fila.tecnico ? fila.tecnico : null;
    return fila;
  },

  /** Convierte un error de Supabase/PostgreSQL en un mensaje legible. */
  error(err) {
    const mensaje = err?.message ?? String(err);
    if (mensaje.includes('cerrado')) return new Error('Un ticket cerrado no se puede modificar.');
    if (mensaje.includes('tickets_en_progreso_con_tecnico')) {
      return new Error('Asigna un técnico antes de pasar el ticket a "En progreso".');
    }
    if (mensaje.includes('Failed to fetch') || mensaje.includes('NetworkError')) {
      return new Error('No hay conexión con el servidor de base de datos.');
    }
    return new Error(`Error de base de datos: ${mensaje}`);
  },

  /**
   * Lista todos los tickets, del más reciente al más antiguo.
   * @returns {Promise<Array>}
   */
  async listar() {
    const { data, error } = await this.cliente
      .from(this.TABLA)
      .select('*')
      .order('id', { ascending: false });
    if (error) throw this.error(error);
    return data.map((fila) => this.aTicket(fila));
  },

  /**
   * Crea un ticket. El #ID y las fechas los asigna la base de datos.
   * @returns {Promise<Object>} Ticket creado.
   */
  async crear(datos) {
    const { data, error } = await this.cliente
      .from(this.TABLA)
      .insert(this.aFila(datos))
      .select()
      .single();
    if (error) throw this.error(error);
    return this.aTicket(data);
  },

  /**
   * Actualiza campos de un ticket. La fecha de actualización la pone un trigger.
   * @returns {Promise<Object>} Ticket actualizado.
   */
  async actualizar(id, cambios) {
    const { data, error } = await this.cliente
      .from(this.TABLA)
      .update(this.aFila(cambios))
      .eq('id', id)
      .select()
      .single();
    if (error) throw this.error(error);
    return this.aTicket(data);
  },

  /** Elimina un ticket. */
  async eliminar(id) {
    const { error } = await this.cliente.from(this.TABLA).delete().eq('id', id);
    if (error) throw this.error(error);
  },

  /**
   * HU-05: reemplaza todos los tickets por los de un respaldo, conservando sus #ID.
   * @returns {Promise<Array>} Tickets guardados.
   */
  async reemplazarTodo(tickets) {
    const borrado = await this.cliente.from(this.TABLA).delete().gte('id', 0);
    if (borrado.error) throw this.error(borrado.error);
    if (tickets.length > 0) {
      const { error } = await this.cliente.from(this.TABLA).insert(tickets.map((t) => this.aFila(t)));
      if (error) throw this.error(error);
    }
    const secuencia = await this.cliente.rpc('sincronizar_secuencia_tickets');
    if (secuencia.error) throw this.error(secuencia.error);
    return this.listar();
  },
};
