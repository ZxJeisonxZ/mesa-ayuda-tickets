# Historias de usuario - Mesa de Ayuda

Cada historia se implementa en su propia rama `feature/HU-XX-...`, se integra a `develop` mediante Pull Request, se valida en `qa` y se libera en `main`.

| ID | Historia | Tipo de mantenimiento | Rama | Versión | Estado |
|----|----------|-----------------------|------|---------|--------|
| HU-01 | Validación del formulario | Correctivo | `feature/HU-01-validacion-formulario` | 1.0.1 | Implementada |
| HU-02 | Persistencia de tickets | Perfectivo | `feature/HU-02-persistencia` | 1.1.0 | Implementada |
| HU-03 | Gestión de estado y técnico asignado | Perfectivo | `feature/HU-03-estado-asignacion` | 1.2.0 | Implementada |
| HU-04 | Búsqueda y filtros | Perfectivo | `feature/HU-04-busqueda-filtros` | 1.3.0 | Implementada |
| HU-05 | Respaldo y restauración | Preventivo | `feature/HU-05-respaldo` | 1.4.0 | Implementada |

---

## HU-01 · Validación del formulario (correctivo)

**Como** agente de mesa de ayuda
**quiero** que el sistema no permita registrar tickets incompletos
**para** evitar solicitudes vacías que no se pueden atender.

**Defecto que corrige:** en la versión 1.0.0 el formulario permite registrar tickets sin título, sin descripción y sin solicitante.

**Criterios de aceptación**

- [x] El título es obligatorio y debe tener entre 5 y 80 caracteres.
- [x] La descripción es obligatoria y debe tener al menos 10 caracteres.
- [x] El solicitante es obligatorio.
- [x] Cada error se muestra debajo de su campo y el ticket no se registra.
- [x] Los errores desaparecen cuando el ticket se registra correctamente.

---

## HU-02 · Persistencia de tickets (perfectivo)

**Como** agente de mesa de ayuda
**quiero** que los tickets se conserven al recargar o cerrar el navegador
**para** no perder la información registrada.

**Criterios de aceptación**

- [x] Los tickets se guardan en `localStorage` cada vez que se crean, modifican o eliminan.
- [x] Al abrir la aplicación se cargan los tickets guardados.
- [x] Los consecutivos (#ID) continúan desde el último ticket guardado.
- [x] Si los datos guardados están corruptos, la aplicación inicia vacía sin fallar.

---

## HU-03 · Gestión de estado y técnico asignado (perfectivo)

**Como** coordinador de soporte
**quiero** cambiar el estado de un ticket y asignarle un técnico
**para** hacer seguimiento al avance de cada solicitud.

**Criterios de aceptación**

- [x] Estados disponibles: Abierto, En progreso, Resuelto y Cerrado.
- [x] Se puede asignar un técnico desde una lista.
- [x] Un ticket no puede pasar a "En progreso" sin técnico asignado.
- [x] Un ticket cerrado ya no se puede modificar.
- [x] Se registra la fecha de la última actualización.

---

## HU-04 · Búsqueda y filtros (perfectivo)

**Como** agente de mesa de ayuda
**quiero** buscar y filtrar tickets
**para** encontrar rápido las solicitudes que debo atender.

**Criterios de aceptación**

- [x] Búsqueda por texto en título, descripción y solicitante (sin distinguir mayúsculas ni tildes).
- [x] Filtro por estado y por prioridad.
- [x] El contador muestra "Mostrando X de Y".
- [x] Botón para limpiar los filtros.

---

## HU-05 · Respaldo y restauración (preventivo)

**Como** administrador de la mesa de ayuda
**quiero** exportar e importar los tickets en un archivo JSON
**para** prevenir la pérdida de información si se borran los datos del navegador.

**Criterios de aceptación**

- [x] Botón "Exportar respaldo" que descarga `tickets-respaldo-AAAA-MM-DD.json`.
- [x] Botón "Importar respaldo" que carga un archivo JSON.
- [x] Se valida la estructura del archivo antes de importarlo y se informa si no es válido.
- [x] Se pide confirmación antes de reemplazar los tickets actuales.

---

# Migración a Supabase (v2.0.0)

Mantenimiento **adaptativo** aplicado con la técnica de **migración**. Plan completo en [plan-migracion.md](plan-migracion.md).

| ID | Historia | Rama | Versión | Estado |
|----|----------|------|---------|--------|
| MIG-01 | Esquema destino en Supabase | `feature/MIG-01-esquema-supabase` | 2.0.0-alpha.1 | Implementada |
| MIG-02 | Capa de datos sobre Supabase | `feature/MIG-02-capa-datos-supabase` | 2.0.0-alpha.2 | Implementada |
| MIG-03 | Migración y verificación de datos | `feature/MIG-03-migracion-datos` | 2.0.0 | Implementada |

## MIG-01 · Esquema destino

**Como** administrador de la mesa de ayuda
**quiero** una tabla en PostgreSQL que represente los tickets con sus reglas
**para** que los datos tengan tipos, llaves y restricciones que no dependan del navegador.

- [x] Tabla `public.tickets` con las 10 columnas del mapeo de datos.
- [x] Las reglas de HU-01 y HU-03 existen como restricciones de la base de datos.
- [x] Un ticket cerrado no se puede modificar (trigger).
- [x] Row Level Security habilitado.
- [x] El script se puede ejecutar más de una vez sin errores.

## MIG-02 · Capa de datos sobre Supabase

**Como** agente de mesa de ayuda
**quiero** que la aplicación lea y escriba los tickets en Supabase
**para** ver la misma información desde cualquier navegador o equipo.

- [x] `js/storage.js` es el único módulo que conoce la base de datos.
- [x] Las HU-01 a HU-05 conservan su comportamiento.
- [x] Las credenciales se leen de `js/config.js`, que no se sube al repositorio.
- [x] Los errores de conexión y de reglas se muestran como avisos.

## MIG-03 · Migración y verificación de datos

**Como** administrador de la mesa de ayuda
**quiero** trasladar los tickets existentes de la v1.4.0 a Supabase y comprobar el resultado
**para** no perder información al cambiar de versión.

- [x] El script toma como origen el respaldo JSON de la HU-05.
- [x] Los tickets conservan su #ID y sus fechas.
- [x] Los registros que no cumplen el esquema se reportan con su motivo y no se cargan.
- [x] Ejecutarlo dos veces no duplica datos.
- [x] La verificación compara origen y destino campo por campo.
