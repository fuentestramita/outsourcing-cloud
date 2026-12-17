# Reporte de Entregas

ASP: `lstReporteEntrega.asp` · API: `GET /api/reporte-entregas` · Web: `/reporte-entregas` · Scripts: 029 (`spListaEntregas_v2`), 030 (EXECUTE) · Permiso: `reporteEntregas.ver` (perfiles 0, 1, 3 y 4) · Digitación: "Reporte de Entregas"

> Estado: 🟨 hecho; 029 y 030 aplicados y probados en lectura (2026-12-15). Pendiente la revisión del usuario. Alcance decidido por el usuario (2026-12-15): solo el listado; sin "Generar Word" ni "Imprimir", y sin Entrega Valija.

## 1. Mapeo ASP → sistema nuevo

| Original | Nuevo | Se conserva | Cambia |
|---|---|---|---|
| `spListaEntregas` (arma la consulta con texto y `exec(@sql)`; dos columnas sin nombre) | `spListaEntregas_v2` | Mismo filtro: producto, año de proceso (`AnoCorrelativo` o el año de digitación; "Todos" = -1), N° de entrega, fecha de entrega y "Fecha Recepcion Banco" (que filtra por `FechaCargaBanco`); mismo orden (correlativo, año, PPU) | Sin SQL dinámico; columnas con nombre; paginado en SQL con `Total`; fechas comparadas por rango del día (mismo resultado que comparar el texto `dd/mm/aaaa`) |
| Página completa sin paginar | Página a página (25, 50 o 100), con "Mostrando X–Y de N" | Columnas y títulos del ASP: `#`, `Correlativo/Ano`, `PPU` (con dígito), `Fecha Recepcion`, `Fecha Entrega` (solo Primera Inscripción), `Nro.Factura`, `Nro.Operacion` | El `#` sigue la numeración de la lista completa, no la de la página |
| Validación en JavaScript (`alert`) | Mensaje bajo el campo y 400 en la API | Exige N° de entrega, fecha de entrega o fecha de recepción para buscar | — |
| Filtros | Fieldset "Filtros" | Productos Primera Inscripción, Transferencia y Reingreso (los que ofrece el ASP); años del actual a 2008 y "Todos" | Filtros en la URL |
| `spDigitacion` | `useRegistroDigitacion('reporteEntregas')` | Texto "Reporte de Entregas" | — |

**Fuera de alcance:**
- "Generar Word" (`vwLEntregaWord`, `vwLEntregaTRWord`, `vwLEntregaRIWord`) e "Imprimir" (`vwLEntregaTR`): quedan para la fase de Word (decisión del usuario, 2026-12-15).
- **Reporte de Entrega Valija** (`lstReporteEntregaValija.asp`): llama a `spListaEntregaValija`, que no existe en la BD local; no se migra (decisión del usuario). Se retoma si aparece en producción.
- La ruta del PDF de entrega que el ASP calculaba por fila (`TE<correlativo>-<año>.pdf`) no se mostraba; no se migra.

## 2. Decisiones y excepciones

- **"Fecha Recepcion Banco" filtra por la fecha de carga del banco** y la columna "Fecha Recepcion" muestra la fecha de recepción en banco, igual que el ASP. La ayuda del campo lo indica.
- **Títulos sin tildes** ("Correlativo/Ano", "Fecha Recepcion", "Nro.Operacion") porque así están en el ASP (regla de títulos exactos). Las etiquetas de los filtros sí llevan tildes.
- **`@TieneListado`** del SP original no se usaba; el `_v2` no lo recibe.
- **Se mantiene "Todos" en el año:** a diferencia de Histórico de carga, aquí se mantiene "Todos" porque la búsqueda siempre lleva N° de entrega o una fecha.

## 3. Estado y deuda técnica

- **Probado:** pruebas de la API con BD falsa (sesión, cliente activo, perfiles, mapeo de filtros al SP, "Todos" = -1, correlativo vacío cuando es 0, numeración, validaciones) y de la web (no busca sin filtro, filtros en la URL, columnas por producto). Lint, typecheck y build en verde.
- **Prueba de humo de solo lectura** (BD local, cliente 2, 2026-12-15): por N° de entrega en los tres productos, con año y con "Todos", 0,01–0,07 s; por fecha de entrega 0,46 s; por fecha de recepción con día mayor que 12, sin error, 0,01 s. Paginación correcta: 50 filas en dos páginas de 25, numeradas 1–25 y 26–50, sin repetir registros. PPU con dígito en todas las filas. Reingreso sin registros en la copia local.
- **Falta validar:** comparar con el ASP (el usuario de la API no tiene permiso sobre el SP original para compararlo desde aquí).
- **Pendiente:** Word e Imprimir (fase de Word); Entrega Valija si el SP existe en producción.
