# Registro de cambios

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y versionado semántico.

## [2.0.0] - MIG-03 (mantenimiento adaptativo · migración)

### Agregado
- `scripts/migrar-respaldo.mjs`: migra un respaldo de la v1.4.0 a Supabase (validación contra el esquema, carga idempotente por lotes, ajuste del consecutivo y reporte; opción `--simular`).
- `scripts/verificar-migracion.mjs`: compara origen y destino ticket por ticket y campo por campo.
- `package.json` con los comandos `npm run migrar` y `npm run verificar`, y `.env.example`.

### Cambio incompatible
- Los datos ya no se guardan en el navegador. Para pasar de la 1.4.0 a la 2.0.0 se debe ejecutar la migración de datos (ver `docs/plan-migracion.md`).

## [2.0.0-alpha.2] - MIG-02 (mantenimiento adaptativo · migración)

### Cambiado
- `js/storage.js` reemplaza `localStorage` por Supabase: listar, crear, actualizar, eliminar y reemplazar todo (HU-05), con traducción camelCase ↔ snake_case.
- `js/app.js` pasa a operaciones asíncronas e informa el estado de la conexión.
- La HU-05 restaura los respaldos directamente en la base de datos.

### Agregado
- `js/config.example.js` como plantilla de la conexión (`js/config.js` queda fuera del repositorio).
- Indicador "Supabase: conectado" en el encabezado.

## [2.0.0-alpha.1] - MIG-01 (mantenimiento adaptativo · migración)

### Agregado
- Esquema destino en Supabase: `supabase/migrations/001_esquema_tickets.sql` (tabla `tickets`, restricciones CHECK con las reglas de HU-01 y HU-03, trigger para tickets cerrados y fecha de actualización, Row Level Security).
- Función `sincronizar_secuencia_tickets()` para continuar el consecutivo después de migrar.
- Plan de migración en `docs/plan-migracion.md`.

## [1.4.0] - HU-05 (mantenimiento preventivo)

### Agregado
- Exportación de los tickets a un archivo `tickets-respaldo-AAAA-MM-DD.json`.
- Importación de respaldos con validación de estructura y confirmación antes de reemplazar.
- Módulo `js/backup.js`.

## [1.3.0] - HU-04 (mantenimiento perfectivo)

### Agregado
- Búsqueda por texto en título, descripción y solicitante (sin distinguir mayúsculas ni tildes).
- Filtros por estado y por prioridad, con botón para limpiarlos.
- El contador muestra "Mostrando X de Y".
- Módulo `js/filters.js`.

## [1.2.0] - HU-03 (mantenimiento perfectivo)

### Agregado
- Cambio de estado del ticket: Abierto, En progreso, Resuelto y Cerrado.
- Asignación de técnico responsable.
- Fecha de última actualización en cada ticket.
- Mensajes de aviso para confirmar cambios o informar errores.

### Reglas de negocio
- No se puede pasar a "En progreso" sin técnico asignado.
- Un ticket cerrado no se puede modificar.

## [1.1.0] - HU-02 (mantenimiento perfectivo)

### Agregado
- Persistencia de tickets en `localStorage`: se conservan al recargar o cerrar el navegador.
- El consecutivo de los tickets continúa desde el último guardado.
- Módulo `js/storage.js`.

## [1.0.1] - HU-01 (mantenimiento correctivo)

### Corregido
- El formulario ya no permite registrar tickets sin título, descripción o solicitante.
- Se validan longitudes mínimas y máximas, y los errores se muestran debajo de cada campo.

### Agregado
- Módulo `js/validation.js`.

## [1.0.0]

### Agregado
- Registro de tickets con título, descripción, solicitante, prioridad y tipo de mantenimiento.
- Listado de tickets con fecha de creación.
- Eliminación de tickets.

### Problemas conocidos
- El formulario permite registrar tickets vacíos (se corrige en HU-01).
- Los tickets se pierden al recargar la página (se corrige en HU-02).
