# Formulario Alzamiento

ASP: `frmAlzamiento.asp` (y `ajaxExistePPU.asp` para el aviso de PPU repetida) · API: `GET /api/alzamiento/catalogos`, `GET /api/alzamiento/:ppu`, `POST /api/alzamiento`, `PUT /api/alzamiento/:ppu`, `DELETE /api/alzamiento/:ppu` · Web: `/alzamiento` y `/alzamiento?ppu=X` (menú INTERFACES) · Scripts: 042 (`spTraeDatosAlzamiento_v2` y EXECUTE); usa también lo de 041 · Permisos: `alzamiento.ver`, `alzamiento.editar`, `alzamiento.eliminar` (perfiles 0, 1 y 3) · Digitación: sí, "Formulario Alzamiento"

> Estado: 🟨 hecho; 042 aplicado por Claude en la BD local y probado en lectura (2026-12-16). **Pendiente la revisión del usuario** (crear, modificar y eliminar escriben en la BD).

## 1. Mapeo ASP → sistema nuevo

| Original | Nuevo | Se conserva | Cambia |
|---|---|---|---|
| Filtro "PPU" con "buscar": `spTraeDatosAlzamiento` | Igual que Reingreso: PPU en la URL, búsqueda en el cliente activo, aviso de productos de la PPU | Si el cliente no tiene Alzamiento para la PPU, el formulario se llena con su Transferencia y avisa "No existe los Datos Solicitados, Se rescataron los datos del vehiculo desde la Transferencia"; al guardar se crea un Alzamiento nuevo | `spTraeDatosAlzamiento_v2`: el original devuelve dos columnas `FechaIngresoRNVM` y, sin Alzamiento, una primera columna sin nombre. El `_v2` usa nombres únicos, la marca `DesdeTransferencia` y ordena por `MaestroID` si hay varias filas |
| Patente: DV y aviso "PPU ya Existe" (`ajaxExistePPU.asp`) | Igual que Reingreso | — | El aviso del ASP estaba roto. `spInsertAlzamiento` ya no busca la PPU (su búsqueda está comentada) y siempre inserta: la API rechaza con 409 crear una PPU que el cliente ya tiene |
| Campos | Grupos "Datos del trámite", "Solicitud RNVM", "Valores", "Alzamiento de Anotacion", "Alzamiento" y "Documentos Adjuntos" | Etiquetas del ASP (Año Filtro, Patente, Fecha Recepción Banco, N° Contrato / Operación, Observación de entrega, Origen, Inscripcion Original, Estado Transferencia, Fecha Ingreso RNVM, Estado, Observaciones, Fecha Solicitud, RUT, EC, Pdf, N° Solicitud, Folio, Oficina RNVM, Observaciones Limbo, Valor Tramita, Valor Notaria, Valor Anotacion, Entrega Alzamiento, Oficina Solicitud MT, N° Solicitud MT, Fecha Solicitud MT y las casillas de anotaciones y documentos). "Observación de entrega" con sus 4 opciones fijas | La casilla EC del ASP mostraba el valor de RUT (error); ahora muestra el suyo. El primer grupo se llama "Datos del trámite" (el ASP no lo titulaba) |
| Valores Tramita, Notaria y Anotacion (`spListadoMonto` T, N y M) | Listas con los montos de `ValoresCobro`; Notaria y Anotacion como "$ 4.330" | En uno nuevo: Tramita 0,15, Anotacion 4330 y Notaria el primero de su lista (lo que proponía el ASP) | Un monto guardado que no está en la lista (hay Alzamientos con -1) se muestra como opción extra para no cambiarlo al guardar |
| "Estado Transferencia": enlace a `frmTransferencia.asp` | Texto de solo lectura y enlace "Ver Transferencia" (con `transferencia.ver`) | Estado de una Transferencia con la misma PPU, como el SP | Enlace agregado al migrar Transferencia (2026-12-17) |
| "Guardar": `spInsertAlzamiento` | `POST` (nuevo) o `PUT /:ppu` | SP sin cambios; Material "BGL" si va vacío en el cliente 8; PDF siempre `<PPU>.pdf`; vacíos como NULL (igual que `chkEmpty` del ASP) | — |
| Campo "Pdf" y "..." abrir; `FileExists` de `A<ppu>.pdf` y luego `<ppu>.pdf` | `GET /:ppu/archivos` y `CampoPdf` | El nombre solo si el archivo existe, con los mismos dos nombres en orden (el ASP nunca vaciaba el campo si no existía: error) | Abrir en otra pestaña con sesión y URL firmada (2026-12-17, [archivos.md](archivos.md)); solo con el registro guardado (no con los datos traídos de otro producto). Subir el PDF sigue pendiente (cargas) |
| "Eliminar": `spDeleteTransferencia` | Diálogo de confirmación y `DELETE /:ppu` | SP filtrado por cliente | — |
| "Imprimir Solicitud" (`printAlzamiento.asp`) | `BotonesImpresos` (con el Alzamiento guardado) | Ver [impresos.md](impresos.md) | — |
| Botón "C" (Registro Civil), "Volver" a Productos, sección "DATOS VEHÍCULO" (comentada en el ASP) | No se migran | — | — |

## 2. Decisiones y excepciones

- **Bloque común con Reingreso** (`api/src/modules/formulario-producto/` y `web/src/features/formulario-producto/`): PPU, números y fechas como texto, Año Filtro, Observaciones Limbo, listas (estados, observaciones, montos, productos de la PPU), eliminar y avisos de la búsqueda.
- **Varios Alzamientos con la misma PPU en un cliente** (posible porque el SP ya no busca): se abre y modifica el de menor `MaestroID`, como lo mostraba en la práctica el ASP.

## 3. Estado y deuda técnica

- **Probado:** API con BD falsa (búsqueda con montos como texto, datos desde la Transferencia, perfil 4 → 403, listas, crear con montos numéricos y vacíos como NULL, PPU repetida → 409, crear desde la Transferencia, modificar, eliminar, 404 con solo Transferencia, validaciones). Web: abrir y guardar conservando un monto fuera de la lista sin enviar campos de solo lectura, formulario desde la Transferencia, montos iniciales del ASP, eliminar. Lint, typecheck y build en verde.
- **Prueba de humo de solo lectura** (BD local, 2026-12-16, usuario de la API): 31 estados, 12 observaciones, montos T 82, N 88 y M 6; un Alzamiento existente (fechas `dd/mm/aaaa`, montos guardados como -1) y una PPU con solo Transferencia (marca `DesdeTransferencia`, sin ID), en menos de 40 ms.
- **Falta** la revisión del usuario creando, modificando y eliminando un Alzamiento, e "Imprimir Solicitud".
