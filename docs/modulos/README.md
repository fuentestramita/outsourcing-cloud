# Fichas de módulos migrados

Una ficha por módulo, con tres secciones fijas:

1. **Mapeo ASP → sistema nuevo**: qué hacía cada página, endpoint o consulta original y qué la reemplaza;
   qué se conservó tal cual, qué cambió y qué quedó fuera de alcance.
2. **Decisiones y excepciones**: por qué se resolvió un caso borde de cierta forma, particularidades de
   datos heredados y dependencias externas delicadas (ADR ligeros).
3. **Estado y deuda técnica**: qué está probado, qué falta validar y qué soluciones temporales quedan
   pendientes.

Plantilla: [_plantilla.md](_plantilla.md). `MIGRACION.md` mantiene el resumen y el registro general de
decisiones; el detalle de cada módulo vive aquí.

## Índice y estado

Estados: ✅ probado por el usuario · 🟨 hecho, falta aplicar scripts o revisión del usuario · 🔧 en curso · ⬜ pendiente.

| Módulo | Ficha | ASP | Scripts BD | Estado |
|---|---|---|---|---|
| Transversal (login, sesión, permisos, cliente activo, digitación) | [transversal.md](transversal.md) | `login.asp`, `home.asp`, `validalogin.asp`, `marcaHorario.asp` | 001, 002, 010 | ✅ |
| Propuestas y Contratos | [propuestas-contratos.md](propuestas-contratos.md) | `lstPropuestas`, `frmPropuestas`, `lstContratos`, `frmContratos` | 003, 004 | ✅ Propuestas · 🟨 Contratos |
| Control de entregas | [control-entregas.md](control-entregas.md) | `lstControlEntregas` | 005 | 🟨 |
| PDF Entrega | [pdf-entrega.md](pdf-entrega.md) | `lstPDFEntrega` | — | 🟨 |
| Claves con hash y Cambio de Clave | [cambio-clave.md](cambio-clave.md) | `CambioClave.asp`, `spLogin` | 058 | 🟨 |
| Certificados Leasing, Copec y TAG | [certificados.md](certificados.md) | `CertificadoLeasing`, `CertificadoLeasingCopec`, `CertificadoTAG` | 048 | 🟨 |
| Formularios impresos (Solicitudes, TGR23, Alzamiento, Mera Tenencia) | [impresos.md](impresos.md) | `printSolicitud`, `printSolicitudTransfer`, `printTGR23`, `printAlzamientoTransferencia`, `printAlzamiento`, `printSolicitudMeraTenencia` | 049, 050 | 🟨 |
| Liquidaciones y Facturas | [liquidaciones-facturas.md](liquidaciones-facturas.md) | `lstLiquidaciones`, `frmLiquidaciones`, `lstCargaFacturas`, `frmCargaFacturas` | 006 | 🟨 |
| Histórico de carga | [historico-carga.md](historico-carga.md) | `lstHistoricoCarga` | 007–009 | ✅ |
| Búsqueda de direcciones | [direcciones.md](direcciones.md) | `lstBuscaDireccion` | 011 | ✅ |
| Reporte de consultas Limbo | [consultas-limbo.md](consultas-limbo.md) | `lstReporteConsultasLimbo` | 012 | ✅ |
| Avalúo fiscal | [avaluo-fiscal.md](avaluo-fiscal.md) | `lstAvaluoFiscal` | 013 | ✅ |
| Documentos | [documentos.md](documentos.md) | `vwDocumentos`, `vwDocumentosExcel`, `frmDocumento` | 014–016 | 🟨 |
| Control de pagos | [control-pagos.md](control-pagos.md) | `lstControlPagos`, `lstControlPagosExcel` | 017–021 | 🟨 |
| Flujo de caja | [flujo-caja.md](flujo-caja.md) | `lstFlujoCaja`, `lstFlujoCajaExcel` | 022 | 🟨 |
| Productos (Listado Maestro) | [productos.md](productos.md) | `lstProductos`, `lstProductosExcel`, `lstArchivoPrettExcel`, `EtiquetasExcel` | 023–028 | 🟨 |
| Reporte de Entregas | [reporte-entregas.md](reporte-entregas.md) | `lstReporteEntrega`, `vwLEntregaWord`, `vwLEntregaTRWord`, `vwListadoEntregaRIWord`, `vwLEntregaTR` | 029, 030, 052 | 🟨 |
| Reporte de Gestión | [reporte-gestion.md](reporte-gestion.md) | `lstReporteGestion` | 031 | 🟨 |
| Reporte de Digitación | [reporte-digitacion.md](reporte-digitacion.md) | `lstReporteDigitacion` | 032, 033 | 🟨 |
| Reporte Valija | [reporte-valija.md](reporte-valija.md) | `lstReporteValija`, `lstReporteValijaPrint` | 034 | 🟨 |
| Horarios de Acceso | [horarios.md](horarios.md) | `horariosUsuarios` | 035 | 🟨 |
| Contribuciones | [contribuciones.md](contribuciones.md) | `contribuciones` | 036 | 🟨 |
| Despacho Correo | [despacho-correo.md](despacho-correo.md) | `printDespachoCorreo`, `pagPrintDespachoCorreo` | 037 | 🟨 |
| Genera Excel ChileExpress | [chile-express.md](chile-express.md) | `vwChileExpress` | 038 | 🟨 |
| Genera Archivo TXT | [archivo-registro.md](archivo-registro.md) | `lstArchivoEnviar`, `ArchivoRegistro` | 039 | 🟨 |
| Genera DVD | [genera-dvd.md](genera-dvd.md) | `lstGeneraDVD`; `api-file` v2 `enlace-zip` y `zip` | 051 | 🟨 |
| Carga de banco | [carga-banco.md](carga-banco.md) | `carga`, `upload` y las 8 `carga*` de cada producto | 040 | 🟨 |
| Formulario Reingreso | [reingreso.md](reingreso.md) | `frmReingreso`, `ajaxExistePPU` | 041 | 🟨 |
| Formulario Alzamiento | [alzamiento.md](alzamiento.md) | `frmAlzamiento` | 042 | 🟨 |
| Formulario Reingreso Mera Tenencia | [reingreso-mera-tenencia.md](reingreso-mera-tenencia.md) | `frmReingresoMeraTenencia` | 043 | 🟨 |
| Formulario Mera Tenencia | [mera-tenencia.md](mera-tenencia.md) | `frmMeraTenencia` | 044, 053 | 🟨 |
| Agregar a las listas (botones "?") | [listas.md](listas.md) | `ajaxInsertValorCombo` | 054 | 🟨 |
| Formulario Primera Inscripción | [primera-inscripcion.md](primera-inscripcion.md) | `frmPrimeraInscripcion` | 045 | 🟨 |
| Formulario Transferencia | [transferencia.md](transferencia.md) | `frmTransferencia` | 046 | 🟨 |
| Formulario Transferencia a Banco | [transferencia-banco.md](transferencia-banco.md) | `frmTransferenciaBanco` | 056, 057 | 🟨 |
| Entregas (4 pantallas) | [entregas.md](entregas.md) | `vwListadoEntrega`, `vwListadoEntregaTR`, `vwListadoEntregaTRBco`, `vwListadoEntregaRI` | 047 | 🟨 |
| Archivos (descarga de PDF) | [archivos.md](archivos.md) | `FileExists` y enlaces `./PDFS/…` de cada página; `api-file` v2 (C#) | — | 🟨 Formularios, listados, PDF Entrega y Genera DVD hechos; `api-file` v2 publicado; falta publicar el ZIP de Genera DVD |

## Deuda técnica transversal

Afecta a varios módulos; cada ficha la menciona cuando le toca.

| Tema | Situación | Dónde se resuelve |
|---|---|---|
| Descarga de PDF | Hecha en formularios y listados; `api-file` v2 ya funciona en producción; falta probarlo desde la API Node con un archivo real. Propuestas y Contratos solo muestran el nombre (como el ASP). | [archivos.md](archivos.md) y `MIGRACION.md`, "Descarga de PDF". |
| Subida de PDF desde los formularios | No se migra ("Cargar PDF" y "?" de los campos Pdf, `CargaPDF.asp`). | Descartada (decisión del usuario, 2026-12-18). |
| Rate limit en memoria | Sirve con una sola instancia. | Almacén compartido (Redis) al desplegar en Azure. |
| ~~Formato de fecha de la sesión~~ | **Resuelto (2026-12-17):** el pool de la API abre cada conexión con `dateFormat: 'dmy'` (`api/src/db/pool.ts`), como la sesión en español del ASP; probado con el usuario de la API (`05/12/2026` → 5 de diciembre). Antes el driver usaba `mdy` y los SP originales que guardan o comparan textos `dd/mm/aaaa` sin estilo 103 fallaban con días mayores que 12 o invertían día y mes (casos vistos: `spListadoDespachoCorreo` y `FechaPadron`/`FechaEntregaValija` en `spInsertTransferenciaBanco`). El `SET DATEFORMAT dmy` de `spListadoDespachoCorreo_v2` queda, sin efecto. | En los `_v2` nuevos, no usar literales `aaaa-mm-dd` con `datetime` (en `dmy` se leen como año-día-mes); usar `aaaammdd` o `CONVERT(…, 103)`. |
| Scripts sin aplicar | 014–022 según el estado de cada módulo; 023–037 aplicados y probados en lectura (2026-12-15 y 16); 038 y 039 aplicados y probados en lectura (039 aplicado por Claude); 040 a 047 aplicados por Claude. | El usuario los aplica y prueba en la UI. |
| Contraseñas en texto plano | El sistema nuevo usa hash argon2id ([cambio-clave.md](cambio-clave.md)). `Users.password` sigue en texto plano para el ASP. | Vaciarla al apagar el ASP. |
| Pruebas ASP vs nuevo | No hay comparación automática de resultados. | Fase 4. |
