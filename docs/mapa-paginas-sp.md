# Mapa página → SP

> Generado el 2026-12-14 a partir de la carpeta `outsourcing` (solo lectura). Considera las llamadas a
> funciones de `odbc.asp` en el código de servidor sin comentar, y los SP o SQL escritos directamente en la
> página. "Por include" son los SP que la página ejecuta a través de `common/general.asp`
> (`spGetIcono`), `common/validalogin.asp` (`spValidaHorario`) o `common/utilidades.asp` (`spCMB<sufijo>`).
> El detalle de cada SP está en [catalogo-sp.md](catalogo-sp.md).

## Resumen

| Grupo | Páginas | Sin ningún SP propio | Usan funciones concatenadas | Obsoletas o duplicadas (a confirmar) |
|---|---|---|---|---|
| ajax* | 7 | 0 | 6 | 0 |
| frm* | 13 | 0 | 13 | 0 |
| lst* | 27 | 0 | 24 | 0 |
| vw* | 14 | 1 | 12 | 0 |
| print* | 10 | 2 | 8 | 0 |
| carga* | 12 | 1 | 0 | 0 |
| upload* | 2 | 2 | 0 | 0 |
| Certificado* | 5 | 0 | 5 | 1 |
| otros | 30 | 10 | 15 | 6 |
| common | 10 | 6 | 4 | 1 |

Columna **Sesión**: `validalogin` = incluye `common/validalogin.asp` (sesión + `spValidaHorario`); `propio` = revisa la sesión en la misma página, sin horario; **no** = se puede abrir sin iniciar sesión.

**Páginas que se pueden abrir sin sesión** (48): `ajaxExistePPU.asp`, `ajaxExistePrimeraCliente.asp`, `ajaxInsertValorCombo.asp`, `ajaxListadoPrimeraInscripcion.asp`, `ajaxTraeCIT.asp`, `ajaxTraeDireccion.asp`, `ajaxTraeModelos.asp`, `ArchivoRegistro.asp`, `CambioClave.asp`, `Carga.asp`, `CargaPDF.asp`, `CertificadoLeasing.asp`, `CertificadoLeasingCopec.asp`, `CertificadosMasivos - copia.asp`, `CertificadosMasivos.asp`, `contribuciones.asp`, `contribuciones2.asp`, `contribucionesN.asp`, `Copia de printSolicitudMeraTenencia.asp`, `DesmarcaTieneListado.asp`, `ejemplo2.asp`, `EtiquetasExcel.asp`, `EtiquetasExcel2.asp`, `exportaexcel.asp`, `ExportaLimbo.old.asp`, `lstAjusteCaja.asp`, `lstArchivoPrettExcel.asp`, `lstProductosExcel.asp`, `lstReporteDigitacion.asp`, `lstReporteValija.asp`, `lstReporteValijaPrint.asp`, `marcaHorario.asp`, `pdf.asp`, `pdfReader.asp`, `Print.asp`, `printAlzamiento.asp`, `printAlzamientoTransferencia.asp`, `printConDiv.asp`, `printDespachoCorreo.asp`, `printSinDiv.asp`, `printSolicitud.asp`, `printSolicitudMeraTenencia.asp`, `printSolicitudTransfer.asp`, `printTGR23.asp`, `reparte.asp`, `Transferencia.asp`, `upload.asp`, `uploadCAV.asp`. Incluye los 7 `ajax*` (uno inserta datos), las subidas (`upload.asp`, `uploadCAV.asp`, `CargaPDF.asp`) y las impresiones. En la API **todo endpoint exige sesión y horario**, salvo login y salud.

Páginas marcadas como obsoletas o duplicadas (no migrar sin confirmar): `CertificadosMasivos - copia.asp`, `contribuciones2.asp`, `Copia de printSolicitudMeraTenencia.asp`, `ejemplo2.asp`, `EtiquetasExcel2.asp`, `ExportaLimbo.old.asp`, `prueba.asp`, `common/general.old.asp`.

## ajax*

| Página | Líneas | Sesión | SP propios | Por include | Otros accesos | Enlaza a |
|---|---|---|---|---|---|---|
| `ajaxExistePPU.asp` | 48 | **no** | `spGetDatosPrimeraInscripcion`, `spTraeDatosAlzamiento`, `spTraeDatosMeraTenencia`, `spTraeDatosReingreso`, `spTraeDatosReingresoMeraTenencia`, `spTraeDatosTransferencia` | `spGetIcono` | — | — |
| `ajaxExistePrimeraCliente.asp` | 13 | **no** | `spBuscarParFacturaRut` | `spGetIcono` | — | — |
| `ajaxInsertValorCombo.asp` | 16 | **no** | `spCMBInsert{sufijoProcedimiento}` | `spGetIcono` | — | — |
| `ajaxListadoPrimeraInscripcion.asp` | 63 | **no** | `spGetListadoDatosPrimeraInscripcion` | `spGetIcono` | — | — |
| `ajaxTraeCIT.asp` | 44 | **no** | `spBuscaCodigoCIT` | `spGetIcono` | — | — |
| `ajaxTraeDireccion.asp` | 76 | **no** | `spSelDatosPersona`, `spTraeUltimaDireccionCliente` | `spGetIcono` | — | — |
| `ajaxTraeModelos.asp` | 24 | **no** | `spListaModelosPorMarca` | `spGetIcono` | — | — |

## frm*

| Página | Líneas | Sesión | SP propios | Por include | Otros accesos | Enlaza a |
|---|---|---|---|---|---|---|
| `frmAlzamiento.asp` | 1220 | validalogin | `spDeleteTransferencia`, `spDigitacion`, `spInsertAlzamiento`, `spListaEstados`, `spListadoMonto`, `spObervacionesLimbo`, `spTraeDatosAlzamiento`, `spTraeDatosVehiculo`, `sp_ListaProductosPPU` | `spGetIcono`, `spValidaHorario` | COM: `Scripting.FileSystemObject` | `ajaxExistePPU.asp`, `frmPrimeraInscripcion.asp`, `frmTransferencia.asp`, `home.asp`, `lstProductos.asp`, `marcaHorario.asp`, `printAlzamiento.asp` |
| `frmCargaFacturas.asp` | 241 | validalogin | `spu_DEL_FacturaEmitida`, `spu_INS_FacturaEmitida`, `spu_SEL_FacturaEmitida` | `spGetIcono`, `spValidaHorario` | — | `home.asp`, `lstCargaFacturas.asp` |
| `frmContratos.asp` | 181 | validalogin | `spu_DEL_ContratoAnexo`, `spu_INS_ContratoAnexo`, `spu_SEL_ContratoAnexo` | `spGetIcono`, `spValidaHorario` | — | `home.asp`, `lstContratos.asp` |
| `frmControlEntregas.asp` | 235 | validalogin | `spu_DEL_ControlEntrega`, `spu_INS_ControlEntrega`, `spu_SEL_ControlEntrega` | `spGetIcono`, `spValidaHorario` | — | `home.asp`, `lstControlEntregas.asp` |
| `frmDocumento.asp` | 1209 | validalogin | `spDatosCargaDespacho`, `spDatosMaestroDocumento`, `spDeleteMaestroDocumento`, `spInsertDocumento`, `sp_selectObservacionesCorreo` | `spGetIcono`, `spValidaHorario` | COM: `Scripting.FileSystemObject` | `ajaxTraeDireccion.asp`, `home.asp`, `marcaHorario.asp`, `vwDocumentos.asp`, `vwdocumentos.asp` |
| `frmLiquidaciones.asp` | 223 | validalogin | `spu_DEL_Liquidacion`, `spu_INS_Liquidacion`, `spu_SEL_Liquidacion` | `spGetIcono`, `spValidaHorario` | — | `home.asp`, `lstLiquidaciones.asp` |
| `frmMeraTenencia.asp` | 1836 | validalogin | `spCalidadMeroTenedor`, `spDatosMeraNroContrato`, `spDeleteTransferencia`, `spDigitacion`, `spGetDatosCliente`, `spGetDatosPrimeraInscripcion`, `spInsertMeraTenencia`, `spListaEstados`, `spListaMarca`, `spListaModelos`, `spListaNotarios`, `spListaObservaciones`, `spListaTipoDocumentos`, `spListaTipoVehiculo`, `spListaTituloMeraTenencia`, `spListadoMonto`, `spNaturalezaDocumento`, `spObervacionesLimbo`, `spTraeDatosMTEspecifica`, `spTraeDatosMeraTenencia`, `spTraeListaPPUContrato`, `sp_ListaProductosPPU` | `spCMB{a_SufijoProcedimiento}`, `spGetIcono`, `spValidaHorario` | COM: `Scripting.FileSystemObject` | `ajaxExistePPU.asp`, `ajaxTraeDireccion.asp`, `frmReingresoMeraTenencia.asp`, `home.asp`, `lstProductos.asp`, `marcaHorario.asp`, `printSolicitudMeraTenencia.asp` |
| `frmPrimeraInscripcion.asp` | 4203 | validalogin | `spDatosCargaDespacho`, `spDeletePrimeraInscripcion`, `spDigitacion`, `spGetDatosCliente`, `spGetDatosPrimeraInscripcion`, `spInsertDespacho`, `spInsertPrimeraInscripcion`, `spListaMarca`, `spListaModelos`, `spListadoMonto`, `spObervacionesLimbo`, `spSELValidaChasis`, `spSELValidaMotor`, `spSelectDespacho`, `sp_ListaProductosPPU`, `sp_selectObservacionesCorreo` | `spCMB{a_SufijoProcedimiento}`, `spGetIcono`, `spValidaHorario` | COM: `Scripting.FileSystemObject` | `CertificadoLeasing.asp`, `CertificadoLeasingCopec.asp`, `CertificadoTAg.asp`, `ajaxExistePPU.asp`, `ajaxExistePrimeraCliente.asp`, `ajaxTraeCIT.asp`, `ajaxTraeDireccion.asp`, `ajaxTraeModelos.asp`, `home.asp`, `lstProductos.asp`, `marcaHorario.asp`, `printSolicitud.asp` |
| `frmPropuestas.asp` | 185 | validalogin | `spu_DEL_Propuesta`, `spu_INS_Propuesta`, `spu_SEL_Propuesta` | `spGetIcono`, `spValidaHorario` | — | `home.asp`, `lstPropuestas.asp` |
| `frmReingreso.asp` | 904 | validalogin | `spDeleteRechazos`, `spDeleteTransferencia`, `spDigitacion`, `spInsertRechazos`, `spInsertReingreso`, `spListaEstados`, `spObervacionesLimbo`, `spTraeDatosRechazo`, `spTraeDatosReingreso`, `sp_ListaProductosPPU` | `spGetIcono`, `spValidaHorario` | COM: `Scripting.FileSystemObject` | `ajaxExistePPU.asp`, `home.asp`, `lstProductos.asp`, `marcaHorario.asp` |
| `frmReingresoMeraTenencia.asp` | 1204 | validalogin | `spCalidadMeroTenedor`, `spDeleteTransferencia`, `spDigitacion`, `spGetDatosCliente`, `spInsertReingresoMeraTenencia`, `spListaEstados`, `spListaMarca`, `spListaModelos`, `spListaNotarios`, `spListaObservaciones`, `spListaTipoDocumentos`, `spListaTipoVehiculo`, `spListaTituloMeraTenencia`, `spNaturalezaDocumento`, `spObervacionesLimbo`, `spTraeDatosReingresoMeraTenencia`, `sp_ListaProductosPPU` | `spCMB{a_SufijoProcedimiento}`, `spGetIcono`, `spValidaHorario` | COM: `Scripting.FileSystemObject` | `ajaxExistePPU.asp`, `frmMeraTenencia.asp`, `home.asp`, `lstProductos.asp`, `marcaHorario.asp`, `printSolicitudMeraTenencia.asp` |
| `frmTransferencia.asp` | 3649 | validalogin | `spDatosCargaDespacho`, `spDeleteTransferencia`, `spDigitacion`, `spExisteAlzamiento`, `spGetDatosCliente`, `spInsertAlzamiento`, `spInsertTransferenciaBanco`, `spListaEstados`, `spListaMarca`, `spListaModelos`, `spListaNotarios`, `spListaObservaciones`, `spListaTipoDocumentos`, `spListaTipoVehiculo`, `spListadoMonto`, `spObervacionesLimbo`, `spTraeDatosTransferencia`, `sp_ListaProductosPPU`, `sp_selectObservacionesCorreo` | `spGetIcono`, `spValidaHorario` | COM: `Scripting.FileSystemObject` | `CertificadoLeasing.asp`, `CertificadoLeasingCopec.asp`, `ajaxExistePPU.asp`, `ajaxTraeDireccion.asp`, `ajaxTraeModelos.asp`, `frmAlzamiento.asp`, `frmPrimeraInscripcion.asp`, `home.asp`, `lstProductos.asp`, `marcaHorario.asp`, `preLlenaTrans.asp`, `printAlzamientoTransferencia.asp` (+2) |
| `frmTransferenciaBanco.asp` | 2883 | validalogin | `spDatosCargaDespacho`, `spDeleteTransferencia`, `spDigitacion`, `spExisteAlzamiento`, `spGetDatosCliente`, `spInsertAlzamiento`, `spInsertTransferenciaBanco`, `spListaEstados`, `spListaMarca`, `spListaModelos`, `spListaNotarios`, `spListaObservaciones`, `spListaTipoDocumentos`, `spListaTipoVehiculo`, `spListadoMonto`, `spObervacionesLimbo`, `spTraeDatosTransferenciaBanco`, `sp_ListaProductosPPU`, `sp_selectObservacionesCorreo` | `spGetIcono`, `spValidaHorario` | COM: `Scripting.FileSystemObject` | `ajaxExistePPU.asp`, `ajaxTraeDireccion.asp`, `ajaxTraeModelos.asp`, `frmPrimeraInscripcion.asp`, `home.asp`, `lstProductos.asp`, `marcaHorario.asp`, `preLlenaTrans.asp`, `printAlzamientoTransferencia.asp`, `printSolicitudTransfer.ASP`, `printTGR23.asp` |

## lst*

| Página | Líneas | Sesión | SP propios | Por include | Otros accesos | Enlaza a |
|---|---|---|---|---|---|---|
| `lstAjusteCaja.asp` | 1390 | **no** | `spInsertCostoMensual`, `spListaClientes`, `spListaCostosAdicionales`, `spListaTipoSolicitud`, `sp_ListaAjuste`, `sp_Meses` | `spGetIcono` | COM: `MSGraph.Chart` | `home.asp`, `lstControlPagos.asp` |
| `lstArchivoEnviar.asp` | 312 | validalogin | `spDigitacion`, `spGetUltimoCorrelativo`, `spListadoRegistroEnviar` | `spGetIcono`, `spValidaHorario` | — | `ArchivoRegistro.asp`, `home.asp`, `marcaHorario.asp` |
| `lstArchivoPrettExcel.asp` | 604 | **no** | `spCalidadMeroTenedor`, `spGetDatosCliente`, `spListaEstados`, `spListaMarca`, `spListaModelos`, `spListaNotarios`, `spListaObservaciones`, `spListaTipoDocumentos`, `spListaTipoVehiculo`, `spListaTituloMeraTenencia`, `spListadoProductoNew`, `spNaturalezaDocumento` | `spGetIcono` | responde `application/vnd.ms-excel` | `home.asp` |
| `lstAvaluoFiscal.asp` | 130 | validalogin | `spDigitacion`, `spListadoAvaluoFiscal` | `spGetIcono`, `spValidaHorario` | COM: `scripting.filesystemobject` | `home.asp`, `marcaHorario.asp` |
| `lstBuscaDireccion.asp` | 219 | validalogin | `spTraeDireccionPorRut` | `spGetIcono`, `spValidaHorario` | — | `home.asp` |
| `lstCargaFacturas.asp` | 317 | validalogin | `spu_SEL_FacturasEmitidas` | `spGetIcono`, `spValidaHorario` | COM: `Scripting.FileSystemObject` | `frmCargaFacturas.asp`, `home.asp` |
| `lstContratos.asp` | 183 | validalogin | `spu_SEL_ContratosAnexos` | `spGetIcono`, `spValidaHorario` | — | `frmContratos.asp`, `home.asp` |
| `lstControlEntregas.asp` | 295 | validalogin | `spu_SEL_ControlesEntregas` | `spGetIcono`, `spValidaHorario` | COM: `Scripting.FileSystemObject` | `frmControlEntregas.asp`, `home.asp` |
| `lstControlPagos.asp` | 1847 | validalogin | `spDigitacion`, `spGrabaCobros`, `spGrabaReembolso`, `spListadoControlPago` | `spGetIcono`, `spValidaHorario` | — | `home.asp`, `lstControlPagosExcel.asp`, `marcaHorario.asp` |
| `lstControlPagosExcel.asp` | 1518 | validalogin | `spListadoControlPago` | `spGetIcono`, `spValidaHorario` | responde `application/vnd.ms-excel` | `home.asp`, `lstControlPagos.asp` |
| `lstFlujoCaja.asp` | 1394 | propio | `spDigitacion`, `spInsertCostoMensual`, `spInsertValorUF`, `spListaClientes`, `spListaClientesFlujo`, `spListaCostosAdicionales`, `spListaTipoSolicitud`, `spSelectValorUF`, `spValoresProducto`, `spValoresReembolso`, `spValoresServicio`, `sp_Meses` | `spGetIcono` | COM: `MSGraph.Chart`; responde `application/vnd.ms-excel` | `home.asp`, `lstControlPagos.asp`, `lstFlujoCajaExcel.asp`, `marcaHorario.asp` |
| `lstFlujoCajaExcel.asp` | 1263 | propio | `spDigitacion`, `spInsertCostoMensual`, `spInsertValorUF`, `spListaClientes`, `spListaClientesFlujo`, `spListaCostosAdicionales`, `spListaTipoSolicitud`, `spSelectValorUF`, `spValoresProducto`, `spValoresReembolso`, `spValoresServicio`, `sp_Meses` | `spGetIcono` | COM: `MSGraph.Chart`; responde `application/vnd.ms-excel` | `home.asp` |
| `lstGeneraDVD.asp` | 1338 | validalogin | `spDigitacion`, `spListaArchivosDVD` | `spGetIcono`, `spValidaHorario` | COM: `Scripting.FileSystemObject`, `scripting.filesystemobject` | `home.asp`, `marcaHorario.asp` |
| `lstGrabaPDFs.asp` | 58 | validalogin | `spListadoProductoNew` | `spGetIcono`, `spValidaHorario` | COM: `Scripting.FileSystemObject` | — |
| `lstHistoricoCarga.asp` | 375 | validalogin | `spDigitacion`, `spListaHistoricoCarga` | `spGetIcono`, `spValidaHorario` | — | `home.asp`, `lstControlPagos.asp`, `marcaHorario.asp` |
| `lstLiquidaciones.asp` | 295 | validalogin | `spu_SEL_Liquidaciones` | `spGetIcono`, `spValidaHorario` | COM: `Scripting.FileSystemObject` | `frmLiquidaciones.asp`, `home.asp` |
| `lstPDFEntrega.asp` | 125 | validalogin | `spDigitacion` | `spGetIcono`, `spValidaHorario` | COM: `Scripting.FileSystemObject` | `home.asp`, `marcaHorario.asp` |
| `lstProductos.asp` | 3639 | validalogin | `spAsignaDatosPrimera`, `spAsignaDatosPrimeraCUENTA`, `spCantidadListadoProducto`, `spDeleteRecords`, `spDigitacion`, `spListaEstados`, `spListadoDespachoCorreo`, `spListadoProductoNew` | `spGetIcono`, `spValidaHorario` | COM: `Scripting.FileSystemObject` | `EtiquetasExcel.asp`, `EtiquetasExcel2.asp`, `certificadosmasivos.asp`, `frmAlzamiento.asp`, `frmMeraTenencia.asp`, `frmPrimeraInscripcion.asp`, `frmReingreso.asp`, `frmReingresoMeraTenencia.asp`, `frmTransferencia.asp`, `frmTransferenciaBanco.asp`, `home.asp`, `lstArchivoPrettExcel.asp` (+2) |
| `lstProductosExcel.asp` | 1109 | **no** | `spCalidadMeroTenedor`, `spListaEstados`, `spListaMarca`, `spListaModelos`, `spListaNotarios`, `spListaObservaciones`, `spListaTipoDocumentos`, `spListaTipoVehiculo`, `spListaTituloMeraTenencia`, `spListadoDespachoCorreo`, `spListadoProductoNew`, `spNaturalezaDocumento` | `spGetIcono` | responde `application/vnd.ms-excel` | `home.asp` |
| `lstPropuestas.asp` | 183 | validalogin | `spu_SEL_PropuestasServicios` | `spGetIcono`, `spValidaHorario` | — | `frmPropuestas.asp`, `home.asp` |
| `lstReporteConsultasLimbo.asp` | 196 | validalogin | `spListaConsultasCliente` | `spGetIcono`, `spValidaHorario` | — | `home.asp` |
| `lstReporteDigitacion.asp` | 173 | **no** | `spDigitacion`, `spListaDiasDigitacion` | `spGetIcono` | — | `home.asp`, `lstControlPagos.asp` |
| `lstReporteEntrega.asp` | 345 | validalogin | `spDigitacion`, `spListaEntregas` | `spGetIcono`, `spValidaHorario` | — | `home.asp`, `lstControlPagos.asp`, `marcaHorario.asp`, `vwLEntregaRIWord.asp`, `vwLEntregaTR.asp`, `vwLEntregaTRWord.asp`, `vwLEntregaWord.asp` |
| `lstReporteEntregaValija.asp` | 306 | validalogin | `spDigitacion`, `spListaEntregaValija` | `spGetIcono`, `spValidaHorario` | — | `home.asp`, `lstControlPagos.asp`, `marcaHorario.asp`, `vwLEntregaValijaWord.asp` |
| `lstReporteGestion.asp` | 685 | validalogin | `spDigitacion`, `spuSelInformeGestion` | `spGetIcono`, `spValidaHorario` | — | `home.asp`, `lstControlPagos.asp` |
| `lstReporteValija.asp` | 192 | **no** | `spDigitacion`, `spListadoValija` | `spGetIcono` | — | `home.asp`, `lstControlPagos.asp`, `lstReporteDigitacion.asp`, `lstReporteValijaPrint.asp` |
| `lstReporteValijaPrint.asp` | 129 | **no** | `spDigitacion`, `spListadoValija` | `spGetIcono` | — | — |

## vw*

| Página | Líneas | Sesión | SP propios | Por include | Otros accesos | Enlaza a |
|---|---|---|---|---|---|---|
| `vwChileExpress.asp` | 135 | validalogin | `spListaDocumentosChileExpress` | `spGetIcono`, `spValidaHorario` | COM: `scripting.filesystemobject` | `cargaBancoTransferencia.asp`, `home.asp` |
| `vwDocumentos.asp` | 397 | validalogin | `spAsignaCodigoDespachoCorreo`, `spSelectDocumentos`, `spSelectTotalDocumento`, `spuDesmarcaExcelChileExpress` | `spGetIcono`, `spValidaHorario` | COM: `Scripting.FileSystemObject` | `frmDocumento.asp`, `home.asp`, `marcaHorario.asp`, `vwDocumentosExcel.asp` |
| `vwDocumentosExcel.asp` | 106 | validalogin | `spAsignaCodigoDespachoCorreo`, `spSelectDocumentos` | `spGetIcono`, `spValidaHorario` | COM: `scripting.filesystemobject` | `home.asp` |
| `vwLEntregaAWord.asp` | 361 | validalogin | `spGetListadoEntregaTRWord`, `spGetUltimoCorrelativo` | `spGetIcono`, `spValidaHorario` | — | `home.asp` |
| `vwLEntregaTR.asp` | 361 | validalogin | `spGetListadoEntregaTRWord`, `spGetUltimoCorrelativo` | `spGetIcono`, `spValidaHorario` | — | `home.asp` |
| `vwLEntregaTRWord.asp` | 361 | validalogin | `spGetListadoEntregaTRWord`, `spGetUltimoCorrelativo` | `spGetIcono`, `spValidaHorario` | — | `home.asp` |
| `vwLEntregaValijaWord.asp` | 362 | validalogin | `spGetListadoValijaWord`, `spGetUltimoCorrelativo` | `spGetIcono`, `spValidaHorario` | — | `home.asp` |
| `vwLEntregaWord.asp` | 362 | validalogin | `spGetListadoEntregaWord`, `spGetUltimoCorrelativo` | `spGetIcono`, `spValidaHorario` | — | `home.asp` |
| `vwListadoEntrega.asp` | 620 | validalogin | `spDigitacion`, `spGetIcono`, `spGetListadoEntrega`, `spGetUltimoCorrelativo` | `spValidaHorario` | — | `desmarcaTieneListado.asp`, `home.asp`, `marcaHorario.asp` |
| `vwListadoEntregaRI.asp` | 441 | validalogin | `spDigitacion`, `spGetIcono`, `spGetListadoEntregaRI`, `spGetUltimoCorrelativo` | `spValidaHorario` | — | `desmarcaTieneListado.asp`, `home.asp`, `marcaHorario.asp` |
| `vwListadoEntregaRIWord.asp` | 218 | validalogin | `spGetListadoEntregaRIWord`, `spGetUltimoCorrelativo` | `spGetIcono`, `spValidaHorario` | — | `home.asp` |
| `vwListadoEntregaTR.asp` | 583 | validalogin | `spDigitacion`, `spGetIcono`, `spGetListadoEntregaTR`, `spGetUltimoCorrelativo` | `spValidaHorario` | — | `desmarcaTieneListado.asp`, `home.asp`, `marcaHorario.asp` |
| `vwListadoEntregaTRBco.asp` | 583 | validalogin | `spDigitacion`, `spGetIcono`, `spGetListadoEntregaTRBco`, `spGetUltimoCorrelativo` | `spValidaHorario` | — | `desmarcaTieneListado.asp`, `home.asp`, `marcaHorario.asp` |
| `vwListadoPrimeraInscripcion.asp` | 60 | validalogin | — | `spCMB{a_SufijoProcedimiento}`, `spGetIcono`, `spValidaHorario` | — | `home.asp` |

## print*

| Página | Líneas | Sesión | SP propios | Por include | Otros accesos | Enlaza a |
|---|---|---|---|---|---|---|
| `Print.asp` | 173 | **no** | `spGetDatosSolicitudImprimir` | `spGetIcono` | — | — |
| `printAlzamiento.asp` | 208 | **no** | `spTraeDatosAlzamiento`, `spTraeDatosVehiculo` | `spGetIcono` | — | — |
| `printAlzamientoTransferencia.asp` | 194 | **no** | `spTraeDatosAlzamientoTransferencia`, `spTraeDatosVehiculo` | `spGetIcono` | — | — |
| `printConDiv.asp` | 50 | **no** | — | — | — | — |
| `printDespachoCorreo.asp` | 442 | **no** | `spLimpiaDespachoCorreo`, `spLimpiaDespachoCorreoDocumento`, `spSelDespachosImpresion` | `spGetIcono` | — | — |
| `printSinDiv.asp` | 33 | **no** | — | — | — | — |
| `printSolicitud.asp` | 173 | **no** | `spGetDatosSolicitudImprimir` | `spGetIcono` | — | — |
| `printSolicitudMeraTenencia.asp` | 466 | **no** | `spGetDatosMeraTenenciaImprimir` | `spGetIcono` | — | — |
| `printSolicitudTransfer.asp` | 210 | **no** | `spGetDatosSolicitudTransferImprimir` | `spGetIcono` | — | — |
| `printTGR23.asp` | 265 | **no** | `spGetDatosCliente`, `spTraeDatosTransferencia` | `spGetIcono` | — | — |

## carga*

| Página | Líneas | Sesión | SP propios | Por include | Otros accesos | Enlaza a |
|---|---|---|---|---|---|---|
| `Carga.asp` | 89 | **no** | `spDigitacion` | `spGetIcono` | — | `upload.asp` |
| `cargabanco.asp` | 261 | validalogin | `spInsertCargaMeraTenencia`, `sp_HistoricoCarga` | `spGetIcono`, `spValidaHorario` | lee Excel por ODBC/OLEDB; COM: `scripting.filesystemobject` | `home.asp` |
| `cargabancoAlzamiento.asp` | 216 | validalogin | `spCargaBancoAlzamiento`, `sp_HistoricoCarga` | `spGetIcono`, `spValidaHorario` | lee Excel por ODBC/OLEDB; COM: `scripting.filesystemobject` | `cargaBancoTransferencia.asp`, `home.asp` |
| `cargabancoPrettAvaluo.asp` | 105 | validalogin | `spCargaBancoPrimeraInscripcion`, `sp_HistoricoCarga` | `spGetIcono`, `spValidaHorario` | lee Excel por ODBC/OLEDB | `cargaBancoPrimera.asp`, `home.asp` |
| `cargabancoPrimera.asp` | 389 | validalogin | `spCargaBancoPrimeraInscripcion`, `sp_HistoricoCarga`, `sp_TipoVehiculo` | `spGetIcono`, `spValidaHorario` | lee Excel por ODBC/OLEDB; COM: `scripting.filesystemobject` | `home.asp` |
| `cargabancoReingreso.asp` | 199 | validalogin | `spCargaBancoReingreso`, `sp_HistoricoCarga` | `spGetIcono`, `spValidaHorario` | lee Excel por ODBC/OLEDB; COM: `scripting.filesystemobject` | `home.asp` |
| `cargaBancoTransferencia.asp` | 336 | validalogin | `spCargaBancoTransferencias`, `sp_HistoricoCarga`, `sp_TipoVehiculo` | `spGetIcono`, `spValidaHorario` | lee Excel por ODBC/OLEDB; COM: `scripting.filesystemobject` | `home.asp` |
| `cargaBancoTransferenciaBanco.asp` | 247 | validalogin | `spCargaBancoTransferenciaBanco`, `sp_HistoricoCarga`, `sp_TipoVehiculo` | `spGetIcono`, `spValidaHorario` | lee Excel por ODBC/OLEDB; COM: `scripting.filesystemobject` | `home.asp` |
| `cargaDespachoCorreo.asp` | 191 | validalogin | `spInsertDespachoCorreo` | `spGetIcono`, `spValidaHorario` | lee Excel por ODBC/OLEDB | `home.asp` |
| `CargaDocumentos.asp` | 160 | validalogin | `spInsertCargaDocumento` | `spGetIcono`, `spValidaHorario` | lee Excel por ODBC/OLEDB | `home.asp` |
| `CargaPDF.asp` | 27 | **no** | — | — | COM: `Persits.Upload` | — |
| `cargaPRETRANSFERENCIA.asp` | 173 | validalogin | `spCargaPRETT` | `spGetIcono`, `spValidaHorario` | SQL en la página: `SELECT * FROM [`; lee Excel por ODBC/OLEDB; COM: `Excel.Application`, `scripting.filesystemobject` | `home.asp` |

## upload*

| Página | Líneas | Sesión | SP propios | Por include | Otros accesos | Enlaza a |
|---|---|---|---|---|---|---|
| `upload.asp` | 47 | **no** | — | — | COM: `Persits.Upload` | `cargaBanco.asp`, `cargaBancoAlzamiento.asp`, `cargaBancoPrimera.asp`, `cargaBancoReingreso.asp`, `cargaBancoTransferencia.asp`, `cargaBancoTransferenciaBanco.asp`, `cargaDespachoCorreo.asp`, `cargaDocumentos.asp`, `cargaPRETRANSFERENCIA.asp` |
| `uploadCAV.asp` | 76 | **no** | — | — | SQL en la página: `SELECT * FROM [CAVs]`; lee Excel por ODBC/OLEDB; COM: `Persits.Upload`, `CDO.Message`, `CDO.Configuration` | `lstCAVs.asp` |

## Certificado*

| Página | Líneas | Sesión | SP propios | Por include | Otros accesos | Enlaza a |
|---|---|---|---|---|---|---|
| `CertificadoLeasing.asp` | 317 | **no** | `spDatosPrimeraInscripcionCertificados`, `spGetCorrelativo` | `spCMB{a_SufijoProcedimiento}`, `spGetIcono` | — | `home.asp` |
| `CertificadoLeasingCopec.asp` | 350 | **no** | `spDatosPrimeraInscripcionCertificados`, `spGetCorrelativo` | `spCMB{a_SufijoProcedimiento}`, `spGetIcono` | — | `home.asp` |
| ~~`CertificadosMasivos - copia.asp`~~ | 120 | **no** | `spDeleteRecords`, `spListadoProductoNew` | `spCMB{a_SufijoProcedimiento}`, `spGetIcono` | COM: `MSXML2.ServerXMLHTTP.3.0` | `CertificadoLeasing.asp`, `CertificadoLeasingCopec.asp` |
| `CertificadosMasivos.asp` | 604 | **no** | `spDatosPrimeraInscripcionCertificados`, `spDeleteRecords`, `spListadoProductoNew` | `spCMB{a_SufijoProcedimiento}`, `spGetIcono` | COM: `MSXML2.ServerXMLHTTP.3.0` | — |
| `CertificadoTAG.asp` | 275 | validalogin | `spDatosPrimeraInscripcionCertificados`, `spGetCorrelativo` | `spCMB{a_SufijoProcedimiento}`, `spGetIcono`, `spValidaHorario` | — | `home.asp` |

## otros

| Página | Líneas | Sesión | SP propios | Por include | Otros accesos | Enlaza a |
|---|---|---|---|---|---|---|
| `ArchivoRegistro.asp` | 172 | **no** | `spListadoRegistro`, `spListadoRegistroPreview`, `spMarcaEnviados`, `spMarcaEnviar` | `spGetIcono` | COM: `scripting.filesystemobject` | `home.asp` |
| `CambioClave.asp` | 104 | **no** | — | `spGetIcono` | — | `home.asp` |
| `contribuciones.asp` | 460 | **no** | `spActualizaContribucion`, `spListaContribuciones` | `spGetIcono` | — | — |
| ~~`contribuciones2.asp`~~ | 234 | **no** | `spActualizaContribucion`, `spListaContribuciones` | `spGetIcono` | — | — |
| `contribucionesN.asp` | 454 | **no** | `spActualizaContribucion`, `spListaContribuciones` | `spGetIcono` | — | — |
| ~~`Copia de printSolicitudMeraTenencia.asp`~~ | 192 | **no** | `spGetDatosMeraTenenciaImprimir` | `spGetIcono` | — | — |
| `DesmarcaTieneListado.asp` | 17 | **no** | `spDesmarcaListadoPI`, `spDesmarcaListadoR`, `spDesmarcaListadoTR` | `spGetIcono` | — | — |
| ~~`ejemplo2.asp`~~ | 57 | **no** | — | — | — | `PrimeraInscripcion.asp`, `archivoPI.asp` |
| `EtiquetasExcel.asp` | 52 | **no** | `spGetLabelExcel` | `spGetIcono` | — | `home.asp` |
| ~~`EtiquetasExcel2.asp`~~ | 154 | **no** | `spGetLabelExcel` | `spGetIcono` | COM: `Microsoft.Office.Interop.Excel.Application` | `home.asp` |
| `ExisteConPDF.asp` | 34 | validalogin | `TMPExisteConPDF` | `spCMB{a_SufijoProcedimiento}`, `spGetIcono`, `spValidaHorario` | COM: `Scripting.FileSystemObject` | — |
| `exportaexcel.asp` | 51 | **no** | — | — | lee Excel por ODBC/OLEDB; COM: `Scripting.FileSystemObject` | — |
| `ExportaLimbo.asp` | 228 | validalogin | — | `spGetIcono`, `spValidaHorario` | SP en la página: `spExportaLimbo`; SQL en la página: `UPDATE Maestro SET FechaCargaLimbo=getda`; COM: `scripting.filesystemobject` | `home.asp` |
| ~~`ExportaLimbo.old.asp`~~ | 198 | **no** | — | `spGetIcono` | SQL en la página: `SELECT '`; COM: `scripting.filesystemobject` | `exportalimbo.asp` |
| `general.asp` | 195 | **no** | `spGetIcono` | — | — | `home.asp` |
| `header.asp` | 19 | **no** | — | — | — | — |
| `home.asp` | 1056 | validalogin | `spGetDatosCliente`, `spHayAlertas`, `spListaClientes`, `spu_SEL_Procedimientos` | `spGetIcono`, `spValidaHorario` | — | `ArchivoRegistro.asp`, `cambioClave.asp`, `carga.asp`, `contribuciones.asp`, `exportaLimbo.asp`, `frmAlzamiento.asp`, `frmMeraTenencia.asp`, `frmPrimeraInscripcion.asp`, `frmReingreso.asp`, `frmReingresoMeraTenencia.asp`, `frmTransferencia.asp`, `frmTransferenciaBanco.asp` (+30) |
| `HorariosUsuarios.asp` | 217 | validalogin | `spListaHorariosUsuarios`, `spUpdateHorarios` | `spGetIcono`, `spValidaHorario` | — | `home.asp` |
| `ListaParaExportarPDF.asp` | 63 | validalogin | `spSELProductosClienteAno` | `spCMB{a_SufijoProcedimiento}`, `spGetIcono`, `spValidaHorario` | COM: `Scripting.FileSystemObject` | — |
| `ListaTransferencia.asp` | 159 | validalogin | — | `spGetIcono`, `spValidaHorario` | — | `frmTransferencia.asp` |
| `login.asp` | 112 | **no** | `spInsertUserTrace`, `spLogin` | `spGetIcono` | — | `home.asp` |
| `marcaHorario.asp` | 12 | **no** | `spDigitacion` | `spGetIcono` | — | — |
| `pagEntregaP.asp` | 606 | validalogin | `spDigitacion`, `spGetIcono`, `spGetListadoEntrega`, `spGetUltimoCorrelativo` | `spValidaHorario` | — | `desmarcaTieneListado.asp`, `home.asp`, `marcaHorario.asp` |
| `pagPrintDespachoCorreo.asp` | 251 | validalogin | `spListaImpresionDespachoCorreo` | `spGetIcono`, `spValidaHorario` | — | `home.asp`, `marcaHorario.asp`, `printDespachoCorreo.asp` |
| `pdf.asp` | 25 | **no** | — | — | — | — |
| `pdfReader.asp` | 9 | **no** | — | — | COM: `webPDFReader.PDFReader` | — |
| `preLlenaTrans.asp` | 27 | validalogin | `spGetDatosPrimeraInscripcion` | `spGetIcono`, `spValidaHorario` | — | — |
| ~~`prueba.asp`~~ | 71 | validalogin | — | `spGetIcono`, `spValidaHorario` | — | — |
| `reparte.asp` | 27 | **no** | `spListadoDatosRepartir` | `spGetIcono` | COM: `Scripting.FileSystemObject` | — |
| `Transferencia.asp` | 136 | **no** | — | `spGetIcono` | — | — |

## common

| Página | Líneas | Sesión | SP propios | Por include | Otros accesos | Enlaza a |
|---|---|---|---|---|---|---|
| `common/constantes.asp` | 17 | **no** | — | — | — | — |
| `common/footer.asp` | 7 | **no** | — | — | — | — |
| `common/fpdf.asp` | 1339 | **no** | — | — | COM: `ADODB.Stream`; responde `application/octet-stream`, `application/pdf` | `Basics.asp` |
| `common/general.asp` | 953 | **no** | `spGetIcono` | — | — | `home.asp` |
| ~~`common/general.old.asp`~~ | 196 | **no** | `spGetIcono` | — | — | `home.asp` |
| `common/header.asp` | 42 | **no** | — | — | responde `application/msword` | — |
| `common/menu.asp` | 126 | **no** | — | — | — | `MeraTenencia.asp`, `PrimeraInscripcion.asp`, `Reingreso.asp`, `Transferencia.asp`, `cambioclave.asp`, `carga.asp` |
| `common/paginamiento.asp` | 57 | **no** | — | — | — | — |
| `common/utilidades.asp` | 52 | **no** | `spCMB{a_SufijoProcedimiento}` | — | — | — |
| `common/validalogin.asp` | 13 | propio | `spValidaHorario` | — | — | `login.asp` |

## SP → páginas (inverso)

| SP | Páginas |
|---|---|
| `sp_HistoricoCarga` | `cargabanco.asp`, `cargabancoAlzamiento.asp`, `cargabancoPrettAvaluo.asp`, `cargabancoPrimera.asp`, `cargabancoReingreso.asp`, `cargaBancoTransferencia.asp`, `cargaBancoTransferenciaBanco.asp` |
| `sp_ListaAjuste` | `lstAjusteCaja.asp` |
| `sp_ListaProductosPPU` | `frmAlzamiento.asp`, `frmMeraTenencia.asp`, `frmPrimeraInscripcion.asp`, `frmReingreso.asp`, `frmReingresoMeraTenencia.asp`, `frmTransferencia.asp`, `frmTransferenciaBanco.asp` |
| `sp_Meses` | `lstAjusteCaja.asp`, `lstFlujoCaja.asp`, `lstFlujoCajaExcel.asp` |
| `sp_selectObservacionesCorreo` | `frmDocumento.asp`, `frmPrimeraInscripcion.asp`, `frmTransferencia.asp`, `frmTransferenciaBanco.asp` |
| `sp_TipoVehiculo` | `cargabancoPrimera.asp`, `cargaBancoTransferencia.asp`, `cargaBancoTransferenciaBanco.asp` |
| `spActualizaContribucion` | `contribuciones.asp`, `contribuciones2.asp`, `contribucionesN.asp` |
| `spAsignaCodigoDespachoCorreo` | `vwDocumentos.asp`, `vwDocumentosExcel.asp` |
| `spAsignaDatosPrimera` | `lstProductos.asp` |
| `spAsignaDatosPrimeraCUENTA` | `lstProductos.asp` |
| `spBuscaCodigoCIT` | `ajaxTraeCIT.asp` |
| `spBuscarParFacturaRut` | `ajaxExistePrimeraCliente.asp` |
| `spCalidadMeroTenedor` | `frmMeraTenencia.asp`, `frmReingresoMeraTenencia.asp`, `lstArchivoPrettExcel.asp`, `lstProductosExcel.asp` |
| `spCantidadListadoProducto` | `lstProductos.asp` |
| `spCargaBancoAlzamiento` | `cargabancoAlzamiento.asp` |
| `spCargaBancoPrimeraInscripcion` | `cargabancoPrettAvaluo.asp`, `cargabancoPrimera.asp` |
| `spCargaBancoReingreso` | `cargabancoReingreso.asp` |
| `spCargaBancoTransferenciaBanco` | `cargaBancoTransferenciaBanco.asp` |
| `spCargaBancoTransferencias` | `cargaBancoTransferencia.asp` |
| `spCargaPRETT` | `cargaPRETRANSFERENCIA.asp` |
| `spCMB{a_SufijoProcedimiento}` | `common/utilidades.asp` |
| `spCMBInsert{sufijoProcedimiento}` | `ajaxInsertValorCombo.asp` |
| `spDatosCargaDespacho` | `frmDocumento.asp`, `frmPrimeraInscripcion.asp`, `frmTransferencia.asp`, `frmTransferenciaBanco.asp` |
| `spDatosMaestroDocumento` | `frmDocumento.asp` |
| `spDatosMeraNroContrato` | `frmMeraTenencia.asp` |
| `spDatosPrimeraInscripcionCertificados` | `CertificadoLeasing.asp`, `CertificadoLeasingCopec.asp`, `CertificadosMasivos.asp`, `CertificadoTAG.asp` |
| `spDeleteMaestroDocumento` | `frmDocumento.asp` |
| `spDeletePrimeraInscripcion` | `frmPrimeraInscripcion.asp` |
| `spDeleteRechazos` | `frmReingreso.asp` |
| `spDeleteRecords` | `CertificadosMasivos - copia.asp`, `CertificadosMasivos.asp`, `lstProductos.asp` |
| `spDeleteTransferencia` | `frmAlzamiento.asp`, `frmMeraTenencia.asp`, `frmReingreso.asp`, `frmReingresoMeraTenencia.asp`, `frmTransferencia.asp`, `frmTransferenciaBanco.asp` |
| `spDesmarcaListadoPI` | `DesmarcaTieneListado.asp` |
| `spDesmarcaListadoR` | `DesmarcaTieneListado.asp` |
| `spDesmarcaListadoTR` | `DesmarcaTieneListado.asp` |
| `spDigitacion` | `Carga.asp`, `frmAlzamiento.asp`, `frmMeraTenencia.asp`, `frmPrimeraInscripcion.asp`, `frmReingreso.asp`, `frmReingresoMeraTenencia.asp`, `frmTransferencia.asp`, `frmTransferenciaBanco.asp`, `lstArchivoEnviar.asp`, `lstAvaluoFiscal.asp`, `lstControlPagos.asp`, `lstFlujoCaja.asp`, `lstFlujoCajaExcel.asp`, `lstGeneraDVD.asp`, `lstHistoricoCarga.asp`, `lstPDFEntrega.asp`, `lstProductos.asp`, `lstReporteDigitacion.asp`, `lstReporteEntrega.asp`, `lstReporteEntregaValija.asp`, `lstReporteGestion.asp`, `lstReporteValija.asp`, `lstReporteValijaPrint.asp`, `marcaHorario.asp`, `pagEntregaP.asp`, `vwListadoEntrega.asp`, `vwListadoEntregaRI.asp`, `vwListadoEntregaTR.asp`, `vwListadoEntregaTRBco.asp` |
| `spExisteAlzamiento` | `frmTransferencia.asp`, `frmTransferenciaBanco.asp` |
| `spExportaLimbo` | `ExportaLimbo.asp` |
| `spGetCorrelativo` | `CertificadoLeasing.asp`, `CertificadoLeasingCopec.asp`, `CertificadoTAG.asp` |
| `spGetDatosCliente` | `frmMeraTenencia.asp`, `frmPrimeraInscripcion.asp`, `frmReingresoMeraTenencia.asp`, `frmTransferencia.asp`, `frmTransferenciaBanco.asp`, `home.asp`, `lstArchivoPrettExcel.asp`, `printTGR23.asp` |
| `spGetDatosMeraTenenciaImprimir` | `Copia de printSolicitudMeraTenencia.asp`, `printSolicitudMeraTenencia.asp` |
| `spGetDatosPrimeraInscripcion` | `ajaxExistePPU.asp`, `frmMeraTenencia.asp`, `frmPrimeraInscripcion.asp`, `preLlenaTrans.asp` |
| `spGetDatosSolicitudImprimir` | `Print.asp`, `printSolicitud.asp` |
| `spGetDatosSolicitudTransferImprimir` | `printSolicitudTransfer.asp` |
| `spGetIcono` | `general.asp`, `pagEntregaP.asp`, `vwListadoEntrega.asp`, `vwListadoEntregaRI.asp`, `vwListadoEntregaTR.asp`, `vwListadoEntregaTRBco.asp`, `common/general.asp`, `common/general.old.asp` |
| `spGetLabelExcel` | `EtiquetasExcel.asp`, `EtiquetasExcel2.asp` |
| `spGetListadoDatosPrimeraInscripcion` | `ajaxListadoPrimeraInscripcion.asp` |
| `spGetListadoEntrega` | `pagEntregaP.asp`, `vwListadoEntrega.asp` |
| `spGetListadoEntregaRI` | `vwListadoEntregaRI.asp` |
| `spGetListadoEntregaRIWord` | `vwListadoEntregaRIWord.asp` |
| `spGetListadoEntregaTR` | `vwListadoEntregaTR.asp` |
| `spGetListadoEntregaTRBco` | `vwListadoEntregaTRBco.asp` |
| `spGetListadoEntregaTRWord` | `vwLEntregaAWord.asp`, `vwLEntregaTR.asp`, `vwLEntregaTRWord.asp` |
| `spGetListadoEntregaWord` | `vwLEntregaWord.asp` |
| `spGetListadoValijaWord` | `vwLEntregaValijaWord.asp` |
| `spGetUltimoCorrelativo` | `lstArchivoEnviar.asp`, `pagEntregaP.asp`, `vwLEntregaAWord.asp`, `vwLEntregaTR.asp`, `vwLEntregaTRWord.asp`, `vwLEntregaValijaWord.asp`, `vwLEntregaWord.asp`, `vwListadoEntrega.asp`, `vwListadoEntregaRI.asp`, `vwListadoEntregaRIWord.asp`, `vwListadoEntregaTR.asp`, `vwListadoEntregaTRBco.asp` |
| `spGrabaCobros` | `lstControlPagos.asp` |
| `spGrabaReembolso` | `lstControlPagos.asp` |
| `spHayAlertas` | `home.asp` |
| `spInsertAlzamiento` | `frmAlzamiento.asp`, `frmTransferencia.asp`, `frmTransferenciaBanco.asp` |
| `spInsertCargaDocumento` | `CargaDocumentos.asp` |
| `spInsertCargaMeraTenencia` | `cargabanco.asp` |
| `spInsertCostoMensual` | `lstAjusteCaja.asp`, `lstFlujoCaja.asp`, `lstFlujoCajaExcel.asp` |
| `spInsertDespacho` | `frmPrimeraInscripcion.asp` |
| `spInsertDespachoCorreo` | `cargaDespachoCorreo.asp` |
| `spInsertDocumento` | `frmDocumento.asp` |
| `spInsertMeraTenencia` | `frmMeraTenencia.asp` |
| `spInsertPrimeraInscripcion` | `frmPrimeraInscripcion.asp` |
| `spInsertRechazos` | `frmReingreso.asp` |
| `spInsertReingreso` | `frmReingreso.asp` |
| `spInsertReingresoMeraTenencia` | `frmReingresoMeraTenencia.asp` |
| `spInsertTransferenciaBanco` | `frmTransferencia.asp`, `frmTransferenciaBanco.asp` |
| `spInsertUserTrace` | `login.asp` |
| `spInsertValorUF` | `lstFlujoCaja.asp`, `lstFlujoCajaExcel.asp` |
| `spLimpiaDespachoCorreo` | `printDespachoCorreo.asp` |
| `spLimpiaDespachoCorreoDocumento` | `printDespachoCorreo.asp` |
| `spListaArchivosDVD` | `lstGeneraDVD.asp` |
| `spListaClientes` | `home.asp`, `lstAjusteCaja.asp`, `lstFlujoCaja.asp`, `lstFlujoCajaExcel.asp` |
| `spListaClientesFlujo` | `lstFlujoCaja.asp`, `lstFlujoCajaExcel.asp` |
| `spListaConsultasCliente` | `lstReporteConsultasLimbo.asp` |
| `spListaContribuciones` | `contribuciones.asp`, `contribuciones2.asp`, `contribucionesN.asp` |
| `spListaCostosAdicionales` | `lstAjusteCaja.asp`, `lstFlujoCaja.asp`, `lstFlujoCajaExcel.asp` |
| `spListaDiasDigitacion` | `lstReporteDigitacion.asp` |
| `spListadoAvaluoFiscal` | `lstAvaluoFiscal.asp` |
| `spListadoControlPago` | `lstControlPagos.asp`, `lstControlPagosExcel.asp` |
| `spListaDocumentosChileExpress` | `vwChileExpress.asp` |
| `spListadoDatosRepartir` | `reparte.asp` |
| `spListadoDespachoCorreo` | `lstProductos.asp`, `lstProductosExcel.asp` |
| `spListadoMonto` | `frmAlzamiento.asp`, `frmMeraTenencia.asp`, `frmPrimeraInscripcion.asp`, `frmTransferencia.asp`, `frmTransferenciaBanco.asp` |
| `spListadoProductoNew` | `CertificadosMasivos - copia.asp`, `CertificadosMasivos.asp`, `lstArchivoPrettExcel.asp`, `lstGrabaPDFs.asp`, `lstProductos.asp`, `lstProductosExcel.asp` |
| `spListadoRegistro` | `ArchivoRegistro.asp` |
| `spListadoRegistroEnviar` | `lstArchivoEnviar.asp` |
| `spListadoRegistroPreview` | `ArchivoRegistro.asp` |
| `spListadoValija` | `lstReporteValija.asp`, `lstReporteValijaPrint.asp` |
| `spListaEntregas` | `lstReporteEntrega.asp` |
| `spListaEntregaValija` | `lstReporteEntregaValija.asp` |
| `spListaEstados` | `frmAlzamiento.asp`, `frmMeraTenencia.asp`, `frmReingreso.asp`, `frmReingresoMeraTenencia.asp`, `frmTransferencia.asp`, `frmTransferenciaBanco.asp`, `lstArchivoPrettExcel.asp`, `lstProductos.asp`, `lstProductosExcel.asp` |
| `spListaHistoricoCarga` | `lstHistoricoCarga.asp` |
| `spListaHorariosUsuarios` | `HorariosUsuarios.asp` |
| `spListaImpresionDespachoCorreo` | `pagPrintDespachoCorreo.asp` |
| `spListaMarca` | `frmMeraTenencia.asp`, `frmPrimeraInscripcion.asp`, `frmReingresoMeraTenencia.asp`, `frmTransferencia.asp`, `frmTransferenciaBanco.asp`, `lstArchivoPrettExcel.asp`, `lstProductosExcel.asp` |
| `spListaModelos` | `frmMeraTenencia.asp`, `frmPrimeraInscripcion.asp`, `frmReingresoMeraTenencia.asp`, `frmTransferencia.asp`, `frmTransferenciaBanco.asp`, `lstArchivoPrettExcel.asp`, `lstProductosExcel.asp` |
| `spListaModelosPorMarca` | `ajaxTraeModelos.asp` |
| `spListaNotarios` | `frmMeraTenencia.asp`, `frmReingresoMeraTenencia.asp`, `frmTransferencia.asp`, `frmTransferenciaBanco.asp`, `lstArchivoPrettExcel.asp`, `lstProductosExcel.asp` |
| `spListaObservaciones` | `frmMeraTenencia.asp`, `frmReingresoMeraTenencia.asp`, `frmTransferencia.asp`, `frmTransferenciaBanco.asp`, `lstArchivoPrettExcel.asp`, `lstProductosExcel.asp` |
| `spListaTipoDocumentos` | `frmMeraTenencia.asp`, `frmReingresoMeraTenencia.asp`, `frmTransferencia.asp`, `frmTransferenciaBanco.asp`, `lstArchivoPrettExcel.asp`, `lstProductosExcel.asp` |
| `spListaTipoSolicitud` | `lstAjusteCaja.asp`, `lstFlujoCaja.asp`, `lstFlujoCajaExcel.asp` |
| `spListaTipoVehiculo` | `frmMeraTenencia.asp`, `frmReingresoMeraTenencia.asp`, `frmTransferencia.asp`, `frmTransferenciaBanco.asp`, `lstArchivoPrettExcel.asp`, `lstProductosExcel.asp` |
| `spListaTituloMeraTenencia` | `frmMeraTenencia.asp`, `frmReingresoMeraTenencia.asp`, `lstArchivoPrettExcel.asp`, `lstProductosExcel.asp` |
| `spLogin` | `login.asp` |
| `spMarcaEnviados` | `ArchivoRegistro.asp` |
| `spMarcaEnviar` | `ArchivoRegistro.asp` |
| `spNaturalezaDocumento` | `frmMeraTenencia.asp`, `frmReingresoMeraTenencia.asp`, `lstArchivoPrettExcel.asp`, `lstProductosExcel.asp` |
| `spObervacionesLimbo` | `frmAlzamiento.asp`, `frmMeraTenencia.asp`, `frmPrimeraInscripcion.asp`, `frmReingreso.asp`, `frmReingresoMeraTenencia.asp`, `frmTransferencia.asp`, `frmTransferenciaBanco.asp` |
| `spSelDatosPersona` | `ajaxTraeDireccion.asp` |
| `spSelDespachosImpresion` | `printDespachoCorreo.asp` |
| `spSelectDespacho` | `frmPrimeraInscripcion.asp` |
| `spSelectDocumentos` | `vwDocumentos.asp`, `vwDocumentosExcel.asp` |
| `spSelectTotalDocumento` | `vwDocumentos.asp` |
| `spSelectValorUF` | `lstFlujoCaja.asp`, `lstFlujoCajaExcel.asp` |
| `spSELProductosClienteAno` | `ListaParaExportarPDF.asp` |
| `spSELValidaChasis` | `frmPrimeraInscripcion.asp` |
| `spSELValidaMotor` | `frmPrimeraInscripcion.asp` |
| `spTraeDatosAlzamiento` | `ajaxExistePPU.asp`, `frmAlzamiento.asp`, `printAlzamiento.asp` |
| `spTraeDatosAlzamientoTransferencia` | `printAlzamientoTransferencia.asp` |
| `spTraeDatosMeraTenencia` | `ajaxExistePPU.asp`, `frmMeraTenencia.asp` |
| `spTraeDatosMTEspecifica` | `frmMeraTenencia.asp` |
| `spTraeDatosRechazo` | `frmReingreso.asp` |
| `spTraeDatosReingreso` | `ajaxExistePPU.asp`, `frmReingreso.asp` |
| `spTraeDatosReingresoMeraTenencia` | `ajaxExistePPU.asp`, `frmReingresoMeraTenencia.asp` |
| `spTraeDatosTransferencia` | `ajaxExistePPU.asp`, `frmTransferencia.asp`, `printTGR23.asp` |
| `spTraeDatosTransferenciaBanco` | `frmTransferenciaBanco.asp` |
| `spTraeDatosVehiculo` | `frmAlzamiento.asp`, `printAlzamiento.asp`, `printAlzamientoTransferencia.asp` |
| `spTraeDireccionPorRut` | `lstBuscaDireccion.asp` |
| `spTraeListaPPUContrato` | `frmMeraTenencia.asp` |
| `spTraeUltimaDireccionCliente` | `ajaxTraeDireccion.asp` |
| `spu_DEL_ContratoAnexo` | `frmContratos.asp` |
| `spu_DEL_ControlEntrega` | `frmControlEntregas.asp` |
| `spu_DEL_FacturaEmitida` | `frmCargaFacturas.asp` |
| `spu_DEL_Liquidacion` | `frmLiquidaciones.asp` |
| `spu_DEL_Propuesta` | `frmPropuestas.asp` |
| `spu_INS_ContratoAnexo` | `frmContratos.asp` |
| `spu_INS_ControlEntrega` | `frmControlEntregas.asp` |
| `spu_INS_FacturaEmitida` | `frmCargaFacturas.asp` |
| `spu_INS_Liquidacion` | `frmLiquidaciones.asp` |
| `spu_INS_Propuesta` | `frmPropuestas.asp` |
| `spu_SEL_ContratoAnexo` | `frmContratos.asp` |
| `spu_SEL_ContratosAnexos` | `lstContratos.asp` |
| `spu_SEL_ControlEntrega` | `frmControlEntregas.asp` |
| `spu_SEL_ControlesEntregas` | `lstControlEntregas.asp` |
| `spu_SEL_FacturaEmitida` | `frmCargaFacturas.asp` |
| `spu_SEL_FacturasEmitidas` | `lstCargaFacturas.asp` |
| `spu_SEL_Liquidacion` | `frmLiquidaciones.asp` |
| `spu_SEL_Liquidaciones` | `lstLiquidaciones.asp` |
| `spu_SEL_Procedimientos` | `home.asp` |
| `spu_SEL_Propuesta` | `frmPropuestas.asp` |
| `spu_SEL_PropuestasServicios` | `lstPropuestas.asp` |
| `spuDesmarcaExcelChileExpress` | `vwDocumentos.asp` |
| `spUpdateHorarios` | `HorariosUsuarios.asp` |
| `spuSelInformeGestion` | `lstReporteGestion.asp` |
| `spValidaHorario` | `common/validalogin.asp` |
| `spValoresProducto` | `lstFlujoCaja.asp`, `lstFlujoCajaExcel.asp` |
| `spValoresReembolso` | `lstFlujoCaja.asp`, `lstFlujoCajaExcel.asp` |
| `spValoresServicio` | `lstFlujoCaja.asp`, `lstFlujoCajaExcel.asp` |
| `TMPExisteConPDF` | `ExisteConPDF.asp` |

SP del catálogo sin ninguna página: `sp_GEST_admINS_Estados`, `spAsignaDatosMeraTenencia`, `spCargaBancoTransferencia`, `spDeleteAlzamiento`, `spDeleteTransferenciaBanco`, `spEsTransferenciaBanco`, `spInsertTransferencia`, `spListaDocumentosObservacion`, `spListaLimitaciones`, `spu_DEL_Procedimiento`, `spu_INS_Procedimiento`, `spu_SEL_Procedimiento`, `spValorTramita`.
