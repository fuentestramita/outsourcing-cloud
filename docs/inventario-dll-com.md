# Inventario de componentes COM, DLL y dependencias de Windows

> Revisión del 2026-12-14 sobre la carpeta `outsourcing` (solo lectura): carpetas `DLL/` y
> `common/com/`, y todas las llamadas `CreateObject` de los `.asp` (sin contar las de ADO para la BD).
> Los componentes COM y el Office de servidor solo corren en Windows: en la nube **se reemplazan, no se migran**.

## 1. Carpeta `DLL/`

| Archivo | Qué es | Dónde se usa | Reemplazo en Node |
|---|---|---|---|
| `webPDFReader.dll` (7 KB, 2010) | Ensamblado .NET 2.0 propio, registrado como COM con `RegAsm` (`register.txt`). Clase `webPDFReader.PDFReader` con `ExtractText(ruta)` y `ExtractTextFromPDFBytes(bytes)`; extrae el texto de un PDF usando iTextSharp. | Solo `pdfReader.asp`, que lee un archivo fijo `P:\prueba.pdf` y lo imprime. **Parece una prueba**: ninguna página enlaza a `pdfReader.asp`. | Si hace falta: `pdfjs-dist` o `unpdf` para extraer texto. Si no se usa, no se migra. |
| `itextsharp.dll` (3,4 MB, 2010) | Librería .NET para PDF. Dependencia de `webPDFReader.dll`. | Indirecto (vía `webPDFReader`). | No se migra. Para generar PDF: `pdfkit` o `pdf-lib` (CLAUDE.md §5.12). |
| `register.txt` | Comando `RegAsm ... /unregister` del ensamblado anterior. | — | — |

## 2. Carpeta `common/com/` (no estaba en el inventario previo)

| Archivo | Qué es | Uso en el código |
|---|---|---|
| `AspUpload.dll`, `aspupload.exe`, `Persits Asp Upload v3.0 Cr-Pau30 Aspupload.zip`, `cr-pau30.exe`, `CORE.NFO`, `FILE_ID.DIZ`, `releases.cr`, `winzheng.txt` | Componente **Persits AspUpload 3.0** (`Persits.Upload`) acompañado de un **crack** (`cr-pau30.exe`) y archivos de un grupo de warez. | `Persits.Upload` lo usan `upload.asp`, `uploadCAV.asp` y `CargaPDF.asp`. |
| `AspEmail.exe`, `AspEmail.zip`, `licencia.reg` | Instalador de **Persits AspEmail** y un `.reg` con una clave de licencia (no se copia aquí). | Ninguna página usa `Persits.MailSender`. El correo se envía con `CDO.Message` (ver §3). |
| `E-Recovery.for.Outlook-Express.v1.0.1.5-QUARTEX.rar` | Software crackeado **sin relación** con el sistema. | Ninguno. |

**Riesgo legal y de seguridad.** Hay software sin licencia y ejecutables de origen desconocido
(`cr-pau30.exe`, `.rar` de warez) dentro de la carpeta publicada por IIS. Recomendación, **a decidir por
el usuario**: no ejecutarlos; confirmar si AspUpload tiene licencia; sacar esta carpeta del sitio web
publicado; y analizar el servidor con un antivirus. Nada de esto se copia al proyecto nuevo.

## 3. Objetos creados con `CreateObject` en las páginas

| Componente (ProgID) | Para qué se usa | Páginas | Reemplazo en Node (y en la nube) |
|---|---|---|---|
| `Persits.Upload` (AspUpload) | Recibir archivos subidos y guardarlos en disco. | `upload.asp` (Excel de cargas; según un campo del formulario redirige a 9 páginas `carga*`), `uploadCAV.asp` (Excel de CAV), `CargaPDF.asp` (PDF). | `multer` en memoria con límite de tamaño y lista blanca de tipos MIME (§5.11) → almacenamiento de objetos privado. |
| Controlador ODBC `Microsoft Excel Driver (*.xls)` y `Microsoft.ACE.OLEDB.12.0` (vía `ADODB.Connection`) | Leer el Excel subido como si fuera una tabla (`SELECT * FROM [Hoja1$]`). | `cargabanco.asp`, `cargabancoAlzamiento.asp`, `cargabancoPrettAvaluo.asp`, `cargabancoPrimera.asp`, `cargabancoReingreso.asp`, `cargaBancoTransferencia.asp`, `cargaBancoTransferenciaBanco.asp`, `cargaDespachoCorreo.asp`, `CargaDocumentos.asp`, `cargaPRETRANSFERENCIA.asp`, `uploadCAV.asp`, `exportaexcel.asp` (ruta fija `D:\IIS\...`). | `exceljs` (xlsx) y, si siguen llegando `.xls` antiguos, `xlsx` (SheetJS). Validar columnas con zod fila por fila. |
| `Excel.Application` (Office instalado en el servidor) | Abrir el libro solo para saber el nombre de la primera hoja. | `cargaPRETRANSFERENCIA.asp`. Además toma `Request("FileName")` para armar la ruta del archivo (**recorrido de rutas**). | Innecesario: `exceljs` da el nombre de las hojas. |
| `Microsoft.Office.Interop.Excel.Application` | Escribir un Excel de etiquetas sobre una plantilla en `C:\Website\...`. | `EtiquetasExcel2.asp` (marcado como duplicado; lo llama `lstProductos.asp`). | `exceljs`. Confirmar si se usa esta versión o `EtiquetasExcel.asp`. |
| `Scripting.FileSystemObject` | (a) Ver si existe el PDF de un trámite en el recurso compartido `\\fsrv01\PDFs\<NombreCliente>\<prefijo><PPU o nº>.pdf` (prefijos vistos: `T`, `A`, `M`, `P`, `D`). (b) Copiar PDF entre carpetas del recurso (`reparte.asp`, `lstGrabaPDFs.asp`). (c) Escribir "Excel" (HTML o texto con extensión `.xls`) en `CargaBanco/`, `AvaluoFiscal/`, `temporal/` y `DVD/` y dar un enlace público para descargarlo. | 33 páginas: todos los `frm*` de trámites, `lstProductos.asp` (≈30 usos), `lstGeneraDVD.asp`, las `carga*`, `vwDocumentos*.asp`, `vwChileExpress.asp`, `lstAvaluoFiscal.asp`, `ExportaLimbo.asp`, `ArchivoRegistro.asp`, `reparte.asp`, `lstGrabaPDFs.asp`, `ListaParaExportarPDF.asp`, `ExisteConPDF.asp`, entre otras (lista completa en [mapa-paginas-sp.md](mapa-paginas-sp.md), columna "Otros accesos"). | Almacenamiento de objetos privado (§4.1): existencia con `HEAD` del objeto, copia con la operación de copia del proveedor, descargas con URL firmada o por la API. Las exportaciones se generan en memoria/stream y no se guardan en carpetas públicas. Hay que **migrar el contenido de `\\fsrv01\PDFs`** y conservar la convención de nombres (o guardarla en BD). |
| `MSGraph.Chart` (Microsoft Graph, Office) | Gráficos en informes de caja. | `lstAjusteCaja.asp`, `lstFlujoCaja.asp`, `lstFlujoCajaExcel.asp`. | Gráfico en el navegador (librería de gráficos de React) con los datos que entregue la API; si se exporta, `exceljs`. |
| `MSXML2.ServerXMLHTTP.3.0` | Función `GetTextFromUrl` (GET a una URL). | `CertificadosMasivos.asp` y su copia. La función está definida pero **no se llama**. | `fetch` nativo de Node si llegara a hacer falta. |
| `CDO.Message` / `CDO.Configuration` | Enviar por SMTP (Office 365) el Excel de CAV solicitados. | `uploadCAV.asp`. El `.Send` está **comentado**: hoy no envía nada. La página contiene **usuario y clave SMTP en el código** (rotar la clave). | `nodemailer` o el servicio de correo del proveedor de nube; credenciales en el gestor de secretos. Confirmar si el envío debe existir. |
| `ADODB.Stream` | Escribir binario en la librería `fpdf` para ASP. | `common/fpdf.asp`, que solo usa `pdf.asp` (parece prueba). | `pdfkit` / `pdf-lib`. |

Respuestas como Word o Excel **sin componente** (HTML con otra cabecera):
`common/header.asp` envía `application/msword` a toda página cuyo nombre contenga "Word" (`vw*Word.asp`),
y `lstArchivoPrettExcel`, `lstControlPagosExcel`, `lstFlujoCaja*`, `lstProductosExcel`, `EtiquetasExcel`
responden `application/vnd.ms-excel`. Se reemplazan por `docx` y `exceljs` (§5.12).

## 4. Rutas y recursos fijos de Windows que hay que resolver

| Recurso | Dónde aparece | Qué hacer |
|---|---|---|
| `\\fsrv01\PDFs\...` (recurso de red con los PDF de los trámites, por cliente) | `frm*`, `lstProductos.asp`, `reparte.asp`, `lstGrabaPDFs.asp`, etc. | Medir volumen y migrar a almacenamiento de objetos. Decidir cómo convive con el ASP mientras ambos existan. |
| Carpetas del sitio `CargaBanco/`, `AvaluoFiscal/`, `temporal/`, `DVD/<producto>/<año>/<mes>/` | `carga*`, `lstAvaluoFiscal`, `vwChileExpress`, `vwDocumentosExcel`, `lstGeneraDVD` | Hoy son descargables por URL directa sin sesión. En la API: generación bajo demanda, sin disco local. |
| `C:\Website\outsourcing\...`, `D:\IIS\outsourcing\...`, `P:\prueba.pdf` | `EtiquetasExcel2.asp`, `exportaexcel.asp`, `pdfReader.asp` | Rutas fijas de pruebas o de otro servidor; confirmar si esas páginas siguen en uso. |

## 5. Otros secretos y datos sensibles vistos durante la revisión

- `uploadCAV.asp`: usuario y clave de la cuenta SMTP en texto plano → **rotar**.
- `common/constantes.asp`: nombre, RUN, domicilio y teléfono de una persona (el "solicitante" de los
  trámites) y el monto de derechos de inscripción. En el sistema nuevo deben ir en BD o configuración,
  no en el código.
- La clave de BD de `common/general.asp` ya estaba identificada (tarea pendiente de rotación).

## 6. Resumen de reemplazos

| Necesidad | Hoy | En Node |
|---|---|---|
| Subir archivos | AspUpload (con crack) | `multer` + almacenamiento de objetos |
| Leer Excel | ODBC/ACE OLEDB + Excel en el servidor | `exceljs` (+ `xlsx` para `.xls` antiguos) |
| Generar Excel | HTML con cabecera Excel, Office Interop | `exceljs` con streaming |
| Generar Word | HTML con cabecera Word | `docx` |
| Generar PDF | fpdf ASP (prueba) | `pdfkit` / `pdf-lib` |
| Leer texto de PDF | webPDFReader + iTextSharp (prueba) | `pdfjs-dist` / `unpdf` si se necesita |
| Archivos y PDF de trámites | FileSystemObject + `\\fsrv01\PDFs` | Almacenamiento de objetos privado |
| Gráficos | MSGraph.Chart | Gráficos en React |
| Correo | CDO (envío comentado) | `nodemailer` / servicio de correo |
