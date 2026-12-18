# Formulario Reingreso Mera Tenencia

ASP: `frmReingresoMeraTenencia.asp` (y `ajaxExistePPU.asp` para el aviso de PPU repetida) · API: `GET /api/reingreso-mera-tenencia/catalogos`, `GET /api/reingreso-mera-tenencia/:ppu`, `POST /api/reingreso-mera-tenencia`, `PUT /api/reingreso-mera-tenencia/:ppu`, `DELETE /api/reingreso-mera-tenencia/:ppu` · Web: `/reingreso-mera-tenencia` y `/reingreso-mera-tenencia?ppu=X` (menú INTERFACES) · Scripts: 043 (`spTraeDatosReingresoMeraTenencia_v2` y EXECUTE); usa también lo de 041 · Permisos: `reingresoMeraTenencia.ver`, `reingresoMeraTenencia.editar`, `reingresoMeraTenencia.eliminar` (perfiles 0, 1 y 3) · Digitación: sí, "Formulario Reingreso Mera Tenencia"

> Estado: 🟨 hecho; Claude aplicó el script 043 en la BD local y lo probó en lectura (2026-12-17). **Pendiente la revisión del usuario** (crear, modificar y eliminar escriben en la BD).

## 1. Mapeo ASP → sistema nuevo

| Original | Nuevo | Se conserva | Cambia |
|---|---|---|---|
| Filtro "PPU" con "buscar": `spTraeDatosReingresoMeraTenencia` | Como Reingreso y Alzamiento: la PPU va en la URL, se busca en el cliente activo y se avisa qué productos tiene la PPU | Si el cliente no tiene Reingreso MT (`TipoSolicitudID` 'D') para la PPU, el formulario se llena con su Transferencia y avisa "No existe los Datos Solicitados, Se rescataron los datos del vehiculo desde la Transferencia"; al guardar se crea uno nuevo | Se usa `spTraeDatosReingresoMeraTenencia_v2`. El original devuelve sin nombre la primera columna cuando los datos salen de la Transferencia y no devuelve el nombre del mero tenedor. El `_v2` usa nombres únicos, devuelve las fechas `dd/mm/aaaa`, agrega la marca `DesdeTransferencia` y ordena por `MaestroID` |
| Patente: DV y aviso "PPU ya Existe" (`ajaxExistePPU.asp`) | Como Reingreso | — | `spInsertReingresoMeraTenencia` busca la PPU en **todos los clientes** al crear, igual que `spInsertReingreso`. Se deja como está (misma decisión del usuario que en Reingreso). La API responde 409 si el cliente ya tiene un Reingreso MT con esa PPU |
| Campos | Grupos "Patente", "Datos Propietario Actual", "Datos Mera Tenencia" y "Datos tramita" (este último es el título que el ASP pone sobre la columna derecha) | Etiquetas del ASP, entre ellas "R.U.T. Mero Tenendor", "Fólio", "Correlativo TXT", "Anula Envio Registro" y "Enviar al registro". Tipo y Naturaleza Documento se muestran como "id\|nombre". Listas: Titulo MT, Calidad Mero Tenedor, Tipo Documento, Naturaleza Documento, Autorizante (`spListaNotarios`), Lugar Documento (`spCMBCiudades`), Estado RNVM y Observaciones Limbo | El grupo de arriba a la izquierda, que en el ASP no tiene título, se llama "Patente". Las listas largas (Autorizante, Lugar, Tipo Documento y Estado) permiten escribir para filtrar |
| Propietario actual: valores por defecto de `spGetDatosCliente` | La API completa los datos del cliente al guardar | Un RUT o una Razón Social vacíos se guardan con los del cliente. La dirección (sus campos están comentados en el ASP) se guarda siempre con la del cliente. Una Razón Social vacía se muestra con el nombre del cliente | — |
| RUT con el plugin jQuery y `ValidaRut` | Se formatea al escribir y aparece "RUT inválido" bajo el campo | Un RUT inválido se guarda igual: el ASP solo avisaba, y hay datos guardados así | — |
| Estado RNVM: `cambiaAnotacion` | Al elegir el estado 1 o 3, Fecha Anotación pasa a la fecha de hoy; con otro estado se borra | Fecha Anotación es de solo lectura | — |
| Tribunal, Año Causa (de solo lectura en el ASP), Fecha Digitado, Pdf | De solo lectura | El SP pone Fecha Digitado; el PDF se llama siempre `<PPU>.pdf` | Tribunal y Año Causa los conserva la API desde lo guardado; el navegador no los envía |
| Campos que el ASP no muestra: nombre del mero tenedor, Reenviar Limbo | Se conservan al guardar | — | El ASP los enviaba vacíos y los borraba en cada guardado (igual que Reingreso con Oficina Rechazo y Reenviar Limbo) |
| "Guardar": `spInsertReingresoMeraTenencia` | `POST` (nuevo) o `PUT /:ppu` | El SP no cambia. Las listas sin elegir van como -1; Lugar Documento vacío va como NULL, como en el ASP | — |
| "Eliminar": `spDeleteTransferencia` | Pide confirmación y llama a `DELETE /:ppu` | El SP filtra por cliente | — |
| Botones "?" de las listas (agregar un ítem: `openWinFormNewItemCombo`) | No se migran | — | La mantención de esas listas queda para otro módulo |
| "Imprimir Solicitud" (`printSolicitudMeraTenencia.asp`) | `BotonesImpresos` (con el registro guardado) | Ver [impresos.md](impresos.md) | — |
| Subir PDF | No se migra | — | Ya no se suben PDF desde los formularios (decisión del usuario, 2026-12-18) |
| "..." abrir PDF; `FileExists` de `D<ppu>.pdf` y luego `<ppu>.pdf` | `GET /:ppu/archivos` y `CampoPdf` "Pdf" | El nombre solo si el archivo existe, con los mismos dos nombres en orden | Abrir en otra pestaña con sesión y URL firmada (2026-12-17, [archivos.md](archivos.md)); solo con el registro guardado (no con los datos traídos de otro producto). Subir el PDF sigue pendiente (cargas) |
| "Ir a Mera Tenencia", "Volver", "Salir" | "Ir a Mera Tenencia" (con el permiso `meraTenencia.ver`, abre `/mera-tenencia?ppu=`) y "Salir" | — | "Volver" no se migra |
| `validaProximoTab` (saltos de foco según el Tipo Documento) y modo "copiar" (sin botón) | No se migran | — | — |

## 2. Decisiones y excepciones

- **Bloque común** `formulario-producto/` (API y web): PPU, fechas, Año Filtro, Observaciones Limbo, estados, productos de la PPU, eliminar y avisos de la búsqueda.
- **PPU buscada en todos los clientes al crear:** se mantiene el comportamiento del SP, como en Reingreso.

## 3. Estado y deuda técnica

- **Probado:**
  - API con BD falsa (10 pruebas): búsqueda, datos desde la Transferencia, perfil 4 → 403, listas, crear con los datos del cliente como propietario y los vacíos como NULL, PPU repetida → 409, crear desde la Transferencia, modificar conservando los campos que la pantalla no edita, eliminar, 404 con solo Transferencia y validaciones.
  - Web (4 pruebas): abrir y guardar sin enviar los campos de solo lectura, abrir desde la Transferencia, aviso de RUT inválido que no impide guardar, y eliminar.
  - Lint, typecheck y build en verde.
- **Prueba de humo de solo lectura** (BD local, 2026-12-17, usuario de la API):
  - Listas: 5 títulos, 4 calidades, 56 tipos de documento, 7 naturalezas, 319 notarios, 73 ciudades, 31 estados y 12 observaciones.
  - Se leen los datos del cliente.
  - Se leen un Reingreso MT existente (la copia local tiene 1) y una PPU con solo Transferencia. En ambos las fechas están en `dd/mm/aaaa` y los ID están en sus listas.
  - Cada lectura tarda menos de 40 ms.
- **Falta** la revisión del usuario: crear, modificar y eliminar un Reingreso MT.
