# Genera Archivo TXT (envío a Registro)

ASP: `lstArchivoEnviar.asp` y `ArchivoRegistro.asp` · API: `GET /api/archivo-registro[?correlativo=&ano=]`, `POST /api/archivo-registro/vista-previa`, `POST /api/archivo-registro/generar`, `GET /api/archivo-registro/envios/:correlativo?ano=` · Web: `/archivo-registro` (menú PROCESOS) · Scripts: 039 (5 SP `_v2` y su EXECUTE) · Permiso: `archivoRegistro.generar` (perfiles 0, 1 y 3) · Digitación: sí, "Genera Archivo TXT"

> Estado: 🟨 hecho; 039 aplicado por Claude en la BD local y probado en lectura (2026-12-16). Pendiente la revisión del usuario (generar un archivo, que **marca** los trámites). Decisiones del usuario (2026-12-16): vista previa y confirmar, como el ASP; volver a descargar por correlativo.

## 1. Mapeo ASP → sistema nuevo

| Original | Nuevo | Se conserva | Cambia |
|---|---|---|---|
| `lstArchivoEnviar.asp`: botón "buscar" y tabla con casillas "Enviar" | Pantalla que carga la tabla al abrir, sin paginar (es la cola de trabajo: 282 filas como máximo en la copia local) | `spListadoRegistroEnviar` → `_v2`: Mera Tenencia del **cliente activo**, estado RNVM distinto de 4, "Enviar a Registro" marcado, por PPU. Casillas marcadas salvo las ya enviadas, que se destacan. Títulos del ASP (`#`, PPU con dígito, `Rut Propietario Actual`, `T.M.T.`, `C.M.T`, `Rut Mero Tenedor`, `Tipo Documento`, `N. Docto.`, `Nro.Documento`, `Fecha Documento`, `Lugar Docto`, `Autorizante Documento`, `Tribunal`, `Año Causa`) | Se quitan los filtros de fecha de digitación, que el ASP tenía comentados y el SP ignoraba. Las ya enviadas llevan además el chip "Ya enviado" (texto, no solo color) |
| "Correlativo Envio" > último del año, revisado con JavaScript | Campo obligatorio "Nuevo Correlativo" (se renombra para no confundirlo con el filtro "Correlativo Envio") con la ayuda "Debe ser mayor a N"; se valida en la pantalla y **en el servidor**, dentro de la transacción que marca | `spGetUltimoCorrelativo('M')` → `_v2` (mismo cálculo) | Dos usuarios no pueden tomar el mismo número a la vez (bloqueo en el SP) |
| `ArchivoRegistro.asp`: vista previa en un `textarea`, Confirmar | Diálogo "Vista Previa de envio a TXT" con el texto en monoespaciado y Confirmar / Cancelar | Formato de ancho fijo idéntico, con las rarezas de `strSpacePre` y `strSpacePost` (`linea.ts`, probado): un valor largo se corta por la izquierda o no se corta; el autorizante se corta en 24. CRLF al final de cada línea | — |
| Confirmar: `spMarcaEnviar`, `spListadoRegistro`, archivo en `Registro\Registro<Cliente><aaaammdd>.txt`, `spMarcaEnviados` y un enlace al archivo | `spGeneraArchivoRegistro_v2`: marca y devuelve las filas en una transacción; el archivo se descarga en el momento con el mismo nombre | Mismos campos marcados (fecha de entrega, estado 2, correlativo, enviado, año del correlativo) y mismo nombre de archivo, en ANSI (Latin-1) como `FileSystemObject` | Los SP originales concatenaban la lista de IDs (inyección SQL) y marcaban sin filtrar por cliente; el `_v2` va parametrizado y solo marca los trámites del cliente que entran al archivo. No se escribe en disco ni queda un archivo descargable sin sesión |
| Volver a bajar el archivo desde la carpeta `Registro` ese día | Filtros "Correlativo Envio" y "Año" con Buscar (F3) y Limpiar (pedido del usuario, 2026-12-16): la tabla muestra los trámites de ese envío, sin casillas, y el botón superior pasa a "Descargar Archivo". `spListadoRegistroCorrelativo_v2`, solo lectura. Sin correlativo, la tabla vuelve a los trámites por enviar | — | Nuevo (decisión del usuario). Se arma con los datos actuales de la BD: si un trámite se editó después del envío, el archivo sale con el dato nuevo. El nombre lleva la fecha del envío |

## 2. Decisiones y excepciones

- **Sin paginación:** es la cola de trámites marcados para enviar, no un histórico; hay que poder elegirlos todos. Excepción a la regla de listados paginados.
- **Ninguno elegido:** el ASP fallaba con un error SQL; ahora la pantalla avisa y la API responde 400.
- **Correlativo ocupado entre la vista previa y la confirmación:** la API responde 409 con el mensaje del ASP ("El Nro Correlativo debe ser mayor a N").

## 3. Estado y deuda técnica

- **Probado:** formato de línea (rellenos y cortes de `strSpacePre`/`strSpacePost`, 147 caracteres, CRLF, ANSI). API con BD falsa: perfil 4 → 403, sin cliente → 409, listado con los valores del ASP, vista previa sin marcar, IDs sin repetir, generar con cliente y correlativo, correlativo inválido → 409, IDs ajenos → 404, validaciones → 400, listado filtrado por correlativo y año (sin leer los pendientes), volver a descargar con la fecha del envío y 404 si no existe. Web: casillas iniciales, correlativo mayor al último, vista previa y descarga solo al confirmar, error del servidor, filtro por correlativo con descarga sin marcar y Limpiar, digitación. Lint, typecheck y build en verde.
- **Prueba de humo de solo lectura** (BD local, 2026-12-16; sin llamar a generar): clientes 2, 5 y 9 con 282, 7 y 60 trámites; el `_v2` trae los mismos ID y fechas que el original (0,06–0,09 s); la vista previa de todos es idéntica a la que arma `spListadoRegistroPreview`, con líneas de 147 caracteres; volver a descargar un envío existente arma 125 líneas en 0,08 s.
- **Falta** la revisión del usuario: generar un archivo (marca los trámites en la BD donde se pruebe) y compararlo con uno del ASP.
