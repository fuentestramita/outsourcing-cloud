# Formulario Primera Inscripción

ASP: `frmPrimeraInscripcion.asp` (y `ajaxExistePPU.asp`) · API: `GET /api/primera-inscripcion/catalogos`, `GET /api/primera-inscripcion/nueva`, `GET /api/primera-inscripcion/buscar?ppu&factura&rutFactura`, `GET /api/primera-inscripcion/modelos/:marcaId`, `GET /api/primera-inscripcion/cit/:codigo`, `GET /api/primera-inscripcion/cliente-rut/:rut`, `GET /api/primera-inscripcion/:id`, `POST /api/primera-inscripcion`, `PUT /api/primera-inscripcion/:id`, `DELETE /api/primera-inscripcion/:id` · Web: `/primera-inscripcion`, `/primera-inscripcion?ppu=X` (o `?factura=`, `?rutFactura=`) y `/primera-inscripcion?id=N` (menú INTERFACES) · Scripts: 045 (`spTraeDatosPrimeraInscripcion_v2` y EXECUTE); usa también lo de 041 y 044 · Permisos: `primeraInscripcion.ver`, `primeraInscripcion.editar`, `primeraInscripcion.eliminar` (perfiles 0, 1 y 3) · Digitación: sí, "Formulario Primera Inscripción"

> Estado: 🟨 hecho; Claude aplicó el script 045 en la BD local y lo probó en lectura (2026-12-17). **Pendiente la revisión del usuario**: guardar y eliminar escriben en la BD (Maestro, Personas y MaestroDocumentos).

## 1. Mapeo ASP → sistema nuevo

| Original | Nuevo | Se conserva | Cambia |
|---|---|---|---|
| Filtro "PPU", "Nº Factura" y "Rut Factura" con "buscar" | Los tres campos en el `fieldset` Filtro; la búsqueda va en la URL | Una coincidencia abre el formulario; varias muestran "Debe ingresar el rut del cliente para buscar" y un formulario vacío; ninguna, "No existe los Datos Solicitados". Una búsqueda por PPU avisa los productos de la placa | Lo guardado se abre por su ID (`?id=N`), no por el filtro |
| Lectura: `spGetDatosPrimeraInscripcion` | `spTraeDatosPrimeraInscripcion_v2` (script 045) | Mismas filas y mismas dos ramas (por ID, o por filtros completando RUT/EC/CI y representante legal desde Personas) | Decisión del usuario ("Corregir"): columnas con nombre; "Despacho Externo" muestra su propia columna (el original repetía Pendiente Contrato) y "Fecha Recepción D.Placa" muestra `FechaRecepcionPadron` (el ASP mostraba Fecha Entrega). Devuelve además los campos que la pantalla no muestra para conservarlos al guardar |
| Al abrir: datos de la carga del banco (`spDatosCargaDespacho`) | Igual en la API | Con Contacto vacío y una carga con nombre: se reemplaza la Razón Social del cliente y se completan domicilio, comuna, ciudad, contacto, teléfono y correo vacíos | — |
| Adquirente vacío | Igual | Cada campo vacío muestra el dato del cliente activo; Oficina vacía muestra ALAMEDA | — |
| Valores de un formulario nuevo | `primera-inscripcion.config.ts` | Año actual, 2 placas, ALAMEDA, Valor 1ra Inscripción 62860, Tramita 0,3, Servicio TAG 0, Notaría 0 para los clientes 3 y 4, Origen BGL para el cliente 8, casillas de solicitud, certificados y Placas marcadas; adquirente = cliente | — |
| Aviso de motor o chasis repetido (`spSELValidaMotor`, `spSELValidaChasis`) | Banda roja con el texto sobre el formulario | Decisión del usuario ("Igual que el ASP"): mismos textos (cliente, factura y Nº Operación, y "Ademas el Nro. de Chasis / VIN se repite"); no impide guardar | El ASP pintaba la página de rojo y mostraba un `alert`; ahora el aviso es texto |
| Aviso "Debe generar el formulario 88" | Mensaje al abrir | Si la Fecha de Documento es posterior al 29/12/2014 | — |
| Guardar: `spInsertPrimeraInscripcion` | `POST` (nueva) o `PUT /:id` | El SP no cambia: tipo 'P', limitación 'NN', PDF `<PPU>.pdf`; Correo Padrón sin elegir se envía -1 y Correo Placa como nulo, como el ASP | La API responde 409 si el cliente ya tiene esa PPU (el SP devolvía -100 y el ASP lo trataba como éxito). Los campos que el ASP no envía se conservan de lo guardado: Tiene Factura/Inscripción Original, Copias, Nº Placa, Nombres del adquirente, Tipo Tracción, Observaciones y Reenviar Limbo, fotocopias legalizadas, Código Cliente y los Códigos de Despacho Correo y Padrón |
| Despachos 1 a 4 (`spSelectDespacho`, `spInsertDespacho`) | Bloques "DESPACHO 1 PLACAS", "DESPACHO 2 PADRÓN, CERTIFICADO L/C" y "DESPACHO 3 TAG" | Decisión del usuario ("Igual que el ASP"): los bloques leen los despachos 1, 2, 2 y 2 (el 4 no tiene campos) y cada uno se guarda con su número 1 a 4 sobre el `MaestroDocumentoID` que leyó. Como `spInsertDespacho` actualiza también `NroDespacho`, si existe el despacho 2 quedan escritos sobre esa misma fila los bloques 2, 3 y 4, en ese orden | Decisión del usuario ("Conservar esos datos"): lo que la pantalla no edita (fechas, códigos, datos CHXP, PDF, productos de los bloques 2 y 3 y todo el bloque 4) se guarda con lo leído; el ASP lo borraba. Las Observaciones muestran lo guardado (el ASP las mostraba siempre vacías) |
| "?" de Cód. CIT (`spBuscaCodigoCIT`) | Botón junto al campo | Llena marca, modelo y tipo, y carga y asientos si son mayores que 0 | Si no existe el código, lo avisa |
| "?" de Rut Cliente (`spTraeUltimaDireccionCliente`, `spSelDatosPersona`) | Botón junto al campo | Llena razón social y dirección, RUT/CI/EC y el representante legal | — |
| TAG (`toggleTAG`) | Igual | Al marcarlo elige Servicio TAG 0,15 (si está en la lista) y marca Contrato y Dispositivo Televia | — |
| Nº Factura → Nº Documento o Causa (`FillNDocumento`) | Igual | Al escribir la factura se copia en la causa | — |
| Marca → Modelos (`spListaModelosPorMarca`) | Lista de modelos de la marca elegida | Al cambiar la marca se vacía el modelo | — |
| PPU (`valExistePPU`, DV) | Al salir del campo completa el DV y, en uno nuevo, si la PPU ya existe en el cliente abre la guardada | — | — |
| Listas (`spCMB*`, `spListaMarca`, `sp_selectObservacionesCorreo`, `spListadoMonto` P, T, S, N, D) | Listas de selección | Unidad Peso usa la lista de Unidad de Carga, como el ASP. Inscripción y Notaría como "$ 62.860"; Despacho Correo con 2 decimales. Un formulario no guardado toma el valor propuesto o la primera opción; uno guardado conserva su valor aunque no esté en la lista | — |
| Eliminar: `spDeletePrimeraInscripcion` | Confirmación y `DELETE /:id` | — | El SP no filtra por cliente: la API comprueba antes que el registro sea del cliente activo (404 si no) |
| Etiquetas | Grupos "Tramita", "Documentos", "Datos Vehículo", "Datos del Adquirente o Nuevo Propietario", "Descripción de los documentos recibidos", "Despacho Placa", "Despacho Padron" y los tres despachos | Textos del ASP ("Nº Operación o Contrato", "Vcto.Cto.L.", "Codigo Despacho Correo", "Rut Factura", "Fecha Entrega CHPX", etc.) | Las casillas de documentos, que en el ASP estaban al final de Tramita, van en el grupo "Documentos". Fecha Ingreso TAG, Estado Mera Tenencia, Nº Operación M.T., Cód. CIT (arriba), códigos de despacho y fechas de los despachos son de solo lectura |
| PDF (`P<ppu>.pdf`, luego `<ppu>.pdf`), PDF TAG (`P<Nro.Operación>.pdf`), PDF Entrega (`<Código Despacho Correo>.pdf`) | `GET /:id/archivos` y `CampoPdf` | Los mismos nombres; el nombre solo si el archivo existe, como el ASP | Abrir en otra pestaña con sesión y URL firmada (2026-12-17, [archivos.md](archivos.md)); solo con el registro guardado (no con los datos traídos de otro producto). Subir el PDF sigue pendiente (cargas) |
| PDF Entrega de los bloques de despacho | Solo el nombre guardado, de solo lectura | — | El "..." de cada bloque abría el PDF Entrega general (error del ASP): no se migra |
| Fila oculta "Codigo Cliente" | No se muestra | Se conserva al guardar | — |
| Cert.L., Cert.Copec, Aut.TAG | `BotonesCertificados` (con el registro guardado) | Ver [certificados.md](certificados.md) | — |
| Impr.Solicitud | `BotonesImpresos` (con el registro guardado) | Ver [impresos.md](impresos.md) | — |
| Registro Civil, SII, Monito, F88 web, subir PDF, "Volver" | No se migran | — | Sitios externos en su fase; las listas se amplían con el botón "+" ([listas.md](listas.md)); subir PDF quedó descartado (decisión del usuario, 2026-12-18) |
| `buscaPar` (`spBuscarParFacturaRut`) | No se migra | — | El SP no existe en la BD |

## 2. Decisiones y excepciones

- **Bloque común** `formulario-producto/`: `monto` y `textoMonto` pasaron a `comun.schemas.ts` (los usa también Mera Tenencia); `TipoMonto` suma P, S y D.
- **Despachos como el ASP** (decisión del usuario), conservando lo que la pantalla no edita. Comportamiento que se mantiene a propósito: con el despacho 2 guardado, los bloques 2, 3 y 4 escriben sobre la misma fila y queda con número 4 y los datos leídos del despacho 2.
- **Lectura corregida** con un `_v2` (decisión del usuario).
- **Aviso de motor o chasis** como texto visible, sin bloquear (decisión del usuario).
- Valores por cliente en código (`primera-inscripcion.config.ts`), como el ASP.

## 3. Estado y deuda técnica

- **Probado:**
  - API con BD falsa (11 pruebas): búsqueda con una coincidencia (despachos leídos 1, 2, 2, 2; datos de la carga del banco; adquirente del cliente; avisos de motor y F88), varias coincidencias, búsqueda sin filtro → 400, valores de una nueva, crear con los cuatro despachos (números, IDs leídos y conservación), PPU repetida → 409, modificar conservando lo oculto, registro de otro cliente → 404, eliminar, CIT y RUT del cliente, perfil 4 → 403.
  - Web (3 pruebas): abrir con avisos y guardar solo lo editable (bloques 2 y 3 con Origen de solo lectura); varias coincidencias; nueva con Factura → Causa, TAG, "?" de Rut Cliente y de Cód. CIT, y montos de las listas.
  - Se comprobó que los campos que envía la web son exactamente los que acepta la API. Lint, typecheck y build en verde.
- **Prueba de humo de solo lectura** (BD local, 2026-12-17, usuario de la API): responden las listas (240 ms), la nueva, la ficha por ID con despachos y avisos (494 ms), la búsqueda por PPU (95 ms), modelos, CIT, cliente por RUT (1,4 s) y la carga del banco. No se analizaron datos.
- **Falta:** que el usuario pruebe en la UI guardar (nueva y existente, con despachos) y eliminar.
