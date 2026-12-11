# Plan de migración · Mesa de Ayuda 1.4.0 → 2.0.0

**Técnica de mantenimiento:** migración (SWEBOK v3.0, cap. 5, §4.4) · **Categoría ISO/IEC/IEEE 14764:** adaptativo
**Cambio:** el almacenamiento de los tickets pasa de `localStorage` (navegador) a una base de datos PostgreSQL administrada en Supabase.

## 1. Por qué migrar

La versión 1.4.0 guarda todos los tickets como un texto JSON dentro del `localStorage` del navegador. Eso tiene límites que ya no se pueden resolver con mantenimiento perfectivo:

| Problema en 1.4.0 | Consecuencia |
|-------------------|--------------|
| Los datos viven en un solo navegador de un solo equipo | Dos agentes no pueden ver los mismos tickets; si se cambia de equipo, no hay datos |
| Borrar los datos del navegador borra los tickets | El respaldo de la HU-05 depende de que alguien lo exporte a mano |
| Las reglas de negocio solo existen en JavaScript | Cualquier dato que entre por otra vía (consola, respaldo editado) puede violarlas |
| No hay tipos, llaves ni restricciones | Los registros basura de la v1.0.0 (tickets vacíos) siguen guardados |

## 2. Origen y destino

| Aspecto | Origen (v1.4.0) | Destino (v2.0.0) |
|---------|-----------------|------------------|
| Almacenamiento | `localStorage`, clave `mesa-ayuda:tickets` | Tabla `public.tickets` en PostgreSQL (Supabase) |
| Formato | Un arreglo JSON serializado como texto | Filas con columnas tipadas |
| Identificador | Consecutivo calculado en JavaScript (`siguienteId`) | `bigint` identity con secuencia en la base de datos |
| Reglas HU-01 y HU-03 | Solo en `validation.js` y `app.js` | En JavaScript **y** en la base de datos (CHECK y trigger) |
| Fechas | Texto ISO 8601 | `timestamptz`; `actualizado_en` lo mantiene un trigger |
| Acceso | Síncrono (`Almacen.cargar/guardar`) | Asíncrono vía API REST (`supabase-js`) |
| Seguridad | Ninguna | Row Level Security habilitado (políticas para el rol anónimo) |

**Fuera del alcance:** inicio de sesión de usuarios, cambios de interfaz y nuevas funcionalidades. La aplicación debe comportarse igual que la 1.4.0; solo cambia dónde viven los datos.

## 3. Estrategia

Se usa una **migración directa (big bang) con respaldo y verificación**: el volumen es pequeño y la aplicación tiene un único punto de uso, así que no se justifica operar los dos almacenamientos en paralelo. El riesgo se controla con un respaldo previo (HU-05), una corrida de simulación, una carga idempotente y una verificación campo por campo.

El origen y el destino se aíslan detrás del mismo módulo (`js/storage.js`, objeto `Almacen`), de modo que el resto de la aplicación casi no cambia.

## 4. Mapeo de datos

| Campo en localStorage | Columna en `public.tickets` | Transformación |
|-----------------------|-----------------------------|----------------|
| `id` | `id bigint` | Se conserva el #ID original |
| `titulo` | `titulo text` | `trim`; CHECK 5 a 80 caracteres |
| `descripcion` | `descripcion text` | `trim`; CHECK mínimo 10 caracteres |
| `solicitante` | `solicitante text` | `trim`; CHECK obligatorio |
| `prioridad` | `prioridad text` | CHECK `baja, media, alta, critica` |
| `tipo` | `tipo text` | CHECK `correctivo, adaptativo, perfectivo, preventivo` |
| `estado` | `estado text` | CHECK `abierto, en_progreso, resuelto, cerrado` |
| `tecnico` | `tecnico text` | Cadena vacía → `NULL` |
| `creadoEn` | `creado_en timestamptz` | Texto ISO → fecha con zona horaria |
| `actualizadoEn` | `actualizado_en timestamptz` | Si no existe, se usa `creadoEn` |

Los registros que no cumplen el esquema destino **no se cargan**: quedan listados en el reporte de migración con el motivo, para que el responsable decida si se corrigen o se descartan.

## 5. Fases

| Fase | Rama | Entregable | Versión |
|------|------|-----------|---------|
| MIG-01 · Esquema destino | `feature/MIG-01-esquema-supabase` | `supabase/migrations/001_esquema_tickets.sql`, este plan | 2.0.0-alpha.1 |
| MIG-02 · Capa de datos | `feature/MIG-02-capa-datos-supabase` | `js/storage.js` sobre Supabase, `app.js` asíncrono, `js/config.example.js` | 2.0.0-alpha.2 |
| MIG-03 · Migración de datos | `feature/MIG-03-migracion-datos` | `scripts/migrar-respaldo.mjs`, `scripts/verificar-migracion.mjs` | 2.0.0 |
| Pruebas | `develop` → `qa` | Ejecución de la migración y pruebas funcionales en un clon limpio | 2.0.0 (candidata) |
| Liberación | `qa` → `main` | Tag `v2.0.0` | 2.0.0 |

### Procedimiento de corte

1. Exportar el respaldo desde la v1.4.0 (botón **Exportar respaldo**). Ese archivo es la fuente de la migración.
2. Crear el esquema ejecutando `001_esquema_tickets.sql` en el SQL Editor de Supabase.
3. Configurar `js/config.js` y `.env` con la URL y la clave pública del proyecto.
4. Simular: `node scripts/migrar-respaldo.mjs <respaldo.json> --simular`.
5. Migrar: `node scripts/migrar-respaldo.mjs <respaldo.json>`.
6. Verificar: `node scripts/verificar-migracion.mjs <respaldo.json>` (debe terminar en *VERIFICACIÓN EXITOSA*).
7. Ejecutar las pruebas funcionales de las HU-01 a HU-05 sobre la v2.0.0.
8. Liberar en `main` con el tag `v2.0.0`.

## 6. Riesgos y mitigación

| Riesgo | Mitigación |
|--------|-----------|
| Pérdida de datos durante la carga | El respaldo JSON no se modifica; la carga es idempotente y se verifica campo por campo |
| Datos antiguos que violan las nuevas reglas | Validación previa contra el esquema y reporte de rechazados |
| Choque de #ID entre tickets migrados y nuevos | La función `sincronizar_secuencia_tickets()` ajusta la secuencia tras la carga |
| Exponer credenciales en el repositorio | `js/config.js` y `.env` están en `.gitignore`; solo se usa la clave pública |
| Escritura anónima sobre la tabla | Aceptado para el alcance académico (la v1.4.0 tampoco tenía usuarios); trabajo futuro: Supabase Auth y políticas por usuario |
| Sin conexión a internet | La aplicación informa el error en pantalla; no corrompe datos |

## 7. Plan de reversión

Si la verificación o las pruebas fallan, no se libera en `main`. Para volver al estado anterior:

1. Desplegar el tag `v1.4.0` (sigue disponible en el repositorio).
2. Importar en la v1.4.0 el mismo respaldo JSON usado como origen.

## 8. Criterios de aceptación

- [ ] El esquema se crea sin errores y se puede ejecutar de nuevo (idempotente).
- [ ] Todos los tickets válidos del origen están en el destino, con el mismo #ID y los mismos 10 campos.
- [ ] Los tickets inválidos quedan reportados con su motivo.
- [ ] Un ticket nuevo continúa el consecutivo después del último #ID migrado.
- [ ] Las HU-01 a HU-05 funcionan igual que en la v1.4.0.
- [ ] La base de datos rechaza por sí misma las violaciones de las reglas de la HU-03.
- [ ] No hay credenciales en el repositorio.
