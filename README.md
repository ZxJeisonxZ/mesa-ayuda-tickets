# Mesa de Ayuda - Tickets de Soporte

Aplicación web para registrar y hacer seguimiento a tickets de soporte y mantenimiento de software.
Proyecto académico del módulo **Mantenimiento de Software** (Corporación Universitaria Iberoamericana).

## Cómo ejecutarla

1. Crea un proyecto en [Supabase](https://supabase.com) y ejecuta `supabase/migrations/001_esquema_tickets.sql` en el SQL Editor.
2. Copia `js/config.example.js` como `js/config.js` y escribe la URL y la clave pública (anon) del proyecto.
3. Abre `index.html` en el navegador (se necesita internet para Tailwind CSS, supabase-js y la base de datos).

> Hasta la versión 1.4.0 los datos se guardaban en el `localStorage` del navegador. Para pasar tickets de la 1.4.0 a la 2.0.0, sigue [docs/plan-migracion.md](docs/plan-migracion.md).

## Tecnologías

- HTML5
- JavaScript (sin frameworks)
- Tailwind CSS (CDN)
- Supabase (PostgreSQL + API REST) con `supabase-js` (CDN)
- Node.js 18+ para los scripts de migración (sin dependencias)

## Estructura

```
├── index.html
├── js/
│   ├── config.example.js
│   ├── validation.js
│   ├── storage.js
│   ├── filters.js
│   ├── backup.js
│   └── app.js
├── supabase/
│   └── migrations/
│       └── 001_esquema_tickets.sql
├── scripts/
│   ├── comun.mjs
│   ├── migrar-respaldo.mjs
│   └── verificar-migracion.mjs
├── docs/
│   ├── historias-de-usuario.md
│   └── plan-migracion.md
├── .env.example
├── package.json
├── CHANGELOG.md
└── README.md
```

## Flujo de ramas

| Rama | Propósito |
|------|-----------|
| `main` | Producción: solo versiones estables y probadas |
| `qa` | Pruebas: versión candidata en validación |
| `develop` | Integración: reúne las historias terminadas |
| `feature/HU-XX-...` | Desarrollo de cada historia de usuario |
| `feature/MIG-XX-...` | Desarrollo de cada fase de la migración a Supabase |

Flujo: `feature/*` → `develop` → `qa` → `main` (siempre mediante Pull Request).

## Historias de usuario

Ver [docs/historias-de-usuario.md](docs/historias-de-usuario.md).

## Migración de datos desde la 1.4.0

```bash
cp .env.example .env          # escribe SUPABASE_URL y SUPABASE_ANON_KEY
npm run migrar -- tickets-respaldo-AAAA-MM-DD.json --simular
npm run migrar -- tickets-respaldo-AAAA-MM-DD.json
npm run verificar -- tickets-respaldo-AAAA-MM-DD.json
```
