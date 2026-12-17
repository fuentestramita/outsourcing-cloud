# Control de entregas

ASP: `lstControlEntregas.asp` · API: `GET /api/control-entregas` · Web: `/control-entregas` · Script: 005 · Permiso: `controlEntregas.ver` (perfiles 0, 3 y 4)

## 1. Mapeo ASP → sistema nuevo

| Original | Nuevo | Se conserva | Cambia |
|---|---|---|---|
| `lstControlEntregas.asp` + `spu_SEL_ControlesEntregas` | `GET /api/control-entregas` + listado | SP sin cambios; filtros producto, mes, año y correlativos ("desde" solo = un número) | Orden (período, producto, correlativo) y paginación en la API |
| Enlace a `frmControlEntregas.asp` | — | — | No se migra: el usuario confirmó que la pantalla es solo listado |
| Ícono PDF (`DOCUMENTOS BANCO\<cliente>.pdf`) | Columna PDF con enlace a `<tipo>E<correlativo>-<año>.pdf` en la carpeta del cliente, solo si existe | — | Nombre y carpeta de `lstPDFEntrega.asp` (el del ASP buscaba `<cliente>.pdf`); descarga con [archivos.md](archivos.md) |

## 2. Decisiones y excepciones

- **El SP ya no lee la tabla `ControlEntregas`:** agrupa `Maestro` y devuelve `MaestroID = 0` y el nombre del cliente donde el ASP esperaba el PDF; por eso el enlace del ASP abría un formulario vacío. Se migra como listado.
- **Entregas sin fecha** se muestran como "Sin fecha de entrega".
- **Volumen:** ~4.700 filas y ~1,4 s para un cliente en la copia local; un `_v2` paginado queda como opción si crece.

## 3. Estado y deuda técnica

- **Probado:** pruebas de API y web; listado contra la BD local (solo lectura).
- **Falta validar:** revisión del usuario; el nombre del PDF con un archivo real (duda abierta en `MIGRACION.md`).
- **Pendiente:** probar la descarga con un archivo real cuando `api-file` v2 esté publicado.
