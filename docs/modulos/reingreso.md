# Formulario Reingreso

ASP: `frmReingreso.asp` (y `ajaxExistePPU.asp` para el aviso de PPU repetida) · API: `GET /api/reingreso/catalogos`, `GET /api/reingreso/:ppu`, `POST /api/reingreso`, `PUT /api/reingreso/:ppu`, `DELETE /api/reingreso/:ppu` · Web: `/reingreso` y `/reingreso?ppu=X` (menú INTERFACES) · Scripts: 041 (`sp_ListaProductosPPU_v2` y EXECUTE) · Permisos: `reingreso.ver`, `reingreso.editar`, `reingreso.eliminar` (perfiles 0, 1 y 3) · Digitación: sí, "Formulario Reingreso"

> Estado: 🟨 hecho; 041 aplicado por Claude en la BD local (2026-12-16). La copia local no tiene ningún Reingreso, así que la lectura solo se probó con las listas y una búsqueda sin resultado. **Pendiente la revisión del usuario** (crear, modificar y eliminar escriben en la BD). Decisión del usuario (2026-12-16): `spInsertReingreso` se usa tal cual, aunque al crear busca la PPU en todos los clientes.

## 1. Mapeo ASP → sistema nuevo

| Original | Nuevo | Se conserva | Cambia |
|---|---|---|---|
| Filtro "PPU" con "buscar": `spTraeDatosReingreso` con el cliente de la sesión | Grupo "Filtro" con PPU y Buscar (F3); la patente queda en la URL (`?ppu=`) | Búsqueda por PPU dentro del cliente activo. Si no existe: "No existe los Datos Solicitados" | Si no existe, el formulario queda como nuevo con esa patente (lo que hacía "Nuevo" en el ASP) |
| Aviso "Esta PPU Tiene los siguientes productos Ingresados" (`sp_ListaProductosPPU`) | Notificación con la lista | Mismo texto y mismos productos (de cualquier cliente, como el ASP) | `sp_ListaProductosPPU_v2`: el original devuelve una columna sin nombre |
| Patente: al salir calcula el DV (`AsignaDVPPU`) y avisa "PPU ya Existe" (`ajaxExistePPU.asp`) | Igual: al salir de "Patente" se completa el DV y, en uno nuevo, si el cliente ya tiene un Reingreso con esa PPU se avisa y se abre | Algoritmo del DV (copia de `api/src/shared/ppu.ts`) | El aviso del ASP estaba roto (llamaba al SP con los parámetros corridos). La API también rechaza con 409 crear una PPU que el cliente ya tiene |
| Campos del formulario | Grupos "Reingreso", "Solicitud RNVM", "Rechazos RNVM" y "Solicitud a Banco", con las etiquetas del ASP | Etiquetas (Año Filtro, Patente, N° Contrato / Operación, Material, Fecha Recepción Banco, Correlativo Entrega, N° Solicitud, Entrega Listado, Fecha Solicitud, RUT, EC, Oficina, Estado, Anular Alerta, Folio, Observaciones Limbo, Causa, Se hizo solicitud a Banco, Documentos, Pdf). "Anular Alerta" guarda `IndicarAlerta` como el ASP | La casilla EC del ASP mostraba el valor de RUT (error); ahora muestra el suyo |
| Rechazos RNVM: 4 filas (#, Nro Solicitud, Fecha, Oficina); `spDeleteRechazos` + `spInsertRechazos` de las filas con número | Tabla editable de 4 filas con los mismos títulos | Se guardan solo las filas con Nro Solicitud; la "Oficina" va a `Observaciones`, como el ASP | Una fila con fecha u oficina pero sin número se marca con error en vez de perderse en silencio |
| "Guardar": `spInsertReingreso` | `POST` (nuevo) o `PUT /:ppu` (el abierto) | El SP sin cambios; Material "BGL" si va vacío en el cliente 8; PDF siempre `<PPU>.pdf` | Fechas vacías van como NULL (el ASP mandaba `''` y quedaba 01/01/1900). "Reenviar Limbo" y "Oficina Rechazo", que la pantalla no muestra, conservan su valor (el ASP los borraba en cada guardado) |
| "Eliminar" con `confirm()`: `spDeleteTransferencia` | Diálogo "¿Esta seguro de eliminar la información?" y `DELETE /:ppu` | SP filtrado por cliente; los rechazos quedan como en el ASP | — |
| Campo "Pdf" con subir (`?`) y abrir (`...`); `FileExists` de `R<ppu>.pdf` y luego `<ppu>.pdf` | `GET /:ppu/archivos` y `CampoPdf` (ver [archivos.md](archivos.md)) | Muestra el nombre solo si el archivo existe, con los mismos dos nombres en orden | "Abrir" abre el PDF en otra pestaña con sesión y URL firmada (2026-12-17). Subir el PDF no se migra (decisión del usuario, 2026-12-18) |
| Botón "C" (consulta en el sitio del Registro Civil) y "Volver" a `lstProductos.asp` | No se migran | — | El servicio externo del Registro Civil es de otra época; el enlace desde Productos se verá al enlazar los formularios |

## 2. Decisiones y excepciones

- **PPU como identificador** en las rutas: el ASP busca por PPU dentro del cliente y el SP de lectura exige la PPU. La pertenencia al cliente se comprueba antes de modificar o eliminar (404 si el cliente no la tiene).
- **PPU en otro cliente (decisión del usuario):** si otro cliente tiene un Reingreso con esa PPU, `spInsertReingreso` lo actualiza y lo pasa al cliente activo, como hoy.
- **Fecha de los rechazos** en la tabla: celda con máscara `dd/mm/aaaa` (no `CampoFecha`, por ser una tabla editable).
- **Sin transacción** entre el Reingreso y sus rechazos, como el ASP; los datos se validan antes de escribir.

## 3. Estado y deuda técnica

- **Probado:** API con BD falsa (búsqueda por PPU y cliente con productos y rechazos, búsqueda vacía, perfil 4 → 403, sin cliente → 409, listas, crear con rechazos, PPU repetida en el cliente → 409, Material BGL del cliente 8, modificar conservando los campos ocultos, 404 al modificar o eliminar una PPU ajena, eliminar, validaciones). Web: abrir por PPU con aviso de productos, crear con DV y solo rechazos con número, fila de rechazo sin número, aviso "PPU ya Existe", eliminar. Utilidad de DV copiada al web con sus pruebas. Lint, typecheck y build en verde.
- **Prueba de humo de solo lectura** (BD local, 2026-12-16, usuario de la API): 31 estados y 12 observaciones Limbo; búsqueda de una PPU inexistente. La copia local tiene 0 Reingresos.
- **Falta** la revisión del usuario creando, modificando y eliminando un Reingreso.
- **Bloque común:** desde Alzamiento, lo compartido (PPU, fechas, Año Filtro, Observaciones Limbo, listas, eliminar y avisos) vive en `formulario-producto/` de la API y del web.
- **Deuda:** la utilidad del DV está duplicada en `api/` y `web/` hasta decidir cómo compartir código (§9.4).
