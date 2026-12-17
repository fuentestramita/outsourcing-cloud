# Entregas (menú ENTREGAS)

ASP: `vwListadoEntrega.asp`, `vwListadoEntregaTR.asp`, `vwListadoEntregaTRBco.asp`, `vwListadoEntregaRI.asp` y `desmarcaTieneListado.asp` · API: `GET /api/entregas/:producto`, `POST /api/entregas/:producto`, `GET /api/entregas/:producto/:ano/:correlativo` (`producto`: `primera-inscripcion`, `transferencia`, `transferencia-banco`, `reingreso`) · Web: `/entregas/<producto>` (menú ENTREGAS) y la hoja `/entregas/<producto>/imprimir/<año>/<correlativo>` (fuera del layout) · Scripts: 047 (`spListadoEntrega_v2`, `spMarcaEntrega_v2` y EXECUTE); usa `spGetUltimoCorrelativo_v2` (039) · Permisos: `entregas.ver`, `entregas.entregar` (perfiles 0, 1 y 3) · Digitación: sí, "Entrega Primera Inscripción", "Entrega Transferencias", "Entrega Transferencias Banco" y "Entrega Reingresos" (textos del ASP)

> Estado: 🟨 hecho; Claude aplicó el 047 en la BD local y lo probó en lectura (2026-12-17). La copia local no tiene filas pendientes de entrega en ningún producto. **Pendiente la revisión del usuario** (marcar escribe en la BD).

## 1. Mapeo ASP → sistema nuevo

| Original | Nuevo | Se conserva | Cambia |
|---|---|---|---|
| Cuatro páginas casi iguales | Un bloque con configuración por producto (`web/src/features/entregas/config.ts`, `api/src/modules/entregas/entregas.config.ts`) | Títulos de columnas, formatos y totales de cada página; código de hoja TRM-RG 21 (TRM-RG 27 en Reingreso); 20 filas por hoja (35 en Reingreso) | — |
| Listado: `spGetListadoEntrega`, `spGetListadoEntregaTR`, `spGetListadoEntregaTRBco`, `spGetListadoEntregaRI` | `spListadoEntrega_v2`: una consulta con todas las columnas con nombre | Filas pendientes del cliente activo por PPU; Transferencia Banco lista las de tipo `B` | **Reingreso lista con `TieneListadoR`**, la marca que enciende el formulario de Reingreso; el ASP leía `TieneListadoRI` y nunca mostraba lo digitado (decisión del usuario) |
| Columnas | Tabla con las columnas del ASP y la casilla "Imprimir" (todas marcadas al abrir) | PATENTE con dígito verificador (sin él en Reingreso), TAG y SOL.DOCS.BANCO como SI/NO, Observaciones de la tabla `Observaciones` (Primera), "Transferencia" o "Transferencia/Alzamiento" (Transferencias) y "Reingreso" | — |
| Correlativo y observaciones (`spGetUltimoCorrelativo` P, T o R) | Campos Correlativo (obligatorio, mayor que el último del año) y Observaciones (hasta 800) | Transferencia Banco toma el último correlativo de Transferencia (`T`), como el ASP (decisión del usuario) | El correlativo se vuelve a validar en el servidor, con bloqueo; el ASP solo lo revisaba en el navegador |
| "Imprimir": `desmarcaTieneListado.asp` (`spDesmarcaListadoPI`, `TR`, `R`) en un iframe y `window.print()` | Diálogo de confirmación → `POST` → la hoja se abre en una ventana aparte | Marca `FechaEntrega`, `CorrelativoEntrega`, `AnoCorrelativo` y `ObservacionEntrega` y apaga la marca de pendiente | `spMarcaEntrega_v2` parametrizado, en una transacción, solo con filas pendientes del cliente y del producto (todas o ninguna). Los originales concatenaban IDs y observaciones (inyección SQL), no filtraban por cliente y `spDesmarcaListadoR` siempre fallaba por una comilla sin cerrar. Observaciones vacías como NULL |
| Hoja impresa (la misma página con los controles ocultos) | Página de impresión que lee la entrega de la BD por correlativo y año | Encabezado, correlativo `0046-2026`, cliente y fecha, filas de relleno hasta completar la hoja, "Total Página" y "Total Final" con la suma destacada, Observaciones, "Página", "Recibe" y la leyenda de aceptación | La fecha impresa es la de la entrega; la ventana se puede recargar o reimprimir mientras esté abierta |
| "Salir" y `marcaHorario.asp` | Menú y registro de digitación común | — | — |

## 2. Decisiones y excepciones

- **Confirmar antes de marcar** (decisión del usuario): el ASP marcaba e imprimía de inmediato. Reimprimir una entrega ya hecha queda para Reporte de Entregas ("Imprimir" y "Generar Word", fase de Word).
- **Total de servicio TAG** (Primera Inscripción): el ASP no reiniciaba el total de página de esa columna y sí el total final en cada hoja; aquí cada total se calcula sobre sus filas.
- **Producción:** si hay filas con `TieneListadoRI = 1` (de algún proceso que la copia local no muestra), no aparecen en Entrega Reingreso. Revisarlo con datos reales.

## 3. Estado y deuda técnica

- **Probado:** API con BD falsa (perfil 4 → 403, sin cliente → 409, producto desconocido → 400, columnas y observaciones por producto, correlativo de `T` para Transferencia Banco y de `R` para Reingreso, marcar con IDs sin repetir y observaciones recortadas, correlativo no válido → 409 bajo el campo, filas no pendientes → 409, validaciones, leer una entrega y 404). Web: columnas, todas marcadas, validación del correlativo, confirmar, marcar y abrir la hoja, error del servidor bajo el campo y cierre de la ventana, hoja con 20 filas, totales y llamada a imprimir. Lint, typecheck, pruebas y build en verde.
- **Prueba de humo de solo lectura** (BD local, 2026-12-17, usuario de la API): los cuatro listados vacíos (igual que los originales), la entrega 176-2025 de Primera Inscripción del cliente 2 leída con su observación, y `spMarcaEntrega_v2` rechazando un correlativo no válido y filas no pendientes sin escribir.
- **Falta** que el usuario marque una entrega real en cada producto y revise la hoja impresa.
