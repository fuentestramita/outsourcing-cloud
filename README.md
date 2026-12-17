# tramita · Outsourcing (migración desde ASP)

Reemplazo del sistema ASP 3.0 por una API en Node + TypeScript (`api/`) y un web en React +
TypeScript (`web/`). Las decisiones de arquitectura están en [CLAUDE.md](CLAUDE.md) y el avance en
[MIGRACION.md](MIGRACION.md).

## Desarrollo local

Requisitos: Node.js 24 y SQL Server local (Developer/Express o `docker compose`).

1. **BD:** copiar `.env.example` a `.env`, completar `MSSQL_SA_PASSWORD` y `docker compose up -d`
   (o usar un SQL Server instalado). Restaurar el respaldo **anonimizado** de `outsourcing` desde
   `db/backups/` y aplicar los scripts de `db/scripts/` en orden.
2. **API:** `cd api`, copiar `.env.example` a `.env` y completar (la conexión va en
   `CONECTION_STRING`, como en Azure, o en las variables `DB_*`), `npm install`, `npm run dev`
   (http://localhost:3000, `GET /health`, `GET /ready`).
3. **Web:** `cd web`, copiar `.env.example` a `.env`, `npm install`, `npm run dev`
   (http://localhost:5173; Vite reenvía `/api` a la API).

En `api/` y `web/`: `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`.
