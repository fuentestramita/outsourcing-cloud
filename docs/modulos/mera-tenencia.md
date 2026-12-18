# Formulario Mera Tenencia

ASP: `frmMeraTenencia.asp` (y `ajaxExistePPU.asp`, `ajaxTraeDireccion.asp`) · API: `GET /api/mera-tenencia/catalogos`, `GET /api/mera-tenencia/nueva`, `GET /api/mera-tenencia/nombre-rut/:rut`, `GET /api/mera-tenencia/:ppu`, `POST /api/mera-tenencia`, `PUT /api/mera-tenencia/:ppu`, `DELETE /api/mera-tenencia/:ppu`, `GET` y `POST /api/mera-tenencia/contrato/:nroOperacion`, `POST /api/mera-tenencia/:ppu/copiar-reingreso` · Web: `/mera-tenencia`, `/mera-tenencia?ppu=X` y `/mera-tenencia?contrato=X` (menú INTERFACES) · Scripts: 044 (`spTraeDatosMeraTenencia_v2` y EXECUTE); usa también lo de 041 y 043 · Permisos: `meraTenencia.ver`, `meraTenencia.editar`, `meraTenencia.eliminar` (perfiles 0, 1 y 3); "Copiar a Reingreso MT" exige además `reingresoMeraTenencia.editar` · Digitación: sí, "Formulario Mera Tenencia" · Variables de entorno: `MERA_TENENCIA_RUT_SOLICITANTE`, `MERA_TENENCIA_TELEFONO_SOLICITANTE`

> Estado: 🟨 hecho; Claude aplicó el script 044 en la BD local y lo probó en lectura (2026-12-17). **Pendiente la revisión del usuario** (guardar, eliminar, "Crear Mera Tenencias" y "Copiar a Reingreso MT" escriben en la BD) y **cargar las dos variables de entorno** en `api/.env`.

## 1. Mapeo ASP → sistema nuevo

| Original | Nuevo | Se conserva | Cambia |
|---|---|---|---|
| Filtro "PPU" y "Nro.Contrato" con "buscar" | Los dos campos en el `fieldset` Filtro; la búsqueda va en la URL (`?ppu=` o `?contrato=`) | Si se escriben los dos, manda la PPU, como en el ASP | — |
| Búsqueda por PPU: `spTraeDatosMeraTenencia` | `spTraeDatosMeraTenencia_v2(@ClienteID, @PPU)` | Si el cliente no tiene Mera Tenencia (`TipoSolicitudID` 'M') para la PPU, el formulario se llena con su Primera Inscripción y se crea una nueva al guardar. Si hay varias filas de la misma PPU en el cliente, se abre la primera (decisión del usuario: igual que el ASP) | El aviso dice "…desde la **Primera Inscripción**"; el ASP decía "desde la Transferencia" aunque los datos salían de la Primera Inscripción. El `_v2` usa columnas con nombre, fechas `dd/mm/aaaa`, la marca `DesdePrimera` y orden por `MaestroID` |
| Búsqueda por contrato: `spTraeListaPPUContrato` y "Crear Mera Tenencias" | Tabla "PPUs pertenecientes al contrato" (#, PPU, Estado Primera, Estado MT, Asignar, PDF) y, debajo, filas para escribir otras PPU con su DV ("Agregar PPU") | Decisión del usuario: se migra junto con el formulario. Las PPU que ya tienen Mera Tenencia no se pueden marcar (en rojo y con texto). Las filas del contrato sin PPU permiten escribirla. Datos propuestos: los de la primera Mera Tenencia del contrato o los valores por defecto; mero tenedor desde la Primera Inscripción de la primera PPU, si existe; estado 6, anotación 4300 y el valor tramita del cliente. Se crean una a una, en el orden del ASP, y se detiene en el primer error | El ASP mostraba 61 filas vacías fijas; ahora hay 5 y se agregan más (hasta 200). Si un DV escrito no coincide, el error "Digito Verificador Invalido" aparece bajo la celda y no se envía (el ASP solo mostraba un `alert`). La API valida que las PPU marcadas sean del contrato y no tengan Mera Tenencia, y rechaza las repetidas |
| Columna PDF de la tabla del contrato (`P<ppu>.pdf`, enlace siempre visible) | `GET /contrato/:nro/archivos` y `EnlacePdf` | El mismo nombre | El enlace solo aparece si el archivo existe (decisión del usuario para todas las pantallas, 2026-12-17) |
| Valores fijos del ASP (títulos, calidades, documentos, lugar, notario y valor tramita por cliente, origen BGL del cliente 8) | `mera-tenencia.config.ts` en la API | Los mismos valores (decisión del usuario) | El RUT y el teléfono del solicitante que el ASP tenía escritos en el código se leen de `MERA_TENENCIA_RUT_SOLICITANTE` y `MERA_TENENCIA_TELEFONO_SOLICITANTE`, para que no queden datos personales en el repositorio. Si no están definidas, esos campos quedan vacíos |
| Formulario nuevo | `GET /nueva`: valores por defecto del cliente activo | Correcciones del ASP al mostrar: título o calidad 0 → 1; Tipo y Naturaleza Documento vacíos → 2; Lugar vacío → 34; Autorizante vacío → el del cliente; Nro. Bienes vacío → 0 | — |
| Patente: DV y aviso "PPU ya Existe" | Como Reingreso MT: completa el DV y, si la PPU ya tiene Mera Tenencia en el cliente, la abre | En el modo contrato, la Patente es de solo lectura (cada PPU sale de la lista) | — |
| Campos | Grupos "Patente", "Datos Propietario Actual", "Datos Mera Tenencia" y "Datos TRM" | Etiquetas del ASP, entre ellas "Nro. Bienes", "R.U.T. Mero Tenendor", "Fólio", "Correlativo TXT", "Valor Anotacion". Tipo y Naturaleza Documento como "id\|nombre". Notaría y Anotación como "$ 4.330" | El grupo de arriba a la izquierda, que en el ASP no tiene título, se llama "Patente". Las casillas RUT y EC guardan cada una su propio valor (en el ASP la de EC tenía un error) |
| Listas de montos (`spListadoMonto` T, N y M) | Listas de selección | Un formulario no guardado toma el valor propuesto si está en la lista, o la primera opción (lo que hacía el navegador); uno guardado conserva su valor aunque no esté en la lista | — |
| "?" junto a R.U.T. Mero Tenendor (`ajaxTraeDireccion.asp`) | Botón "Nombre": `GET /nombre-rut/:rut` (`spTraeUltimaDireccionCliente`) llena Nombre/Razon Social Mero Tenedor | — | Si no encuentra nombre, lo avisa. El SP es lento (unos 2,7 s en la BD local); no se cambia |
| Propietario actual | La API completa los datos del cliente al guardar | Un RUT o una Razón Social vacíos se guardan con los del cliente; la dirección siempre con la suya. Un RUT inválido solo muestra un aviso, como en Reingreso MT | — |
| Estado RNVM: `cambiaAnotacion` | — | En el ASP la función está comentada: Fecha Anotación no cambia al elegir el estado | — |
| Fecha Ingreso RNVM, Fecha Anotación, Estado Primera, Pdf, Pdf Contrato, Fecha Digitado | De solo lectura | Pdf (`M<ppu>.pdf`, luego `<ppu>.pdf`) y Pdf Contrato (`M<Nro.Operación>.pdf`) con `CampoPdf`: el nombre solo si el archivo existe, y "Abrir" (`GET /:ppu/archivos`, [archivos.md](archivos.md), 2026-12-17) | La API conserva desde lo guardado las fechas de solo lectura y Reenviar Limbo |
| "Guardar": `spInsertMeraTenencia` | `POST` (nueva) o `PUT /:ppu` | El SP no cambia. La API responde 409 si la PPU ya está en el mismo contrato del cliente | — |
| "Eliminar": `spDeleteTransferencia` | Pide confirmación y llama a `DELETE /:ppu` | — | — |
| "Copiar a Reingreso MT" (modo `copiar` de `frmReingresoMeraTenencia.asp`) | Botón con confirmación (decisión del usuario): `POST /:ppu/copiar-reingreso` crea el Reingreso MT con los datos guardados y abre ese formulario | Solo con una Mera Tenencia guardada | Se desactiva mientras haya cambios sin guardar |
| "Ir a Reingreso MT" | Abre `/reingreso-mera-tenencia?ppu=` con la patente del formulario | — | En Reingreso MT se agregó el botón "Ir a Mera Tenencia", que allí quedaba pendiente |
| Botones "?" de las listas, subir PDF, botón "C" (`validaEstado`, consulta al Registro Civil), "Volver" | No se migran | — | Igual que en Reingreso MT: listas en otro módulo; impresión, PDF y cargas en su fase |
| "Imprimir Solicitud" (`printSolicitudMeraTenencia.asp`) | `BotonesImpresos` (con el registro guardado) | Ver [impresos.md](impresos.md) | — |
| `validaProximoTab` (saltos de foco según el Tipo Documento) | No se migra | — | — |

## 2. Decisiones y excepciones

- **Bloque común** `formulario-producto/` (API y web), más las listas de Reingreso MT (`ReingresoMeraTenenciaRepository.catalogos`).
- **Valores por cliente en código** (`mera-tenencia.config.ts`), como el ASP. Si se quieren en la BD, es otro cambio.
- **Datos personales fuera del repositorio:** RUT y teléfono del solicitante por variables de entorno.
- Nueva casilla de tabla `CeldaCasilla` en `shared/ui/form`.

## 3. Estado y deuda técnica

- **Probado:**
  - API con BD falsa (16 pruebas): búsqueda, datos desde la Primera Inscripción, nueva con los valores del cliente, crear, PPU repetida en el contrato → 409, modificar conservando lo de solo lectura, eliminar, contrato (con y sin Primera Inscripción, contrato vacío → 404), crear por contrato (orden, PPU ajenas o que ya tienen Mera Tenencia → 400), copiar a Reingreso MT, nombre por RUT, permisos y validaciones.
  - Web (4 pruebas): abrir y guardar sin enviar los campos de solo lectura y con el monto guardado fuera de la lista; nombre por RUT; nueva desde la Primera Inscripción con los montos de las listas; crear por contrato con DV inválido y luego válido; copiar a Reingreso MT.
  - Lint, typecheck y build en verde.
- **Prueba de humo de solo lectura** (BD local, 2026-12-17, usuario de la API): responden las listas (220 ms), la nueva, la búsqueda por PPU (41 ms), el contrato (659 ms), la Primera Inscripción (88 ms) y el nombre por RUT (2,7 s). No se analizaron datos.
- **Falta:** que el usuario cargue las variables de entorno y pruebe en la UI guardar, eliminar, "Crear Mera Tenencias" y "Copiar a Reingreso MT".
