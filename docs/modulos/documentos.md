# Documentos

ASP: `vwDocumentos.asp`, `vwDocumentosExcel.asp`, `frmDocumento.asp` · API: `/api/documentos` · Web: `/documentos`, `/documentos/nuevo`, `/documentos/:id` ·
Scripts: 014 (`spSelectDocumentos_v2`), 015 (`spAsignaCodigoDespachoCorreo_v2`), 016 (EXECUTE) · Permisos: `documentos.ver/editar/eliminar` (perfiles 0, 1 y 3)

## 1. Mapeo ASP → sistema nuevo

| Original | Nuevo | Se conserva | Cambia |
|---|---|---|---|
| `vwDocumentos.asp` (`spSelectDocumentos`, `spSelectTotalDocumento`) | `GET /api/documentos` con `spSelectDocumentos_v2` | Filtros N° operación, RUT, recepción, solo entregas efectuadas; todos los clientes | Paginado en SQL (conteo ~50 ms, página ~10 ms frente a ~2 s); fechas desde/hasta independientes |
| `vwDocumentosExcel.asp` (`.xls` de texto en `temporal`, sin sesión) | `GET /api/documentos/excel` | Encabezados del ASP; códigos como texto | `.xlsx` leído en bloques de 5.000 por ID (~355.000 filas con memoria acotada) |
| Asignar código ChileExpress (`spAsignaCodigoDespachoCorreo`, `UPDATE` concatenado) | `POST /api/documentos/asignar-chileexpress` con `_v2` | Quita la marca "Excel ChilExpress" de **toda** la tabla, como el ASP | Parametrizado y en una transacción (el original era inyectable) |
| `frmDocumento.asp` (`spDatosMaestroDocumento`, `spInsertDocumento`, `spDeleteMaestroDocumento`, `spDatosCargaDespacho`, `sp_selectObservacionesCorreo`, `spTraeUltimaDireccionCliente`) | `GET/POST/PUT/DELETE /api/documentos/:id`, `/buscar`, `/direccion`, `/observaciones` | Campos, orden y grupos; completar contacto con la carga de despacho; "Traer dirección del RUT" | Documento nuevo con el cliente activo; fechas vacías como `NULL` (el ASP guardaba `01/01/1900`) |

**Fuera de alcance:** funcionamiento real de los bloques "DESPACHO 1 a 4" (son despachos de vehículos; se migran con Primera inscripción).

## 2. Decisiones y excepciones

- **Sin filtro de cliente**, incluidas las ~322.000 filas sin cliente, N° de operación ni RUT (2026-12-15, usuario). Son despachos de vehículos grabados por `spInsertDespacho`.
- **"DESPACHO 1 a 4"** se muestran vacíos y de solo lectura (usuario).
- **`spInsertDocumento`** genera el código de despacho correo solo al modificar: se mantiene (usuario); el código aparece al volver a guardar.
- **PDF:** `<código>.pdf` y `D<clave>.pdf` en la carpeta del **cliente activo** (como el ASP, aunque el listado muestra todos los clientes), con enlace solo si el archivo existe. Listado: `enlaceDespachoCorreo` y `enlaceChileExpress` en cada fila; formulario: `GET /api/documentos/:id/archivos` y `CampoPdf` ([archivos.md](archivos.md)).
- **Sin digitación:** el ASP no llama a `spDigitacion` aquí.

## 3. Estado y deuda técnica

- **Probado:** pruebas de API y web; mediciones de solo lectura en la BD local.
- **Falta validar:** 014 a 016 ya aplicados en la BD local (verificado 2026-12-18); falta la revisión del usuario (escrituras: guardar, eliminar, asignar ChileExpress).
- **Pendiente:** probar la descarga con un archivo real; la búsqueda de dirección por RUT usa ahora `spTraeUltimaDireccionCliente_v2` (`db/scripts/055`, 2026-12-18): mismos datos que el original en 51 RUT de la BD local, y 121 ms de promedio en vez de 585.
