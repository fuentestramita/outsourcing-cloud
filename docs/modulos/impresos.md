# Formularios impresos (Solicitudes, TGR23, Solicitudes de Alzamiento y de Mera Tenencia)

ASP: `printSolicitud.asp` (botón "Impr.Solicitud" de `frmPrimeraInscripcion.asp`), `printSolicitudTransfer.asp`, `printTGR23.asp` y `printAlzamientoTransferencia.asp` (botones "Imprimir Solicitud", "Imprimir TGR23" e "Impr.Sol.Alzamiento" de `frmTransferencia.asp`), `printAlzamiento.asp` ("Imprimir Solicitud" de `frmAlzamiento.asp`) y `printSolicitudMeraTenencia.asp` ("Imprimir Solicitud" de `frmMeraTenencia.asp` y `frmReingresoMeraTenencia.asp`) · API: `GET /api/impresos/:documento/:maestroId`, `GET /api/impresos/fondos/:nombre` · Web: `/impresos/:documento/:maestroId` (fuera del layout) · Scripts: `db/scripts/049_impresos.sql`, `050_impresos_alzamiento_mera_tenencia.sql` · Permisos: los del formulario que imprime (`primeraInscripcion.ver`, `transferencia.ver`, `alzamiento.ver`, `meraTenencia.ver` o `reingresoMeraTenencia.ver`)

## 1. Mapeo ASP → sistema nuevo

| Original (página, acción o SP) | Nuevo (endpoint, pantalla o SP) | Se conserva | Cambia |
|---|---|---|---|
| Botones de impresión (con el registro guardado), ventana aparte | `BotonesImpresos` en las barras de botones del formulario, antes de los certificados | Textos de los botones | — |
| `spGetDatosSolicitudImprimir(MaestroID)` por posición, con `UnidadCarga` repetida | `spDatosSolicitudImprimir_v2(ClienteID, MaestroID)` (049) | Mismas columnas y joins | Filtra por cliente; la unidad de peso con su nombre (`UnidadPeso`) |
| `spGetDatosSolicitudTransferImprimir(MaestroID)`, `spTraeDatosTransferencia` (TGR23), `spTraeDatosAlzamientoTransferencia` + `spTraeDatosVehiculo(PPU)` (Alzamiento) | `spDatosImpresoTransferencia_v2(ClienteID, MaestroID)` (049): el registro de Transferencia (`'T'`) del cliente | Los datos que imprime cada página | Un SP para los tres; filtra por cliente; el vehículo del Alzamiento sale del mismo registro y no de una búsqueda por PPU sin cliente |
| Textos con `position:absolute` sobre la imagen del formulario | `ImprimirFormularioPage` con las posiciones de `formatos.ts` | Las mismas posiciones en píxeles, letras (Verdana 12 px; TGR23 Arial 11 px negrita; Alzamiento Verdana 16 px negrita), la marca de la marca a 18 caracteres, el RUT espaciado por casilla, los montos con punto de miles, la "X" de precio en pesos, "27.540" (Solicitud de Transferencia) y "4.300.-" (Alzamiento) fijos | Todo el texto en mayúsculas también en el TGR23 y en el Alzamiento (el ASP dejaba algunos campos como venían) |
| Observaciones en un `textarea` y botón "imprimir" | Mismo `textarea` (solo pantalla; al imprimir sale el texto) y botón "Imprimir" en una barra que no se imprime | Se escriben antes de imprimir; no se guardan | — |
| TGR23: notarios fijos en el código (dos, con RUT, dirección y teléfono) elegidos con una lista que recargaba la página | `notarios` de `impresos.json` en la carpeta privada `IMPRESOS_DIR`, lista "Notario" en la barra | Queda elegido el notario del registro si es uno de la lista; si no, ninguno, como el ASP | Se cambia sin recargar; los datos fuera del código |
| TGR23: fecha "12 / mes siguiente / año" e impuesto 1,5 % del mayor entre precio de venta y avalúo fiscal | Igual, en la API (`fechaPagoTgr23`, `tgr23`) | Mismos espacios y cálculo | El mes es el de Chile, no el del servidor |
| `printAlzamiento.asp`: `spTraeDatosAlzamiento` + `spTraeDatosVehiculo(PPU)` (sin cliente); vendedor = `Session("NombreCliente")` y `("RutCliente")`; abierto siempre con `alzamiento=1`, que oculta el bloque de documentos | `spDatosImpresoAlzamiento_v2(ClienteID, MaestroID)` (050): el Alzamiento (`'A'`) del cliente y el vehículo de su Transferencia; vendedor con `spGetDatosCliente`; formato `alzamiento` de `formatos.ts` | Mismas posiciones y fondo que la Solicitud de Alzamiento de Transferencia, vendedor a la izquierda 280, sin bloque de documentos (ni la "Naturaleza" calculada, que nunca se imprimía) | El vehículo sale de la Transferencia del mismo cliente |
| `printSolicitudMeraTenencia.asp`: `spGetDatosMeraTenenciaImprimir(MaestroID)` (sin cliente), hoja propia con tablas | `spDatosImpresoMeraTenencia_v2(ClienteID, MaestroID)` (050) y `SolicitudMeraTenencia.tsx` | Título, secciones, etiquetas y orden; Arial 12 px con los valores subrayados; observaciones del registro editables antes de imprimir y la última escrita se ofrece de nuevo (el ASP usaba una cookie; aquí el almacenamiento del navegador); botones Imprimir y Salir | Maquetado con CSS (listas de definición) en vez de tablas; fecha de la escritura `dd/mm/aaaa` |
| Datos del solicitante en `common/constantes.asp` | `solicitante` (y para Mera Tenencia comuna, correo, "Dº Inscripción" y "Total") de `impresos.json` en `IMPRESOS_DIR` | Mismos datos | Fuera del código y del repositorio |
| Fondos públicos `images/solicitud.jpg`, `solicitudTransfer.jpg`, `alzamiento.jpg` | `api/assets/impresos/` (formularios oficiales en blanco, sin datos personales), servidos con sesión por `GET /api/impresos/fondos/:nombre` | Mismas imágenes y tamaño (794 px de ancho) | Lista cerrada de nombres |

**Fuera de alcance:** el fondo `tgr23.jpg` (el atributo está mal escrito, `ackground`, y el archivo no existe: el TGR23 se imprime sobre el formulario preimpreso), la "Naturaleza" del Alzamiento (la variable nunca se asigna en el ASP) y los campos comentados del ASP.

## 2. Decisiones y excepciones

- **Fondos con sesión** (decisión del usuario, 2026-12-18, junto con las firmas de los certificados).
- **Datos personales fuera del repositorio** (regla de CLAUDE.md §10.1): solicitante y notarios en `IMPRESOS_DIR/impresos.json` (en Azure, un recurso compartido privado). Ejemplo ficticio en `api/impresos.ejemplo/`. Sin carpeta configurada, los impresos responden 503.
- **Montos fijos "27.540" y "4.300.-"**: se imprimen tal como en el ASP. Siguen vigentes (decisión del usuario, 2026-12-18).
- **Notarios del TGR23**: se migran los dos del ASP; siguen en uso (usuario, 2026-12-18).
- **Solo lectura:** ningún impreso escribe en la BD (no hay correlativo, a diferencia de los certificados).

## 3. Estado y deuda técnica

- **Probado (2026-12-18, segunda parte):** script 050 aplicado en la BD local; API 2 pruebas más (Alzamiento con el cliente como vendedor; Mera Tenencia con montos y solicitante del archivo privado) y web 2 más (posiciones del Alzamiento; hoja de Mera Tenencia y observación recordada); prueba de humo de solo lectura de los seis impresos.
- **Probado:** API (8 pruebas: Solicitud con unidades y montos, TGR23 con impuesto sobre el mayor valor y notario del registro, Alzamiento con repertorio, oficina y año, 404 de otro cliente, 403 sin permiso, 503 sin carpeta, fondos solo de la lista y con sesión, formato de montos y fecha del TGR23); web (4 pruebas: posiciones y observaciones, notario del TGR23, sin datos, RUT por casilla). Script 049 aplicado en la BD local y prueba de humo de solo lectura de los cuatro impresos (2026-12-18).
- **Falta validar:** el usuario, imprimiendo cada formulario sobre el papel real y comparándolo con el ASP (márgenes de impresión del navegador).
- **Pendiente:** definir el recurso privado de Azure al desplegar.
