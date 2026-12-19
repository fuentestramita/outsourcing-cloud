# Permisos por perfil

Fuente: `home.asp` (menú) del sistema ASP. Hoy el ASP decide con `Session("PerfilUsuario")` y
con listas fijas de `UserID`; la API lo traduce a **permisos con nombre** en un solo módulo
(`api/src/modules/permissions/permissions.ts`) y los comprueba en cada endpoint. El web solo usa
los permisos para ocultar opciones del menú.

## 1. Menú actual por perfil (`home.asp`)

Perfiles vistos: 0, 1, 3 y 4. Sus nombres están pendientes de confirmar (ver §4).

| Sección del menú | 0 | 1 | 3 | 4 | Condición en `home.asp` |
|---|:-:|:-:|:-:|:-:|---|
| Maestro | ✔ | ✔ | ✔ | | perfil 0, 1 o 3 (línea 698) |
| Trámites | ✔ | ✔ | ✔ | | perfil distinto de 4 (línea 705) |
| Entregas, reportes, cargas, Consultas Limbo, Cambiar clave | ✔ | ✔ | ✔ | | perfil 0, 1 o 3 (línea 749) |
| Flujo de caja, facturas, **propuestas**, contratos, control de entregas, liquidaciones, procedimientos, valija | ✔ | | ✔ | | perfil 0 o 3 (líneas 856 y 870) |
| Reporte de gestión | ✔ | | | | perfil 0 (línea 927) |
| Control de pago, histórico de carga, PDF de entrega, reporte de entregas, flujo de caja, facturas, **propuestas**, contratos, control de entregas, liquidaciones | | | | ✔ | perfil 4 (línea 976) |

**Listas fijas de `UserID`:** los usuarios 7 a 18 tienen asociado un tipo de solicitud
(7–9 `P`, 10–12 `T`, 13–15 `M`, 16–18 `A`) para mostrar en el inicio los procedimientos de ese
tipo (`spu_SEL_Procedimientos`). No restringen el acceso a clientes. Su reemplazo (perfil o dato
en BD) ya no hace falta: Procedimientos no se migra (decisión del usuario, 2026-12-17), así que estas listas desaparecen.

## 2. Permisos con nombre implementados

| Permiso | 0 | 1 | 3 | 4 | Endpoints |
|---|:-:|:-:|:-:|:-:|---|
| `clientes.seleccionar` | ✔ | ✔ | ✔ | ✔ | `GET /api/clientes`, `PUT /api/auth/cliente` |
| `propuestas.ver` | ✔ | | ✔ | ✔ | piloto (Fase 2) |
| `propuestas.editar` | ✔ | | ✔ | | piloto (Fase 2) |
| `propuestas.eliminar` | ✔ | | ✔ | | piloto (Fase 2) |
| `contratos.ver` | ✔ | | ✔ | ✔ | `GET /api/contratos`, `GET /api/contratos/:id` |
| `contratos.editar` | ✔ | | ✔ | | `POST /api/contratos`, `PUT /api/contratos/:id` |
| `contratos.eliminar` | ✔ | | ✔ | | `DELETE /api/contratos/:id` |
| `controlEntregas.ver` | ✔ | | ✔ | ✔ | `GET /api/control-entregas` |
| `pdfEntrega.ver` | ✔ | ✔ | ✔ | ✔ | `GET /api/pdf-entrega` |
| `liquidaciones.ver` | ✔ | | ✔ | ✔ | `GET /api/liquidaciones`, `GET /api/liquidaciones/:id` |
| `liquidaciones.editar` | ✔ | | ✔ | | `POST /api/liquidaciones`, `PUT /api/liquidaciones/:id` |
| `liquidaciones.eliminar` | ✔ | | ✔ | | `DELETE /api/liquidaciones/:id` |
| `facturas.ver` | ✔ | | ✔ | ✔ | `GET /api/facturas`, `GET /api/facturas/:id` |
| `facturas.editar` | ✔ | | ✔ | | `POST /api/facturas`, `PUT /api/facturas/:id` |
| `facturas.eliminar` | ✔ | | ✔ | | `DELETE /api/facturas/:id` |
| `historicoCarga.ver` | ✔ | ✔ | ✔ | ✔ | `GET /api/historico-carga` |
| `direcciones.ver` | ✔ | ✔ | ✔ | | `GET /api/direcciones` (busca en todos los clientes, como el ASP) |
| `consultasLimbo.ver` | ✔ | ✔ | ✔ | | `GET /api/consultas-limbo` |
| `avaluoFiscal.ver` | ✔ | ✔ | ✔ | | `GET /api/avaluo-fiscal`, `GET /api/avaluo-fiscal/excel` |
| `documentos.ver` | ✔ | ✔ | ✔ | | `GET /api/documentos`, `/excel`, `/observaciones`, `/buscar`, `/:id` (todos los clientes, como el ASP) |
| `documentos.editar` | ✔ | ✔ | ✔ | | `POST /api/documentos`, `PUT /api/documentos/:id`, `GET /api/documentos/direccion`, `POST /api/documentos/asignar-chileexpress` |
| `documentos.eliminar` | ✔ | ✔ | ✔ | | `DELETE /api/documentos/:id` |
| `controlPagos.ver` | ✔ | ✔ | ✔ | ✔ | `GET /api/control-pagos`, `GET /api/control-pagos/excel/{reembolso,cobros}` |
| `controlPagos.editar` | ✔ | ✔ | ✔ | | `POST /api/control-pagos/reembolso`, `POST /api/control-pagos/cobro` (el ASP no limita la asignación por perfil; el perfil 4 queda solo de consulta por decisión del usuario, 2026-12-15) |
| `flujoCaja.ver` | ✔ | | ✔ | ✔ | `GET /api/flujo-caja/costos` (Costos Adicionales) |
| `flujoCaja.resultados` | ✔ | | | | `GET /api/flujo-caja/reporte`, `GET /api/flujo-caja/excel`, `GET /api/flujo-caja/clientes` (en el ASP los resultados solo se muestran al perfil 0) |
| `flujoCaja.editar` | ✔ | | ✔ | | `PUT /api/flujo-caja/costos`, `PUT /api/flujo-caja/uf` (el perfil 4 queda solo de consulta por decisión del usuario, 2026-12-15) |
| `productos.ver` | ✔ | ✔ | ✔ | | `GET /api/productos`, `/estados`, `/excel`, `/excel-prett`, `/etiquetas` (Listado Maestro del cliente activo); `GET /api/certificados/masivos` (Certificados Masivos, con los mismos filtros) |
| `productos.editar` | ✔ | ✔ | ✔ | | `POST /api/productos/asignar` (como el ASP: perfiles 0, 1 y 3) |
| `productos.eliminar` | ✔ | ✔ | ✔ | | `POST /api/productos/eliminar` (como el ASP: perfiles 0, 1 y 3) |
| `reporteEntregas.ver` | ✔ | ✔ | ✔ | ✔ | `GET /api/reporte-entregas`, su hoja y su Word ("Reporte Entregas" está en los dos menús de `home.asp`) |
| `reporteGestion.ver` | ✔ | | | | `GET /api/reporte-gestion` (en `home.asp` solo en el bloque del perfil 0) |
| `reporteDigitacion.ver` | ✔ | | | | `GET /api/reporte-digitacion` (en `home.asp` solo en el bloque del perfil 0; no depende del cliente activo) |
| `reporteValija.ver` | ✔ | | ✔ | | `GET /api/reporte-valija` (en `home.asp` en el bloque de los perfiles 0 y 3; exige cliente activo) |
| `horarios.ver` | ✔ | | | | `GET /api/horarios` (Horarios de Acceso; en `home.asp` solo en el bloque del perfil 0; no depende del cliente activo) |
| `horarios.editar` | ✔ | | | | `PUT /api/horarios/:id` |
| `contribuciones.ver` | ✔ | ✔ | ✔ | | `GET /api/contribuciones` (en `home.asp` en el bloque de los perfiles 0, 1 y 3; no depende del cliente activo) |
| `contribuciones.editar` | ✔ | ✔ | ✔ | | `PUT /api/contribuciones` |
| `despachoCorreo.imprimir` | ✔ | ✔ | ✔ | | `GET /api/despacho-correo/pendientes`, `POST /api/despacho-correo/masivo` (todos los clientes, como el ASP) |
| `despachoCorreo.reimprimir` | ✔ | ✔ | ✔ | | `GET /api/despacho-correo/reimpresion`, `POST /api/despacho-correo/reimpresion/:id` (exige cliente activo) |
| `chileExpress.generar` | ✔ | ✔ | ✔ | | `GET /api/chile-express`, `GET /api/chile-express/excel` (Genera Excel ChileExpress; todos los clientes, como el ASP; no depende del cliente activo) |
| `archivoRegistro.generar` | ✔ | ✔ | ✔ | | `GET /api/archivo-registro`, `POST /api/archivo-registro/vista-previa`, `POST /api/archivo-registro/generar`, `GET /api/archivo-registro/envios/:correlativo` (Genera Archivo TXT; exige cliente activo) |
| `generaDvd.generar` | ✔ | ✔ | ✔ | | `GET /api/genera-dvd/excel`, `POST /api/genera-dvd/zip` (Genera DVD; en `home.asp` en PROCESOS para los perfiles 0, 1 y 3; exige cliente activo) |
| `cargaBanco.cargar` | ✔ | ✔ | ✔ | | `POST /api/carga-banco` (Carga de banco; exige cliente activo) |
| `reingreso.ver` | ✔ | ✔ | ✔ | | `GET /api/reingreso/catalogos`, `GET /api/reingreso/:ppu` (Formulario Reingreso; exige cliente activo salvo las listas) |
| `reingreso.editar` | ✔ | ✔ | ✔ | | `POST /api/reingreso`, `PUT /api/reingreso/:ppu` |
| `reingreso.eliminar` | ✔ | ✔ | ✔ | | `DELETE /api/reingreso/:ppu` |
| `alzamiento.ver` | ✔ | ✔ | ✔ | | `GET /api/alzamiento/catalogos`, `GET /api/alzamiento/:ppu` (Formulario Alzamiento; exige cliente activo salvo las listas); `GET /api/impresos/alzamiento/:maestroId` (Imprimir Solicitud) |
| `alzamiento.editar` | ✔ | ✔ | ✔ | | `POST /api/alzamiento`, `PUT /api/alzamiento/:ppu` |
| `alzamiento.eliminar` | ✔ | ✔ | ✔ | | `DELETE /api/alzamiento/:ppu` |
| `reingresoMeraTenencia.ver` | ✔ | ✔ | ✔ | | `GET /api/reingreso-mera-tenencia/catalogos`, `GET /api/reingreso-mera-tenencia/:ppu` (Formulario Reingreso Mera Tenencia; exige cliente activo salvo las listas); `GET /api/impresos/solicitudMeraTenencia/:maestroId` (Imprimir Solicitud; basta este permiso o el del otro formulario de Mera Tenencia) |
| `reingresoMeraTenencia.editar` | ✔ | ✔ | ✔ | | `POST /api/reingreso-mera-tenencia`, `PUT /api/reingreso-mera-tenencia/:ppu` |
| `reingresoMeraTenencia.eliminar` | ✔ | ✔ | ✔ | | `DELETE /api/reingreso-mera-tenencia/:ppu` |
| `meraTenencia.ver` | ✔ | ✔ | ✔ | | `GET /api/mera-tenencia/catalogos`, `GET /api/mera-tenencia/nueva`, `GET /api/mera-tenencia/nombre-rut/:rut`, `GET /api/mera-tenencia/:ppu`, `GET /api/mera-tenencia/registro/:id` y `…/archivos`, `GET /api/mera-tenencia/contrato/:nroOperacion` (Formulario Mera Tenencia; exige cliente activo salvo las listas y el nombre por RUT); `GET /api/impresos/solicitudMeraTenencia/:maestroId` (Imprimir Solicitud; basta este permiso o el del otro formulario de Mera Tenencia) |
| `meraTenencia.editar` | ✔ | ✔ | ✔ | | `POST /api/mera-tenencia`, `PUT /api/mera-tenencia/registro/:id`, `POST /api/mera-tenencia/contrato/:nroOperacion` (Crear Mera Tenencias). `POST /api/mera-tenencia/registro/:id/copiar-reingreso` exige `meraTenencia.ver` y `reingresoMeraTenencia.editar` |
| `meraTenencia.eliminar` | ✔ | ✔ | ✔ | | `DELETE /api/mera-tenencia/registro/:id` |
| `primeraInscripcion.ver` | ✔ | ✔ | ✔ | | `GET /api/impresos/solicitudPrimeraInscripcion/:maestroId` (Impr.Solicitud; los de Transferencia, `GET /api/impresos/:documento/:maestroId` con `solicitudTransferencia`, `tgr23` o `solicitudAlzamiento`, piden `transferencia.ver`; los fondos `GET /api/impresos/fondos/:nombre` solo piden sesión y cliente activo), `POST /api/certificados/primeraInscripcion/:tipo` (Cert.L., Cert.Copec, Aut.TAG; también `transferencia.ver` para los de Transferencia; las imágenes `GET /api/certificados/imagenes/:nombre` solo piden sesión y cliente activo), `GET /api/primera-inscripcion/catalogos`, `GET /api/primera-inscripcion/nueva`, `GET /api/primera-inscripcion/buscar`, `GET /api/primera-inscripcion/modelos/:marcaId`, `GET /api/primera-inscripcion/cit/:codigo`, `GET /api/primera-inscripcion/cliente-rut/:rut`, `GET /api/primera-inscripcion/:id` (Formulario Primera Inscripción; exige cliente activo salvo las listas, modelos, CIT y RUT) |
| `primeraInscripcion.editar` | ✔ | ✔ | ✔ | | `POST /api/primera-inscripcion`, `PUT /api/primera-inscripcion/:id` |
| `primeraInscripcion.eliminar` | ✔ | ✔ | ✔ | | `DELETE /api/primera-inscripcion/:id` |
| `transferencia.ver` | ✔ | ✔ | ✔ | | `GET /api/transferencia/catalogos`, `GET /api/transferencia/formulario-nuevo`, `GET /api/transferencia/modelos/:marcaId`, `GET /api/transferencia/direccion/:rut`, `GET /api/transferencia/:ppu` y las mismas rutas en `/api/transferencia-banco` (Formulario Transferencia y Transferencia a Banco; exige cliente activo salvo las listas, los modelos y la dirección por RUT) |
| `transferencia.editar` | ✔ | ✔ | ✔ | | `POST /api/transferencia`, `PUT /api/transferencia/:ppu` y las mismas en `/api/transferencia-banco` (con la casilla Alzamiento crea también el Alzamiento de la placa) |
| `transferencia.eliminar` | ✔ | ✔ | ✔ | | `DELETE /api/transferencia/:ppu`, `DELETE /api/transferencia-banco/:ppu` |
| `entregas.ver` | ✔ | ✔ | ✔ | | `GET /api/entregas/:producto`, `GET /api/entregas/:producto/:ano/:correlativo` (menú ENTREGAS y hoja impresa; exige cliente activo) |
| `entregas.entregar` | ✔ | ✔ | ✔ | | `POST /api/entregas/:producto` (marca las filas como entregadas; exige también `entregas.ver`) |

`POST /api/listas/:lista` (agregar un ítem a una lista de los formularios) no tiene permiso propio: basta el `editar` de alguno de los formularios que muestran esa lista (`api/src/modules/listas/listas.config.ts`).

Un perfil que la API no conoce **no puede iniciar sesión** (mismo mensaje genérico que una clave
incorrecta). Se agregan permisos a medida que se migra cada módulo, siguiendo la tabla del §1.

## 3. Cliente activo

En el ASP, cualquier usuario puede elegir cualquier cliente activo de `spListaClientes` y la
página acepta el `ClienteID` que envía el navegador sin validarlo. En la API:

- En el inicio el usuario presiona el logo del cliente (orden de `Clientes.orden`, como en el ASP).
- `PUT /api/auth/clave` (Cambio de Clave) no pide permiso: cualquier usuario con sesión cambia solo la suya.
- `PUT /api/auth/cliente` comprueba en el servidor que el cliente exista y esté activo, y lo
  guarda en la sesión (cookie firmada). Las demás rutas lo leen de la sesión, nunca del cliente.
- Si en el futuro un usuario debe ver solo algunos clientes, el cambio queda en
  `clientes.service.ts` (`findActivo`) con un SP que entregue los clientes por usuario.

## 4. Pendiente de confirmar

- Si existen perfiles distintos de 0, 1, 3 y 4 (un perfil desconocido no puede iniciar sesión).
- Si el perfil 1 tiene realmente acceso al menú de propuestas (hoy no lo ve; se asumió sin acceso).
