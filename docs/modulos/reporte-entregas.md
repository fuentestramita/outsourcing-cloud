# Reporte de Entregas

ASP: `lstReporteEntrega.asp`, `vwLEntregaWord.asp`, `vwLEntregaTRWord.asp`, `vwListadoEntregaRIWord.asp`, `vwLEntregaTR.asp` · API: `GET /api/reporte-entregas`, `GET /api/reporte-entregas/:producto/:ano/:nroEntrega` (hoja) y `…/word` (.docx) · Web: `/reporte-entregas`, `/reporte-entregas/imprimir/:producto/:ano/:nroEntrega` · Scripts: 029 (`spListaEntregas_v2`), 030 y 052 (EXECUTE) · Permiso: `reporteEntregas.ver` (perfiles 0, 1, 3 y 4) · Digitación: "Reporte de Entregas"

> Estado: 🟨 hecho; 029 y 030 aplicados y probados en lectura (2026-12-15). "Generar Word" e "Imprimir" agregados el 2026-12-18 (052 aplicado y probado en lectura). Pendiente la revisión del usuario. Sin Entrega Valija (decisión del usuario, 2026-12-15).

## 1. Mapeo ASP → sistema nuevo

| Original | Nuevo | Se conserva | Cambia |
|---|---|---|---|
| `spListaEntregas` (arma la consulta con texto y `exec(@sql)`; dos columnas sin nombre) | `spListaEntregas_v2` | Mismo filtro: producto, año de proceso (`AnoCorrelativo` o el año de digitación; "Todos" = -1), N° de entrega, fecha de entrega y "Fecha Recepcion Banco" (que filtra por `FechaCargaBanco`); mismo orden (correlativo, año, PPU) | Sin SQL dinámico; columnas con nombre; paginado en SQL con `Total`; fechas comparadas por rango del día (mismo resultado que comparar el texto `dd/mm/aaaa`) |
| Página completa sin paginar | Página a página (25, 50 o 100), con "Mostrando X–Y de N" | Columnas y títulos del ASP: `#`, `Correlativo/Ano`, `PPU` (con dígito), `Fecha Recepcion`, `Fecha Entrega` (solo Primera Inscripción), `Nro.Factura`, `Nro.Operacion` | El `#` sigue la numeración de la lista completa, no la de la página |
| Validación en JavaScript (`alert`) | Mensaje bajo el campo y 400 en la API | Exige N° de entrega, fecha de entrega o fecha de recepción para buscar | — |
| Filtros | Fieldset "Filtros" | Productos Primera Inscripción, Transferencia y Reingreso (los que ofrece el ASP); años del actual a 2008 y "Todos" | Filtros en la URL |
| "Generar Word": `spGetListadoEntregaWord`, `spGetListadoEntregaTRWord` y `spGetListadoEntregaRIWord`; HTML con cabecera de Word (`.doc`) | Los mismos SP, sin cambios; `.docx` real generado en la API (`docx`) | Columnas, títulos, decimales, filas por página (20, 20 y 35) con filas en blanco numeradas, "Total Página" y "Total Final", Observaciones solo en la página 1, "Recibe" y leyenda. Nombre `entrega_<N°>_<cliente>_<año>` | Extensión `.docx`; el cliente en el nombre va sin tildes ni símbolos; hoja carta con cada página del ASP en una página |
| "Imprimir" (`vwLEntregaTR.asp`, Transferencia para todos los productos) | Página de impresión del producto elegido, fuera del layout | Transferencia con 10 filas por página | Primera Inscripción y Reingreso usan su propia hoja (20 y 35 filas) |
| `spDigitacion` | `useRegistroDigitacion('reporteEntregas')` | Texto "Reporte de Entregas" | — |

**Fuera de alcance:**
- **Reporte de Entrega Valija** (`lstReporteEntregaValija.asp`): llama a `spListaEntregaValija`, que no existe en la BD local; no se migra (decisión del usuario). Se retoma si aparece en producción.
- La ruta del PDF de entrega que el ASP calculaba por fila (`TE<correlativo>-<año>.pdf`) no se mostraba; no se migra.

## 2. Decisiones y excepciones

- **"Fecha Recepcion Banco" filtra por la fecha de carga del banco** y la columna "Fecha Recepcion" muestra la fecha de recepción en banco, igual que el ASP. La ayuda del campo lo indica.
- **Títulos sin tildes** ("Correlativo/Ano", "Fecha Recepcion", "Nro.Operacion") porque así están en el ASP (regla de títulos exactos). Las etiquetas de los filtros sí llevan tildes.
- **`@TieneListado`** del SP original no se usaba; el `_v2` no lo recibe.
- **Se mantiene "Todos" en el año:** a diferencia de Histórico de carga, aquí se mantiene "Todos" porque la búsqueda siempre lleva N° de entrega o una fecha.
- **Word e Imprimir comparten la hoja:** la API la arma una vez (`reporte-entregas.hoja.ts`: columnas, filas y totales ya formateados); el Word y la página de impresión solo la dibujan.
- **Necesitan N° de entrega y un año** (no "Todos"): la hoja es de una entrega. El ASP abría la página y mostraba "No hay datos para listar"; aquí se avisa antes. Los botones aparecen solo con resultados, como en el ASP, y usan los filtros ya buscados.
- **Reingreso:** el ASP enlazaba `vwLEntregaRIWord.asp`, que no existe. La página existe con otro nombre (`vwListadoEntregaRIWord.asp`) y se migró con su diseño. Esa página no mostraba las Observaciones de la entrega por un error en el nombre de la variable; aquí se muestran.
- **Diferencias con el ASP:** el N° lleva el año de la entrega buscada (el ASP ponía siempre el año actual, por ejemplo "315-2026" para una entrega de 2025). La fecha sigue siendo la del día en que se emite. Se omite la última columna vacía.
- **No se usa `spListadoEntrega_v2`** (hoja de Entregas): aquí "FECHA" es la de ingreso al RNVM, no la de recepción del banco, y la hoja de Transferencia junta Transferencia y Transferencia Banco, que comparten correlativo.
- **Dígito verificador:** solo en Transferencia, como el ASP.

## 3. Estado y deuda técnica

- **Probado:** pruebas de la API con BD falsa (sesión, cliente activo, perfiles, mapeo de filtros al SP, "Todos" = -1, correlativo vacío cuando es 0, numeración, validaciones) y de la web (no busca sin filtro, filtros en la URL, columnas por producto). Lint, typecheck y build en verde.
- **Prueba de humo de solo lectura** (BD local, cliente 2, 2026-12-15): por N° de entrega en los tres productos, con año y con "Todos", 0,01–0,07 s; por fecha de entrega 0,46 s; por fecha de recepción con día mayor que 12, sin error, 0,01 s. Paginación correcta: 50 filas en dos páginas de 25, numeradas 1–25 y 26–50, sin repetir registros. PPU con dígito en todas las filas. Reingreso sin registros en la copia local.
- **Falta validar:** comparar con el ASP (el usuario de la API no tiene permiso sobre el SP original para compararlo desde aquí).
- **Word e Imprimir (2026-12-18):** pruebas de la API y de la web; lectura en la BD local de dos entregas reales de Primera Inscripción (50 y 45 filas) y dos de Transferencia (105 y 98). Los tres diseños se abrieron en Word con datos ficticios: cada hoja cabe en una página. **Reingreso no se probó con datos reales** (la copia local no tiene).
- **Pendiente:** comparar el Word y la impresión con el ASP; Entrega Valija si el SP existe en producción.
