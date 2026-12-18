# Archivos (descarga de PDF)

ASP: `FileExists("\\fsrv01\PDFs\<cliente>\<nombre>.pdf")` en cada página y enlaces `./PDFS/<cliente>/<nombre>.pdf` sin sesión · API: `POST /api/archivos/abrir` y `GET /api/<modulo>/…/archivos` · Servicio de archivos: `api-file` v2 (C#, fuera del repositorio) · Web: `CampoPdf`, `CeldaPdf`, `EnlacePdf` · Permisos: los de cada pantalla (`<modulo>.ver`)

## 1. Cómo funciona

1. La pantalla pide los PDF de un registro (formularios: `GET /api/<modulo>/:ppu/archivos`; listados: en la misma respuesta de la página). La API comprueba sesión, permiso y que el registro sea del cliente activo, y arma los nombres posibles **igual que el ASP** (por ejemplo `R<ppu>.pdf` y luego `<ppu>.pdf`).
2. La API pregunta a `api-file` en **una sola llamada por página** cuáles existen (`POST v2/existen`, con clave de servicio). Solo los que existen llevan enlace, como el ASP.
3. Por cada PDF que existe, la pantalla recibe su nombre y una **referencia opaca** (`ref`): un token firmado por la API con la carpeta, el nombre, el usuario, el cliente y el permiso. El navegador nunca envía nombres de archivo.
4. Al hacer clic, el web abre al instante una pestaña en blanco (así el navegador no la bloquea) y envía `POST /api/archivos/abrir {ref}`. La API comprueba que la referencia sea del usuario de la sesión, del cliente activo y que el perfil tenga el permiso, y pide a `api-file` un **token de descarga** (`POST v2/enlace`, con clave de servicio) de 60 s (`FILE_URL_TTL_SECONDS`). Responde `{ url, token }` con `Cache-Control: no-store`.
5. El web envía en esa pestaña un formulario oculto `POST v2/pdf` con el campo `t` (el token). **Nada del archivo va en una URL**: no queda en el historial, en los registros de los servidores ni en la barra de direcciones.
6. `api-file` descifra y comprueba el token con **su propio reloj** y envía el PDF **en streaming** desde el disco, sin base64.

| Original | Nuevo | Se conserva | Cambia |
|---|---|---|---|
| `FileExists` por fila | `POST v2/existen` por página (hasta 500 nombres) | El enlace solo aparece si el archivo existe; los nombres alternativos de cada pantalla | Una llamada por página |
| `./PDFS/<cliente>/<nombre>.pdf` (carpeta publicada en IIS, sin sesión) | `POST /api/archivos/abrir` → token de `api-file` → `POST v2/pdf` | Se abre en otra ventana | Exige sesión, permiso y cliente; el token es opaco y vence en segundos; sin parámetros en la URL |
| `getDocto`, `getConsultaComercial` (base64 en JSON) | `POST v2/pdf` (binario en streaming) | — | No se usan; siguen para la Extranet |

## 2. Decisiones y excepciones

- **Servicio de archivos: se extiende el `api-file` existente en C#** (decisión del usuario, 2026-12-17), editándolo en su carpeta `D:\ARCHIVOS\PROYECTOS\TRAMITA\api-file` (no tiene Git). Antes se dejó un respaldo: `api-file-respaldo-2026-12-17.zip` en la misma carpeta. Archivos nuevos: `Controllers\ArchivoV2Controller.cs`, `Archivos\ConfigArchivosV2.cs`, `Archivos\TokenDescarga.cs` (antes `FirmaUrl.cs`) y `Archivos\RutaSegura.cs` (registrados en `api-file.csproj`); `Web.config` suma `ArchivosV2.Raiz` (`D:\PDFS`). Los endpoints antiguos no cambian.
- **Descarga directa desde `api-file`** (decisión del usuario, 2026-12-17): el archivo no pasa por la API de la nube. Requiere publicar `api-file` por HTTPS.
- **`api-file` genera el token y lo valida con su reloj** (decisión del usuario, 2026-12-17): el reloj del servidor de `api-file` estaba unos 45 min adelantado y las URL firmadas por la API vencían antes de usarse (403). Ahora el vencimiento lo fija y lo comprueba el mismo servidor, así que la hora de los demás no importa.
- **Descarga por POST, sin parámetros a la vista** (decisión del usuario, 2026-12-17): reemplaza `GET pdf?c=&n=&e=&s=`, que mostraba carpeta, nombre, vencimiento y firma. El GET se eliminó (responde 405). El enlace del web es un botón (`EnlacePdf`), no un `<a href>`. Si el navegador bloquea la pestaña, se avisa con un mensaje.
- **El enlace solo aparece si el archivo existe** (decisión del usuario, 2026-12-17), probando los nombres alternativos del ASP.
- **Secretos:** `api-file` los lee de las variables de entorno `FILES_SERVICE_KEY` y `FILES_URL_SECRET` (o de `appSettings` `ArchivosV2.ClaveServicio` y `ArchivosV2.SecretoFirma`), de al menos 32 caracteres. Sin ellos, los endpoints v2 responden 503. La API Node solo conoce la clave de servicio (`FILE_API_KEY`); **el secreto de los tokens nunca sale de `api-file`**.
- **Token** (`TokenDescarga.cs`): base64url de `versión (2) | IV (16) | AES-256-CBC("{vence}\n{carpeta}\n{nombre}") | HMAC-SHA256 (32)` del resto. Las dos claves se derivan del secreto con HMAC (`tramita-token-cifrado` y `tramita-token-firma`); la firma se compara en tiempo constante antes de descifrar. Vigencia de 10 a 300 s. Cifrado: quien vea el token no sabe qué archivo abre.
- **Nombres:** una sola carpeta, solo `.pdf`, sin `..`, separadores ni espacios al inicio o al final, y la ruta final siempre dentro de la raíz. Se valida en la API y otra vez en `api-file`. Un nombre inválido se trata como inexistente.
- **Sin servicio de archivos:** la pantalla se muestra igual, sin enlaces, y queda un aviso en el log.
- **Carpeta del cliente:** el nombre del cliente activo (`Clientes.Cliente`), el mismo valor que el ASP guardaba en `Session("NombreCliente")`.

## 3. Estado y deuda técnica

- **Probado:**
  - Pruebas de la API: cliente (`existen` y `enlace`) y flujo completo en Reingreso (enlace, `POST abrir` con token y `no-store`, archivo borrado, `api-file` caído, otro usuario, otro cliente, referencia alterada, sin sesión, GET rechazado).
  - Prueba del web de `abrirArchivo` (pestaña, formulario POST con `t`, cierre de la pestaña si la API rechaza, ventana bloqueada).
  - Token por POST contra `api-file` en IIS Express (2026-12-17): `enlace` con clave da el token; `POST pdf` da 200 `application/pdf`; token alterado 403; `GET pdf` 405; clave mala 401; archivo inexistente 404.
  - Contra `api-file` compilado y en IIS Express con `D:\PDFS` local: sin clave da 401; solo existen los archivos reales; las rutas que salen de la carpeta se rechazan; la descarga da 200 `application/pdf`; una firma alterada, vencida o demasiado larga da 403; un archivo inexistente da 404; los endpoints antiguos siguen respondiendo.
  - De punta a punta, de la API Node a `api-file`, con la clave de `.env` (con la versión de URL firmada; la de token se probó por partes).
- **Pantallas con descarga:** los seis formularios de producto (Reingreso, Alzamiento, Reingreso Mera Tenencia, Mera Tenencia con su tabla del contrato, Transferencia y Primera Inscripción). Cada uno tiene `GET …/archivos`, la consulta `useArchivos` y `CampoPdf`. Solo con el registro guardado: con los datos traídos de otro producto (por ejemplo un Alzamiento sin guardar, que se llena con la Transferencia) no hay enlace.
- **Listados con descarga (2026-12-17):** Liquidaciones y Facturas (`DOCUMENTOS BANCO`), Control de entregas, Control de pagos, Documentos (listado y formulario) y Productos (todas las vistas, también Despacho Correo). La respuesta de cada página trae los enlaces (`enlacePdf`, o `enlaces` por columna en Productos) con **una sola** llamada a `api-file`; el web los muestra con `CeldaPdf`: un **icono PDF rojo**, centrado, que abre el archivo si existe, y la celda **vacía** si no; la columna mide lo que su título (`columnaPdf`). El nombre del archivo va en el texto accesible y en el `title` del icono (decisión del usuario, 2026-12-17; antes se mostraba el nombre). Control de pagos enlazaba sin comprobar: ahora solo si existe. Propuestas y Contratos siguen solo con el nombre (el ASP no los enlaza).
- **PDF Entrega** ([pdf-entrega.md](pdf-entrega.md)): búsqueda de un PDF de entrega por producto, número y año, con la misma función de nombre que Control de entregas.
- **Genera DVD** ([genera-dvd.md](genera-dvd.md), 2026-12-18): ZIP de los PDF de un listado con `POST v2/enlace-zip` (clave de servicio, hasta 5.000 nombres) y `POST v2/zip` (campo `t`, ZIP en streaming sin compresión), en `TokenLote.cs` y `FlujoConPosicion.cs`. Probado en IIS Express local; falta publicarlo en producción. Respaldo previo: `api-file-respaldo-2026-12-18.zip`.
- **Publicación:** `api-file` republicado con el token por POST y probado por el usuario en producción desde la app nueva (2026-12-17). En `api/.env` sobra `FILE_URL_SECRET`. Antes: api-file v2 publicado por HTTPS y funcionando en producción (2026-12-17, usuario), leyendo el recurso compartido `\\192.168.0.50\PDFs`. Falta:
  - Probar de punta a punta desde la API Node con un archivo real, cuando la API tenga su entorno de pruebas o producción.
  - Retirar `consulta_datos` y `getDataMaestro` de la API pública (riesgos en `MIGRACION.md`).
- **Desarrollo local:** `api-file` se compila con `dotnet msbuild api-file.csproj -p:VSToolsPath=` (no hay Visual Studio) y se ejecuta con IIS Express en el puerto 5180. La copia local de `D:\PDFS` solo tiene cuatro PDF de Banco Santander, sin registros que coincidan en la BD local.
