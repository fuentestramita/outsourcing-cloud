# Carga de banco

ASP: `carga.asp`, `upload.asp` y las cargas `cargabancoPrimera.asp`, `cargaBancoTransferencia.asp`, `cargabanco.asp` (Mera Tenencia), `cargabancoAlzamiento.asp`, `cargabancoReingreso.asp`, `cargaPRETRANSFERENCIA.asp`, `cargaDespachoCorreo.asp` y `CargaDocumentos.asp` · API: `POST /api/carga-banco` (multipart: `producto`, `archivo`, `forzar` opcional) · Web: `/carga-banco` (menú PROCESOS) · Scripts: 040 (EXECUTE de los 10 SP, sin SP nuevos) · Permiso: `cargaBanco.cargar` (perfiles 0, 1 y 3) · Digitación: sí, "Carga Banco"

> Estado: 🟨 hecho; 040 aplicado por Claude en la BD local (2026-12-16). Los parámetros de los 8 SP se compararon con el catálogo (nombres, cantidad y OUTPUT coinciden). **Pendiente la revisión del usuario:** cada carga escribe en la BD, así que se prueba en la UI con archivos reales del banco. Decisiones del usuario (2026-12-16): `.xls` y `.xlsx`; las 8 cargas a la vez; procesar en memoria sin guardar copia; Transferencia lee los 11 parámetros nuevos del SP de las columnas AG–AQ; el histórico de Reingreso se registra como "R".

## 1. Mapeo ASP → sistema nuevo

| Original | Nuevo | Se conserva | Cambia |
|---|---|---|---|
| `carga.asp`: lista "Producto", archivo y "Cargar Datos" | Formulario con Producto (mismas 8 opciones y textos, en el mismo orden) y "Archivo a Cargar"; botón "Cargar Datos (Ctrl+G)" arriba y abajo | Opciones y textos del ASP | "Transferencia Banco" (comentada en el ASP) y PRETT Avalúo (`cargabancoPrettAvaluo.asp`, sin opción en el menú) no se migran |
| `upload.asp`: guarda el archivo en disco y redirige a la carga del producto | La API recibe el archivo con `multer` en memoria (10 MB, un archivo, extensión `.xls`/`.xlsx` y MIME en lista blanca) y comprueba la firma del archivo (ZIP u OLE) | — | No se escribe en disco (§4.1). Un archivo que no es Excel se rechaza con 400 |
| Cada `carga*.asp` abre el Excel con ADO/Jet (`Hoja1$`) y llama a su SP fila por fila | `hoja.ts` lee con SheetJS (build oficial del CDN) la hoja `Hoja1` o la primera; la fila 1 son los títulos. `cargas.ts` define por producto las columnas, los parámetros y su tipo, tomados del catálogo | Mismas columnas y transformaciones por producto (RUT con dígito, PPU, "SI"/"NO", `N/A` a vacío, estados, `CorrelativoCarga`, tipo de vehículo con `sp_TipoVehiculo`, dígito del RUT para Santander en Carga Documentos), cliente activo, modo -1 y luego -2 para los duplicados marcados | Jet no corre en contenedores Linux. Las celdas con formato de fecha se pasan como `dd/mm/aaaa`. Una fila con un número inválido se informa con fila, columna y título, y la carga sigue con las demás |
| Mensajes "El archivo fue cargado Correctamente" y "…, Pero Hay N Registros Duplicados" | Mismos textos en la barra de estado y en el resultado, más el resumen: filas del archivo, cargadas, duplicadas, sin datos para cargar y con error | Textos del ASP | Se agregan la tabla de filas con error (Fila, Detalle) y los conteos |
| Tabla de duplicados con casillas y botón para cargarlos igual (Primera, Transferencia, Mera Tenencia, Alzamiento, Reingreso) | Tabla "Registros duplicados" con los títulos del ASP de cada producto; en esos 5 productos, casillas y "Cargar Marcados", que vuelve a enviar el mismo archivo solo con las filas marcadas (modo -2) | Qué productos permiten forzar y los títulos | El ASP volvía a leer el archivo guardado en su carpeta `CargaBanco`; ahora el navegador reenvía el archivo y el servidor no guarda nada |
| `sp_HistoricoCarga` después de cada fila cargada | Igual, solo para las filas procesadas | Tipo por producto | Reingreso se registra como "R" (el ASP ponía "T"; decisión del usuario) |

## 2. Decisiones y excepciones

- **Transferencia:** el ASP pasa 33 parámetros a `spCargaBancoTransferencias`, que hoy pide 44 sin valores por defecto, así que la carga del ASP falla contra la BD actual. Los 11 nuevos (limitaciones, mera tenencia, multas, tipo de vehículo, año, marca, modelo, color, motor, chasis, VIN) se leen de las columnas 33–43 (AG–AQ) en el orden del SP; `TIPODEVEHICULOOLD` va nulo porque el SP usa el tipo por nombre.
- **Sin cola ni proceso en segundo plano:** la carga se hace dentro de la petición, como el ASP. Máximo 20.000 filas por archivo.
- **Sin SP nuevos:** los SP de carga insertan fila a fila y se usan tal cual.

## 3. Estado y deuda técnica

- **Probado:** lectura de `.xlsx` y `.xls` (BIFF8) generados en la prueba, títulos, filas vacías, fechas, firma inválida; columnas y parámetros de las 8 cargas; servicio y ruta con BD falsa (permiso, cliente activo, archivo faltante o no Excel, duplicados, forzar solo las filas marcadas y solo en productos que lo permiten, errores por fila, histórico). Web: validaciones, envío del archivo con el producto, resultado con errores y duplicados, "Cargar Marcados". Lint, typecheck y build en verde.
- **Comprobación de catálogo** (solo lectura, 2026-12-16): los 8 SP reciben exactamente los parámetros que arma la API (P 55, T 45, M 40, A 6, R 6, X 20, D 18, C 6, contando el OUTPUT).
- **Falta** la revisión del usuario con archivos del banco de cada producto (la carga escribe en la BD).
- **Deuda:** el resultado no se guarda; si se cierra la pantalla se pierde la lista de duplicados (igual que la sesión del ASP).
