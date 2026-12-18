# Productos (Listado Maestro)

ASP: `lstProductos.asp`, `lstProductosExcel.asp`, `lstArchivoPrettExcel.asp`, `EtiquetasExcel.asp` · API: `/api/productos` · Web: `/productos` ·
Scripts: 023–028 · Permisos: `productos.ver/editar/eliminar` (perfiles 0, 1 y 3, como el ASP) · Digitación: "Maestro"

> Estado: 🟨 hecho; scripts 023 a 028 aplicados y probados en lectura (2026-12-15). Pendiente la revisión del usuario (eliminar, asignar y comparación con el ASP). Alcance decidido por el usuario (2026-12-15): todo menos Certificados Masivos.

## 1. Mapeo ASP → sistema nuevo

| Original | Nuevo | Se conserva | Cambia |
|---|---|---|---|
| Conteo `spCantidadListadoProducto` + página `spListadoProductoNew` (~205 columnas, `@Inicio/@Cantidad`, texto concatenado en `odbc.asp`) | `GET /api/productos` con `fnProductoFiltro_v2` + `spListadoProducto_v2` | Los mismos filtros y su semántica; numeración por PPU y MaestroID; orden de la página por correlativo de entrega, año y PPU; 120 filas por página | Una llamada con `Total`; columnas con nombre (solo las que usan pantalla y exportaciones); parametrizado |
| Despacho Correo (`spListadoDespachoCorreo` con todas las filas; el ASP pagina en memoria) | `spListadoDespachoCorreo_v2`: ejecuta el original y devuelve la página con nombres y `Total` | Mismo SP de datos (incluye `MaestroDocumentos`) | Columnas sin nombre del original pasan a tener nombre |
| Columnas por producto (8 diseños; "Todos" usa Transferencia) | Definiciones en la API; la web pinta las columnas que recibe | Títulos exactos del ASP, por producto | — |
| Eliminar marcados (`spDeleteRecords`, `DELETE ... IN (` + texto + `)`) | `POST /api/productos/eliminar` con `spDeleteProducto_v2` | Confirmación y mensaje "Se eliminaron N registros" | Parametrizado, solo registros del cliente activo, en una transacción (el original era inyectable y sin filtro de cliente) |
| Asignar automáticamente (`spAsignaDatosPrimeraCUENTA` + `spAsignaDatosPrimera`) | `POST /api/productos/asignar` con `spAsignaProducto_v2` | Los mismos campos y reglas (solo se cambia lo marcado o escrito; Observaciones, Comentario y Origen solo si están vacíos; "-- Mantener --" en Año Filtro) y el aviso con la cantidad de registros | Mismo filtro que el listado; transacción; SLA solo si se escribe |
| `lstProductosExcel.asp` (`.xls` de texto) | `GET /api/productos/excel` | Encabezados y columnas del ASP por producto | `.xlsx` por bloques |
| `lstArchivoPrettExcel.asp` (visible solo con Origen) | `GET /api/productos/excel-prett` | Columnas del archivo; RUT del cliente (`spGetDatosCliente`) cuando no hay propietario anterior | `.xlsx` |
| `EtiquetasExcel.asp` (`spGetLabelExcel`) | `GET /api/productos/etiquetas` | Columnas y mayúsculas; PPU con dígito; usa el producto, el correlativo de entrega inicial y el año | `.xlsx`; exige un solo año de proceso (el SP recibe uno) |
| Lista de estados (`spListaEstados`) | `GET /api/productos/estados` | — | — |
| Filtros (`multiselect` de jQuery en Año proceso y Estado RNVM) | Fieldset "Filtros" con `CampoMultiple` (nuevo en `shared/ui/form`) | Los mismos filtros, etiquetas y valores por defecto (año actual, todos los estados) | Filtros en la URL; "hasta" sin "desde" se rechaza (el ASP lo ignoraba); "hasta" vacío toma el "desde", como el ASP |

**Fuera de alcance:**
- Certificados Masivos: botón "Certificados Masivos" junto a Etiquetas; ver [certificados.md](certificados.md).
- "Cargar PDF" de la asignación en Mera Tenencia: no se migra; ya no se suben PDF desde los formularios (decisión del usuario, 2026-12-18).
- Ramas que el ASP no ofrece: "Transferencia a Banco" (opción comentada) y la rama `L` (Prett-Avalúo) de `spListadoProductoNew`.
- Filtro "Fecha Recepción Padrón": está comentado en el ASP.

## 2. Decisiones y excepciones

- **Asignar con `_v2` corregido** (usuario): en el original el conteo y el `UPDATE` no usaban el mismo filtro que el listado (sin TAG, Solicita Despacho, RUT, EC, F88, N° documento ni SLA) y `SLA = @SLA` borraba el SLA de todos los registros si se dejaba vacío.
- **Eliminar y asignar: perfiles 0, 1 y 3**, como el ASP (usuario).
- **El filtro conserva las reglas del listado original**, aunque sean poco intuitivas, para que asignar afecte exactamente lo que se ve:
  - fechas vacías del registro cuentan como "ayer";
  - los registros sin estado RNVM no aparecen (cruce obligatorio con `Estado`);
  - el año de proceso es `AnoFiltro`, el año de recepción en banco o el de solicitud RNVM, salvo que se filtre por correlativo de entrega, en cuyo caso es `AnoCorrelativo`;
  - el RUT busca en mero tenedor, adquirente o cliente.
- **Despacho Correo** admite un solo año de proceso y un solo estado (el SP original recibe un número; con varios, el ASP fallaba).
- **Errores de programación del ASP que no se replican:**
  - En Primera Inscripción, Mera Tenencia y Reingreso MT, "Nro.Entrega" mostraba el `MaestroID` (constante mal escrita); se muestra el correlativo de entrega.
  - En Reingreso, "CAV. 15 Dias" mostraba la fecha de la primera fila en todas; se muestra la de cada fila.
  - En Alzamiento, cuatro casillas SI/NO tomaban la primera fila; se toma la de cada fila.
- **Se mantiene como el ASP:** en Alzamiento, "Fecha Ingreso RNVM" muestra la fecha de recepción en banco y viceversa; en el Excel, "AÑO FILTRO" muestra `AnoCorrelativo` (regla de títulos y datos iguales al ASP).
- **"Solo con Alerta"** solo filtra en Despacho Correo: en `spListadoProductoNEW` el filtro está comentado, así que en los demás productos no tiene efecto (igual que el ASP).
- **"Sin Estado"** no se ofrece en los filtros ni en la asignación: con el cruce obligatorio con `Estado` el listado nunca muestra registros sin estado, y la asignación solo cambia el estado a uno elegido.
- **Asignar exige al menos un dato** marcado o escrito (el ASP permitía enviar el formulario vacío). Si se marca Folio u Oficina con el texto vacío, se borra el dato, como el ASP.
- **Títulos:** "N°" donde la página del ASP mostraba "Nó" (usaba `&oacute;` en vez del signo de grado). Única excepción a la regla de títulos exactos.
- **Excel:** textos en mayúsculas y sin saltos de línea, como el ASP. En Despacho Correo, las tres columnas de placa y entrega de padrón salen vacías: el ASP las leía de posiciones que en ese SP contienen otros datos.
- **Etiquetas:** el ASP tomaba el año del primer valor del filtro; aquí se exige un solo año.
- **Despacho Correo y el formato de fecha:** el SP original une con `UNION` fechas y textos `dd/mm/aaaa`, y SQL Server los convierte con el formato de la sesión. El ASP se conecta en español (`dmy`) y el driver de la API en `us_english` (`mdy`), por lo que fallaba con "out-of-range value". `spListadoDespachoCorreo_v2` fija `SET DATEFORMAT dmy`, que rige solo mientras se ejecuta. Se eligió esto y no cambiar el formato de toda la conexión de la API, que alteraría la lectura de fechas en los demás SP.
- **Despacho Correo filtra como el original:** el SP une los registros de Maestro (filtrados por estado, alerta, año y el resto) con los documentos de `MaestroDocumentos`, que solo se filtran por cliente, RUT, PPU, N° de operación y fecha de recepción en banco. Por eso el estado, "Solo con Alerta" y el año casi no cambian el total. Se mantiene igual que el ASP.
- **Excel de Despacho Correo en un solo bloque** (hasta 50.000 filas): cada llamada ejecuta completo el SP original, y leer en bloques de 2.000 lo repetiría unas 20 veces.
- **Columnas PDF:** enlace al archivo (`{PPU}.pdf`, `P{PPU}.pdf`, …, en la carpeta del cliente) solo si existe, como el ASP. La API manda en cada fila `enlaces`, por posición de columna, y hace una sola consulta a `api-file` por página ([archivos.md](archivos.md)).
- **PPU y "Nro.Operación" abren el formulario del producto** (2026-12-18), como el ASP; en Primera Inscripción también "Nro.Factura". Solo si el usuario tiene el permiso `ver` de ese formulario. Primera Inscripción y Mera Tenencia se abren por su ID (también sin PPU) y los demás por PPU; esos, sin PPU, no llevan enlace. Los despachos (`C`) tampoco: en el ASP el enlace llamaba a una función que no existe.
- **Varios registros con la misma PPU:** la Mera Tenencia se abre por su ID, como el ASP (decisión del usuario, 2026-12-18). Los formularios que buscan por PPU abren el primero (en la copia local hay 18 Alzamientos que comparten PPU): el enlace lleva el ID elegido (`registro`) y, si se abrió otro, el formulario muestra un aviso que no se cierra solo.

## 3. Estado y deuda técnica

- **Probado:** pruebas de la API con BD falsa (`productos.test.ts`: permisos, cliente activo, validación, mapeo de filtros al SP, vista Transferencia A BANCO/A CLIENTE, Despacho Correo, eliminar, asignar, Excel, PRETT y etiquetas) y de la web (`ListaProductosPage.test.tsx`: columnas, filtros en la URL, eliminar con confirmación, asignar, permisos). Lint, typecheck y build en verde.
- **Prueba de humo de solo lectura** (BD local, cliente 2, 2026-12-15), a través del servicio real: los 31 estados; listado de todos los productos con año actual y "Todos" en 0,15–0,85 s por página (72.557 registros con todos los productos y años; la página 50, 0,7 s); cada fila con tantas celdas como columnas; Excel completo de Primera Inscripción (10.522 filas) en 9,4 s; etiquetas (411 filas) en 0,04 s. Despacho Correo fallaba por el formato de fecha (ver decisiones); con 025 corregido y la conexión normal de la API: 3,6–7,8 s por página (lo que tarda el SP original, también en la página 100), un rango de recepción con días mayores que 12 sin error, y Excel completo (40.701 filas) en 8,1 s.
- **Falta validar:** comparar con el ASP columnas y Excel por producto; el usuario prueba eliminar y asignar en la UI.
- **Lento:** Despacho Correo tarda 4–8 s por página porque el SP original arma todas las filas (el ASP hacía lo mismo). Si molesta, hacer un `_v2` con su filtro y paginación en SQL.
- **Pendiente o temporal:** probar la descarga con un archivo real; abrir y guardar por ID las Meras Tenencias que comparten PPU.
