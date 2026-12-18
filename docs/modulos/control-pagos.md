# Control de pagos

ASP: `lstControlPagos.asp`, `lstControlPagosExcel.asp` · API: `/api/control-pagos` · Web: `/control-pagos` ·
Scripts: 017 (`fnControlPagoFiltro_v2`), 018 (`spListadoControlPago_v2`), 019 (`spGrabaReembolso_v2`), 020 (`spGrabaCobros_v2`), 021 (EXECUTE) ·
Permisos: `controlPagos.ver` (0, 1, 3, 4), `controlPagos.editar` (0, 1, 3)

## 1. Mapeo ASP → sistema nuevo

| Original | Nuevo | Se conserva | Cambia |
|---|---|---|---|
| `spListadoControlPago` (~175 columnas de todas las filas, ~22 s con 72.676 filas) | `GET /api/control-pagos` con `spListadoControlPago_v2` | Filtros; columnas y títulos por producto ("Todos" usa los de Transferencia); totales de reembolso y servicios con la regla del ASP | Paginado en SQL (~0,3 s); orden PPU + MaestroID |
| `lstControlPagosExcel.asp` (`.xls` de texto llamado siempre "Mera Tenencia.xls", encabezados desalineados) | `GET /api/control-pagos/excel/{reembolso,cobros}` | Contenido por producto | `.xlsx` por bloques de 5.000; encabezados alineados |
| `spGrabaReembolso`, `spGrabaCobros` | `POST /reembolso`, `POST /cobro` con los `_v2` | Reemplaza el dato anterior de cada registro | Mismo filtro que el listado (017), transacción, una fila por registro, vacíos como `NULL`; diálogo con la cantidad de registros afectados |
| `spDigitacion` | `useRegistroDigitacion('controlPagos')` | "Control Pagos" | — |

## 2. Decisiones y excepciones

- **Asignaciones con `_v2` corregidos** (2026-12-15, usuario): los originales borraban con un filtro y reinsertaban con otro (podían perder datos), podían duplicar filas y guardaban `01/01/1900`.
- **Filtro 017 vs ASP:** límites desde/hasta independientes; "hasta" incluye el día completo; con un límite de fecha, los registros sin fecha quedan fuera (el original los trataba como "hoy").
- **Perfil 4 solo consulta y Excel** (usuario), aunque el ASP no lo limitaba.
- **Alzamiento:** el título "Fecha Ingreso RNVM" muestra `FechaRecepcionBanco`, igual que el ASP (usuario).
- **Datos heredados:** 45 `MaestroID` con dos filas del mismo tipo en `ControlPago`; se dejan (la vista toma el mayor valor; al reasignar quedan en una fila).
- **Columna PDF** con enlace al PDF de la entrega en la carpeta del cliente (`TE12-2024.pdf`; Reingreso MT usa `RE`), **solo si el archivo existe**: el ASP enlazaba el nombre sin comprobarlo. Descarga con [archivos.md](archivos.md); el Excel no cambia.

## 3. Estado y deuda técnica

- **Probado:** pruebas de API y web; mediciones de solo lectura.
- **Falta validar:** 017 a 021 ya aplicados en la BD local (verificado 2026-12-18); falta que el usuario pruebe las asignaciones. En la BD local el último reembolso es de 2020-08 y el último cobro de 2019-08.
- **Pendiente:** probar la descarga con un archivo real cuando `api-file` v2 esté publicado.
