# Mesa de Ayuda - Tickets de Soporte

Aplicación web para registrar y hacer seguimiento a tickets de soporte y mantenimiento de software.
Proyecto académico del módulo **Mantenimiento de Software** (Corporación Universitaria Iberoamericana).

## Cómo ejecutarla

No requiere instalación: abre `index.html` en el navegador (se necesita internet para cargar Tailwind CSS desde su CDN).

> **Migración en curso (v2.0.0):** el almacenamiento pasará de `localStorage` a Supabase. Ver [docs/plan-migracion.md](docs/plan-migracion.md).

## Tecnologías

- HTML5
- JavaScript (sin frameworks)
- Tailwind CSS (CDN)

## Estructura

```
├── index.html
├── js/
│   ├── validation.js
│   ├── storage.js
│   ├── filters.js
│   ├── backup.js
│   └── app.js
├── supabase/
│   └── migrations/
│       └── 001_esquema_tickets.sql
├── docs/
│   ├── historias-de-usuario.md
│   └── plan-migracion.md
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
