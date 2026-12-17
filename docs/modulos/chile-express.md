# Genera Excel ChileExpress

ASP: `vwChileExpress.asp` · API: `GET /api/chile-express` (cantidad), `GET /api/chile-express/excel` · Web: `/chile-express` (menú PROCESOS) · Scripts: 038 (`spListaDocumentosChileExpress_v2` y su EXECUTE) · Permiso: `chileExpress.generar` (perfiles 0, 1 y 3) · Digitación: no (el ASP no la registra)

> Estado: 🟨 hecho; 038 aplicado y probado en lectura (2026-12-16). Pendiente la revisión del usuario. Decisión del usuario (2026-12-16): documentos de todos los clientes, como el ASP.

## 1. Mapeo ASP → sistema nuevo

| Original | Nuevo | Se conserva | Cambia |
|---|---|---|---|
| `vwChileExpress.asp`: al abrirla escribe `temporal\CHILEEXPRESS.xls` (texto separado por tabuladores) y muestra un enlace al archivo | Pantalla con la cantidad de documentos y el botón "Descargar Archivo", que descarga `CHILEEXPRESS.xlsx` generado en memoria (`enviarExcel`) | Documentos con la marca ChileExpress de **todos los clientes** (decisión del usuario). Las 15 columnas y sus títulos: PRODUCTO (1), SERVICIO (3), DESTINO, PESO (0,5), DESTINATARIO, CALLE, NUMERO, COMPLEMENTO, REFERENCIA y ALTO, ANCHO, LARGO, CARGOEMPRESA, VALOR, CASILLA vacías | `.xlsx` real en vez de texto con extensión `.xls`; no se escribe en disco y el archivo no queda descargable sin sesión. Orden fijo por ID del documento (el SP original no tenía `ORDER BY`) |
| `spListaDocumentosChileExpress` (columnas fijas sin nombre) | `spListaDocumentosChileExpress_v2` (038) | Mismo filtro y mismos valores | Columnas con nombre: el driver junta las columnas sin nombre en una sola (`CLAUDE.md` §5.6) |
| Exige cliente activo (si no, vuelve a `home.asp`) | No exige cliente activo | — | El SP no filtra por cliente, así que el cliente activo no cambia el archivo |

## 2. Decisiones y excepciones

- **Todos los clientes:** decisión del usuario, igual que el ASP.
- **Sin paginación:** es una exportación; en la copia local el SP original devuelve 6.755 filas en 0,13 s.
- La pantalla no quita la marca ChileExpress: eso lo hace "Asignar código ChileExpress" en Documentos, como en el ASP.

## 3. Estado y deuda técnica

- **Probado:** API con BD falsa (perfil 4 → 403; Excel con los 15 títulos, valores y columnas vacías). Web: cantidad, descarga y botón deshabilitado sin documentos. Lint, typecheck y build en verde.
- **Prueba de humo de solo lectura** (BD local, 2026-12-16): original 6.755 filas en 0,10 s; `_v2` 6.755 filas en 0,07 s, todas validadas con zod y todas con su par idéntico en el original (mismos valores fijos 1, 3 y 0,5). El Excel de 6.756 filas y 15 columnas se arma en 0,5 s (320 KB).
- **Falta** la revisión del usuario: abrir el archivo y cargarlo en Chilexpress.
