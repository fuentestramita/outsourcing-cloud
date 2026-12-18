# Genera DVD

ASP: `lstGeneraDVD.asp` · API: `/api/genera-dvd` · Web: `/genera-dvd` · Servicio de archivos: `api-file` v2 (`enlace-zip`, `zip`) · Scripts: `db/scripts/051_permisos_api_genera_dvd.sql` · Permisos: `generaDvd.generar`

## 1. Mapeo ASP → sistema nuevo

| Original (página, acción o SP) | Nuevo (endpoint, pantalla o SP) | Se conserva | Cambia |
|---|---|---|---|
| Filtro Producto, Mes, Año proceso, Correlativo Entrega desde/hasta y Nro. Operación | `fieldset` Filtros de la pantalla | Mismos productos y orden; meses 01 a 12; años del siguiente hasta 2008 y "Todos" | Sin "Todos Los Productos" (ver §2); validación bajo cada campo |
| `spListaArchivosDVD` armado con texto concatenado | El mismo SP con parámetros tipados (`genera-dvd.repository.ts`) | Filtros vacíos como `-1`, igual que el ASP | Nada concatenado; sin correlativo final se usa el inicial (ver §2) |
| Excel `<Producto>_<mes>_<año>.xls` (HTML con tabuladores) en `./DVD/<producto>/<año>/<mes>/` | `GET /api/genera-dvd/excel` → `.xlsx` en streaming, con el mismo nombre (`Todos` en vez de `-1`) | Títulos de cada producto como el ASP, en su orden | Cada dato va bajo su título (ver §2). Se descarga en el navegador; nada se escribe en el disco del servidor |
| Copia de `\\fsrv01\PDFs\<cliente>\<producto><PPU>.pdf` a la carpeta del DVD y "Se copiaron N" | `POST /api/genera-dvd/zip` → token de `api-file`; el navegador lo envía por POST (`v2/zip`) en una pestaña nueva y recibe el ZIP `PDF_<Producto>_<mes>_<año>.zip` | Mismos nombres de PDF y carpeta del cliente activo; solo los que existen | El ZIP lo arma `api-file` en streaming, sin pasar por la API de la nube; la pantalla dice cuántos PDF van de cuántos registros |
| `spDigitacion` "Genera DVD" y `marcaHorario.asp` | `useRegistroDigitacion('generaDvd')` | Mismo texto de `Formulario` | — |
| Botón "Salir" | Menú principal | — | No hace falta un botón propio |

**Fuera de alcance:** grabar el DVD; la carpeta `DVD` del servidor deja de usarse.

## 2. Decisiones y excepciones

- **`api-file` arma el ZIP** (decisión del usuario, 2026-12-18), siguiendo la decisión del 2026-12-17 de que los archivos no pasan por la API de la nube. El Excel se descarga aparte desde la API.
  - `POST v2/enlace-zip` (con clave de servicio): carpeta, nombres (hasta 5.000) y nombre del ZIP. Responde un token de 60 s.
  - `POST v2/zip` (campo `t`): ZIP sin compresión, porque los PDF ya vienen comprimidos. Se escribe a la respuesta archivo por archivo y omite los que se borraron después de emitir el token.
  - El token (`TokenLote.cs`) usa el mismo esquema que el de un PDF (AES-256-CBC + HMAC-SHA256, claves derivadas del secreto de `api-file`), con otra versión (3) para que no se acepten uno por otro. La lista va comprimida: 1.600 nombres ocupan unos 4,7 KB.
  - `FlujoConPosicion.cs` existe porque `ZipArchive` de .NET Framework pide `Position` aunque el flujo no se pueda recorrer.
- **La API solo pide el token de los PDF que existen** (consulta `v2/existen` en lotes de 500) y los cuenta para el mensaje. Si superan 5.000, pide acotar con los correlativos.
- **"Todos Los Productos" se quita** (decisión del usuario, 2026-12-18). El ASP mandaba un tipo vacío y el SP filtra `TipoSolicitudID = ''`, así que nunca devolvió filas.
- **Correlativo final vacío = solo el inicial.** El ASP tomaba una variable sin definir (`txtLstAnoCorrelativoInicio`), mandaba `-1` y el SP buscaba "entre N y -1", sin resultados. Un final sin inicial, o menor que el inicial, se rechaza bajo el campo.
- **Nro. Operación solo con dígitos (hasta 15):** el parámetro del SP es `numeric`, y con letras el ASP fallaba.
- **Cada dato del Excel bajo su título** (decisión del usuario, 2026-12-18). En cuatro productos el ASP escribía más o menos valores que títulos y las columnas quedaban corridas. Se conservan los títulos y su orden, y se corrige el dato:
  - **Primera Inscripción:** se agregan los datos que faltaban de "Oficina", "Fecha Factura" y "Puertas", y "Lugar Factura" vuelve a su lugar. El peso bruto, que el ASP escribía sin título, va en una columna "PBV" (el título que usa el listado de Productos).
  - **Reingreso:** se agrega el dato de "N°Solicitud Reingreso".
  - **Alzamiento:** "Fecha Ingreso RNVM" y "Fecha Recepcion Banco" estaban intercambiadas; "Observaciones" muestra el comentario, que faltaba.
  - **Reingreso MT:** se agregan los títulos "Nombre/Razón Soc.Mero Tenedor" y "Nro Entrega Formulario y TXT" (los de Mera Tenencia) para dos datos que el ASP escribía sin título.
  - **Transferencia** y **Mera Tenencia** ya calzaban.
  - Vale solo para este Excel: los demás listados siguen la regla de CLAUDE.md §10.1.
- **Otra corrección al Excel:** "CAV. 15 Dias" de Reingreso muestra la fecha de cada fila (el ASP repetía la de la primera), igual que en Productos.
- **Columnas repetidas del SP:** `spListaArchivosDVD` repite `Comentario`, `NroOperacion`, `TieneInscripcionOriginal` y el notario con otros alias (`Comentario2`, `TieneInscripcionOriginal2`, `Autori`). El ASP leía esas copias por posición, y aquí se leen las mismas.
- **Perfiles:** `home.asp` la muestra en PROCESOS a los perfiles 0, 1 y 3, igual que Genera Archivo TXT y ChileExpress.
- **Dependencias delicadas:** `spListaArchivosDVD` se usa sin cambios (lo comparte el ASP). Los endpoints nuevos de `api-file` viven en su carpeta, fuera del repositorio. Antes de editarla se dejó el respaldo `api-file-respaldo-2026-12-18.zip`.

## 3. Estado y deuda técnica

- **Probado:**
  - Pruebas de la API: Excel con títulos y formato del ASP; cada dato bajo su título en los cuatro productos corregidos; ZIP solo con los PDF que existen, sin repetir; sin PDF; listado vacío (404); filtros inválidos; perfil 4; sin cliente. También el cliente de `enlace-zip`.
  - Pruebas del web: registro de digitación, Excel con filtros, ZIP por POST en pestaña nueva, pestaña cerrada sin PDF, error bajo el campo y años del combo.
  - `api-file` en IIS Express local: ZIP válido (`unzip -t`), archivo inexistente omitido, token alterado da 403.
  - BD local en solo lectura: Primera Inscripción, Transferencia, Mera Tenencia y Alzamiento leen y formatean todas sus filas (hasta 1.946 en un mes con "Todos" los años, unos 2 s); Reingreso y Reingreso MT dieron 0 filas en el mes probado, así que su Excel solo está probado con datos ficticios. El flujo completo (BD, `existen` en lotes, `enlace-zip`) funciona; en local da 0 PDF porque la copia local de `D:\PDFS` no tiene archivos de esos registros.
- **Falta validar:** revisión del usuario en la UI; publicar el `api-file` nuevo en producción (hay que recompilarlo y copiar `api-file.dll`) y probar un ZIP real; revisar el Excel de Reingreso y Reingreso MT con datos reales.
- **Pendiente o temporal:** —
