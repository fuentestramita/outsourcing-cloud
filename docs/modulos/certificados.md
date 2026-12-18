# Certificados (Leasing, Copec y TAG)

ASP: `CertificadoLeasing.asp`, `CertificadoLeasingCopec.asp`, `CertificadoTAG.asp` (botones "Cert.L.", "Cert.Copec" y "Aut.TAG" de `frmPrimeraInscripcion.asp`; "Cert.L." y "Cert.Copec" de `frmTransferencia.asp`) · API: `POST /api/certificados/:producto/:tipo`, `GET /api/certificados/imagenes/:nombre` · Web: `/certificados/:producto/:tipo/:maestroId` (fuera del layout) · Scripts: `db/scripts/048_certificados.sql` · Permisos: los del formulario que imprime (`primeraInscripcion.ver`, `transferencia.ver`)

## 1. Mapeo ASP → sistema nuevo

| Original (página, acción o SP) | Nuevo (endpoint, pantalla o SP) | Se conserva | Cambia |
|---|---|---|---|
| Botones "Cert.L.", "Cert.Copec", "Aut.TAG" (solo con el registro guardado), ventana aparte | `BotonesCertificados` en las dos barras de botones del formulario; `window.open` de la hoja | Textos de los botones; Aut.TAG solo en Primera Inscripción | — |
| `spDatosPrimeraInscripcionCertificados` por posición (vencimiento en columna sin nombre) | `spDatosCertificado_v2` (048): solo las columnas que usan los certificados, con nombre | El filtro activo del original: cliente y `MaestroID`, de cualquier producto | Columnas con nombre; vencimiento `dd/mm/aaaa` |
| `spGetCorrelativo(ClienteID, 'P', año)` al abrir cada certificado | Igual, en `POST` (sin cambios en el SP) | Suma 1 al correlativo cada vez que se abre (decisión del usuario, 2026-12-18) | No suma si el registro no existe |
| `Session("NombreCliente")`, `Session("RutCliente")` | `spGetDatosCliente` del cliente activo | Mismo dato | — |
| HTML con `window.print()` al cargar | `ImprimirCertificadoPage`: hoja de 794 px, Arial 12 px, diálogo de impresión cuando cargan las imágenes | Textos, títulos ("CERTIFICADO OBTENCIÓN DE TAG" en Leasing, "CERTIFICADO" en Copec y TAG), tabla del vehículo, Copec sin "Patente" si no hay PPU, PPU con dígito, fechas "dd de mes de aaaa", "**** SIN FECHA *****" | Maquetado con CSS en vez de tablas |
| Encabezado por cliente en el código (1: "Corpbanca Leasing"; 4 y 5: logos) y firmas por cliente (2: dos firmas con nombre y cargo; 3: una imagen) | `plantillas.json` e `imagenes/` en la carpeta privada `CERTIFICADOS_DIR` | Mismos encabezados, firmas, nombres y cargos | Fuera del código y del repositorio |
| Cuerpo del certificado TAG fijo en el código (dos funcionarios con RUT y datos personales) | `parrafosTag` de la plantilla, con marcas `{tipoVehiculo}`, `{ppu}`, `{razonSocialCliente}`… que llena la API | Mismo texto, también la línea con un RUT suelto que el ASP imprimía al inicio (el valor está solo en la plantilla privada) | Se puede tener uno por cliente |
| `certificadosmasivos.asp` (botón "Certificados Masivos" de Productos): `spListadoProducto` con los filtros de la lista, desde el registro 1 y 120 filas (la variable de la página nunca se asignaba), y por cada registro Leasing y Copec en HTML, con `window.print()` | `GET /api/certificados/masivos` (filtros de Productos, permiso `productos.ver`) y `CertificadosMasivosPage` (`/certificados/masivos?…`), botón en Productos | Primeros 120 registros del filtro, Leasing y Copec de cada uno, una hoja por certificado, impresión al cargar; **no** suma correlativo (el ASP tampoco) | Usa las mismas plantillas (encabezado y firmas por tipo) que el certificado individual; los registros que ya no existen se omiten |
| Imágenes públicas en `./images/` | `GET /api/certificados/imagenes/:nombre` con sesión | — | Solo las imágenes que nombra la plantilla del cliente activo |

**Fuera de alcance:** el fondo `santaderCertificado.jpg` (en el ASP el atributo está mal escrito, `ackground`, y nunca se mostró), los encabezados y firmas comentados (`banco_santander_Leasing.jpg`, `banco_chile_Leasing.jpg`, firmas `_old`) y el pie de Santander comentado.

## 2. Decisiones y excepciones

- **Datos personales fuera del repositorio** (decisión del usuario, 2026-12-18): firmas, nombres, RUT y cargos de funcionarios de los bancos van en la carpeta privada `CERTIFICADOS_DIR` (local en desarrollo; en Azure, un recurso compartido privado montado en el contenedor). El repositorio solo tiene el ejemplo con datos ficticios `api/certificados.ejemplo/`. Sin carpeta configurada, los certificados responden 503.
- **Imágenes con sesión** (decisión del usuario, 2026-12-18): un usuario solo carga las imágenes de la plantilla de su cliente activo; el nombre se valida (sin rutas) antes de leer.
- **Correlativo** (decisión del usuario, 2026-12-18): se mantiene la suma de `spGetCorrelativo` al abrir, aunque el número no se muestra (en el ASP solo aparece en un comentario HTML). Por eso la hoja se pide con `POST`, una vez por ventana.
- **Los tres certificados siguen vigentes** (usuario, 2026-12-18).
- **Datos heredados:** el certificado TAG dice "BANCO SANTANDER-CHILE" para todos los clientes, como el ASP; si otro banco lo necesita, se le agrega su `parrafosTag` en la plantilla, sin cambiar código.
- **Certificados Masivos:** se mantiene el límite de 120 registros (primera página del filtro) del ASP. Las firmas salen de la plantilla de cada tipo; si el ASP masivo tenía alguna diferencia menor de texto en las firmas frente al individual, se usa la del individual.
- **Dependencias delicadas:** `spGetCorrelativo` y la tabla `Correlativos` (solo la usan estos certificados).

## 3. Estado y deuda técnica

- **Probado:** API (9 pruebas: datos y firmas, párrafos TAG llenos, sin vencimiento, Transferencia sin TAG, registro de otro cliente sin sumar correlativo, 403 perfil 4, 400, imágenes solo del cliente y sin rutas, 503 sin carpeta); web (5 pruebas de la hoja y botones en Primera Inscripción y Transferencia). Prueba de humo de solo lectura (2026-12-18) con la carpeta privada armada desde el ASP: 5 clientes, 4 párrafos TAG sin marcas pendientes, imagen de otro cliente rechazada. Certificados Masivos (2026-12-18): 2 pruebas de API (Leasing y Copec por registro sin correlativo, 403 sin `productos.ver`), 2 de web (hojas e impresión, filtro sin registros) y prueba de humo de solo lectura (cliente 2, 120 registros, 240 certificados en ~1 s).
- **Falta validar:** el usuario, imprimiendo los tres certificados de un registro real y comparándolos con el ASP (márgenes y posición de las firmas).
- **Pendiente:** definir el recurso privado de Azure al desplegar.
