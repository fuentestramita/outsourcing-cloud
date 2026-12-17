# Catálogo de procedimientos almacenados (desde `odbc.asp`)

> Generado a partir de `odbc.asp` (solo lectura) el 2026-12-14. Fuente: carpeta `outsourcing`.
> Las columnas que devuelve cada SP **no se pueden obtener de `odbc.asp`** (usa `getRows()` por
> posición); ver la consulta de la sección 5 para sacarlas de la BD.

## 1. Resumen

| Dato | Valor |
|---|---|
| Funciones en `odbc.asp` | 181 (181 `Function`, 0 `Sub`) |
| SP distintos con nombre fijo | 174 |
| SP con nombre armado en ejecución | `spCMB{a_SufijoProcedimiento}`, `spCMBInsert{sufijoProcedimiento}` |
| Llamada parametrizada (`ADODB.Command` + `CreateParameter`) | 67 |
| Llamada **concatenando texto** (riesgo de inyección SQL) | 90 |
| Sin parámetros | 23 |
| SQL directo sobre tablas | 1 (`spCambiaClave`) |
| Con parámetro OUTPUT (casi siempre `Status`) | 64 |
| Funciones que ninguna página llama | 13 |
| Nombres de función duplicados | `spInsertValorCombo` |

**Corrección a `CLAUDE.md` §3:** no son ~21 las funciones que concatenan, sino **90**
(la mitad del archivo). Entre ellas `spLogin`, que arma `spLogin '<usuario>', '<clave>'` con el texto
del formulario: **el login actual es vulnerable a inyección SQL**.

### 1.1 Hallazgos que afectan a la migración

1. **Inyección SQL**: 90 funciones concatenan valores (incluye `spLogin`,
   `spGetIcono` con `Session`, todos los listados con filtros). En la API todos pasan a `execProc` con
   `.input()` tipado. Los tipos de estos SP **no están en `odbc.asp`**: hay que leerlos de la BD (sección 5).
2. **Nombre de SP elegido por el navegador**: `ajaxInsertValorCombo.asp` toma `Request("sp")` y ejecuta
   `"spCMBInsert" & sp`. La API debe usar una lista blanca de catálogos (p. ej. `Ciudades`, `Modelos`…)
   y un SP fijo por catálogo.
3. **`spCambiaClave`** no llama a ningún SP: hace `SELECT`/`UPDATE` sobre `Users` comparando la clave en
   texto plano. Requiere un SP nuevo (`_v2`) y depende de la decisión de claves (§9.2).
4. **`spInsertValorCombo` está definida dos veces** (líneas 554 y 1154),
   con distinto nombre de parámetro (`valorMonto` / `valorNombre`). En VBScript prevalece la última; confirmar
   cuál es la correcta (para ADO con `adCmdStoredProc` el orden importa más que el nombre).
5. **Nombre de función ≠ SP ejecutado** en 12 casos. Los sospechosos:
   - `spDeleteMeraTenencia`: La función se llama "MeraTenencia" pero ejecuta `spDeleteTransferencia`. ¿Error o SP compartido? Confirmar.
   - `spCargaPrettAvaluo`: Ejecuta `spCargaBancoPrimeraInscripcion` (no un SP de "Prett/Avalúo"). Confirmar si es intencional.
   - `ExisteConPDF`: Ejecuta `TMPExisteConPDF` (prefijo TMP: parece temporal).
   - `spInsert`: Nombre genérico; ejecuta `sp_GEST_admINS_Estados`. No la usa ninguna página.
   - `spListadoProducto`: Ejecuta `spListadoProductoNew` (existe una versión "New").
6. **Fechas como texto**: muchos SP reciben fechas en `adVarChar(10)` con formato **`dd/mm/aaaa`**
   (confirmado por el usuario el 2026-12-14). La API las envía siempre así, como `sql.VarChar(10)`, y las
   valida con zod antes de llamar al SP. La conversión a fecha la hace cada SP internamente (confirmado
   por el usuario); si aparece un caso que falle, se corrige en el SP durante el desarrollo.
7. **Parámetros comentados** en 2 funciones (p. ej. `spInsertTransferencia`): o el SP tiene valor
   por defecto o el SP cambió. Verificar contra `sys.parameters`.
8. **Funciones sin uso** (13): `spListaLimitaciones`, `spInsertTransferencia`, `spInsert`, `spAsignaDatosMeraTenencia`, `spDeleteAlzamiento`, `spCargaBancoTransferencia`, `spValorTramita`, `spListaDocumentosObservacion`, `spu_SEL_Procedimiento`, `spu_INS_Procedimiento`, `spu_DEL_Procedimiento`, `spDeleteTransferenciaBanco`, `spEsTransferenciaBanco`. Confirmar antes de migrarlas.
9. `ExportaLimbo.asp` (fuera de `odbc.asp`) concatena `Request("cmbTipoRegistro")` en `spExportaLimbo` y
   ejecuta un `UPDATE Maestro` directo. Ver el mapa de páginas.

## 2. Equivalencia de tipos ADO → `mssql`

| ADO | `mssql` | Nota |
|---|---|---|
| `adInteger` | `sql.Int` | el tamaño (0, 1, 255) que aparece en el ASP no significa nada |
| `adSmallInt` | `sql.SmallInt` | |
| `adBoolean` | `sql.Bit` | |
| `adDouble` | `sql.Float` | se usa para montos y números de factura/documento: confirmar si en la BD son `money`, `decimal` o `bigint` |
| `adVarChar, n` | `sql.VarChar(n)` | el tamaño del ASP puede no coincidir con el del SP; manda el del SP |

## 3. Índice

| # | Función (`odbc.asp`) | SP | Línea | Llamada | Parám. | Devuelve | Páginas que la usan |
|---|---|---|---|---|---|---|---|
| 1 | [spListaTipoSolicitud](#splistatiposolicitud) | `spListaTipoSolicitud` | 37 | sin parámetros | 0 | filas (getRows, por posición) | 3 |
| 2 | [spListaObservaciones](#splistaobservaciones) | `spListaObservaciones` | 63 | sin parámetros | 0 | filas (getRows, por posición) | 6 |
| 3 | [spListaTipoVehiculos](#splistatipovehiculos) | `spListaTipoVehiculo` | 84 | sin parámetros | 0 | filas (getRows, por posición) | 6 |
| 4 | [spListaLimitaciones](#splistalimitaciones) | `spListaLimitaciones` | 105 | sin parámetros | 0 | filas (getRows, por posición) | **0** |
| 5 | [spListaMarcas](#splistamarcas) | `spListaMarca` | 125 | sin parámetros | 0 | filas (getRows, por posición) | 7 |
| 6 | [spListaModelos](#splistamodelos) | `spListaModelos` | 145 | sin parámetros | 0 | filas (getRows, por posición) | 7 |
| 7 | [spListaNotarios](#splistanotarios) | `spListaNotarios` | 165 | sin parámetros | 0 | filas (getRows, por posición) | 6 |
| 8 | [spListaClientes](#splistaclientes) | `spListaClientes` | 185 | sin parámetros | 0 | filas (getRows, por posición) | 4 |
| 9 | [spListaEstados](#splistaestados) | `spListaEstados` | 206 | sin parámetros | 0 | filas (getRows, por posición) | 9 |
| 10 | [spListaTipoDocumentos](#splistatipodocumentos) | `spListaTipoDocumentos` | 226 | sin parámetros | 0 | filas (getRows, por posición) | 6 |
| 11 | [spInsertTransferencia](#spinserttransferencia) | `spInsertTransferencia` | 246 | parametrizado | 102 | OUTPUT: Status | **0** |
| 12 | [spInsert](#spinsert) | `sp_GEST_admINS_Estados` | 532 | parametrizado | 3 | OUTPUT: Status | **0** |
| 13 | [spInsertValorCombo](#spinsertvalorcombo) | `spCMBInsert{sufijoProcedimiento}` | 554 | parametrizado | 2 | OUTPUT: Status | 1 |
| 14 | [spInsertValorComboModelo](#spinsertvalorcombomodelo) | `spCMBInsert{sufijoProcedimiento}` | 576 | parametrizado | 3 | OUTPUT: Status | 1 |
| 15 | [spInsertPrimeraInscripcion](#spinsertprimerainscripcion) | `spInsertPrimeraInscripcion` | 598 | parametrizado | 141 | OUTPUT: Status | 1 |
| 16 | [spDeletePrimeraInscripcion](#spdeleteprimerainscripcion) | `spDeletePrimeraInscripcion` | 947 | parametrizado | 2 | OUTPUT: Status | 1 |
| 17 | [spTraeDatosTransferencia](#sptraedatostransferencia) | `spTraeDatosTransferencia` | 968 | concatenado | 3* | filas (getRows, por posición) | 3 |
| 18 | [spGetIcono](#spgeticono) | `spGetIcono` | 990 | concatenado | 1* | sin resultado (solo ejecuta) | 8 |
| 19 | [spDeleteTransferencia](#spdeletetransferencia) | `spDeleteTransferencia` | 1011 | parametrizado | 3 | OUTPUT: Status | 5 |
| 20 | [spGetDatosCliente](#spgetdatoscliente) | `spGetDatosCliente` | 1035 | concatenado | 1* | filas (getRows, por posición) | 8 |
| 21 | [spGetDatosCombo](#spgetdatoscombo) | `spCMB{a_SufijoProcedimiento}` | 1063 | concatenado | 0* | filas (getRows, por posición) | 1 |
| 22 | [spDatosPrimeraInscripcion](#spdatosprimerainscripcion) | `spGetDatosPrimeraInscripcion` | 1086 | concatenado | 5* | filas (getRows, por posición) | 4 |
| 23 | [spDatosPrimeraInscripcionCertificados](#spdatosprimerainscripcioncertificados) | `spDatosPrimeraInscripcionCertificados` | 1119 | concatenado | 5* | filas (getRows, por posición) | 4 |
| 24 | [spInsertValorCombo](#spinsertvalorcombo-1) | `spCMBInsert{sufijoProcedimiento}` | 1154 | parametrizado | 2 | OUTPUT: Status | 1 |
| 25 | [spGetListadoDatosPrimeraInscripcion](#spgetlistadodatosprimerainscripcion) | `spGetListadoDatosPrimeraInscripcion` | 1173 | concatenado | 2* | filas (getRows, por posición) | 1 |
| 26 | [spGetDatosSolicitudImprimir](#spgetdatossolicitudimprimir) | `spGetDatosSolicitudImprimir` | 1201 | concatenado | 1* | filas (getRows, por posición) | 2 |
| 27 | [spGetDatosSolicitudTransferImprimir](#spgetdatossolicitudtransferimprimir) | `spGetDatosSolicitudTransferImprimir` | 1220 | concatenado | 1* | filas (getRows, por posición) | 1 |
| 28 | [spGetListadoEntrega](#spgetlistadoentrega) | `spGetListadoEntrega` | 1242 | concatenado | 1* | filas (getRows, por posición) | 2 |
| 29 | [spGetListadoEntregaTR](#spgetlistadoentregatr) | `spGetListadoEntregaTR` | 1261 | concatenado | 1* | filas (getRows, por posición) | 1 |
| 30 | [spGetListadoEntregaTRBco](#spgetlistadoentregatrbco) | `spGetListadoEntregaTRBco` | 1280 | concatenado | 1* | filas (getRows, por posición) | 1 |
| 31 | [spGetListadoEntregaRI](#spgetlistadoentregari) | `spGetListadoEntregaRI` | 1304 | concatenado | 1* | filas (getRows, por posición) | 1 |
| 32 | [spDesmarcaListadoPI](#spdesmarcalistadopi) | `spDesmarcaListadoPI` | 1323 | parametrizado | 4 | OUTPUT: Status | 1 |
| 33 | [spDesmarcaListadoTR](#spdesmarcalistadotr) | `spDesmarcaListadoTR` | 1348 | parametrizado | 4 | OUTPUT: Status | 1 |
| 34 | [spDesmarcaListadoR](#spdesmarcalistador) | `spDesmarcaListadoR` | 1373 | parametrizado | 4 | OUTPUT: Status | 1 |
| 35 | [spListaTituloMeraTenencia](#splistatitulomeratenencia) | `spListaTituloMeraTenencia` | 1399 | sin parámetros | 0 | filas (getRows, por posición) | 4 |
| 36 | [spCalidadMeroTenedor](#spcalidadmerotenedor) | `spCalidadMeroTenedor` | 1420 | sin parámetros | 0 | filas (getRows, por posición) | 4 |
| 37 | [spNaturalezaDocumento](#spnaturalezadocumento) | `spNaturalezaDocumento` | 1440 | sin parámetros | 0 | filas (getRows, por posición) | 4 |
| 38 | [spInsertMeraTenencia](#spinsertmeratenencia) | `spInsertMeraTenencia` | 1462 | parametrizado | 50 | OUTPUT: Status | 1 |
| 39 | [spTraeDatosMeraTenencia](#sptraedatosmeratenencia) | `spTraeDatosMeraTenencia` | 1595 | concatenado | 3* | filas (getRows, por posición) | 2 |
| 40 | [spInsertReingreso](#spinsertreingreso) | `spInsertReingreso` | 1614 | parametrizado | 28 | OUTPUT: Status | 1 |
| 41 | [spTraeDatosReingreso](#sptraedatosreingreso) | `spTraeDatosReingreso` | 1698 | concatenado | 3* | filas (getRows, por posición) | 2 |
| 42 | [spInsertRechazos](#spinsertrechazos) | `spInsertRechazos` | 1718 | parametrizado | 5 | OUTPUT: Status | 1 |
| 43 | [spDeleteRechazos](#spdeleterechazos) | `spDeleteRechazos` | 1742 | parametrizado | 2 | OUTPUT: Status | 1 |
| 44 | [spTraeDatosRechazo](#sptraedatosrechazo) | `spTraeDatosRechazo` | 1761 | concatenado | 1* | filas (getRows, por posición) | 1 |
| 45 | [spGetDatosMeraTenenciaImprimir](#spgetdatosmeratenenciaimprimir) | `spGetDatosMeraTenenciaImprimir` | 1781 | concatenado | 1* | filas (getRows, por posición) | 2 |
| 46 | [spListadoProducto](#splistadoproducto) | `spListadoProductoNew` | 1802 | concatenado | 34* | filas (getRows, por posición) | 6 |
| 47 | [spCantidadListadoProducto](#spcantidadlistadoproducto) | `spCantidadListadoProducto` | 1838 | concatenado | 32* | filas (getRows, por posición) | 1 |
| 48 | [spInsertCargaMeraTenencia](#spinsertcargameratenencia) | `spInsertCargaMeraTenencia` | 1875 | parametrizado | 40 | OUTPUT: Status | 1 |
| 49 | [spListadoRegistro](#splistadoregistro) | `spListadoRegistro` | 1987 | concatenado | 2* | filas (getRows, por posición) | 1 |
| 50 | [spListadoRegistroPreview](#splistadoregistropreview) | `spListadoRegistroPreview` | 2008 | concatenado | 2* | filas (getRows, por posición) | 1 |
| 51 | [spListadoRegistroEnviar](#splistadoregistroenviar) | `spListadoRegistroEnviar` | 2031 | concatenado | 3* | filas (getRows, por posición) | 1 |
| 52 | [spMarcaEnviar](#spmarcaenviar) | `spMarcaEnviar` | 2052 | parametrizado | 3 | OUTPUT: Status | 1 |
| 53 | [spMarcaEnviados](#spmarcaenviados) | `spMarcaEnviados` | 2076 | parametrizado | 2 | OUTPUT: Status | 1 |
| 54 | [spListadoAvaluoFiscal](#splistadoavaluofiscal) | `spListadoAvaluoFiscal` | 2100 | concatenado | 1* | filas (getRows, por posición) | 1 |
| 55 | [spHayAlertas](#sphayalertas) | `spHayAlertas` | 2122 | sin parámetros | 0 | filas (getRows, por posición) | 1 |
| 56 | [spAsignaDatosMeraTenencia](#spasignadatosmeratenencia) | `spAsignaDatosMeraTenencia` | 2142 | parametrizado | 10 | OUTPUT: Status | **0** |
| 57 | [spGetUltimoCorrelativo](#spgetultimocorrelativo) | `spGetUltimoCorrelativo` | 2182 | concatenado | 2* | filas (getRows, por posición) | 12 |
| 58 | [spLogin](#splogin) | `spLogin` | 2205 | concatenado | 2* | filas (getRows, por posición) | 1 |
| 59 | [spCambiaClave](#spcambiaclave) | — (SQL directo) | 2225 | SQL directo | 4* | sin resultado (solo ejecuta) | 1 |
| 60 | [spInsertAlzamiento](#spinsertalzamiento) | `spInsertAlzamiento` | 2248 | parametrizado | 39 | OUTPUT: Status | 3 |
| 61 | [spTraeDatosAlzamiento](#sptraedatosalzamiento) | `spTraeDatosAlzamiento` | 2359 | concatenado | 3* | filas (getRows, por posición) | 3 |
| 62 | [spTraeDatosAlzamientoTransferencia](#sptraedatosalzamientotransferencia) | `spTraeDatosAlzamientoTransferencia` | 2380 | concatenado | 2* | filas (getRows, por posición) | 1 |
| 63 | [spDeleteAlzamiento](#spdeletealzamiento) | `spDeleteAlzamiento` | 2400 | parametrizado | 3 | OUTPUT: Status | **0** |
| 64 | [spObervacionesLimbo](#spobervacioneslimbo) | `spObervacionesLimbo` | 2423 | sin parámetros | 0 | filas (getRows, por posición) | 7 |
| 65 | [sp_TipoVehiculo](#sp_tipovehiculo) | `sp_TipoVehiculo` | 2445 | parametrizado | 2 | OUTPUT: Status | 3 |
| 66 | [spAsignaDatosPrimera](#spasignadatosprimera) | `spAsignaDatosPrimera` | 2472 | parametrizado | 43 | OUTPUT: Status | 1 |
| 67 | [spAsignaDatosPrimeraCUENTA](#spasignadatosprimeracuenta) | `spAsignaDatosPrimeraCUENTA` | 2615 | parametrizado | 38 | OUTPUT: Status | 1 |
| 68 | [spCargaBancoPrimeraInscripcion](#spcargabancoprimerainscripcion) | `spCargaBancoPrimeraInscripcion` | 2746 | parametrizado | 55 | OUTPUT: Status | 1 |
| 69 | [spCargaBancoTransferencia](#spcargabancotransferencia) | `spCargaBancoTransferencia` | 2918 | parametrizado | 30 | OUTPUT: Status | **0** |
| 70 | [spCargaBancoTransferenciaBanco](#spcargabancotransferenciabanco) | `spCargaBancoTransferenciaBanco` | 3021 | parametrizado | 20 | OUTPUT: Status | 1 |
| 71 | [spCargaBancoAlzamiento](#spcargabancoalzamiento) | `spCargaBancoAlzamiento` | 3099 | parametrizado | 6 | OUTPUT: Status | 1 |
| 72 | [spCargaBancoReingreso](#spcargabancoreingreso) | `spCargaBancoReingreso` | 3131 | parametrizado | 6 | OUTPUT: Status | 1 |
| 73 | [spBuscarParFacturaRut](#spbuscarparfacturarut) | `spBuscarParFacturaRut` | 3163 | concatenado | 2* | filas (getRows, por posición) | 1 |
| 74 | [spInsertReingresoMeraTenencia](#spinsertreingresomeratenencia) | `spInsertReingresoMeraTenencia` | 3186 | parametrizado | 42 | OUTPUT: Status | 1 |
| 75 | [spTraeDatosReingresoMeraTenencia](#sptraedatosreingresomeratenencia) | `spTraeDatosReingresoMeraTenencia` | 3303 | concatenado | 2* | filas (getRows, por posición) | 2 |
| 76 | [spCargaPRETT](#spcargaprett) | `spCargaPRETT` | 3328 | parametrizado | 20 | OUTPUT: Status | 1 |
| 77 | [spListadoDatosRepartir](#splistadodatosrepartir) | `spListadoDatosRepartir` | 3388 | sin parámetros | 0 | filas (getRows, por posición) | 1 |
| 78 | [spTraeListaPPUContrato](#sptraelistappucontrato) | `spTraeListaPPUContrato` | 3408 | concatenado | 2* | filas (getRows, por posición) | 1 |
| 79 | [spDatosMeraNroContrato](#spdatosmeranrocontrato) | `spDatosMeraNroContrato` | 3428 | concatenado | 2* | filas (getRows, por posición) | 1 |
| 80 | [spListadoControlPago](#splistadocontrolpago) | `spListadoControlPago` | 3450 | concatenado | 12* | filas (getRows, por posición) | 2 |
| 81 | [spGrabaReembolso](#spgrabareembolso) | `spGrabaReembolso` | 3482 | parametrizado | 17 | OUTPUT: Status | 1 |
| 82 | [spGrabaCobros](#spgrabacobros) | `spGrabaCobros` | 3543 | parametrizado | 18 | OUTPUT: Status | 1 |
| 83 | [sp_ListaProductosPPU](#sp_listaproductosppu) | `sp_ListaProductosPPU` | 3605 | concatenado | 1* | filas (getRows, por posición) | 7 |
| 84 | [spListadoMonto](#splistadomonto) | `spListadoMonto` | 3625 | concatenado | 1* | filas (getRows, por posición) | 5 |
| 85 | [sp_HistoricoCarga](#sp_historicocarga) | `sp_HistoricoCarga` | 3643 | parametrizado | 6 | OUTPUT: Status | 7 |
| 86 | [spListaHistoricoCarga](#splistahistoricocarga) | `spListaHistoricoCarga` | 3672 | concatenado | 9* | filas (getRows, por posición) | 1 |
| 87 | [spListaEntregas](#splistaentregas) | `spListaEntregas` | 3693 | concatenado | 7* | filas (getRows, por posición) | 1 |
| 88 | [spListaEntregaValija](#splistaentregavalija) | `spListaEntregaValija` | 3713 | concatenado | 6* | filas (getRows, por posición) | 1 |
| 89 | [sp_ListaAjuste](#sp_listaajuste) | `sp_ListaAjuste` | 3733 | concatenado | 4* | filas (getRows, por posición) | 1 |
| 90 | [sp_Meses](#sp_meses) | `sp_Meses` | 3752 | sin parámetros | 0 | filas (getRows, por posición) | 3 |
| 91 | [spListaCostosAdicionales](#splistacostosadicionales) | `spListaCostosAdicionales` | 3774 | concatenado | 1* | filas (getRows, por posición) | 3 |
| 92 | [spInsertCostoMensual](#spinsertcostomensual) | `spInsertCostoMensual` | 3793 | parametrizado | 5 | OUTPUT: Status | 3 |
| 93 | [spGetCorrelativo](#spgetcorrelativo) | `spGetCorrelativo` | 3827 | parametrizado | 4 | OUTPUT: Status | 3 |
| 94 | [spGetLabelExcel](#spgetlabelexcel) | `spGetLabelExcel` | 3850 | concatenado | 4* | filas (getRows, por posición) | 2 |
| 95 | [spDeleteRecords](#spdeleterecords) | `spDeleteRecords` | 3871 | parametrizado | 2 | OUTPUT: Status | 3 |
| 96 | [spListaConsultasCliente](#splistaconsultascliente) | `spListaConsultasCliente` | 3890 | concatenado | 3* | filas (getRows, por posición) | 1 |
| 97 | [spTraeDatosMTEspecifica](#sptraedatosmtespecifica) | `spTraeDatosMTEspecifica` | 3911 | concatenado | 1* | filas (getRows, por posición) | 1 |
| 98 | [spGetListadoEntregaWord](#spgetlistadoentregaword) | `spGetListadoEntregaWord` | 3933 | concatenado | 3* | filas (getRows, por posición) | 1 |
| 99 | [spGetListadoEntregaTRWord](#spgetlistadoentregatrword) | `spGetListadoEntregaTRWord` | 3952 | concatenado | 3* | filas (getRows, por posición) | 3 |
| 100 | [spGetListadoEntregaRIWord](#spgetlistadoentregariword) | `spGetListadoEntregaRIWord` | 3971 | concatenado | 3* | filas (getRows, por posición) | 1 |
| 101 | [spGetListadoValijaWord](#spgetlistadovalijaword) | `spGetListadoValijaWord` | 3991 | concatenado | 3* | filas (getRows, por posición) | 1 |
| 102 | [spListaModelosPorMarca](#splistamodelospormarca) | `spListaModelosPorMarca` | 4010 | concatenado | 1* | filas (getRows, por posición) | 1 |
| 103 | [spValoresServicio](#spvaloresservicio) | `spValoresServicio` | 4031 | concatenado | 3* | filas (getRows, por posición) | 2 |
| 104 | [spValoresReembolso](#spvaloresreembolso) | `spValoresReembolso` | 4052 | concatenado | 3* | filas (getRows, por posición) | 2 |
| 105 | [spValoresProducto](#spvaloresproducto) | `spValoresProducto` | 4073 | concatenado | 4* | filas (getRows, por posición) | 2 |
| 106 | [spListaArchivosDVD](#splistaarchivosdvd) | `spListaArchivosDVD` | 4094 | concatenado | 7* | filas (getRows, por posición) | 1 |
| 107 | [spTraeDatosVehiculo](#sptraedatosvehiculo) | `spTraeDatosVehiculo` | 4116 | concatenado | 1* | filas (getRows, por posición) | 3 |
| 108 | [spListaClientesFlujo](#splistaclientesflujo) | `spListaClientesFlujo` | 4135 | concatenado | 1* | filas (getRows, por posición) | 2 |
| 109 | [spValorTramita](#spvalortramita) | `spValorTramita` | 4156 | concatenado | 4* | filas (getRows, por posición) | **0** |
| 110 | [spInsertValorUF](#spinsertvaloruf) | `spInsertValorUF` | 4177 | parametrizado | 4 | OUTPUT: Status | 2 |
| 111 | [spSelectValorUF](#spselectvaloruf) | `spSelectValorUF` | 4200 | parametrizado | 3 | OUTPUT: Valor | 2 |
| 112 | [spDeleteMeraTenencia](#spdeletemeratenencia) | `spDeleteTransferencia` | 4222 | parametrizado | 3 | OUTPUT: Status | 1 |
| 113 | [spListaHorariosUsuarios](#splistahorariosusuarios) | `spListaHorariosUsuarios` | 4245 | sin parámetros | 0 | filas (getRows, por posición) | 1 |
| 114 | [spUpdateHorarios](#spupdatehorarios) | `spUpdateHorarios` | 4267 | parametrizado | 5 | OUTPUT: Status | 1 |
| 115 | [spValidaHorario](#spvalidahorario) | `spValidaHorario` | 4294 | concatenado | 1* | filas (getRows, por posición) | 1 |
| 116 | [spInsertUserTrace](#spinsertusertrace) | `spInsertUserTrace` | 4316 | concatenado | 2* | sin resultado (solo ejecuta) | 1 |
| 117 | [spDigitacion](#spdigitacion) | `spDigitacion` | 4331 | parametrizado | 5 | OUTPUT: Status | 29 |
| 118 | [spListaDiasDigitacion](#splistadiasdigitacion) | `spListaDiasDigitacion` | 4356 | concatenado | 2* | filas (getRows, por posición) | 1 |
| 119 | [sp_selectObservacionesCorreo](#sp_selectobservacionescorreo) | `sp_selectObservacionesCorreo` | 4381 | sin parámetros | 0 | filas (getRows, por posición) | 4 |
| 120 | [spSelDespachosImpresion](#spseldespachosimpresion) | `spSelDespachosImpresion` | 4402 | concatenado | 1* | filas (getRows, por posición) | 1 |
| 121 | [spListaDocumentosObservacion](#splistadocumentosobservacion) | `spListaDocumentosObservacion` | 4424 | concatenado | 1* | filas (getRows, por posición) | **0** |
| 122 | [spLimpiaDespachoCorreo](#splimpiadespachocorreo) | `spLimpiaDespachoCorreo` | 4448 | parametrizado | 1 | sin resultado (solo ejecuta) | 1 |
| 123 | [spListaImpresionDespachoCorreo](#splistaimpresiondespachocorreo) | `spListaImpresionDespachoCorreo` | 4465 | concatenado | 6* | filas (getRows, por posición) | 1 |
| 124 | [spExisteAlzamiento](#spexistealzamiento) | `spExisteAlzamiento` | 4491 | concatenado | 2* | filas (getRows, por posición) | 2 |
| 125 | [spInsertDespachoCorreo](#spinsertdespachocorreo) | `spInsertDespachoCorreo` | 4514 | parametrizado | 18 | OUTPUT: Status | 1 |
| 126 | [spDatosCargaDespacho](#spdatoscargadespacho) | `spDatosCargaDespacho` | 4574 | concatenado | 1* | filas (getRows, por posición) | 4 |
| 127 | [spSelectTotalDocumento](#spselecttotaldocumento) | `spSelectTotalDocumento` | 4595 | parametrizado | 7 | OUTPUT: Status | 1 |
| 128 | [spSelectDocumentos](#spselectdocumentos) | `spSelectDocumentos` | 4628 | concatenado | 8* | filas (getRows, por posición) | 2 |
| 129 | [spInsertDocumento](#spinsertdocumento) | `spInsertDocumento` | 4649 | parametrizado | 26 | OUTPUT: Status | 1 |
| 130 | [spDatosMaestroDocumento](#spdatosmaestrodocumento) | `spDatosMaestroDocumento` | 4733 | concatenado | 2* | filas (getRows, por posición) | 1 |
| 131 | [spDeleteMaestroDocumento](#spdeletemaestrodocumento) | `spDeleteMaestroDocumento` | 4756 | concatenado | 1* | sin resultado (solo ejecuta) | 1 |
| 132 | [spLimpiaDespachoCorreoDocumento](#splimpiadespachocorreodocumento) | `spLimpiaDespachoCorreoDocumento` | 4775 | parametrizado | 1 | sin resultado (solo ejecuta) | 1 |
| 133 | [spTraeDireccionPorRut](#sptraedireccionporrut) | `spTraeDireccionPorRut` | 4793 | concatenado | 2* | filas (getRows, por posición) | 1 |
| 134 | [spListadoDespachoCorreo](#splistadodespachocorreo) | `spListadoDespachoCorreo` | 4820 | concatenado | 27* | filas (getRows, por posición) | 2 |
| 135 | [spInsertCargaDocumento](#spinsertcargadocumento) | `spInsertCargaDocumento` | 4857 | parametrizado | 6 | OUTPUT: Status | 1 |
| 136 | [spTraeUltimaDireccionCliente](#sptraeultimadireccioncliente) | `spTraeUltimaDireccionCliente` | 4895 | concatenado | 1* | filas (getRows, por posición) | 1 |
| 137 | [spListaDocumentosChileExpress](#splistadocumentoschileexpress) | `spListaDocumentosChileExpress` | 4922 | sin parámetros | 0 | filas (getRows, por posición) | 1 |
| 138 | [spuDesmarcaExcelChileExpress](#spudesmarcaexcelchileexpress) | `spuDesmarcaExcelChileExpress` | 4948 | sin parámetros | 0 | sin resultado (solo ejecuta) | 1 |
| 139 | [spAsignaCodigoDespachoCorreo](#spasignacodigodespachocorreo) | `spAsignaCodigoDespachoCorreo` | 4961 | parametrizado | 2 | sin resultado (solo ejecuta) | 2 |
| 140 | [spu_SEL_FacturaEmitida](#spu_sel_facturaemitida) | `spu_SEL_FacturaEmitida` | 4983 | concatenado | 1* | filas (getRows, por posición) | 1 |
| 141 | [spu_INS_FacturaEmitida](#spu_ins_facturaemitida) | `spu_INS_FacturaEmitida` | 5007 | parametrizado | 9 | OUTPUT: Status | 1 |
| 142 | [spu_SEL_FacturasEmitidas](#spu_sel_facturasemitidas) | `spu_SEL_FacturasEmitidas` | 5047 | concatenado | 6* | filas (getRows, por posición) | 1 |
| 143 | [spu_SEL_PropuestasServicios](#spu_sel_propuestasservicios) | `spu_SEL_PropuestasServicios` | 5073 | concatenado | 2* | filas (getRows, por posición) | 1 |
| 144 | [spu_SEL_Propuesta](#spu_sel_propuesta) | `spu_SEL_Propuesta` | 5098 | concatenado | 1* | filas (getRows, por posición) | 1 |
| 145 | [spu_INS_Propuesta](#spu_ins_propuesta) | `spu_INS_Propuesta` | 5123 | parametrizado | 6 | OUTPUT: Status | 1 |
| 146 | [spu_SEL_ContratosAnexos](#spu_sel_contratosanexos) | `spu_SEL_ContratosAnexos` | 5158 | concatenado | 2* | filas (getRows, por posición) | 1 |
| 147 | [spu_SEL_ContratoAnexo](#spu_sel_contratoanexo) | `spu_SEL_ContratoAnexo` | 5186 | concatenado | 1* | filas (getRows, por posición) | 1 |
| 148 | [spu_INS_ContratoAnexo](#spu_ins_contratoanexo) | `spu_INS_ContratoAnexo` | 5211 | parametrizado | 6 | OUTPUT: Status | 1 |
| 149 | [spu_SEL_ControlesEntregas](#spu_sel_controlesentregas) | `spu_SEL_ControlesEntregas` | 5246 | concatenado | 6* | filas (getRows, por posición) | 1 |
| 150 | [spu_SEL_ControlEntrega](#spu_sel_controlentrega) | `spu_SEL_ControlEntrega` | 5272 | concatenado | 1* | filas (getRows, por posición) | 1 |
| 151 | [spu_INS_ControlEntrega](#spu_ins_controlentrega) | `spu_INS_ControlEntrega` | 5296 | parametrizado | 8 | OUTPUT: Status | 1 |
| 152 | [spu_SEL_Liquidaciones](#spu_sel_liquidaciones) | `spu_SEL_Liquidaciones` | 5336 | concatenado | 5* | filas (getRows, por posición) | 1 |
| 153 | [spu_SEL_Liquidacion](#spu_sel_liquidacion) | `spu_SEL_Liquidacion` | 5362 | concatenado | 1* | filas (getRows, por posición) | 1 |
| 154 | [spu_INS_Liquidacion](#spu_ins_liquidacion) | `spu_INS_Liquidacion` | 5386 | parametrizado | 8 | OUTPUT: Status | 1 |
| 155 | [spu_DEL_FacturaEmitida](#spu_del_facturaemitida) | `spu_DEL_FacturaEmitida` | 5425 | parametrizado | 2 | OUTPUT: Status | 1 |
| 156 | [spu_DEL_Propuesta](#spu_del_propuesta) | `spu_DEL_Propuesta` | 5453 | parametrizado | 2 | OUTPUT: Status | 1 |
| 157 | [spu_DEL_ContratoAnexo](#spu_del_contratoanexo) | `spu_DEL_ContratoAnexo` | 5478 | parametrizado | 2 | OUTPUT: Status | 1 |
| 158 | [spu_DEL_ControlEntrega](#spu_del_controlentrega) | `spu_DEL_ControlEntrega` | 5503 | parametrizado | 2 | OUTPUT: Status | 1 |
| 159 | [spu_DEL_Liquidacion](#spu_del_liquidacion) | `spu_DEL_Liquidacion` | 5528 | parametrizado | 2 | OUTPUT: Status | 1 |
| 160 | [spu_SEL_Procedimientos](#spu_sel_procedimientos) | `spu_SEL_Procedimientos` | 5557 | concatenado | 1* | filas (getRows, por posición) | 1 |
| 161 | [spu_SEL_Procedimiento](#spu_sel_procedimiento) | `spu_SEL_Procedimiento` | 5581 | concatenado | 1* | filas (getRows, por posición) | **0** |
| 162 | [spu_INS_Procedimiento](#spu_ins_procedimiento) | `spu_INS_Procedimiento` | 5606 | parametrizado | 6 | OUTPUT: Status | **0** |
| 163 | [spu_DEL_Procedimiento](#spu_del_procedimiento) | `spu_DEL_Procedimiento` | 5640 | parametrizado | 2 | OUTPUT: Status | **0** |
| 164 | [spInsertTransferenciaBanco](#spinserttransferenciabanco) | `spInsertTransferenciaBanco` | 5669 | parametrizado | 124 | OUTPUT: Status | 2 |
| 165 | [spTraeDatosTransferenciaBanco](#sptraedatostransferenciabanco) | `spTraeDatosTransferenciaBanco` | 6124 | concatenado | 3* | filas (getRows, por posición) | 1 |
| 166 | [spDeleteTransferenciaBanco](#spdeletetransferenciabanco) | `spDeleteTransferenciaBanco` | 6147 | parametrizado | 3 | OUTPUT: Status | **0** |
| 167 | [spEsTransferenciaBanco](#spestransferenciabanco) | `spEsTransferenciaBanco` | 6170 | concatenado | 1* | filas (getRows, por posición) | **0** |
| 168 | [spListaContribuciones](#splistacontribuciones) | `spListaContribuciones` | 6199 | concatenado | 2* | filas (getRows, por posición) | 3 |
| 169 | [spActualizaContribucion](#spactualizacontribucion) | `spActualizaContribucion` | 6230 | parametrizado | 22 | OUTPUT: Status | 3 |
| 170 | [spCargaBancoTransferencias](#spcargabancotransferencias) | `spCargaBancoTransferencias` | 6309 | parametrizado | 34 | OUTPUT: Status | 1 |
| 171 | [spuSelInformeGestion](#spuselinformegestion) | `spuSelInformeGestion` | 6404 | concatenado | 4* | filas (getRows, por posición) | 1 |
| 172 | [ExisteConPDF](#existeconpdf) | `TMPExisteConPDF` | 6426 | sin parámetros | 0 | filas (getRows, por posición) | 1 |
| 173 | [spSELProductosClienteAno](#spselproductosclienteano) | `spSELProductosClienteAno` | 6447 | concatenado | 2* | filas (getRows, por posición) | 1 |
| 174 | [spInsertDespacho](#spinsertdespacho) | `spInsertDespacho` | 6468 | parametrizado | 22 | OUTPUT: Status | 1 |
| 175 | [spSelectDespacho](#spselectdespacho) | `spSelectDespacho` | 6539 | concatenado | 2* | filas (getRows, por posición) | 1 |
| 176 | [spSelDatosPersona](#spseldatospersona) | `spSelDatosPersona` | 6557 | concatenado | 1* | filas (getRows, por posición) | 1 |
| 177 | [spSELValidaMotor](#spselvalidamotor) | `spSELValidaMotor` | 6575 | concatenado | 4* | filas (getRows, por posición) | 1 |
| 178 | [spSELValidaChasis](#spselvalidachasis) | `spSELValidaChasis` | 6596 | concatenado | 4* | filas (getRows, por posición) | 1 |
| 179 | [spBuscaCodigoCIT](#spbuscacodigocit) | `spBuscaCodigoCIT` | 6618 | concatenado | 1* | filas (getRows, por posición) | 1 |
| 180 | [spListadoValija](#splistadovalija) | `spListadoValija` | 6639 | sin parámetros | 0 | filas (getRows, por posición) | 2 |
| 181 | [spCargaPrettAvaluo](#spcargaprettavaluo) | `spCargaBancoPrimeraInscripcion` | 6659 | parametrizado | 6 | OUTPUT: Status | 1 |

\* Parámetros inferidos de la concatenación (posición y si van entre comillas); tipo a confirmar en la BD.

## 4. Detalle por función

### spListaTipoSolicitud

- **SP:** `spListaTipoSolicitud`
- **Línea:** 37 · **Llamada:** sin parámetros · **Argumentos VBScript:** —
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `lstAjusteCaja.asp`, `lstFlujoCaja.asp`, `lstFlujoCajaExcel.asp`

### spListaObservaciones

- **SP:** `spListaObservaciones`
- **Línea:** 63 · **Llamada:** sin parámetros · **Argumentos VBScript:** —
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `frmMeraTenencia.asp`, `frmReingresoMeraTenencia.asp`, `frmTransferencia.asp`, `frmTransferenciaBanco.asp`, `lstArchivoPrettExcel.asp`, `lstProductosExcel.asp`

### spListaTipoVehiculos

- **SP:** `spListaTipoVehiculo`
- **Línea:** 84 · **Llamada:** sin parámetros · **Argumentos VBScript:** —
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `frmMeraTenencia.asp`, `frmReingresoMeraTenencia.asp`, `frmTransferencia.asp`, `frmTransferenciaBanco.asp`, `lstArchivoPrettExcel.asp`, `lstProductosExcel.asp`

### spListaLimitaciones

- **SP:** `spListaLimitaciones`
- **Línea:** 105 · **Llamada:** sin parámetros · **Argumentos VBScript:** —
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** **ninguna página**

### spListaMarcas

- **SP:** `spListaMarca`
- **Línea:** 125 · **Llamada:** sin parámetros · **Argumentos VBScript:** —
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `frmMeraTenencia.asp`, `frmPrimeraInscripcion.asp`, `frmReingresoMeraTenencia.asp`, `frmTransferencia.asp`, `frmTransferenciaBanco.asp`, `lstArchivoPrettExcel.asp`, `lstProductosExcel.asp`

### spListaModelos

- **SP:** `spListaModelos`
- **Línea:** 145 · **Llamada:** sin parámetros · **Argumentos VBScript:** —
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `frmMeraTenencia.asp`, `frmPrimeraInscripcion.asp`, `frmReingresoMeraTenencia.asp`, `frmTransferencia.asp`, `frmTransferenciaBanco.asp`, `lstArchivoPrettExcel.asp`, `lstProductosExcel.asp`

### spListaNotarios

- **SP:** `spListaNotarios`
- **Línea:** 165 · **Llamada:** sin parámetros · **Argumentos VBScript:** —
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `frmMeraTenencia.asp`, `frmReingresoMeraTenencia.asp`, `frmTransferencia.asp`, `frmTransferenciaBanco.asp`, `lstArchivoPrettExcel.asp`, `lstProductosExcel.asp`

### spListaClientes

- **SP:** `spListaClientes`
- **Línea:** 185 · **Llamada:** sin parámetros · **Argumentos VBScript:** —
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `home.asp`, `lstAjusteCaja.asp`, `lstFlujoCaja.asp`, `lstFlujoCajaExcel.asp`

### spListaEstados

- **SP:** `spListaEstados`
- **Línea:** 206 · **Llamada:** sin parámetros · **Argumentos VBScript:** —
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `frmAlzamiento.asp`, `frmMeraTenencia.asp`, `frmReingreso.asp`, `frmReingresoMeraTenencia.asp`, `frmTransferencia.asp`, `frmTransferenciaBanco.asp`, `lstArchivoPrettExcel.asp`, `lstProductos.asp`, `lstProductosExcel.asp`

### spListaTipoDocumentos

- **SP:** `spListaTipoDocumentos`
- **Línea:** 226 · **Llamada:** sin parámetros · **Argumentos VBScript:** —
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `frmMeraTenencia.asp`, `frmReingresoMeraTenencia.asp`, `frmTransferencia.asp`, `frmTransferenciaBanco.asp`, `lstArchivoPrettExcel.asp`, `lstProductosExcel.asp`

### spInsertTransferencia

- **SP:** `spInsertTransferencia`
- **Línea:** 246 · **Llamada:** parametrizado · **Argumentos VBScript:** `ClienteID`, `MaestroID`, `PPU`, `NroOperacion`, `TipoSolicitudID`, `NroSolicitudRNVM`, `FechaIngresoRNVM`, `EstadoRNVMID`, `NroFactura`, `FechaRecepcionBanco`, `TieneInscripcionOriginal`, `EstaEntregado`, `LimitacionID`, `TipoVehiculoID`, `MarcaID`, `ModeloID`, `AnoFabricacion`, `NroMotor`, `NroChasis`, `TipoDocumentoID`, `NroDocumento`, `LugarDocumento`, `FechaDocumento`, `EmisorDocumento`, `RutEmisorDocumento`, `PrecioVenta`, `DerechoMunicipal`, `NotarioID`, `RutPropietarioActual`, `NombreRazonSocialPropietarioActual`, `RutAdquirente`, `NombreRazonSocialAdquirente`, `DireccionAdquirente`, `NumeroDireccionAdquirente`, `ComplementoDireccionAdquirente`, `ClaveCorreo`, `URLPdf`, `ComunaPActual`, `CiudadPActual`, `ComunaAdquirente`, `CiudadAdquirente`, `EntregaListado`, `Color`, `AvaluoFiscal`, `Material`, `AvisoCAV`, `DireccionPropietarioActual`, `NumeroDireccionPropietarioActual`, `ComplementoDireccionPropietarioActual`, `Observaciones`, `Correlativo`, `ReenviarLimbo`, `Oficina`, `ObservacionesLimbo`, `Folio`, `FechaSolicitud`, `optLimitaciones`, `optZonaFranca`, `optMeraTenencia`, `txtPropietarioActual`, `txtOrigen`, `optRechazoPrimera`, `cmbValorNotaria`, `cmbValorTramita`, `cmbValorTransferencia`, `cmbValorCAV`, `cmbValorAlzamientoTransferencia`, `cmbValorDespachoCorreo`, `PPUDV`, `CodigoCliente`, `ImpuestoTGR`, `OficinaSolicitudMT`, `NroSolicitudMT`, `FechaSolicitudMT`, `NroSerieVin`, `CodigoDespachoCorreoT`, `EstadoEntrega`, `ObservacionCorreoID`, `ImprimirParaDespachoCorreo`, `Contacto`, `TelefonoContacto`, `chkSolicitudTransferencia`, `chkSolicitudAlzamiento`, `chkFacturaTransferencia`, `chkCertificadoAnotacionesVigentes`, `chkPagoF23TGR`, `chkBoletaNotaria`, `chkCesionDerechos`, `txtEntOficinaSolicitudMT`, `txtEntNroSolicitudMT`, `txtEntFechaSolicitudMT`, `txtEMailContacto`, `SolicitaDespacho`, `txtRutCliente`, `txtRazonSocialCliente`, `txtVencimientoContrato`, `txtDomicilioCliente`, `txtNumDomicilioCliente`, `txtComplementoCliente`, `txtComunaCliente`, `txtCiudadCliente`, `txtContactoPM`, `txtTelefonoContactoPM`
- **Devuelve:** OUTPUT: Status
- **Usada por:** **ninguna página**

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| ClienteID | adInteger | IN | 0 | `sql.Int` |
| MaestroID | adInteger | IN | 0 | `sql.Int` |
| PPU | advarchar | IN | 8 | `sql.VarChar(8)` |
| NroOperacion | adVarChar | IN | 15 | `sql.VarChar(15)` |
| TipoSolicitudID | advarchar | IN | 1 | `sql.VarChar(1)` |
| NroSolicitudRNVM | adInteger | IN | 0 | `sql.Int` |
| FechaIngresoRNVM | adVarChar | IN | 10 | `sql.VarChar(10)` |
| EstadoRNVMID | adInteger | IN | 0 | `sql.Int` |
| NroFactura | adDouble | IN | 0 | `sql.Float` |
| FechaRecepcionBanco | adVarChar | IN | 10 | `sql.VarChar(10)` |
| TieneInscripcionOriginal | adBoolean | IN | 0 | `sql.Bit` |
| EstaEntregado | adBoolean | IN | 0 | `sql.Bit` |
| LimitacionID | adVarChar | IN | 2 | `sql.VarChar(2)` |
| TipoVehiculoID | adInteger | IN | 0 | `sql.Int` |
| MarcaID | adInteger | IN | 0 | `sql.Int` |
| ModeloID | adInteger | IN | 0 | `sql.Int` |
| AnoFabricacion | adSmallInt | IN | 0 | `sql.SmallInt` |
| Color | adVarChar | IN | 50 | `sql.VarChar(50)` |
| NroMotor | adVarChar | IN | 255 | `sql.VarChar(255)` |
| NroChasis | adVarChar | IN | 255 | `sql.VarChar(255)` |
| TipoDocumentoID | adInteger | IN | 0 | `sql.Int` |
| NroDocumento | adDouble | IN | 0 | `sql.Float` |
| LugarDocumento | adVarChar | IN | 255 | `sql.VarChar(255)` |
| FechaDocumento | adVarChar | IN | 10 | `sql.VarChar(10)` |
| EmisorDocumento | adVarChar | IN | 255 | `sql.VarChar(255)` |
| RutEmisorDocumento | adVarChar | IN | 13 | `sql.VarChar(13)` |
| PrecioVenta | adDouble | IN | 0 | `sql.Float` |
| DerechoMunicipal | adDouble | IN | 0 | `sql.Float` |
| NotarioID | adInteger | IN | 0 | `sql.Int` |
| RutPropietarioActual | adVarChar | IN | 13 | `sql.VarChar(13)` |
| NombreRazonSocialPropietarioActual | adVarChar | IN | 500 | `sql.VarChar(500)` |
| RutAdquirente | adVarChar | IN | 13 | `sql.VarChar(13)` |
| NombreRazonSocialAdquirente | adVarChar | IN | 500 | `sql.VarChar(500)` |
| DireccionAdquirente | adVarChar | IN | 255 | `sql.VarChar(255)` |
| NumeroDireccionAdquirente | adVarChar | IN | 10 | `sql.VarChar(10)` |
| ComplementoDireccionAdquirente | adVarChar | IN | 128 | `sql.VarChar(128)` |
| ClaveCorreo | adVarChar | IN | 50 | `sql.VarChar(50)` |
| URLPdf | adVarChar | IN | 50 | `sql.VarChar(50)` |
| DireccionPActual | adVarChar | IN | 255 | `sql.VarChar(255)` |
| NumeroDireccionPActual | adVarChar | IN | 255 | `sql.VarChar(255)` |
| ComplementoDireccionPActual | adVarChar | IN | 128 | `sql.VarChar(128)` |
| ComunaPActual | adVarChar | IN | 255 | `sql.VarChar(255)` |
| CiudadPActual | adVarChar | IN | 255 | `sql.VarChar(255)` |
| ComunaAdquirente | adVarChar | IN | 255 | `sql.VarChar(255)` |
| CiudadAdquirente | adVarChar | IN | 255 | `sql.VarChar(255)` |
| EntregaListado | adBoolean | IN | 0 | `sql.Bit` |
| AvaluoFiscal | adInteger | IN | 0 | `sql.Int` |
| Material | adVarChar | IN | 128 | `sql.VarChar(128)` |
| AvisoCAV | adBoolean | IN | 0 | `sql.Bit` |
| Observaciones | adVarChar | IN | 500 | `sql.VarChar(500)` |
| Correlativo | adInteger | IN | 255 | `sql.Int` |
| ReenviarLimbo | adBoolean | IN | 255 | `sql.Bit` |
| Oficina | adVarChar | IN | 255 | `sql.VarChar(255)` |
| ObservacionesLimbo | adVarChar | IN | 50 | `sql.VarChar(50)` |
| Folio | adDouble | IN | 0 | `sql.Float` |
| FechaSolicitud | adVarChar | IN | 10 | `sql.VarChar(10)` |
| Limitaciones | adInteger | IN | 0 | `sql.Int` |
| ZonaFranca | adInteger | IN | 0 | `sql.Int` |
| MeraTenencia | adInteger | IN | 0 | `sql.Int` |
| PropietarioActual | adVarChar | IN | 50 | `sql.VarChar(50)` |
| Origen | adVarChar | IN | 50 | `sql.VarChar(50)` |
| RechazoPrimera | adInteger | IN | 0 | `sql.Int` |
| ValorNotaria | adDouble | IN | 0 | `sql.Float` |
| ValorTramita | adDouble | IN | 0 | `sql.Float` |
| ValorTransferencia | adDouble | IN | 0 | `sql.Float` |
| ValorCAV | adDouble | IN | 0 | `sql.Float` |
| ValorAlzamientoTransferencia | adDouble | IN | 0 | `sql.Float` |
| ValorDespachoCorreo | adDouble | IN | 0 | `sql.Float` |
| PPUDV | adVarChar | IN | 1 | `sql.VarChar(1)` |
| CodigoCliente | adVarChar | IN | 20 | `sql.VarChar(20)` |
| ImpuestoTGR | adDouble | IN | 0 | `sql.Float` |
| OficinaSolicitudMT | adVarChar | IN | 50 | `sql.VarChar(50)` |
| NroSolicitudMT | adInteger | IN | 0 | `sql.Int` |
| FechaSolicitudMT | adVarChar | IN | 10 | `sql.VarChar(10)` |
| NroSerieVin | adVarChar | IN | 50 | `sql.VarChar(50)` |
| CodigoDespachoCorreo | advarchar | IN | 50 | `sql.VarChar(50)` |
| EstadoEntrega | adBoolean | IN | 0 | `sql.Bit` |
| ObservacionCorreoID | adDouble | IN | 0 | `sql.Float` |
| ImprimirParaDespachoCorreo | adBoolean | IN | 0 | `sql.Bit` |
| Contacto | advarchar | IN | 128 | `sql.VarChar(128)` |
| TelefonoContacto | advarchar | IN | 15 | `sql.VarChar(15)` |
| chkSolicitudTransferencia | adBoolean | IN | 0 | `sql.Bit` |
| chkSolicitudAlzamiento | adBoolean | IN | 0 | `sql.Bit` |
| chkFacturaTransferencia | adBoolean | IN | 0 | `sql.Bit` |
| chkCertificadoAnotacionesVigentes | adBoolean | IN | 0 | `sql.Bit` |
| chkPagoF23TGR | adBoolean | IN | 0 | `sql.Bit` |
| chkBoletaNotaria | adBoolean | IN | 0 | `sql.Bit` |
| chkCesionDerechos | adBoolean | IN | 0 | `sql.Bit` |
| txtEntOficinaSolicitudMT | adVarChar | IN | 50 | `sql.VarChar(50)` |
| txtEntNroSolicitudMT | adInteger | IN | 0 | `sql.Int` |
| txtEntFechaSolicitudMT | adVarChar | IN | 10 | `sql.VarChar(10)` |
| txtEMailContacto | adVarChar | IN | 128 | `sql.VarChar(128)` |
| SolicitaDespacho | adBoolean | IN | 0 | `sql.Bit` |
| RutCliente | advarchar | IN | 13 | `sql.VarChar(13)` |
| RazonSocialCliente | advarchar | IN | 500 | `sql.VarChar(500)` |
| VencimientoContrato | advarchar | IN | 10 | `sql.VarChar(10)` |
| DomicilioCliente | advarchar | IN | 255 | `sql.VarChar(255)` |
| NumDomicilioCliente | advarchar | IN | 10 | `sql.VarChar(10)` |
| ComplementoCliente | advarchar | IN | 128 | `sql.VarChar(128)` |
| ComunaCliente | advarchar | IN | 255 | `sql.VarChar(255)` |
| CiudadCliente | advarchar | IN | 255 | `sql.VarChar(255)` |
| Status | adVarChar | OUT | 6 | `sql.VarChar(6)` |

Parámetros comentados en el ASP: `ObservacionID`, `IndicarAlerta`, `FechaAlerta`, `Contacto`, `TelefonoContacto`

### spInsert

- **SP:** `sp_GEST_admINS_Estados`
- **Línea:** 532 · **Llamada:** parametrizado · **Argumentos VBScript:** `EstadoID`, `Nombre`
- **Devuelve:** OUTPUT: Status
- **Usada por:** **ninguna página**
- **Revisar:** Nombre genérico; ejecuta `sp_GEST_admINS_Estados`. No la usa ninguna página.

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| EstadoID | adInteger | IN | 0 | `sql.Int` |
| Nombre | adVarChar | IN | 50 | `sql.VarChar(50)` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spInsertValorCombo

- **SP:** `spCMBInsert{sufijoProcedimiento}` — *nombre armado en ejecución*
- **Línea:** 554 · **Llamada:** parametrizado · **Argumentos VBScript:** `sufijoProcedimiento`, `valorNombre`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `ajaxInsertValorCombo.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| valorMonto | adVarChar | IN | 512 | `sql.VarChar(512)` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spInsertValorComboModelo

- **SP:** `spCMBInsert{sufijoProcedimiento}` — *nombre armado en ejecución*
- **Línea:** 576 · **Llamada:** parametrizado · **Argumentos VBScript:** `sufijoProcedimiento`, `valorNombre`, `MarcaID`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `ajaxInsertValorCombo.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| MarcaID | adInteger | IN | 0 | `sql.Int` |
| valorNombre | adVarChar | IN | 512 | `sql.VarChar(512)` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spInsertPrimeraInscripcion

- **SP:** `spInsertPrimeraInscripcion`
- **Línea:** 598 · **Llamada:** parametrizado · **Argumentos VBScript:** `MaestroID`, `ClienteID`, `NroSolicitudRNVM`, `PPU`, `FechaSolicitudRNVM`, `NroOperacion`, `NroFactura`, `FechaRecepcionBanco`, `ObservacionID`, `NroPlacas`, `TieneFacturaOriginal`, `TieneInscripcionOriginal`, `TieneCopias`, `TieneNroPlaca`, `EstadoRNVMID`, `FechaIngresoRNVM`, `Oficina`, `TipoVehiculoID`, `MarcaID`, `ModeloID`, `AnoFabricacion`, `Color`, `NroPuertas`, `NroAsientos`, `Carga`, `UnidadCargaID`, `NroMotor`, `NroChasis`, `NroSerieVIN`, `NroVIN`, `CombustibleID`, `PesoBruto`, `UnidadPeso`, `Traccion`, `PotenciaMotor`, `UnidadPotenciaID`, `TipoTraccion`, `CarroceriaID`, `OtraCarroceria`, `NroEjesDisponibles`, `RutAdquirente`, `NombreRazonSocialAdquirente`, `NombresAdquirente`, `DireccionAdquirente`, `NumeroDireccionAdquirente`, `ComplementoDireccionAdquirente`, `ComunaAdquirente`, `CiudadAdquirente`, `TipoDocumentoID`, `NaturalezaAdquisicion`, `NroDocumento`, `LugarDocumento`, `FechaDocumento`, `EmisorDocumento`, `RutEmisorDocumento`, `Acreedor`, `FechaDigitado`, `URLPdf`, `TieneListadoPI`, `TipoSolicitudID`, `LimitacionID`, `Comentario`, `Correlativo`, `ReenviarLimbo`, `PrecioVenta`, `ObservacionesLimbo`, `Folio`, `RutCliente`, `RazonSocialCliente`, `ValorInscripcion`, `ValorTramita`, `RazonSocialProveedor`, `DomicilioCliente`, `NumDomicilioCliente`, `ComplementoCliente`, `ComunaCliente`, `CiudadCliente`, `ValorNotaria`, `DVPPU`, `VencimientoContrato`, `CodigoDespachoCorreo`, `CodigoCliente`, `TAG`, `CodigoDespachoCorreoT`, `EstadoEntrega`, `ObservacionCorreoID`, `ImprimirParaDespachoCorreo`, `Contacto`, `TelefonoContacto`, `chkFotocopiaLegalizada`, `chkFotocopiaLegalizadaDI`, `chk1U`, `chk2U`, `chk3U`, `chk4U`, `chkSolicitudPrimera`, `chkCertificadoLeasing`, `chkCertificadoCombustibles`, `chkContratoTelevia`, `chkConvenioPAC`, `chkDispositivoTelevia`, `chkContratoLeasing`, `chkPadron`, `EmailContacto`, `chkPendienteContrato`, `chkPendienteAnotacionMeratenencia`, `chkDespachoExterno`, `chkFotocopiaLegalizadaNotaCredito`, `chkFotocopiaLegalizadaCert5594`, `ValorDespachoCorreo`, `FotocopiaRUTBanco`, `SolicitaDespacho`, `CorrelativoCarga`, `txtFechaRecepcionPadron`, `chkRUT`, `chkEC`, `txtNetoFactura`, `txtIVAFactura`, `txtCodigoCIT`, `InformativoSeguro`, `chkF88`, `txtValorF88`, `chkImprimirParaDespachoPadron`, `chkSolicitaDespachoPadron`, `txtCodigoDespachoCorreoPadron`, `chkEstadoEntregaPadron`, `cmbObservacionCorreoPadron`, `txtFechaRecepcionPadronP`, `chkPlacas`, `txtOrigen`, `txtFechaPadron`, `cboAnoFiltro`, `cmbValorServicioTAG`, `chkCI`, `txtRutRepresentanteLegal`, `txtNombreRepresentanteLegal`, `txtNroValija`, `chkEntregaValija`, `txtSucursal`, `txtEjecutivo`, `txtFechaEntrega`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `frmPrimeraInscripcion.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| MaestroID | adInteger | IN | 0 | `sql.Int` |
| ClienteID | adInteger | IN | 0 | `sql.Int` |
| NroSolicitudRNVM | adInteger | IN | 0 | `sql.Int` |
| PPU | advarchar | IN | 8 | `sql.VarChar(8)` |
| FechaSolicitudRNVM | advarchar | IN | 10 | `sql.VarChar(10)` |
| NroOperacion | adVarChar | IN | 15 | `sql.VarChar(15)` |
| NroFactura | adDouble | IN | 0 | `sql.Float` |
| FechaRecepcionBanco | advarchar | IN | 10 | `sql.VarChar(10)` |
| ObservacionID | adInteger | IN | 0 | `sql.Int` |
| NroPlacas | adSmallInt | IN | 0 | `sql.SmallInt` |
| TieneFacturaOriginal | adBoolean | IN | 0 | `sql.Bit` |
| TieneInscripcionOriginal | adBoolean | IN | 0 | `sql.Bit` |
| TieneCopias | adBoolean | IN | 0 | `sql.Bit` |
| TieneNroPlaca | adBoolean | IN | 0 | `sql.Bit` |
| EstadoRNVMID | adInteger | IN | 0 | `sql.Int` |
| FechaIngresoRNVM | advarchar | IN | 10 | `sql.VarChar(10)` |
| Oficina | advarchar | IN | 1024 | `sql.VarChar(1024)` |
| TipoVehiculoID | adInteger | IN | 0 | `sql.Int` |
| MarcaID | adInteger | IN | 0 | `sql.Int` |
| ModeloID | adInteger | IN | 0 | `sql.Int` |
| AnoFabricacion | adSmallInt | IN | 0 | `sql.SmallInt` |
| Color | advarchar | IN | 50 | `sql.VarChar(50)` |
| NroPuertas | adSmallInt | IN | 0 | `sql.SmallInt` |
| NroAsientos | adSmallInt | IN | 0 | `sql.SmallInt` |
| Carga | adInteger | IN | 0 | `sql.Int` |
| UnidadCargaID | adInteger | IN | 0 | `sql.Int` |
| NroMotor | advarchar | IN | 255 | `sql.VarChar(255)` |
| NroChasis | advarchar | IN | 255 | `sql.VarChar(255)` |
| NroSerieVIN | advarchar | IN | 50 | `sql.VarChar(50)` |
| NroVIN | advarchar | IN | 50 | `sql.VarChar(50)` |
| CombustibleID | adInteger | IN | 0 | `sql.Int` |
| PesoBruto | adInteger | IN | 0 | `sql.Int` |
| UnidadPeso | advarchar | IN | 5 | `sql.VarChar(5)` |
| Traccion | advarchar | IN | 4 | `sql.VarChar(4)` |
| PotenciaMotor | advarchar | IN | 50 | `sql.VarChar(50)` |
| UnidadPotenciaID | adInteger | IN | 0 | `sql.Int` |
| TipoTraccion | advarchar | IN | 50 | `sql.VarChar(50)` |
| CarroceriaID | adInteger | IN | 0 | `sql.Int` |
| OtraCarroceria | advarchar | IN | 128 | `sql.VarChar(128)` |
| NroEjesDisponibles | adVarchar | IN | 20 | `sql.VarChar(20)` |
| RutAdquirente | advarchar | IN | 13 | `sql.VarChar(13)` |
| NombreRazonSocialAdquirente | advarchar | IN | 500 | `sql.VarChar(500)` |
| NombresAdquirente | advarchar | IN | 500 | `sql.VarChar(500)` |
| DireccionAdquirente | advarchar | IN | 255 | `sql.VarChar(255)` |
| NumeroDireccionAdquirente | advarchar | IN | 10 | `sql.VarChar(10)` |
| ComplementoDireccionAdquirente | advarchar | IN | 128 | `sql.VarChar(128)` |
| ComunaAdquirente | advarchar | IN | 255 | `sql.VarChar(255)` |
| CiudadAdquirente | advarchar | IN | 255 | `sql.VarChar(255)` |
| TipoDocumentoID | adInteger | IN | 0 | `sql.Int` |
| NaturalezaAdquisicion | advarchar | IN | 255 | `sql.VarChar(255)` |
| NroDocumento | adDouble | IN | 0 | `sql.Float` |
| LugarDocumento | advarchar | IN | 255 | `sql.VarChar(255)` |
| FechaDocumento | advarchar | IN | 10 | `sql.VarChar(10)` |
| EmisorDocumento | advarchar | IN | 255 | `sql.VarChar(255)` |
| RutEmisorDocumento | advarchar | IN | 13 | `sql.VarChar(13)` |
| Acreedor | advarchar | IN | 255 | `sql.VarChar(255)` |
| FechaDigitado | advarchar | IN | 10 | `sql.VarChar(10)` |
| URLPdf | advarchar | IN | 1024 | `sql.VarChar(1024)` |
| TieneListadoPI | adBoolean | IN | 0 | `sql.Bit` |
| TipoSolicitudID | advarchar | IN | 1 | `sql.VarChar(1)` |
| LimitacionID | advarchar | IN | 2 | `sql.VarChar(2)` |
| Comentario | advarchar | IN | 2048 | `sql.VarChar(2048)` |
| Correlativo | adDouble | IN | 2048 | `sql.Float` |
| ReenviarLimbo | adBoolean | IN | 2048 | `sql.Bit` |
| PrecioVenta | adDouble | IN | 0 | `sql.Float` |
| ObservacionesLimbo | advarchar | IN | 50 | `sql.VarChar(50)` |
| Folio | adDouble | IN | 0 | `sql.Float` |
| RutCliente | advarchar | IN | 13 | `sql.VarChar(13)` |
| RazonSocialCliente | advarchar | IN | 500 | `sql.VarChar(500)` |
| ValorInscripcion | adDouble | IN | 0 | `sql.Float` |
| ValorTramita | adDouble | IN | 0 | `sql.Float` |
| RazonSocialProveedor | advarchar | IN | 500 | `sql.VarChar(500)` |
| DomicilioCliente | advarchar | IN | 255 | `sql.VarChar(255)` |
| NumDomicilioCliente | advarchar | IN | 10 | `sql.VarChar(10)` |
| ComplementoCliente | advarchar | IN | 128 | `sql.VarChar(128)` |
| ComunaCliente | advarchar | IN | 255 | `sql.VarChar(255)` |
| CiudadCliente | advarchar | IN | 255 | `sql.VarChar(255)` |
| ValorNotaria | adDouble | IN | 0 | `sql.Float` |
| DVPPU | advarchar | IN | 1 | `sql.VarChar(1)` |
| VencimientoContrato | advarchar | IN | 10 | `sql.VarChar(10)` |
| ClaveCorreo | advarchar | IN | 50 | `sql.VarChar(50)` |
| CodigoCliente | advarchar | IN | 20 | `sql.VarChar(20)` |
| TieneTAG | adBoolean | IN | 0 | `sql.Bit` |
| CodigoDespachoCorreo | advarchar | IN | 50 | `sql.VarChar(50)` |
| EstadoEntrega | adBoolean | IN | 0 | `sql.Bit` |
| ObservacionCorreoID | adDouble | IN | 0 | `sql.Float` |
| ImprimirParaDespachoCorreo | adBoolean | IN | 0 | `sql.Bit` |
| Contacto | advarchar | IN | 128 | `sql.VarChar(128)` |
| TelefonoContacto | advarchar | IN | 15 | `sql.VarChar(15)` |
| chkFotocopiaLegalizada | adBoolean | IN | 0 | `sql.Bit` |
| chkFotocopiaLegalizadaDI | adBoolean | IN | 0 | `sql.Bit` |
| chk1U | adBoolean | IN | 0 | `sql.Bit` |
| chk2U | adBoolean | IN | 0 | `sql.Bit` |
| chk3U | adBoolean | IN | 0 | `sql.Bit` |
| chk4U | adBoolean | IN | 0 | `sql.Bit` |
| chkSolicitudPrimera | adBoolean | IN | 0 | `sql.Bit` |
| chkCertificadoLeasing | adBoolean | IN | 0 | `sql.Bit` |
| chkCertificadoCombustibles | adBoolean | IN | 0 | `sql.Bit` |
| chkContratoTelevia | adBoolean | IN | 0 | `sql.Bit` |
| chkConvenioPAC | adBoolean | IN | 0 | `sql.Bit` |
| chkDispositivoTelevia | adBoolean | IN | 0 | `sql.Bit` |
| chkContratoLeasing | adBoolean | IN | 0 | `sql.Bit` |
| chkPadron | adBoolean | IN | 0 | `sql.Bit` |
| EMailContacto | advarchar | IN | 128 | `sql.VarChar(128)` |
| PendienteContrato | adBoolean | IN | 0 | `sql.Bit` |
| PendienteAnotacionMeratenencia | adBoolean | IN | 0 | `sql.Bit` |
| DespachoExterno | adBoolean | IN | 0 | `sql.Bit` |
| FotocopiaLegalizadaNotaCredito | adBoolean | IN | 0 | `sql.Bit` |
| FotocopiaLegalizadaCert5594 | adBoolean | IN | 0 | `sql.Bit` |
| ValorDespachoCorreo | adDouble | IN | 0 | `sql.Float` |
| FotocopiaRUTBanco | adBoolean | IN | 0 | `sql.Bit` |
| SolicitaDespacho | adBoolean | IN | 0 | `sql.Bit` |
| FechaRecepcionPadron | advarchar | IN | 10 | `sql.VarChar(10)` |
| chkRUT | adBoolean | IN | 0 | `sql.Bit` |
| chkEC | adBoolean | IN | 0 | `sql.Bit` |
| NetoFactura | adDouble | IN | 0 | `sql.Float` |
| IVAFactura | adDouble | IN | 0 | `sql.Float` |
| CodigoCIT | advarchar | IN | 50 | `sql.VarChar(50)` |
| InformativoSeguro | adBoolean | IN | 0 | `sql.Bit` |
| chkF88 | adBoolean | IN | 0 | `sql.Bit` |
| txtValorF88 | adDouble | IN | 0 | `sql.Float` |
| chkImprimirParaDespachoPadron | adBoolean | IN | 0 | `sql.Bit` |
| chkSolicitaDespachoPadron | adBoolean | IN | 0 | `sql.Bit` |
| txtCodigoDespachoCorreoPadron | advarchar | IN | 40 | `sql.VarChar(40)` |
| chkEstadoEntregaPadron | adBoolean | IN | 0 | `sql.Bit` |
| cmbObservacionCorreoPadron | adDouble | IN | 0 | `sql.Float` |
| txtFechaRecepcionPadronP | advarchar | IN | 10 | `sql.VarChar(10)` |
| chkPlacas | adBoolean | IN | 0 | `sql.Bit` |
| Origen | advarchar | IN | 15 | `sql.VarChar(15)` |
| FechaPadron | advarchar | IN | 10 | `sql.VarChar(10)` |
| cboAnoFiltro | adDouble | IN | 0 | `sql.Float` |
| cmbValorServicioTAG | adDouble | IN | 0 | `sql.Float` |
| chkCI | adBoolean | IN | 0 | `sql.Bit` |
| txtRutRepresentanteLegal | advarchar | IN | 15 | `sql.VarChar(15)` |
| txtNombreRepresentanteLegal | advarchar | IN | 255 | `sql.VarChar(255)` |
| txtNroValija | adDouble | IN | 0 | `sql.Float` |
| chkEntregaValija | adBoolean | IN | 0 | `sql.Bit` |
| txtSucursal | advarchar | IN | 100 | `sql.VarChar(100)` |
| txtEjecutivo | advarchar | IN | 100 | `sql.VarChar(100)` |
| txtFechaEntrega | advarchar | IN | 10 | `sql.VarChar(10)` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spDeletePrimeraInscripcion

- **SP:** `spDeletePrimeraInscripcion`
- **Línea:** 947 · **Llamada:** parametrizado · **Argumentos VBScript:** `MaestroID`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `frmPrimeraInscripcion.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| MaestroID | adInteger | IN | 0 | `sql.Int` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spTraeDatosTransferencia

- **SP:** `spTraeDatosTransferencia`
- **Línea:** 968 · **Llamada:** concatenado · **Argumentos VBScript:** `MaestroID`, `ClienteID`, `sPPU`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `ajaxExistePPU.asp`, `frmTransferencia.asp`, `printTGR23.asp`

Texto que arma el ASP:

```
spTraeDatosTransferencia {MaestroID},{ClienteID},'{sPPU}'
```

Parámetros inferidos (en orden): 1. `MaestroID` (sin comillas: número o NULL) · 2. `ClienteID` (sin comillas: número o NULL) · 3. `sPPU` (texto)

### spGetIcono

- **SP:** `spGetIcono`
- **Línea:** 990 · **Llamada:** concatenado · **Argumentos VBScript:** —
- **Devuelve:** sin resultado (solo ejecuta)
- **Usada por:** `general.asp`, `pagEntregaP.asp`, `vwListadoEntrega.asp`, `vwListadoEntregaRI.asp`, `vwListadoEntregaTR.asp`, `vwListadoEntregaTRBco.asp`, `common/general.asp`, `common/general.old.asp`

Texto que arma el ASP:

```
spGetIcono {Session("ClienteID")}
```

Parámetros inferidos (en orden): 1. `Session("ClienteID")` (sin comillas: número o NULL)

### spDeleteTransferencia

- **SP:** `spDeleteTransferencia`
- **Línea:** 1011 · **Llamada:** parametrizado · **Argumentos VBScript:** `ClienteID`, `MaestroID`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `frmAlzamiento.asp`, `frmReingreso.asp`, `frmReingresoMeraTenencia.asp`, `frmTransferencia.asp`, `frmTransferenciaBanco.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| ClienteID | adInteger | IN | 0 | `sql.Int` |
| MaestroID | adInteger | IN | 0 | `sql.Int` |
| Status | adVarChar | OUT | 6 | `sql.VarChar(6)` |

### spGetDatosCliente

- **SP:** `spGetDatosCliente`
- **Línea:** 1035 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteId`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `frmMeraTenencia.asp`, `frmPrimeraInscripcion.asp`, `frmReingresoMeraTenencia.asp`, `frmTransferencia.asp`, `frmTransferenciaBanco.asp`, `home.asp`, `lstArchivoPrettExcel.asp`, `printTGR23.asp`

Texto que arma el ASP:

```
spGetDatosCliente {ClienteId}
```

Parámetros inferidos (en orden): 1. `ClienteId` (sin comillas: número o NULL)

### spGetDatosCombo

- **SP:** `spCMB{a_SufijoProcedimiento}` — *nombre armado en ejecución*
- **Línea:** 1063 · **Llamada:** concatenado · **Argumentos VBScript:** `a_SufijoProcedimiento`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `common/utilidades.asp`

Texto que arma el ASP:

```
spCMB{a_SufijoProcedimiento}
```

### spDatosPrimeraInscripcion

- **SP:** `spGetDatosPrimeraInscripcion`
- **Línea:** 1086 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteId`, `MaestroID`, `NroFactura`, `RutFactura`, `PPU`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `ajaxExistePPU.asp`, `frmMeraTenencia.asp`, `frmPrimeraInscripcion.asp`, `preLlenaTrans.asp`

Texto que arma el ASP:

```
spGetDatosPrimeraInscripcion {ClienteId},{MaestroID},{NroFactura},'{RutFactura}','{PPU}'
```

Parámetros inferidos (en orden): 1. `ClienteId` (sin comillas: número o NULL) · 2. `MaestroID` (sin comillas: número o NULL) · 3. `NroFactura` (sin comillas: número o NULL) · 4. `RutFactura` (texto) · 5. `PPU` (texto)

### spDatosPrimeraInscripcionCertificados

- **SP:** `spDatosPrimeraInscripcionCertificados`
- **Línea:** 1119 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteId`, `MaestroID`, `NroFactura`, `RutFactura`, `PPU`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `CertificadoLeasing.asp`, `CertificadoLeasingCopec.asp`, `CertificadosMasivos.asp`, `CertificadoTAG.asp`

Texto que arma el ASP:

```
spDatosPrimeraInscripcionCertificados {ClienteId},{MaestroID},{NroFactura},'{RutFactura}','{PPU}'
```

Parámetros inferidos (en orden): 1. `ClienteId` (sin comillas: número o NULL) · 2. `MaestroID` (sin comillas: número o NULL) · 3. `NroFactura` (sin comillas: número o NULL) · 4. `RutFactura` (texto) · 5. `PPU` (texto)

### spInsertValorCombo

- **SP:** `spCMBInsert{sufijoProcedimiento}` — *nombre armado en ejecución*
- **Línea:** 1154 · **Llamada:** parametrizado · **Argumentos VBScript:** `sufijoProcedimiento`, `valorNombre`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `ajaxInsertValorCombo.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| valorNombre | adVarChar | IN | 512 | `sql.VarChar(512)` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spGetListadoDatosPrimeraInscripcion

- **SP:** `spGetListadoDatosPrimeraInscripcion`
- **Línea:** 1173 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteId`, `PPU`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `ajaxListadoPrimeraInscripcion.asp`

Texto que arma el ASP:

```
spGetListadoDatosPrimeraInscripcion {ClienteId},'{PPU}'
```

Parámetros inferidos (en orden): 1. `ClienteId` (sin comillas: número o NULL) · 2. `PPU` (texto)

### spGetDatosSolicitudImprimir

- **SP:** `spGetDatosSolicitudImprimir`
- **Línea:** 1201 · **Llamada:** concatenado · **Argumentos VBScript:** `MaestroId`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `Print.asp`, `printSolicitud.asp`

Texto que arma el ASP:

```
spGetDatosSolicitudImprimir {MaestroId}
```

Parámetros inferidos (en orden): 1. `MaestroId` (sin comillas: número o NULL)

### spGetDatosSolicitudTransferImprimir

- **SP:** `spGetDatosSolicitudTransferImprimir`
- **Línea:** 1220 · **Llamada:** concatenado · **Argumentos VBScript:** `MaestroId`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `printSolicitudTransfer.asp`

Texto que arma el ASP:

```
spGetDatosSolicitudTransferImprimir {MaestroId}
```

Parámetros inferidos (en orden): 1. `MaestroId` (sin comillas: número o NULL)

### spGetListadoEntrega

- **SP:** `spGetListadoEntrega`
- **Línea:** 1242 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteId`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `pagEntregaP.asp`, `vwListadoEntrega.asp`

Texto que arma el ASP:

```
spGetListadoEntrega {ClienteId}
```

Parámetros inferidos (en orden): 1. `ClienteId` (sin comillas: número o NULL)

### spGetListadoEntregaTR

- **SP:** `spGetListadoEntregaTR`
- **Línea:** 1261 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteId`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `vwListadoEntregaTR.asp`

Texto que arma el ASP:

```
spGetListadoEntregaTR {ClienteId}
```

Parámetros inferidos (en orden): 1. `ClienteId` (sin comillas: número o NULL)

### spGetListadoEntregaTRBco

- **SP:** `spGetListadoEntregaTRBco`
- **Línea:** 1280 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteId`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `vwListadoEntregaTRBco.asp`

Texto que arma el ASP:

```
spGetListadoEntregaTRBco {ClienteId}
```

Parámetros inferidos (en orden): 1. `ClienteId` (sin comillas: número o NULL)

### spGetListadoEntregaRI

- **SP:** `spGetListadoEntregaRI`
- **Línea:** 1304 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteId`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `vwListadoEntregaRI.asp`

Texto que arma el ASP:

```
spGetListadoEntregaRI {ClienteId}
```

Parámetros inferidos (en orden): 1. `ClienteId` (sin comillas: número o NULL)

### spDesmarcaListadoPI

- **SP:** `spDesmarcaListadoPI`
- **Línea:** 1323 · **Llamada:** parametrizado · **Argumentos VBScript:** `aDesmarcar`, `Correlativo`, `Observaciones`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `DesmarcaTieneListado.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| aDesmarcar | adVarChar | IN | 2048 | `sql.VarChar(2048)` |
| Correlativo | adInteger | IN | 0 | `sql.Int` |
| Observaciones | adVarChar | IN | 2048 | `sql.VarChar(2048)` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spDesmarcaListadoTR

- **SP:** `spDesmarcaListadoTR`
- **Línea:** 1348 · **Llamada:** parametrizado · **Argumentos VBScript:** `aDesmarcar`, `Correlativo`, `Observaciones`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `DesmarcaTieneListado.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| aDesmarcar | adVarChar | IN | 2048 | `sql.VarChar(2048)` |
| Correlativo | adInteger | IN | 0 | `sql.Int` |
| Observaciones | adVarChar | IN | 2048 | `sql.VarChar(2048)` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spDesmarcaListadoR

- **SP:** `spDesmarcaListadoR`
- **Línea:** 1373 · **Llamada:** parametrizado · **Argumentos VBScript:** `aDesmarcar`, `Correlativo`, `Observaciones`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `DesmarcaTieneListado.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| aDesmarcar | adVarChar | IN | 2048 | `sql.VarChar(2048)` |
| Correlativo | adInteger | IN | 0 | `sql.Int` |
| Observaciones | adVarChar | IN | 2048 | `sql.VarChar(2048)` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spListaTituloMeraTenencia

- **SP:** `spListaTituloMeraTenencia`
- **Línea:** 1399 · **Llamada:** sin parámetros · **Argumentos VBScript:** —
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `frmMeraTenencia.asp`, `frmReingresoMeraTenencia.asp`, `lstArchivoPrettExcel.asp`, `lstProductosExcel.asp`

### spCalidadMeroTenedor

- **SP:** `spCalidadMeroTenedor`
- **Línea:** 1420 · **Llamada:** sin parámetros · **Argumentos VBScript:** —
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `frmMeraTenencia.asp`, `frmReingresoMeraTenencia.asp`, `lstArchivoPrettExcel.asp`, `lstProductosExcel.asp`

### spNaturalezaDocumento

- **SP:** `spNaturalezaDocumento`
- **Línea:** 1440 · **Llamada:** sin parámetros · **Argumentos VBScript:** —
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `frmMeraTenencia.asp`, `frmReingresoMeraTenencia.asp`, `lstArchivoPrettExcel.asp`, `lstProductosExcel.asp`

### spInsertMeraTenencia

- **SP:** `spInsertMeraTenencia`
- **Línea:** 1462 · **Llamada:** parametrizado · **Argumentos VBScript:** `ClienteID`, `MaestroID`, `PPU`, `NDocumento`, `TipoSolicitudID`, `RutPropietarioActual`, `RazonSocialPropietarioActual`, `DireccionPActual`, `NroDireccionPActual`, `ComplementoPActual`, `ComunaPActual`, `CiudadPActual`, `TituloMeraTenenciaID`, `CalidadMeroTenedorID`, `RutMeroTenendor`, `NombreRazonSocialMeroTenedor`, `RutSolicitante`, `TelefonoSolicitante`, `TipoDocumentoID`, `NaturalezaDocID`, `FechaDocumento`, `LugarDocumento`, `AutorizanteDocumentoID`, `Tribunal`, `AnoCausa`, `FechaIngresoRNVM`, `Folio`, `Estado`, `FechaRecepcionBanco`, `Observaciones`, `PDF`, `FechaAnotacion`, `NroOPeracion`, `Origen`, `EnviadoRegistro`, `EnviarRegistro`, `Correlativo`, `reenviarLimbo`, `observacionesLimbo`, `ValorNotaria`, `ValorTramita`, `ValorAnotacion`, `PPUDV`, `NroSolicitud`, `txtFechaSolicitud`, `chkRut`, `chkEC`, `NroBienes`, `cboAnoFiltro`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `frmMeraTenencia.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| ClienteID | adInteger | IN | 0 | `sql.Int` |
| MaestroID | adInteger | IN | 0 | `sql.Int` |
| PPU | advarchar | IN | 8 | `sql.VarChar(8)` |
| NroDocumento | adDouble | IN | 0 | `sql.Float` |
| TipoSolicitudID | advarchar | IN | 1 | `sql.VarChar(1)` |
| RutPropietarioActual | adVarChar | IN | 13 | `sql.VarChar(13)` |
| NombreRazonSocialPropietarioActual | adVarChar | IN | 500 | `sql.VarChar(500)` |
| DireccionPActual | adVarChar | IN | 255 | `sql.VarChar(255)` |
| NumeroDireccionPActual | adVarChar | IN | 255 | `sql.VarChar(255)` |
| ComplementoDireccionPActual | adVarChar | IN | 128 | `sql.VarChar(128)` |
| ComunaPActual | adVarChar | IN | 255 | `sql.VarChar(255)` |
| CiudadPActual | adVarChar | IN | 255 | `sql.VarChar(255)` |
| TituloMeraTenenciaID | adInteger | IN | 0 | `sql.Int` |
| CalidadMeroTenedorID | adInteger | IN | 0 | `sql.Int` |
| RutMeroTenendor | adVarChar | IN | 13 | `sql.VarChar(13)` |
| NombreRazonSocialMeroTenedor | adVarChar | IN | 500 | `sql.VarChar(500)` |
| RutSolicitante | adVarChar | IN | 13 | `sql.VarChar(13)` |
| TelefonoSolicitante | adVarChar | IN | 20 | `sql.VarChar(20)` |
| TipoDocumentoID | adInteger | IN | 0 | `sql.Int` |
| NaturalezaDocID | adInteger | IN | 0 | `sql.Int` |
| FechaDocumento | adVarChar | IN | 10 | `sql.VarChar(10)` |
| LugarDocumentoID | adVarChar | IN | 255 | `sql.VarChar(255)` |
| AutorizanteDocumentoID | adInteger | IN | 0 | `sql.Int` |
| Tribunal | adVarChar | IN | 255 | `sql.VarChar(255)` |
| AnoCausa | adInteger | IN | 0 | `sql.Int` |
| FechaIngresoRNVM | adVarChar | IN | 10 | `sql.VarChar(10)` |
| Folio | adInteger | IN | 0 | `sql.Int` |
| EstadoRNVMID | adInteger | IN | 0 | `sql.Int` |
| FechaRecepcionBanco | adVarChar | IN | 10 | `sql.VarChar(10)` |
| Observaciones | adVarChar | IN | 1024 | `sql.VarChar(1024)` |
| URLPdf | adVarChar | IN | 50 | `sql.VarChar(50)` |
| FechaAnotacion | adVarChar | IN | 10 | `sql.VarChar(10)` |
| NroOPeracion | adVarChar | IN | 15 | `sql.VarChar(15)` |
| Origen | adVarChar | IN | 50 | `sql.VarChar(50)` |
| EnviadoRegistro | adBoolean | IN | 0 | `sql.Bit` |
| EnviarRegistro | adBoolean | IN | 0 | `sql.Bit` |
| Correlativo | adINteger | IN | 0 | `sql.Int` |
| ReenviarLimbo | adBoolean | IN | 0 | `sql.Bit` |
| observacionesLimbo | adVarChar | IN | 50 | `sql.VarChar(50)` |
| ValorNotaria | adDouble | IN | 0 | `sql.Float` |
| ValorTramita | adDouble | IN | 0 | `sql.Float` |
| ValorAnotacion | adDouble | IN | 0 | `sql.Float` |
| PPUDV | adVarChar | IN | 1 | `sql.VarChar(1)` |
| NroSolicitudRNVM | adInteger | IN | 0 | `sql.Int` |
| txtFechaSolicitud | adVarChar | IN | 10 | `sql.VarChar(10)` |
| chkRut | adBoolean | IN | 0 | `sql.Bit` |
| chkEC | adBoolean | IN | 0 | `sql.Bit` |
| NroBienes | adDouble | IN | 0 | `sql.Float` |
| cboAnoFiltro | adDouble | IN | 0 | `sql.Float` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spTraeDatosMeraTenencia

- **SP:** `spTraeDatosMeraTenencia`
- **Línea:** 1595 · **Llamada:** concatenado · **Argumentos VBScript:** `MaestroID`, `ClienteID`, `sPPU`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `ajaxExistePPU.asp`, `frmMeraTenencia.asp`

Texto que arma el ASP:

```
spTraeDatosMeraTenencia {MaestroID},{ClienteID},'{sPPU}'
```

Parámetros inferidos (en orden): 1. `MaestroID` (sin comillas: número o NULL) · 2. `ClienteID` (sin comillas: número o NULL) · 3. `sPPU` (texto)

### spInsertReingreso

- **SP:** `spInsertReingreso`
- **Línea:** 1614 · **Llamada:** parametrizado · **Argumentos VBScript:** `ClienteID`, `MaestroID`, `PPU`, `TipoSolicitudID`, `NroContrato`, `NroSolicitudRNVM`, `Oficina`, `Material`, `FechaSolicitudRNVM`, `Estado`, `OficinaRechazo`, `CausalRechazo`, `SolicitudABanco`, `FechaSolicitudBanco`, `DocumentosSolicitados`, `EntregaListado`, `AvisoCAV`, `PDF`, `Correlativo`, `ReenviarLimbo`, `ObservacionesLimbo`, `Folio`, `FechaRecepcionBanco`, `PPUDV`, `chkRut`, `chkEC`, `cboAnoFiltro`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `frmReingreso.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| ClienteID | adInteger | IN | 0 | `sql.Int` |
| MaestroID | adInteger | IN | 0 | `sql.Int` |
| PPU | advarchar | IN | 8 | `sql.VarChar(8)` |
| TipoSolicitudID | advarchar | IN | 1 | `sql.VarChar(1)` |
| NroContrato | advarchar | IN | 15 | `sql.VarChar(15)` |
| NroSolicitudRNVM | adInteger | IN | 0 | `sql.Int` |
| Oficina | advarchar | IN | 128 | `sql.VarChar(128)` |
| Material | advarchar | IN | 128 | `sql.VarChar(128)` |
| FechaSolicitudRNVM | advarchar | IN | 10 | `sql.VarChar(10)` |
| EstadoRNVMID | adInteger | IN | 0 | `sql.Int` |
| OficinaRechazo | advarchar | IN | 128 | `sql.VarChar(128)` |
| CausalRechazo | advarchar | IN | 1024 | `sql.VarChar(1024)` |
| SolicitudABanco | adBoolean | IN | 0 | `sql.Bit` |
| FechaSolicitud | advarchar | IN | 10 | `sql.VarChar(10)` |
| DocumentosSolicitados | advarchar | IN | 2048 | `sql.VarChar(2048)` |
| EntregaListado | adBoolean | IN | 0 | `sql.Bit` |
| AvisoCAV | adBoolean | IN | 0 | `sql.Bit` |
| PDF | advarchar | IN | 255 | `sql.VarChar(255)` |
| Correlativo | adInteger | IN | 255 | `sql.Int` |
| ReenviarLimbo | advarchar | IN | 255 | `sql.VarChar(255)` |
| ObservacionesLimbo | advarchar | IN | 50 | `sql.VarChar(50)` |
| Folio | adDouble | IN | 0 | `sql.Float` |
| FechaRecepcionBanco | advarchar | IN | 10 | `sql.VarChar(10)` |
| PPUDV | advarchar | IN | 1 | `sql.VarChar(1)` |
| chkRut | adBoolean | IN | 0 | `sql.Bit` |
| chkEC | adBoolean | IN | 0 | `sql.Bit` |
| cboAnoFiltro | adDouble | IN | 0 | `sql.Float` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spTraeDatosReingreso

- **SP:** `spTraeDatosReingreso`
- **Línea:** 1698 · **Llamada:** concatenado · **Argumentos VBScript:** `MaestroID`, `ClienteID`, `sPPU`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `ajaxExistePPU.asp`, `frmReingreso.asp`

Texto que arma el ASP:

```
spTraeDatosReingreso {MaestroID},{ClienteID},'{sPPU}'
```

Parámetros inferidos (en orden): 1. `MaestroID` (sin comillas: número o NULL) · 2. `ClienteID` (sin comillas: número o NULL) · 3. `sPPU` (texto)

### spInsertRechazos

- **SP:** `spInsertRechazos`
- **Línea:** 1718 · **Llamada:** parametrizado · **Argumentos VBScript:** `MaestroID`, `NroSolicitud`, `Fecha`, `Observaciones`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `frmReingreso.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| MaestroID | adInteger | IN | 0 | `sql.Int` |
| NroSolicitud | adInteger | IN | 0 | `sql.Int` |
| Fecha | adVarchar | IN | 10 | `sql.VarChar(10)` |
| Observaciones | adVarchar | IN | 1024 | `sql.VarChar(1024)` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spDeleteRechazos

- **SP:** `spDeleteRechazos`
- **Línea:** 1742 · **Llamada:** parametrizado · **Argumentos VBScript:** `MaestroID`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `frmReingreso.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| MaestroID | adInteger | IN | 0 | `sql.Int` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spTraeDatosRechazo

- **SP:** `spTraeDatosRechazo`
- **Línea:** 1761 · **Llamada:** concatenado · **Argumentos VBScript:** `MaestroID`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `frmReingreso.asp`

Texto que arma el ASP:

```
spTraeDatosRechazo {MaestroID}
```

Parámetros inferidos (en orden): 1. `MaestroID` (sin comillas: número o NULL)

### spGetDatosMeraTenenciaImprimir

- **SP:** `spGetDatosMeraTenenciaImprimir`
- **Línea:** 1781 · **Llamada:** concatenado · **Argumentos VBScript:** `MaestroId`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `Copia de printSolicitudMeraTenencia.asp`, `printSolicitudMeraTenencia.asp`

Texto que arma el ASP:

```
spGetDatosMeraTenenciaImprimir {MaestroId}
```

Parámetros inferidos (en orden): 1. `MaestroId` (sin comillas: número o NULL)

### spListadoProducto

- **SP:** `spListadoProductoNew`
- **Línea:** 1802 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteID`, `cmbProducto`, `txtPPU`, `txtNroOperacion`, `txtFechaDigitacion`, `txtFechaIngresoRNVM`, `txtFechaRecepcionBanco`, `cmbEstado`, `txtNroSolicitud`, `txtCorrelativo`, `IndicarAlerta`, `Origen`, `FechaCargaBanco`, `txtLstFechaDigitacionFin`, `txtLstFechaIngresoRNVMFin`, `txtLstFechaRecepcionBancoFin`, `txtLstFechaCargaBancoFin`, `txtLstCorrelativoEntregaFin`, `txtAnoCorrelativoInicio`, `txtAnoCorrelativoFin`, `cmbAnoProceso`, `txtLstRut`, `cmbCorrelativoCarga`, `chkTAG`, `chkSolicitaDespacho`, `Inicio`, `cantidad`, `chkRut`, `chkEC`, `chkF88`, `txtLstFechaRecepcionPadronIni`, `txtLstFechaRecepcionPadronFin`, `txtLstNroDocumento`, `txtLstSLA`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `CertificadosMasivos - copia.asp`, `CertificadosMasivos.asp`, `lstArchivoPrettExcel.asp`, `lstGrabaPDFs.asp`, `lstProductos.asp`, `lstProductosExcel.asp`
- **Revisar:** Ejecuta `spListadoProductoNew` (existe una versión "New").

Texto que arma el ASP:

```
spListadoProductoNew {ClienteID},'{cmbProducto}','{txtPPU}','{txtNroOperacion}','{txtFechaDigitacion}','{txtFechaIngresoRNVM}','{txtFechaRecepcionBanco}','{cmbEstado}',{txtNroSolicitud},{chkEmpty(txtCorrelativo,0)},{chkEmpty(IndicarAlerta,0)},'{Origen}','{FechaCargaBanco}','{txtLstFechaDigitacionFin}','{txtLstFechaIngresoRNVMFin}','{txtLstFechaRecepcionBancoFin}','{txtLstFechaCargaBancoFin}',{chkEmpty(txtLstCorrelativoEntregaFin,0)},{chkEmpty(txtAnoCorrelativoInicio,-1)},{chkEmpty(txtAnoCorrelativoFin,-1)},'{cmbAnoProceso}','{txtLstRut}',{cmbCorrelativoCarga},{chkEmpty(chkTAG,"0")},{chkEmpty(chkSolicitaDespacho ,"0")},{Inicio},{Cantidad},{chkRut},{chkEC},{chkF88},'{txtLstFechaRecepcionPadronIni}','{txtLstFechaRecepcionPadronFin}', {txtLstNroDocumento},'{txtLstSLA}'
```

Parámetros inferidos (en orden): 1. `ClienteID` (sin comillas: número o NULL) · 2. `cmbProducto` (texto) · 3. `txtPPU` (texto) · 4. `txtNroOperacion` (texto) · 5. `txtFechaDigitacion` (texto) · 6. `txtFechaIngresoRNVM` (texto) · 7. `txtFechaRecepcionBanco` (texto) · 8. `cmbEstado` (texto) · 9. `txtNroSolicitud` (sin comillas: número o NULL) · 10. `chkEmpty(txtCorrelativo,0)` (sin comillas: número o NULL) · 11. `chkEmpty(IndicarAlerta,0)` (sin comillas: número o NULL) · 12. `Origen` (texto) · 13. `FechaCargaBanco` (texto) · 14. `txtLstFechaDigitacionFin` (texto) · 15. `txtLstFechaIngresoRNVMFin` (texto) · 16. `txtLstFechaRecepcionBancoFin` (texto) · 17. `txtLstFechaCargaBancoFin` (texto) · 18. `chkEmpty(txtLstCorrelativoEntregaFin,0)` (sin comillas: número o NULL) · 19. `chkEmpty(txtAnoCorrelativoInicio,-1)` (sin comillas: número o NULL) · 20. `chkEmpty(txtAnoCorrelativoFin,-1)` (sin comillas: número o NULL) · 21. `cmbAnoProceso` (texto) · 22. `txtLstRut` (texto) · 23. `cmbCorrelativoCarga` (sin comillas: número o NULL) · 24. `chkEmpty(chkTAG,"0")` (sin comillas: número o NULL) · 25. `chkEmpty(chkSolicitaDespacho ,"0")` (sin comillas: número o NULL) · 26. `Inicio` (sin comillas: número o NULL) · 27. `Cantidad` (sin comillas: número o NULL) · 28. `chkRut` (sin comillas: número o NULL) · 29. `chkEC` (sin comillas: número o NULL) · 30. `chkF88` (sin comillas: número o NULL) · 31. `txtLstFechaRecepcionPadronIni` (texto) · 32. `txtLstFechaRecepcionPadronFin` (texto) · 33. `txtLstNroDocumento` (sin comillas: número o NULL) · 34. `txtLstSLA` (texto)

### spCantidadListadoProducto

- **SP:** `spCantidadListadoProducto`
- **Línea:** 1838 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteID`, `cmbProducto`, `txtPPU`, `txtNroOperacion`, `txtFechaDigitacion`, `txtFechaIngresoRNVM`, `txtFechaRecepcionBanco`, `cmbEstado`, `txtNroSolicitud`, `txtCorrelativo`, `IndicarAlerta`, `Origen`, `FechaCargaBanco`, `txtLstFechaDigitacionFin`, `txtLstFechaIngresoRNVMFin`, `txtLstFechaRecepcionBancoFin`, `txtLstFechaCargaBancoFin`, `txtLstCorrelativoEntregaFin`, `txtAnoCorrelativoInicio`, `txtAnoCorrelativoFin`, `cmbAnoProceso`, `txtLstRut`, `cmbCorrelativoCarga`, `chkTAG`, `chkSolicitaDespacho`, `chkRut`, `chkEC`, `chkF88`, `txtLstFechaRecepcionPadronIni`, `txtLstFechaRecepcionPadronFin`, `txtLstNroDocumento`, `txtLstSLA`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `lstProductos.asp`

Texto que arma el ASP:

```
spCantidadListadoProducto {ClienteID},'{cmbProducto}','{txtPPU}','{txtNroOperacion}','{txtFechaDigitacion}','{txtFechaIngresoRNVM}','{txtFechaRecepcionBanco}','{cmbEstado}',{txtNroSolicitud},{chkEmpty(txtCorrelativo,0)},{chkEmpty(IndicarAlerta,0)},'{Origen}','{FechaCargaBanco}','{txtLstFechaDigitacionFin}','{txtLstFechaIngresoRNVMFin}','{txtLstFechaRecepcionBancoFin}','{txtLstFechaCargaBancoFin}',{chkEmpty(txtLstCorrelativoEntregaFin,0)},{chkEmpty(txtAnoCorrelativoInicio,-1)},{chkEmpty(txtAnoCorrelativoFin,-1)},'{cmbAnoProceso}','{txtLstRut}',{cmbCorrelativoCarga},{chkTAG},{chkSolicitaDespacho},{chkRut},{chkEC},{chkF88},'{txtLstFechaRecepcionPadronIni}','{txtLstFechaRecepcionPadronFin}',{txtLstNroDocumento},'{txtLstSLA}'
```

Parámetros inferidos (en orden): 1. `ClienteID` (sin comillas: número o NULL) · 2. `cmbProducto` (texto) · 3. `txtPPU` (texto) · 4. `txtNroOperacion` (texto) · 5. `txtFechaDigitacion` (texto) · 6. `txtFechaIngresoRNVM` (texto) · 7. `txtFechaRecepcionBanco` (texto) · 8. `cmbEstado` (texto) · 9. `txtNroSolicitud` (sin comillas: número o NULL) · 10. `chkEmpty(txtCorrelativo,0)` (sin comillas: número o NULL) · 11. `chkEmpty(IndicarAlerta,0)` (sin comillas: número o NULL) · 12. `Origen` (texto) · 13. `FechaCargaBanco` (texto) · 14. `txtLstFechaDigitacionFin` (texto) · 15. `txtLstFechaIngresoRNVMFin` (texto) · 16. `txtLstFechaRecepcionBancoFin` (texto) · 17. `txtLstFechaCargaBancoFin` (texto) · 18. `chkEmpty(txtLstCorrelativoEntregaFin,0)` (sin comillas: número o NULL) · 19. `chkEmpty(txtAnoCorrelativoInicio,-1)` (sin comillas: número o NULL) · 20. `chkEmpty(txtAnoCorrelativoFin,-1)` (sin comillas: número o NULL) · 21. `cmbAnoProceso` (texto) · 22. `txtLstRut` (texto) · 23. `cmbCorrelativoCarga` (sin comillas: número o NULL) · 24. `chkTAG` (sin comillas: número o NULL) · 25. `chkSolicitaDespacho` (sin comillas: número o NULL) · 26. `chkRut` (sin comillas: número o NULL) · 27. `chkEC` (sin comillas: número o NULL) · 28. `chkF88` (sin comillas: número o NULL) · 29. `txtLstFechaRecepcionPadronIni` (texto) · 30. `txtLstFechaRecepcionPadronFin` (texto) · 31. `txtLstNroDocumento` (sin comillas: número o NULL) · 32. `txtLstSLA` (texto)

### spInsertCargaMeraTenencia

- **SP:** `spInsertCargaMeraTenencia`
- **Línea:** 1875 · **Llamada:** parametrizado · **Argumentos VBScript:** `ClienteID`, `MaestroID`, `PPU`, `NDocumento`, `TipoSolicitudID`, `RutPropietarioActual`, `RazonSocialPropietarioActual`, `DireccionPActual`, `NroDireccionPActual`, `ComplementoPActual`, `ComunaPActual`, `CiudadPActual`, `TituloMeraTenenciaID`, `CalidadMeroTenedorID`, `RutMeroTenendor`, `NombreRazonSocialMeroTenedor`, `RutSolicitante`, `TelefonoSolicitante`, `TipoDocumentoID`, `NaturalezaDocID`, `FechaDocumento`, `LugarDocumento`, `NotarioID`, `Tribunal`, `AnoCausa`, `FechaIngresoRNVM`, `Folio`, `Estado`, `FechaRecepcionBanco`, `Observaciones`, `PDF`, `FechaAnotacion`, `NroMotor`, `NroChasis`, `Vin`, `Origen`, `FechaCarga`, `cboAnoFiltro`, `NroDocumento`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `cargabanco.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| ClienteID | adInteger | IN | 0 | `sql.Int` |
| MaestroID | adInteger | IN | 0 | `sql.Int` |
| PPU | advarchar | IN | 8 | `sql.VarChar(8)` |
| NroOperacion | adVarChar | IN | 15 | `sql.VarChar(15)` |
| TipoSolicitudID | advarchar | IN | 1 | `sql.VarChar(1)` |
| RutPropietarioActual | adVarChar | IN | 13 | `sql.VarChar(13)` |
| NombreRazonSocialPropietarioActual | adVarChar | IN | 500 | `sql.VarChar(500)` |
| DireccionPActual | adVarChar | IN | 255 | `sql.VarChar(255)` |
| NumeroDireccionPActual | adVarChar | IN | 255 | `sql.VarChar(255)` |
| ComplementoDireccionPActual | adVarChar | IN | 128 | `sql.VarChar(128)` |
| ComunaPActual | adVarChar | IN | 255 | `sql.VarChar(255)` |
| CiudadPActual | adVarChar | IN | 255 | `sql.VarChar(255)` |
| TituloMeraTenenciaID | adInteger | IN | 0 | `sql.Int` |
| CalidadMeroTenedorID | adInteger | IN | 0 | `sql.Int` |
| RutMeroTenendor | adVarChar | IN | 13 | `sql.VarChar(13)` |
| NombreRazonSocialMeroTenedor | adVarChar | IN | 500 | `sql.VarChar(500)` |
| RutSolicitante | adVarChar | IN | 13 | `sql.VarChar(13)` |
| TelefonoSolicitante | adVarChar | IN | 20 | `sql.VarChar(20)` |
| TipoDocumentoID | adInteger | IN | 0 | `sql.Int` |
| NaturalezaDocID | adInteger | IN | 0 | `sql.Int` |
| FechaDocumento | adVarChar | IN | 10 | `sql.VarChar(10)` |
| LugarDocumento | adVarChar | IN | 255 | `sql.VarChar(255)` |
| NotarioID | adInteger | IN | 0 | `sql.Int` |
| Tribunal | adVarChar | IN | 255 | `sql.VarChar(255)` |
| AnoCausa | adInteger | IN | 0 | `sql.Int` |
| FechaIngresoRNVM | adVarChar | IN | 10 | `sql.VarChar(10)` |
| Folio | adInteger | IN | 0 | `sql.Int` |
| EstadoRNVMID | adInteger | IN | 0 | `sql.Int` |
| FechaRecepcionBanco | adVarChar | IN | 10 | `sql.VarChar(10)` |
| Observaciones | adVarChar | IN | 1024 | `sql.VarChar(1024)` |
| URLPdf | adVarChar | IN | 50 | `sql.VarChar(50)` |
| FechaAnotacion | adVarChar | IN | 10 | `sql.VarChar(10)` |
| NroMotor | adVarChar | IN | 50 | `sql.VarChar(50)` |
| NroChasis | adVarChar | IN | 50 | `sql.VarChar(50)` |
| NroVin | adVarChar | IN | 50 | `sql.VarChar(50)` |
| Origen | adVarChar | IN | 50 | `sql.VarChar(50)` |
| FechaCarga | adVarChar | IN | 10 | `sql.VarChar(10)` |
| AnoFiltro | adInteger | IN | 10 | `sql.Int` |
| NroDocumento | adInteger | IN | 10 | `sql.Int` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spListadoRegistro

- **SP:** `spListadoRegistro`
- **Línea:** 1987 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteID`, `Enviar`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `ArchivoRegistro.asp`

Texto que arma el ASP:

```
spListadoRegistro {ClienteID},'{Enviar}'
```

Parámetros inferidos (en orden): 1. `ClienteID` (sin comillas: número o NULL) · 2. `Enviar` (texto)

### spListadoRegistroPreview

- **SP:** `spListadoRegistroPreview`
- **Línea:** 2008 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteID`, `Enviar`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `ArchivoRegistro.asp`

Texto que arma el ASP:

```
spListadoRegistroPreview {ClienteID},'{Enviar}'
```

Parámetros inferidos (en orden): 1. `ClienteID` (sin comillas: número o NULL) · 2. `Enviar` (texto)

### spListadoRegistroEnviar

- **SP:** `spListadoRegistroEnviar`
- **Línea:** 2031 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteID`, `FechaDigitado`, `FechaDigitadoFin`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `lstArchivoEnviar.asp`

Texto que arma el ASP:

```
spListadoRegistroEnviar {ClienteID},'{FechaDigitado}', '{FechaDigitadoFin}'
```

Parámetros inferidos (en orden): 1. `ClienteID` (sin comillas: número o NULL) · 2. `FechaDigitado` (texto) · 3. `FechaDigitadoFin` (texto)

### spMarcaEnviar

- **SP:** `spMarcaEnviar`
- **Línea:** 2052 · **Llamada:** parametrizado · **Argumentos VBScript:** `aDesmarcar`, `Correlativo`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `ArchivoRegistro.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| aMarcar | adVarChar | IN | 8000 | `sql.VarChar(8000)` |
| Correlativo | adInteger | IN | 0 | `sql.Int` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spMarcaEnviados

- **SP:** `spMarcaEnviados`
- **Línea:** 2076 · **Llamada:** parametrizado · **Argumentos VBScript:** `aDesmarcar`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `ArchivoRegistro.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| aMarcar | adVarChar | IN | 5000 | `sql.VarChar(5000)` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spListadoAvaluoFiscal

- **SP:** `spListadoAvaluoFiscal`
- **Línea:** 2100 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteID`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `lstAvaluoFiscal.asp`

Texto que arma el ASP:

```
spListadoAvaluoFiscal {ClienteID}
```

Parámetros inferidos (en orden): 1. `ClienteID` (sin comillas: número o NULL)

### spHayAlertas

- **SP:** `spHayAlertas`
- **Línea:** 2122 · **Llamada:** sin parámetros · **Argumentos VBScript:** —
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `home.asp`

### spAsignaDatosMeraTenencia

- **SP:** `spAsignaDatosMeraTenencia`
- **Línea:** 2142 · **Llamada:** parametrizado · **Argumentos VBScript:** `CorrelativoEntrega`, `chkFechaIngresoRNVM`, `chkFechaAnotacion`, `chkFolio`, `Folio`, `PDF`, `EstadoAsignacion`, `chkOficina`, `Oficina`
- **Devuelve:** OUTPUT: Status
- **Usada por:** **ninguna página**

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| Correlativo | adInteger | IN | 1 | `sql.Int` |
| AsignaFechaIngresoRNVM | adBoolean | IN | 1 | `sql.Bit` |
| AsignaFechaAnotacion | adBoolean | IN | 1 | `sql.Bit` |
| AsignaFolio | adBoolean | IN | 1 | `sql.Bit` |
| Folio | adInteger | IN | 0 | `sql.Int` |
| PDF | adVarChar | IN | 255 | `sql.VarChar(255)` |
| EstadoAsignacion | adInteger | IN | 0 | `sql.Int` |
| AsignaOficina | adBoolean | IN | 1 | `sql.Bit` |
| Oficina | adVarchar | IN | 128 | `sql.VarChar(128)` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spGetUltimoCorrelativo

- **SP:** `spGetUltimoCorrelativo`
- **Línea:** 2182 · **Llamada:** concatenado · **Argumentos VBScript:** `TipoSolicitudID`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `lstArchivoEnviar.asp`, `pagEntregaP.asp`, `vwLEntregaAWord.asp`, `vwLEntregaTR.asp`, `vwLEntregaTRWord.asp`, `vwLEntregaValijaWord.asp`, `vwLEntregaWord.asp`, `vwListadoEntrega.asp`, `vwListadoEntregaRI.asp`, `vwListadoEntregaRIWord.asp`, `vwListadoEntregaTR.asp`, `vwListadoEntregaTRBco.asp`

Texto que arma el ASP:

```
spGetUltimoCorrelativo '{TipoSolicitudID}', {Session("ClienteID")}
```

Parámetros inferidos (en orden): 1. `TipoSolicitudID` (texto) · 2. `Session("ClienteID")` (sin comillas: número o NULL)

### spLogin

- **SP:** `spLogin`
- **Línea:** 2205 · **Llamada:** concatenado · **Argumentos VBScript:** `UserName`, `Clave`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `login.asp`

Texto que arma el ASP:

```
spLogin '{UserName}', '{Clave}'
```

Parámetros inferidos (en orden): 1. `UserName` (texto) · 2. `Clave` (texto)

### spCambiaClave

- **SP:** — (SQL directo)
- **Línea:** 2225 · **Llamada:** SQL directo · **Argumentos VBScript:** `ClaveAntigua`, `ClaveNueva`
- **Devuelve:** sin resultado (solo ejecuta)
- **Usada por:** `CambioClave.asp`

Texto que arma el ASP:

```
Select * FROM Users WHERE 1=1 AND UserID={Session("UserID")} AND Password='{ClaveAntigua}' UPDATE Users SET password = '{ClaveNueva}' WHERE UserID={Session("UserID")}
```

### spInsertAlzamiento

- **SP:** `spInsertAlzamiento`
- **Línea:** 2248 · **Llamada:** parametrizado · **Argumentos VBScript:** `ClienteID`, `TipoSolicitudID`, `MaestroID`, `PPU`, `NroContrato`, `Material`, `NroSolicitudRNVM`, `FechaSolicitudRNVM`, `Oficina`, `Estado`, `ObservacionEntrega`, `Comentario`, `PDF`, `Entrega`, `InscOriginal`, `AnotacionMeraTenencia`, `AnotacionProhibiciones`, `DeclaracionJurada`, `MandatoSeguro`, `CopiaContratoLeasing`, `FechaRecepcion`, `FechaIngresoRNVM`, `ObservacionesLimbo`, `Folio`, `EscrituraAlzamiento`, `Factura`, `ActaEntreagaVoluntaria`, `OrdenJudicial`, `ValorNotaria`, `ValorTramita`, `ValorAnotacion`, `PPUDV`, `OficinaSolicitudMT`, `NroSolicitudMT`, `FechaSolicitudMT`, `chkRut`, `chkEC`, `cboAnoFiltro`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `frmAlzamiento.asp`, `frmTransferencia.asp`, `frmTransferenciaBanco.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| ClienteID | adInteger | IN | 1 | `sql.Int` |
| TipoSolicitudID | adVarChar | IN | 1 | `sql.VarChar(1)` |
| MaestroID | adInteger | IN | 0 | `sql.Int` |
| PPU | adVarChar | IN | 8 | `sql.VarChar(8)` |
| NroContrato | advarchar | IN | 15 | `sql.VarChar(15)` |
| Material | adVarChar | IN | 128 | `sql.VarChar(128)` |
| NroSolicitudRNVM | adInteger | IN | 0 | `sql.Int` |
| FechaSolicitudRNVM | adVarChar | IN | 10 | `sql.VarChar(10)` |
| Oficina | adVarChar | IN | 128 | `sql.VarChar(128)` |
| Estado | adInteger | IN | 0 | `sql.Int` |
| ObservacionEntrega | adInteger | IN | 0 | `sql.Int` |
| Comentario | adVarChar | IN | 1024 | `sql.VarChar(1024)` |
| PDF | adVarChar | IN | 255 | `sql.VarChar(255)` |
| Entrega | adBoolean | IN | 0 | `sql.Bit` |
| InscOriginal | adBoolean | IN | 0 | `sql.Bit` |
| AnotacionMeraTenencia | adBoolean | IN | 0 | `sql.Bit` |
| AnotacionProhibiciones | adBoolean | IN | 0 | `sql.Bit` |
| DeclaracionJurada | adBoolean | IN | 0 | `sql.Bit` |
| MandatoSeguro | adBoolean | IN | 0 | `sql.Bit` |
| CopiaContratoLeasing | adBoolean | IN | 0 | `sql.Bit` |
| FechaRecepcion | adVarChar | IN | 10 | `sql.VarChar(10)` |
| FechaIngresoRNVM | adVarChar | IN | 10 | `sql.VarChar(10)` |
| ObservacionesLimbo | adVarChar | IN | 50 | `sql.VarChar(50)` |
| Folio | adDouble | IN | 0 | `sql.Float` |
| EscrituraAlzamiento | adBoolean | IN | 0 | `sql.Bit` |
| Factura | adBoolean | IN | 0 | `sql.Bit` |
| ActaEntreagaVoluntaria | adBoolean | IN | 0 | `sql.Bit` |
| OrdenJudicial | adBoolean | IN | 0 | `sql.Bit` |
| ValorNotaria | adDouble | IN | 0 | `sql.Float` |
| ValorTramita | adDouble | IN | 0 | `sql.Float` |
| ValorAnotacion | adDouble | IN | 0 | `sql.Float` |
| PPUDV | adVarChar | IN | 1 | `sql.VarChar(1)` |
| OficinaSolicitudMT | adVarChar | IN | 50 | `sql.VarChar(50)` |
| NroSolicitudMT | adInteger | IN | 0 | `sql.Int` |
| FechaSolicitudMT | adVarChar | IN | 10 | `sql.VarChar(10)` |
| chkRut | adBoolean | IN | 0 | `sql.Bit` |
| chkEC | adBoolean | IN | 0 | `sql.Bit` |
| cboAnoFiltro | adDouble | IN | 0 | `sql.Float` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spTraeDatosAlzamiento

- **SP:** `spTraeDatosAlzamiento`
- **Línea:** 2359 · **Llamada:** concatenado · **Argumentos VBScript:** `MaestroID`, `ClienteID`, `PPU`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `ajaxExistePPU.asp`, `frmAlzamiento.asp`, `printAlzamiento.asp`

Texto que arma el ASP:

```
spTraeDatosAlzamiento {MaestroID},{ClienteID},'{PPU}'
```

Parámetros inferidos (en orden): 1. `MaestroID` (sin comillas: número o NULL) · 2. `ClienteID` (sin comillas: número o NULL) · 3. `PPU` (texto)

### spTraeDatosAlzamientoTransferencia

- **SP:** `spTraeDatosAlzamientoTransferencia`
- **Línea:** 2380 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteID`, `PPU`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `printAlzamientoTransferencia.asp`

Texto que arma el ASP:

```
spTraeDatosAlzamientoTransferencia {ClienteID},'{PPU}'
```

Parámetros inferidos (en orden): 1. `ClienteID` (sin comillas: número o NULL) · 2. `PPU` (texto)

### spDeleteAlzamiento

- **SP:** `spDeleteAlzamiento`
- **Línea:** 2400 · **Llamada:** parametrizado · **Argumentos VBScript:** `ClienteID`, `MaestroID`
- **Devuelve:** OUTPUT: Status
- **Usada por:** **ninguna página**

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| ClienteID | adInteger | IN | 0 | `sql.Int` |
| MaestroID | adInteger | IN | 0 | `sql.Int` |
| Status | adVarChar | OUT | 6 | `sql.VarChar(6)` |

### spObervacionesLimbo

- **SP:** `spObervacionesLimbo`
- **Línea:** 2423 · **Llamada:** sin parámetros · **Argumentos VBScript:** —
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `frmAlzamiento.asp`, `frmMeraTenencia.asp`, `frmPrimeraInscripcion.asp`, `frmReingreso.asp`, `frmReingresoMeraTenencia.asp`, `frmTransferencia.asp`, `frmTransferenciaBanco.asp`

### sp_TipoVehiculo

- **SP:** `sp_TipoVehiculo`
- **Línea:** 2445 · **Llamada:** parametrizado · **Argumentos VBScript:** `TipoVehiculo`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `cargabancoPrimera.asp`, `cargaBancoTransferencia.asp`, `cargaBancoTransferenciaBanco.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| TipoVehiculo | adVarChar | IN | 128 | `sql.VarChar(128)` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spAsignaDatosPrimera

- **SP:** `spAsignaDatosPrimera`
- **Línea:** 2472 · **Llamada:** parametrizado · **Argumentos VBScript:** `ClienteID`, `cmbProducto`, `txtPPU`, `txtNroOperacion`, `txtFechaDigitacion`, `txtFechaIngresoRNVM`, `txtFechaRecepcionBanco`, `cmbEstado`, `txtNroSolicitud`, `txtCorrelativo`, `IndicarAlerta`, `Origen`, `FechaCargaBanco`, `chkFechaIngresoRNVM`, `chkFechaAnotacion`, `chkFolio`, `Folio`, `PDF`, `EstadoAsignacion`, `chkOficina`, `Oficina`, `LstFechaDigitacionFin`, `LstFechaIngresoRNVMFin`, `LstFechaRecepcionBancoFin`, `LstFechaCargaBancoFin`, `LstCorrelativoEntregaFin`, `ReenviarLimbo`, `CorrelativoEntrega`, `txtAnoCorrelativoInicio`, `txtAnoCorrelativoFin`, `cmbAnoProceso`, `txtLstRut`, `ClaveCorreo`, `cmbLstCorrelativoCarga`, `chkTAG`, `chkSolicitaDespacho`, `cboAnoFiltroAsignar`, `txtOrigen`, `txtObservaciones`, `chkEnviarRegistro`, `txtlstSLA`, `txtSLA`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `lstProductos.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| ClienteID | adInteger | IN | 1 | `sql.Int` |
| TipoSolicitudID | adVarChar | IN | 1 | `sql.VarChar(1)` |
| PPU | adVarChar | IN | 6 | `sql.VarChar(6)` |
| txtNroOperacion | adVarChar | IN | 15 | `sql.VarChar(15)` |
| txtFechaDigitacion | adVarChar | IN | 10 | `sql.VarChar(10)` |
| txtFechaIngresoRNVM | adVarChar | IN | 10 | `sql.VarChar(10)` |
| txtFechaRecepcionBanco | adVarChar | IN | 10 | `sql.VarChar(10)` |
| cmbEstado | adVarChar | IN | 50 | `sql.VarChar(50)` |
| txtNroSolicitud | adInteger | IN | 1 | `sql.Int` |
| Correlativo | adDouble | IN | 1 | `sql.Float` |
| EnAlerta | adBoolean | IN | 1 | `sql.Bit` |
| Origen | adVarChar | IN | 50 | `sql.VarChar(50)` |
| FechaCargaBanco | adVarChar | IN | 10 | `sql.VarChar(10)` |
| AsignaFechaIngresoRNVM | adBoolean | IN | 1 | `sql.Bit` |
| AsignaFechaAnotacion | adBoolean | IN | 1 | `sql.Bit` |
| AsignaFolio | adDouble | IN | 1 | `sql.Float` |
| Folio | adInteger | IN | 0 | `sql.Int` |
| PDF | adVarChar | IN | 255 | `sql.VarChar(255)` |
| EstadoAsignacion | adInteger | IN | 0 | `sql.Int` |
| AsignaOficina | adBoolean | IN | 1 | `sql.Bit` |
| Oficina | adVarchar | IN | 128 | `sql.VarChar(128)` |
| LstFechaDigitacionFin | adVarChar | IN | 10 | `sql.VarChar(10)` |
| LstFechaIngresoRNVMFin | adVarChar | IN | 10 | `sql.VarChar(10)` |
| LstFechaRecepcionBancoFin | adVarChar | IN | 10 | `sql.VarChar(10)` |
| LstFechaCargaBancoFin | adVarChar | IN | 10 | `sql.VarChar(10)` |
| LstCorrelativoEntregaFin | adDouble | IN | 1 | `sql.Float` |
| ReenviarLimbo | adBoolean | IN | 1 | `sql.Bit` |
| CorrelativoEntrega | adDouble | IN | 1 | `sql.Float` |
| AnoCorrelativoInicio | adInteger | IN | 1 | `sql.Int` |
| AnoCorrelativoFin | adInteger | IN | 1 | `sql.Int` |
| AnoProceso | adVarChar | IN | 50 | `sql.VarChar(50)` |
| Rut | adVarchar | IN | 13 | `sql.VarChar(13)` |
| ClaveCorreo | adVarchar | IN | 20 | `sql.VarChar(20)` |
| CorrelativoCarga | adInteger | IN | 1 | `sql.Int` |
| TieneTAG | adBoolean | IN | 1 | `sql.Bit` |
| chkSolicitaDespacho | adBoolean | IN | 1 | `sql.Bit` |
| AnoFiltroAsignar | adInteger | IN | 4 | `sql.Int` |
| AsignaOrigen | adVarchar | IN | 50 | `sql.VarChar(50)` |
| Observaciones | adVarchar | IN | 500 | `sql.VarChar(500)` |
| EnviarRegistro | adBoolean | IN | 1 | `sql.Bit` |
| LstSLA | adVarchar | IN | 10 | `sql.VarChar(10)` |
| SLA | adVarchar | IN | 10 | `sql.VarChar(10)` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spAsignaDatosPrimeraCUENTA

- **SP:** `spAsignaDatosPrimeraCUENTA`
- **Línea:** 2615 · **Llamada:** parametrizado · **Argumentos VBScript:** `ClienteID`, `cmbProducto`, `txtPPU`, `txtNroOperacion`, `txtFechaDigitacion`, `txtFechaIngresoRNVM`, `txtFechaRecepcionBanco`, `cmbEstado`, `txtNroSolicitud`, `txtCorrelativo`, `IndicarAlerta`, `Origen`, `FechaCargaBanco`, `chkFechaIngresoRNVM`, `chkFechaAnotacion`, `chkFolio`, `Folio`, `PDF`, `EstadoAsignacion`, `chkOficina`, `Oficina`, `LstFechaDigitacionFin`, `LstFechaIngresoRNVMFin`, `LstFechaRecepcionBancoFin`, `LstFechaCargaBancoFin`, `LstCorrelativoEntregaFin`, `ReenviarLimbo`, `CorrelativoEntrega`, `txtAnoCorrelativoInicio`, `txtAnoCorrelativoFin`, `cmbAnoProceso`, `txtLstRut`, `ClaveCorreo`, `cmbLstCorrelativoCarga`, `chkTAG`, `chkSolicitaDespacho`, `txtLstSLA`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `lstProductos.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| ClienteID | adInteger | IN | 1 | `sql.Int` |
| TipoSolicitudID | adVarChar | IN | 1 | `sql.VarChar(1)` |
| PPU | adVarChar | IN | 6 | `sql.VarChar(6)` |
| txtNroOperacion | adVarChar | IN | 15 | `sql.VarChar(15)` |
| txtFechaDigitacion | adVarChar | IN | 10 | `sql.VarChar(10)` |
| txtFechaIngresoRNVM | adVarChar | IN | 10 | `sql.VarChar(10)` |
| txtFechaRecepcionBanco | adVarChar | IN | 10 | `sql.VarChar(10)` |
| cmbEstado | adVarchar | IN | 50 | `sql.VarChar(50)` |
| txtNroSolicitud | adInteger | IN | 1 | `sql.Int` |
| Correlativo | adDouble | IN | 1 | `sql.Float` |
| EnAlerta | adBoolean | IN | 1 | `sql.Bit` |
| Origen | adVarChar | IN | 20 | `sql.VarChar(20)` |
| FechaCargaBanco | adVarChar | IN | 10 | `sql.VarChar(10)` |
| AsignaFechaIngresoRNVM | adBoolean | IN | 1 | `sql.Bit` |
| AsignaFechaAnotacion | adBoolean | IN | 1 | `sql.Bit` |
| AsignaFolio | adDouble | IN | 1 | `sql.Float` |
| Folio | adInteger | IN | 0 | `sql.Int` |
| PDF | adVarChar | IN | 255 | `sql.VarChar(255)` |
| EstadoAsignacion | adInteger | IN | 0 | `sql.Int` |
| AsignaOficina | adBoolean | IN | 1 | `sql.Bit` |
| Oficina | adVarchar | IN | 128 | `sql.VarChar(128)` |
| LstFechaDigitacionFin | adVarChar | IN | 10 | `sql.VarChar(10)` |
| LstFechaIngresoRNVMFin | adVarChar | IN | 10 | `sql.VarChar(10)` |
| LstFechaRecepcionBancoFin | adVarChar | IN | 10 | `sql.VarChar(10)` |
| LstFechaCargaBancoFin | adVarChar | IN | 10 | `sql.VarChar(10)` |
| LstCorrelativoEntregaFin | adDouble | IN | 1 | `sql.Float` |
| ReenviarLimbo | adBoolean | IN | 1 | `sql.Bit` |
| CorrelativoEntrega | adDouble | IN | 1 | `sql.Float` |
| AnoCorrelativoInicio | adInteger | IN | 1 | `sql.Int` |
| AnoCorrelativoFin | adInteger | IN | 1 | `sql.Int` |
| AnoProceso | adVarchar | IN | 50 | `sql.VarChar(50)` |
| Rut | adVarchar | IN | 13 | `sql.VarChar(13)` |
| ClaveCorreo | adVarchar | IN | 20 | `sql.VarChar(20)` |
| CorrelativoCarga | adInteger | IN | 1 | `sql.Int` |
| TieneTAG | adBoolean | IN | 1 | `sql.Bit` |
| chkSolicitaDespacho | adBoolean | IN | 1 | `sql.Bit` |
| SLA | adVarchar | IN | 10 | `sql.VarChar(10)` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spCargaBancoPrimeraInscripcion

- **SP:** `spCargaBancoPrimeraInscripcion`
- **Línea:** 2746 · **Llamada:** parametrizado · **Argumentos VBScript:** `MaestroID`, `ClienteID`, `PPU`, `NroOperacion`, `NroFactura`, `FechaRecepcionBanco`, `EstadoRNVMID`, `TipoVehiculoID`, `RutAdquirente`, `NombreRazonSocialAdquirente`, `RutCliente`, `RazonSocialCliente`, `Calle`, `Numero`, `Complemento`, `Comuna`, `Ciudad`, `VctoCtL`, `CodigoCliente`, `Ejecutivo`, `Sucursal`, `CertificadoHomologacion`, `txtMarca`, `txtModelo`, `txtNroMotor`, `txtNroChasis`, `txtNroVin`, `txtColor`, `txtTraccion`, `txtDisposicionEjes`, `txtTipoCarroceria`, `txtAnoCarroceria`, `txtPeso`, `txtCapacidadCarga`, `txtTipoCombustible`, `txtPotenciaMotor`, `RutEmisorAdq`, `RazonSocialAqd`, `txtDireccionAdquirente`, `txtNumeroAdquirente`, `txtComunaAdquirente`, `txtContacto`, `txtTelefonoContacto`, `txtSolicitaDespacho`, `CORRELATIVOCARGA`, `FechaRecepcionPadron`, `txtF88`, `txtValorPagadoF88`, `txtImprimirParaDespachoPadron`, `txtSolicitaDespachopadron`, `txtFechaRecepcion`, `txtOrigen`, `cboAnoFiltro`, `chkTAG`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `cargabancoPrimera.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| MaestroID | adInteger | IN | 0 | `sql.Int` |
| ClienteID | adInteger | IN | 0 | `sql.Int` |
| PPU | advarchar | IN | 8 | `sql.VarChar(8)` |
| NroOperacion | adVarChar | IN | 15 | `sql.VarChar(15)` |
| NroFactura | adDouble | IN | 0 | `sql.Float` |
| FechaRecepcionBanco | advarchar | IN | 10 | `sql.VarChar(10)` |
| EstadoRNVMID | adInteger | IN | 0 | `sql.Int` |
| TipoVehiculoID | adInteger | IN | 0 | `sql.Int` |
| RutAdquirente | advarchar | IN | 13 | `sql.VarChar(13)` |
| NombreRazonSocialAdquirente | advarchar | IN | 500 | `sql.VarChar(500)` |
| RutCliente | advarchar | IN | 13 | `sql.VarChar(13)` |
| RazonSocialCliente | advarchar | IN | 500 | `sql.VarChar(500)` |
| Calle | advarchar | IN | 255 | `sql.VarChar(255)` |
| Numero | advarchar | IN | 20 | `sql.VarChar(20)` |
| Complemento | advarchar | IN | 128 | `sql.VarChar(128)` |
| Comuna | advarchar | IN | 255 | `sql.VarChar(255)` |
| Ciudad | advarchar | IN | 255 | `sql.VarChar(255)` |
| VctoCtL | advarchar | IN | 10 | `sql.VarChar(10)` |
| CodigoCliente | advarchar | IN | 20 | `sql.VarChar(20)` |
| Ejecutivo | advarchar | IN | 255 | `sql.VarChar(255)` |
| Sucursal | advarchar | IN | 255 | `sql.VarChar(255)` |
| CertificadoHomologacion | advarchar | IN | 50 | `sql.VarChar(50)` |
| Marca | adInteger | IN | 0 | `sql.Int` |
| Modelo | adInteger | IN | 0 | `sql.Int` |
| NroMotor | advarchar | IN | 50 | `sql.VarChar(50)` |
| NroChasis | advarchar | IN | 50 | `sql.VarChar(50)` |
| NroVin | advarchar | IN | 50 | `sql.VarChar(50)` |
| Color | advarchar | IN | 50 | `sql.VarChar(50)` |
| Traccion | advarchar | IN | 4 | `sql.VarChar(4)` |
| DisposicionEjes | advarchar | IN | 50 | `sql.VarChar(50)` |
| TipoCarroceria | adInteger | IN | 0 | `sql.Int` |
| AnoFabricacion | adInteger | IN | 0 | `sql.Int` |
| Peso | adDouble | IN | 0 | `sql.Float` |
| CapacidadCarga | adDouble | IN | 0 | `sql.Float` |
| TipoCombustible | adInteger | IN | 50 | `sql.Int` |
| PotenciaMotor | advarchar | IN | 50 | `sql.VarChar(50)` |
| RutEmisorAdq | advarchar | IN | 13 | `sql.VarChar(13)` |
| RazonSocialAqd | advarchar | IN | 255 | `sql.VarChar(255)` |
| DireccionAdquirente | advarchar | IN | 255 | `sql.VarChar(255)` |
| NumeroDireccionAdq | advarchar | IN | 25 | `sql.VarChar(25)` |
| ComunaAdquirente | advarchar | IN | 60 | `sql.VarChar(60)` |
| Contacto | advarchar | IN | 128 | `sql.VarChar(128)` |
| TelefonoContacto | advarchar | IN | 60 | `sql.VarChar(60)` |
| SolicitaDespacho | adInteger | IN | 1 | `sql.Int` |
| CorrelativoCarga | adInteger | IN | 1 | `sql.Int` |
| FechaRecepcionPadron | advarchar | IN | 10 | `sql.VarChar(10)` |
| F88 | adInteger | IN | 1 | `sql.Int` |
| ValorPagadoF88 | adDouble | IN | 13 | `sql.Float` |
| ImprimirParaDespachoPadron | adBoolean | IN | 1 | `sql.Bit` |
| SolicitaDespachoPadron | adBoolean | IN | 1 | `sql.Bit` |
| FechaRecepcion | advarchar | IN | 10 | `sql.VarChar(10)` |
| Origen | advarchar | IN | 50 | `sql.VarChar(50)` |
| AnoFiltro | adDouble | IN | 13 | `sql.Float` |
| chkTAG | adBoolean | IN | 1 | `sql.Bit` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spCargaBancoTransferencia

- **SP:** `spCargaBancoTransferencia`
- **Línea:** 2918 · **Llamada:** parametrizado · **Argumentos VBScript:** `MaestroID`, `ClienteID`, `PPU`, `NroOperacion`, `NroFactura`, `FechaRecepcionBanco`, `EstadoRNVMID`, `TipoVehiculoID`, `txtRutClienteProveedor`, `NombreRazonSocialAdquirente`, `RutCliente`, `Origen`, `CodigoCliente`, `Ejecutivo`, `Sucursal`, `CorrelativoCarga`, `txtContacto`, `txtTelefonoContacto`, `txtSolicitaDespacho`, `txtRazonSocialAdquirente`, `txtDireccionAdquirente`, `txtNumeroDireccionAdquirente`, `txtComplementoDireccionAdquirente`, `txtComunaAdquirente`, `txtCiudadAdquirente`, `txtEmailContacto`, `txtRutAdquirente`, `txtRutPropietarioActual`, `chkCesionDerecho`
- **Devuelve:** OUTPUT: Status
- **Usada por:** **ninguna página**

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| MaestroID | adInteger | IN | 0 | `sql.Int` |
| ClienteID | adInteger | IN | 0 | `sql.Int` |
| PPU | advarchar | IN | 8 | `sql.VarChar(8)` |
| NroOperacion | adVarChar | IN | 15 | `sql.VarChar(15)` |
| NroFactura | adDouble | IN | 0 | `sql.Float` |
| FechaRecepcionBanco | advarchar | IN | 10 | `sql.VarChar(10)` |
| EstadoRNVMID | adInteger | IN | 0 | `sql.Int` |
| TipoVehiculoID | adInteger | IN | 0 | `sql.Int` |
| RutEmisor | advarchar | IN | 13 | `sql.VarChar(13)` |
| NombreRazonSocialAdquirente | advarchar | IN | 500 | `sql.VarChar(500)` |
| RutCliente | advarchar | IN | 13 | `sql.VarChar(13)` |
| Origen | advarchar | IN | 50 | `sql.VarChar(50)` |
| CodigoCliente | advarchar | IN | 20 | `sql.VarChar(20)` |
| Ejecutivo | advarchar | IN | 255 | `sql.VarChar(255)` |
| Sucursal | advarchar | IN | 255 | `sql.VarChar(255)` |
| CorrelativoCarga | adInteger | IN | 0 | `sql.Int` |
| Contacto | advarchar | IN | 128 | `sql.VarChar(128)` |
| TelefonoContacto | advarchar | IN | 60 | `sql.VarChar(60)` |
| SolicitaDespacho | adInteger | IN | 1 | `sql.Int` |
| RazonSocialAdquirente | adVarChar | IN | 255 | `sql.VarChar(255)` |
| DireccionAdquirente | adVarChar | IN | 255 | `sql.VarChar(255)` |
| NumeroDireccionAdquirente | adVarChar | IN | 255 | `sql.VarChar(255)` |
| ComplementoDireccionAdquirente | adVarChar | IN | 128 | `sql.VarChar(128)` |
| ComunaAdquirente | adVarChar | IN | 255 | `sql.VarChar(255)` |
| CiudadAdquirente | adVarChar | IN | 255 | `sql.VarChar(255)` |
| EmailContacto | adVarChar | IN | 128 | `sql.VarChar(128)` |
| RutPropietarioActual | adVarChar | IN | 13 | `sql.VarChar(13)` |
| RutAdquirente | adVarChar | IN | 13 | `sql.VarChar(13)` |
| CesionDerecho | adInteger | IN | 1 | `sql.Int` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spCargaBancoTransferenciaBanco

- **SP:** `spCargaBancoTransferenciaBanco`
- **Línea:** 3021 · **Llamada:** parametrizado · **Argumentos VBScript:** `MaestroID`, `ClienteID`, `PPU`, `NroOperacion`, `NroFactura`, `FechaRecepcionBanco`, `EstadoRNVMID`, `TipoVehiculoID`, `RutAdquirente`, `NombreRazonSocialAdquirente`, `RutEmisor`, `Origen`, `CodigoCliente`, `Ejecutivo`, `Sucursal`, `CorrelativoCarga`, `txtContacto`, `txtTelefonoContacto`, `txtSolicitaDespacho`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `cargaBancoTransferenciaBanco.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| MaestroID | adInteger | IN | 0 | `sql.Int` |
| ClienteID | adInteger | IN | 0 | `sql.Int` |
| PPU | advarchar | IN | 8 | `sql.VarChar(8)` |
| NroOperacion | adVarChar | IN | 15 | `sql.VarChar(15)` |
| NroFactura | adDouble | IN | 0 | `sql.Float` |
| FechaRecepcionBanco | advarchar | IN | 10 | `sql.VarChar(10)` |
| EstadoRNVMID | adInteger | IN | 0 | `sql.Int` |
| TipoVehiculoID | adInteger | IN | 0 | `sql.Int` |
| RutAdquirente | advarchar | IN | 13 | `sql.VarChar(13)` |
| NombreRazonSocialAdquirente | advarchar | IN | 500 | `sql.VarChar(500)` |
| RutEmisor | advarchar | IN | 13 | `sql.VarChar(13)` |
| Origen | advarchar | IN | 50 | `sql.VarChar(50)` |
| CodigoCliente | advarchar | IN | 20 | `sql.VarChar(20)` |
| Ejecutivo | advarchar | IN | 255 | `sql.VarChar(255)` |
| Sucursal | advarchar | IN | 255 | `sql.VarChar(255)` |
| CorrelativoCarga | adInteger | IN | 0 | `sql.Int` |
| Contacto | advarchar | IN | 128 | `sql.VarChar(128)` |
| TelefonoContacto | advarchar | IN | 60 | `sql.VarChar(60)` |
| SolicitaDespacho | adInteger | IN | 1 | `sql.Int` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spCargaBancoAlzamiento

- **SP:** `spCargaBancoAlzamiento`
- **Línea:** 3099 · **Llamada:** parametrizado · **Argumentos VBScript:** `MaestroID`, `ClienteID`, `PPU`, `NroOperacion`, `FechaRecepcionBanco`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `cargabancoAlzamiento.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| MaestroID | adInteger | IN | 0 | `sql.Int` |
| ClienteID | adInteger | IN | 0 | `sql.Int` |
| PPU | advarchar | IN | 8 | `sql.VarChar(8)` |
| NroOperacion | adVarChar | IN | 15 | `sql.VarChar(15)` |
| FechaRecepcionBanco | adVarChar | IN | 10 | `sql.VarChar(10)` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spCargaBancoReingreso

- **SP:** `spCargaBancoReingreso`
- **Línea:** 3131 · **Llamada:** parametrizado · **Argumentos VBScript:** `MaestroID`, `ClienteID`, `PPU`, `NroOperacion`, `FechaRecepcionBanco`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `cargabancoReingreso.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| MaestroID | adInteger | IN | 0 | `sql.Int` |
| ClienteID | adInteger | IN | 0 | `sql.Int` |
| PPU | advarchar | IN | 8 | `sql.VarChar(8)` |
| NroOperacion | adVarChar | IN | 15 | `sql.VarChar(15)` |
| FechaRecepcionBanco | adVarChar | IN | 10 | `sql.VarChar(10)` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spBuscarParFacturaRut

- **SP:** `spBuscarParFacturaRut`
- **Línea:** 3163 · **Llamada:** concatenado · **Argumentos VBScript:** `NroFactura`, `RutEmisor`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `ajaxExistePrimeraCliente.asp`

Texto que arma el ASP:

```
spBuscarParFacturaRut '{RutEmisor}', {NroFactura}
```

Parámetros inferidos (en orden): 1. `RutEmisor` (texto) · 2. `NroFactura` (sin comillas: número o NULL)

### spInsertReingresoMeraTenencia

- **SP:** `spInsertReingresoMeraTenencia`
- **Línea:** 3186 · **Llamada:** parametrizado · **Argumentos VBScript:** `ClienteID`, `MaestroID`, `PPU`, `NDocumento`, `TipoSolicitudID`, `RutPropietarioActual`, `RazonSocialPropietarioActual`, `DireccionPActual`, `NroDireccionPActual`, `ComplementoPActual`, `ComunaPActual`, `CiudadPActual`, `TituloMeraTenenciaID`, `CalidadMeroTenedorID`, `RutMeroTenendor`, `NombreRazonSocialMeroTenedor`, `RutSolicitante`, `TelefonoSolicitante`, `TipoDocumentoID`, `NaturalezaDocID`, `FechaDocumento`, `LugarDocumento`, `AutorizanteDocumentoID`, `Tribunal`, `AnoCausa`, `FechaIngresoRNVM`, `Folio`, `Estado`, `FechaRecepcionBanco`, `Observaciones`, `PDF`, `FechaAnotacion`, `NroOPeracion`, `Origen`, `EnviadoRegistro`, `EnviarRegistro`, `Correlativo`, `reenviarLimbo`, `observacionesLimbo`, `PPUDV`, `cboAnoFiltro`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `frmReingresoMeraTenencia.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| ClienteID | adInteger | IN | 0 | `sql.Int` |
| MaestroID | adInteger | IN | 0 | `sql.Int` |
| PPU | advarchar | IN | 8 | `sql.VarChar(8)` |
| NroDocumento | adDouble | IN | 0 | `sql.Float` |
| TipoSolicitudID | advarchar | IN | 1 | `sql.VarChar(1)` |
| RutPropietarioActual | adVarChar | IN | 13 | `sql.VarChar(13)` |
| NombreRazonSocialPropietarioActual | adVarChar | IN | 500 | `sql.VarChar(500)` |
| DireccionPActual | adVarChar | IN | 255 | `sql.VarChar(255)` |
| NumeroDireccionPActual | adVarChar | IN | 255 | `sql.VarChar(255)` |
| ComplementoDireccionPActual | adVarChar | IN | 128 | `sql.VarChar(128)` |
| ComunaPActual | adVarChar | IN | 255 | `sql.VarChar(255)` |
| CiudadPActual | adVarChar | IN | 255 | `sql.VarChar(255)` |
| TituloMeraTenenciaID | adInteger | IN | 0 | `sql.Int` |
| CalidadMeroTenedorID | adInteger | IN | 0 | `sql.Int` |
| RutMeroTenendor | adVarChar | IN | 13 | `sql.VarChar(13)` |
| NombreRazonSocialMeroTenedor | adVarChar | IN | 500 | `sql.VarChar(500)` |
| RutSolicitante | adVarChar | IN | 13 | `sql.VarChar(13)` |
| TelefonoSolicitante | adVarChar | IN | 20 | `sql.VarChar(20)` |
| TipoDocumentoID | adInteger | IN | 0 | `sql.Int` |
| NaturalezaDocID | adInteger | IN | 0 | `sql.Int` |
| FechaDocumento | adVarChar | IN | 10 | `sql.VarChar(10)` |
| LugarDocumentoID | adVarChar | IN | 255 | `sql.VarChar(255)` |
| AutorizanteDocumentoID | adInteger | IN | 0 | `sql.Int` |
| Tribunal | adVarChar | IN | 255 | `sql.VarChar(255)` |
| AnoCausa | adInteger | IN | 0 | `sql.Int` |
| FechaIngresoRNVM | adVarChar | IN | 10 | `sql.VarChar(10)` |
| Folio | adInteger | IN | 0 | `sql.Int` |
| EstadoRNVMID | adInteger | IN | 0 | `sql.Int` |
| FechaRecepcionBanco | adVarChar | IN | 10 | `sql.VarChar(10)` |
| Observaciones | adVarChar | IN | 1024 | `sql.VarChar(1024)` |
| URLPdf | adVarChar | IN | 50 | `sql.VarChar(50)` |
| FechaAnotacion | adVarChar | IN | 10 | `sql.VarChar(10)` |
| NroOPeracion | adVarChar | IN | 15 | `sql.VarChar(15)` |
| Origen | adVarChar | IN | 10 | `sql.VarChar(10)` |
| EnviadoRegistro | adBoolean | IN | 0 | `sql.Bit` |
| EnviarRegistro | adBoolean | IN | 0 | `sql.Bit` |
| Correlativo | adINteger | IN | 0 | `sql.Int` |
| ReenviarLimbo | adBoolean | IN | 0 | `sql.Bit` |
| observacionesLimbo | adVarChar | IN | 50 | `sql.VarChar(50)` |
| PPUDV | adVarChar | IN | 1 | `sql.VarChar(1)` |
| cboAnoFiltro | adINteger | IN | 0 | `sql.Int` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spTraeDatosReingresoMeraTenencia

- **SP:** `spTraeDatosReingresoMeraTenencia`
- **Línea:** 3303 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteID`, `sPPU`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `ajaxExistePPU.asp`, `frmReingresoMeraTenencia.asp`

Texto que arma el ASP:

```
spTraeDatosReingresoMeraTenencia {ClienteID},'{sPPU}'
```

Parámetros inferidos (en orden): 1. `ClienteID` (sin comillas: número o NULL) · 2. `sPPU` (texto)

### spCargaPRETT

- **SP:** `spCargaPRETT`
- **Línea:** 3328 · **Llamada:** parametrizado · **Argumentos VBScript:** `ClienteID`, `argMaestroID`, `txtPPU`, `txtOperacion`, `txtRutAdquirente`, `txtNombreAdquirente`, `txtDireccion`, `txtComuna`, `txtCiudad`, `txtCodigoMoneda`, `txtValorCuota`, `txtIva`, `txtEstadoOperacion`, `txtDescripcionBien`, `txtDVPPU`, `txtOrigen`, `txtPrecioVenta`, `txtAvaluoFiscal`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `cargaPRETRANSFERENCIA.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| ClienteID | adInteger | IN | 0 | `sql.Int` |
| MaestroID | adInteger | IN | 0 | `sql.Int` |
| PPU | advarchar | IN | 8 | `sql.VarChar(8)` |
| NroOperacion | adDouble | IN | 0 | `sql.Float` |
| TipoSolicitudID | adVarChar | IN | 1 | `sql.VarChar(1)` |
| RutAdquirente | adVarChar | IN | 13 | `sql.VarChar(13)` |
| NombreRazonSocialAdquirente | adVarChar | IN | 500 | `sql.VarChar(500)` |
| DireccionAdquirente | adVarChar | IN | 255 | `sql.VarChar(255)` |
| ComunaAdquirente | adVarChar | IN | 255 | `sql.VarChar(255)` |
| CiudadAdquirente | adVarChar | IN | 255 | `sql.VarChar(255)` |
| CodigoMoneda | adInteger | IN | 0 | `sql.Int` |
| ValorCuota | adVarChar | IN | 20 | `sql.VarChar(20)` |
| IVA | adVarChar | IN | 20 | `sql.VarChar(20)` |
| EstadoOperacion | adVarChar | IN | 50 | `sql.VarChar(50)` |
| DescripcionBien | adVarChar | IN | 1024 | `sql.VarChar(1024)` |
| DigitoPPU | adVarChar | IN | 1 | `sql.VarChar(1)` |
| Origen | adVarChar | IN | 50 | `sql.VarChar(50)` |
| PrecioVenta | adDouble | IN | 0 | `sql.Float` |
| AvaluoFiscal | adDouble | IN | 0 | `sql.Float` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spListadoDatosRepartir

- **SP:** `spListadoDatosRepartir`
- **Línea:** 3388 · **Llamada:** sin parámetros · **Argumentos VBScript:** —
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `reparte.asp`

### spTraeListaPPUContrato

- **SP:** `spTraeListaPPUContrato`
- **Línea:** 3408 · **Llamada:** concatenado · **Argumentos VBScript:** `NroContratoBusqueda`, `ClienteID`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `frmMeraTenencia.asp`

Texto que arma el ASP:

```
spTraeListaPPUContrato '{NroContratoBusqueda}',{ClienteID}
```

Parámetros inferidos (en orden): 1. `NroContratoBusqueda` (texto) · 2. `ClienteID` (sin comillas: número o NULL)

### spDatosMeraNroContrato

- **SP:** `spDatosMeraNroContrato`
- **Línea:** 3428 · **Llamada:** concatenado · **Argumentos VBScript:** `NroContratoBusqueda`, `ClienteID`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `frmMeraTenencia.asp`

Texto que arma el ASP:

```
spDatosMeraNroContrato {ClienteID},'{NroContratoBusqueda}'
```

Parámetros inferidos (en orden): 1. `ClienteID` (sin comillas: número o NULL) · 2. `NroContratoBusqueda` (texto)

### spListadoControlPago

- **SP:** `spListadoControlPago`
- **Línea:** 3450 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteID`, `TipoSolicitudID`, `TipoControl`, `AnoProceso`, `PPU`, `txtNroOperacion`, `txtFechaRecepcionBanco`, `LstFechaRecepcionBancoFin`, `Correlativo`, `LstCorrelativoEntregaFin`, `txtLstFechaEntregaIni`, `txtLstFechaEntregaFin`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `lstControlPagos.asp`, `lstControlPagosExcel.asp`

Texto que arma el ASP:

```
spListadoControlPago {ClienteID},'{TipoSolicitudID}','{TipoControl}',{AnoProceso},'{PPU}',{chkEmpty(txtNroOperacion,-1)},'{txtFechaRecepcionBanco}','{LstFechaRecepcionBancoFin}',{chkEmpty(Correlativo,-1)},{chkEmpty(LstCorrelativoEntregaFin,-1)},'{chkEmpty(txtLstFechaEntregaIni,"")}','{chkEmpty(txtLstFechaEntregaFin,"")}'
```

Parámetros inferidos (en orden): 1. `ClienteID` (sin comillas: número o NULL) · 2. `TipoSolicitudID` (texto) · 3. `TipoControl` (texto) · 4. `AnoProceso` (sin comillas: número o NULL) · 5. `PPU` (texto) · 6. `chkEmpty(txtNroOperacion,-1)` (sin comillas: número o NULL) · 7. `txtFechaRecepcionBanco` (texto) · 8. `LstFechaRecepcionBancoFin` (texto) · 9. `chkEmpty(Correlativo,-1)` (sin comillas: número o NULL) · 10. `chkEmpty(LstCorrelativoEntregaFin,-1)` (sin comillas: número o NULL) · 11. `chkEmpty(txtLstFechaEntregaIni,"")` (texto) · 12. `chkEmpty(txtLstFechaEntregaFin,"")` (texto)

### spGrabaReembolso

- **SP:** `spGrabaReembolso`
- **Línea:** 3482 · **Llamada:** parametrizado · **Argumentos VBScript:** `ClienteID`, `TipoSolicitudID`, `TipoControl`, `AnoProceso`, `PPU`, `txtNroOperacion`, `txtFechaRecepcionBanco`, `LstFechaRecepcionBancoFin`, `Correlativo`, `LstCorrelativoEntregaFin`, `txtLstFechaEntregaIni`, `txtLstFechaEntregaFin`, `txtNroDocto`, `txtFechaDeposito`, `txtMonto`, `txtPeriodoEntregagasto`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `lstControlPagos.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| ClienteID | adDouble | IN | 0 | `sql.Float` |
| TipoSolicitudID | adVarChar | IN | 1 | `sql.VarChar(1)` |
| TipoControl | adVarChar | IN | 1 | `sql.VarChar(1)` |
| AnoProceso | adInteger | IN | 0 | `sql.Int` |
| PPU | advarchar | IN | 8 | `sql.VarChar(8)` |
| txtNroOperacion | adVarChar | IN | 15 | `sql.VarChar(15)` |
| txtFechaRecepcionBanco | adVarChar | IN | 10 | `sql.VarChar(10)` |
| LstFechaRecepcionBancoFin | adVarChar | IN | 10 | `sql.VarChar(10)` |
| Correlativo | adDouble | IN | 0 | `sql.Float` |
| LstCorrelativoEntregaFin | adDouble | IN | 0 | `sql.Float` |
| LstFechaEntregaIni | adVarChar | IN | 10 | `sql.VarChar(10)` |
| LstFechaEntregaFin | adVarChar | IN | 10 | `sql.VarChar(10)` |
| txtNroDocto | adDouble | IN | 10 | `sql.Float` |
| txtFechaDeposito | adVarChar | IN | 10 | `sql.VarChar(10)` |
| txtMonto | adDouble | IN | 12 | `sql.Float` |
| txtPeriodoEntregagasto | adVarChar | IN | 20 | `sql.VarChar(20)` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spGrabaCobros

- **SP:** `spGrabaCobros`
- **Línea:** 3543 · **Llamada:** parametrizado · **Argumentos VBScript:** `ClienteID`, `TipoSolicitudID`, `TipoControl`, `AnoProceso`, `PPU`, `txtNroOperacion`, `txtFechaRecepcionBanco`, `LstFechaRecepcionBancoFin`, `Correlativo`, `LstCorrelativoEntregaFin`, `txtLstFechaEntregaIni`, `txtLstFechaEntregaFin`, `txtNroFacturaCobro`, `txtPeriodoEntrega`, `txtNroDoctoPago`, `txtFechaDepositoCobro`, `txtMontoCobro`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `lstControlPagos.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| ClienteID | adDouble | IN | 0 | `sql.Float` |
| TipoSolicitudID | adVarChar | IN | 1 | `sql.VarChar(1)` |
| TipoControl | adVarChar | IN | 1 | `sql.VarChar(1)` |
| AnoProceso | adInteger | IN | 0 | `sql.Int` |
| PPU | advarchar | IN | 8 | `sql.VarChar(8)` |
| txtNroOperacion | adVarChar | IN | 15 | `sql.VarChar(15)` |
| txtFechaRecepcionBanco | adVarChar | IN | 10 | `sql.VarChar(10)` |
| LstFechaRecepcionBancoFin | adVarChar | IN | 10 | `sql.VarChar(10)` |
| Correlativo | adDouble | IN | 0 | `sql.Float` |
| LstCorrelativoEntregaFin | adDouble | IN | 0 | `sql.Float` |
| LstFechaEntregaIni | adVarChar | IN | 10 | `sql.VarChar(10)` |
| LstFechaEntregaFin | adVarChar | IN | 10 | `sql.VarChar(10)` |
| txtNroFacturaCobro | adDouble | IN | 10 | `sql.Float` |
| txtPeriodoEntrega | adVarChar | IN | 10 | `sql.VarChar(10)` |
| txtNroDoctoPago | adDouble | IN | 10 | `sql.Float` |
| txtFechaDepositoCobro | adVarChar | IN | 10 | `sql.VarChar(10)` |
| txtMontoCobro | adDouble | IN | 12 | `sql.Float` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### sp_ListaProductosPPU

- **SP:** `sp_ListaProductosPPU`
- **Línea:** 3605 · **Llamada:** concatenado · **Argumentos VBScript:** `PPU`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `frmAlzamiento.asp`, `frmMeraTenencia.asp`, `frmPrimeraInscripcion.asp`, `frmReingreso.asp`, `frmReingresoMeraTenencia.asp`, `frmTransferencia.asp`, `frmTransferenciaBanco.asp`

Texto que arma el ASP:

```
sp_ListaProductosPPU '{PPU}'
```

Parámetros inferidos (en orden): 1. `PPU` (texto)

### spListadoMonto

- **SP:** `spListadoMonto`
- **Línea:** 3625 · **Llamada:** concatenado · **Argumentos VBScript:** `TipoMonto`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `frmAlzamiento.asp`, `frmMeraTenencia.asp`, `frmPrimeraInscripcion.asp`, `frmTransferencia.asp`, `frmTransferenciaBanco.asp`

Texto que arma el ASP:

```
spListadoMonto '{TipoMonto}'
```

Parámetros inferidos (en orden): 1. `TipoMonto` (texto)

### sp_HistoricoCarga

- **SP:** `sp_HistoricoCarga`
- **Línea:** 3643 · **Llamada:** parametrizado · **Argumentos VBScript:** `ClienteID`, `TipoSolicitudID`, `PPU`, `NroOperacion`, `NroFactura`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `cargabanco.asp`, `cargabancoAlzamiento.asp`, `cargabancoPrettAvaluo.asp`, `cargabancoPrimera.asp`, `cargabancoReingreso.asp`, `cargaBancoTransferencia.asp`, `cargaBancoTransferenciaBanco.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| ClienteID | adDouble | IN | 0 | `sql.Float` |
| TipoSolicitudID | adVarChar | IN | 1 | `sql.VarChar(1)` |
| PPU | advarchar | IN | 8 | `sql.VarChar(8)` |
| NroOperacion | adVarChar | IN | 15 | `sql.VarChar(15)` |
| NroFactura | adDouble | IN | 10 | `sql.Float` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spListaHistoricoCarga

- **SP:** `spListaHistoricoCarga`
- **Línea:** 3672 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteID`, `TipoSolicitudID`, `AnoProceso`, `PPU`, `NroOperacion`, `NroFactura`, `LstFechaCarga`, `LstFechaCargaHasta`, `CorrelativoEntrega`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `lstHistoricoCarga.asp`

Texto que arma el ASP:

```
spListaHistoricoCarga {chkEmpty(ClienteID,Null)},'{chkEmpty(TipoSolicitudID,Null)}',{AnoProceso},'{PPU}','{chkEmpty(NroOperacion,"")}',{chkEmpty(NroFactura,Null)},'{LstFechaCarga}','{LstFechaCargaHasta}',{chkempty(CorrelativoEntrega,"-1")}
```

Parámetros inferidos (en orden): 1. `chkEmpty(ClienteID,Null)` (sin comillas: número o NULL) · 2. `chkEmpty(TipoSolicitudID,Null)` (texto) · 3. `AnoProceso` (sin comillas: número o NULL) · 4. `PPU` (texto) · 5. `chkEmpty(NroOperacion,"")` (texto) · 6. `chkEmpty(NroFactura,Null)` (sin comillas: número o NULL) · 7. `LstFechaCarga` (texto) · 8. `LstFechaCargaHasta` (texto) · 9. `chkempty(CorrelativoEntrega,"-1")` (sin comillas: número o NULL)

### spListaEntregas

- **SP:** `spListaEntregas`
- **Línea:** 3693 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteID`, `TipoSolicitudID`, `AnoProceso`, `NroEntrega`, `FechaEntrega`, `FechaRecepcion`, `TieneListado`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `lstReporteEntrega.asp`

Texto que arma el ASP:

```
spListaEntregas {chkEmpty(ClienteID,Null)},'{chkEmpty(TipoSolicitudID,Null)}',{AnoProceso},{NroEntrega},'{chkEmpty(FechaEntrega,"")}','{chkEmpty(FechaRecepcion,"")}',{TieneListado}
```

Parámetros inferidos (en orden): 1. `chkEmpty(ClienteID,Null)` (sin comillas: número o NULL) · 2. `chkEmpty(TipoSolicitudID,Null)` (texto) · 3. `AnoProceso` (sin comillas: número o NULL) · 4. `NroEntrega` (sin comillas: número o NULL) · 5. `chkEmpty(FechaEntrega,"")` (texto) · 6. `chkEmpty(FechaRecepcion,"")` (texto) · 7. `TieneListado` (sin comillas: número o NULL)

### spListaEntregaValija

- **SP:** `spListaEntregaValija`
- **Línea:** 3713 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteID`, `AnoProceso`, `NroEntrega`, `FechaEntrega`, `FechaRecepcion`, `TieneListado`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `lstReporteEntregaValija.asp`

Texto que arma el ASP:

```
spListaEntregaValija {chkEmpty(ClienteID,Null)},{AnoProceso},{NroEntrega},'{chkEmpty(FechaEntrega,"")}','{chkEmpty(FechaRecepcion,"")}',{TieneListado}
```

Parámetros inferidos (en orden): 1. `chkEmpty(ClienteID,Null)` (sin comillas: número o NULL) · 2. `AnoProceso` (sin comillas: número o NULL) · 3. `NroEntrega` (sin comillas: número o NULL) · 4. `chkEmpty(FechaEntrega,"")` (texto) · 5. `chkEmpty(FechaRecepcion,"")` (texto) · 6. `TieneListado` (sin comillas: número o NULL)

### sp_ListaAjuste

- **SP:** `sp_ListaAjuste`
- **Línea:** 3733 · **Llamada:** concatenado · **Argumentos VBScript:** `Ano`, `Mes`, `Producto`, `ClienteID`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `lstAjusteCaja.asp`

Texto que arma el ASP:

```
sp_ListaAjuste {Ano},{Mes},'{Producto}',{ClienteID}
```

Parámetros inferidos (en orden): 1. `Ano` (sin comillas: número o NULL) · 2. `Mes` (sin comillas: número o NULL) · 3. `Producto` (texto) · 4. `ClienteID` (sin comillas: número o NULL)

### sp_Meses

- **SP:** `sp_Meses`
- **Línea:** 3752 · **Llamada:** sin parámetros · **Argumentos VBScript:** —
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `lstAjusteCaja.asp`, `lstFlujoCaja.asp`, `lstFlujoCajaExcel.asp`

### spListaCostosAdicionales

- **SP:** `spListaCostosAdicionales`
- **Línea:** 3774 · **Llamada:** concatenado · **Argumentos VBScript:** `Ano`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `lstAjusteCaja.asp`, `lstFlujoCaja.asp`, `lstFlujoCajaExcel.asp`

Texto que arma el ASP:

```
spListaCostosAdicionales {Ano}
```

Parámetros inferidos (en orden): 1. `Ano` (sin comillas: número o NULL)

### spInsertCostoMensual

- **SP:** `spInsertCostoMensual`
- **Línea:** 3793 · **Llamada:** parametrizado · **Argumentos VBScript:** `CostoAdcionalID`, `Mes`, `Ano`, `Monto`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `lstAjusteCaja.asp`, `lstFlujoCaja.asp`, `lstFlujoCajaExcel.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| CostoAdicionalID | adInteger | IN | 0 | `sql.Int` |
| Mes | adVarChar | IN | 2 | `sql.VarChar(2)` |
| Ano | adVarChar | IN | 4 | `sql.VarChar(4)` |
| Monto | adDouble | IN | 0 | `sql.Float` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spGetCorrelativo

- **SP:** `spGetCorrelativo`
- **Línea:** 3827 · **Llamada:** parametrizado · **Argumentos VBScript:** `ClienteID`, `TipoSolicitudID`, `Ano`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `CertificadoLeasing.asp`, `CertificadoLeasingCopec.asp`, `CertificadoTAG.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| ClienteID | adInteger | IN | 0 | `sql.Int` |
| TipoSolicitudID | adVarChar | IN | 1 | `sql.VarChar(1)` |
| Ano | adInteger | IN | 0 | `sql.Int` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spGetLabelExcel

- **SP:** `spGetLabelExcel`
- **Línea:** 3850 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteID`, `TipoSolicitudID`, `CorrelativoID`, `AnoCorrelativo`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `EtiquetasExcel.asp`, `EtiquetasExcel2.asp`

Texto que arma el ASP:

```
spGetLabelExcel {ClienteID},'{TipoSolicitudID}',{chkEmpty(CorrelativoID,-1)},{AnoCorrelativo}
```

Parámetros inferidos (en orden): 1. `ClienteID` (sin comillas: número o NULL) · 2. `TipoSolicitudID` (texto) · 3. `chkEmpty(CorrelativoID,-1)` (sin comillas: número o NULL) · 4. `AnoCorrelativo` (sin comillas: número o NULL)

### spDeleteRecords

- **SP:** `spDeleteRecords`
- **Línea:** 3871 · **Llamada:** parametrizado · **Argumentos VBScript:** `MaestroID`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `CertificadosMasivos - copia.asp`, `CertificadosMasivos.asp`, `lstProductos.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| MaestroID | adVarChar | IN | 8000 | `sql.VarChar(8000)` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spListaConsultasCliente

- **SP:** `spListaConsultasCliente`
- **Línea:** 3890 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteID`, `FechaInicio`, `FechaFin`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `lstReporteConsultasLimbo.asp`

Texto que arma el ASP:

```
spListaConsultasCliente {ClienteID},'{FechaInicio}','{FechaFin}'
```

Parámetros inferidos (en orden): 1. `ClienteID` (sin comillas: número o NULL) · 2. `FechaInicio` (texto) · 3. `FechaFin` (texto)

### spTraeDatosMTEspecifica

- **SP:** `spTraeDatosMTEspecifica`
- **Línea:** 3911 · **Llamada:** concatenado · **Argumentos VBScript:** `MaestroID`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `frmMeraTenencia.asp`

Texto que arma el ASP:

```
spTraeDatosMTEspecifica {MaestroID}
```

Parámetros inferidos (en orden): 1. `MaestroID` (sin comillas: número o NULL)

### spGetListadoEntregaWord

- **SP:** `spGetListadoEntregaWord`
- **Línea:** 3933 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteId`, `NroEntrega`, `Ano`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `vwLEntregaWord.asp`

Texto que arma el ASP:

```
spGetListadoEntregaWord {ClienteId},{NroEntrega},{Ano}
```

Parámetros inferidos (en orden): 1. `ClienteId` (sin comillas: número o NULL) · 2. `NroEntrega` (sin comillas: número o NULL) · 3. `Ano` (sin comillas: número o NULL)

### spGetListadoEntregaTRWord

- **SP:** `spGetListadoEntregaTRWord`
- **Línea:** 3952 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteId`, `NroEntrega`, `Ano`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `vwLEntregaAWord.asp`, `vwLEntregaTR.asp`, `vwLEntregaTRWord.asp`

Texto que arma el ASP:

```
spGetListadoEntregaTRWord {ClienteId},{NroEntrega},{Ano}
```

Parámetros inferidos (en orden): 1. `ClienteId` (sin comillas: número o NULL) · 2. `NroEntrega` (sin comillas: número o NULL) · 3. `Ano` (sin comillas: número o NULL)

### spGetListadoEntregaRIWord

- **SP:** `spGetListadoEntregaRIWord`
- **Línea:** 3971 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteId`, `NroEntrega`, `Ano`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `vwListadoEntregaRIWord.asp`

Texto que arma el ASP:

```
spGetListadoEntregaRIWord {ClienteId},{NroEntrega},{Ano}
```

Parámetros inferidos (en orden): 1. `ClienteId` (sin comillas: número o NULL) · 2. `NroEntrega` (sin comillas: número o NULL) · 3. `Ano` (sin comillas: número o NULL)

### spGetListadoValijaWord

- **SP:** `spGetListadoValijaWord`
- **Línea:** 3991 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteId`, `NroEntrega`, `Ano`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `vwLEntregaValijaWord.asp`

Texto que arma el ASP:

```
spGetListadoValijaWord {ClienteId},{NroEntrega},{Ano}
```

Parámetros inferidos (en orden): 1. `ClienteId` (sin comillas: número o NULL) · 2. `NroEntrega` (sin comillas: número o NULL) · 3. `Ano` (sin comillas: número o NULL)

### spListaModelosPorMarca

- **SP:** `spListaModelosPorMarca`
- **Línea:** 4010 · **Llamada:** concatenado · **Argumentos VBScript:** `MarcaID`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `ajaxTraeModelos.asp`

Texto que arma el ASP:

```
spListaModelosPorMarca {MarcaID}
```

Parámetros inferidos (en orden): 1. `MarcaID` (sin comillas: número o NULL)

### spValoresServicio

- **SP:** `spValoresServicio`
- **Línea:** 4031 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteID`, `Mes`, `AnoProceso`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `lstFlujoCaja.asp`, `lstFlujoCajaExcel.asp`

Texto que arma el ASP:

```
spValoresServicio {ClienteID},{Mes},{AnoProceso}
```

Parámetros inferidos (en orden): 1. `ClienteID` (sin comillas: número o NULL) · 2. `Mes` (sin comillas: número o NULL) · 3. `AnoProceso` (sin comillas: número o NULL)

### spValoresReembolso

- **SP:** `spValoresReembolso`
- **Línea:** 4052 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteID`, `Mes`, `AnoProceso`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `lstFlujoCaja.asp`, `lstFlujoCajaExcel.asp`

Texto que arma el ASP:

```
spValoresReembolso {ClienteID},{Mes},{AnoProceso}
```

Parámetros inferidos (en orden): 1. `ClienteID` (sin comillas: número o NULL) · 2. `Mes` (sin comillas: número o NULL) · 3. `AnoProceso` (sin comillas: número o NULL)

### spValoresProducto

- **SP:** `spValoresProducto`
- **Línea:** 4073 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteID`, `Mes`, `AnoProceso`, `TipoSolicitudIUD`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `lstFlujoCaja.asp`, `lstFlujoCajaExcel.asp`

Texto que arma el ASP:

```
spValoresProducto {ClienteID},{Mes},{AnoProceso},'{TipoSolicitudIUD}'
```

Parámetros inferidos (en orden): 1. `ClienteID` (sin comillas: número o NULL) · 2. `Mes` (sin comillas: número o NULL) · 3. `AnoProceso` (sin comillas: número o NULL) · 4. `TipoSolicitudIUD` (texto)

### spListaArchivosDVD

- **SP:** `spListaArchivosDVD`
- **Línea:** 4094 · **Llamada:** concatenado · **Argumentos VBScript:** `TipoSolicitudID`, `ClienteID`, `Mes`, `anoProceso`, `CorrelativoInicio`, `CorrelativoFin`, `NroOperacion`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `lstGeneraDVD.asp`

Texto que arma el ASP:

```
spListaArchivosDVD '{TipoSolicitudID}',{ClienteID},{Mes},{anoProceso}, {chkEmpty(CorrelativoInicio,-1)},{chkEmpty(CorrelativoFin,-1)},{chkEmpty(NroOperacion,-1)}
```

Parámetros inferidos (en orden): 1. `TipoSolicitudID` (texto) · 2. `ClienteID` (sin comillas: número o NULL) · 3. `Mes` (sin comillas: número o NULL) · 4. `anoProceso` (sin comillas: número o NULL) · 5. `chkEmpty(CorrelativoInicio,-1)` (sin comillas: número o NULL) · 6. `chkEmpty(CorrelativoFin,-1)` (sin comillas: número o NULL) · 7. `chkEmpty(NroOperacion,-1)` (sin comillas: número o NULL)

### spTraeDatosVehiculo

- **SP:** `spTraeDatosVehiculo`
- **Línea:** 4116 · **Llamada:** concatenado · **Argumentos VBScript:** `PPU`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `frmAlzamiento.asp`, `printAlzamiento.asp`, `printAlzamientoTransferencia.asp`

Texto que arma el ASP:

```
spTraeDatosVehiculo {PPU}
```

Parámetros inferidos (en orden): 1. `PPU` (sin comillas: número o NULL)

### spListaClientesFlujo

- **SP:** `spListaClientesFlujo`
- **Línea:** 4135 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteID`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `lstFlujoCaja.asp`, `lstFlujoCajaExcel.asp`

Texto que arma el ASP:

```
spListaClientesFlujo {ClienteID}
```

Parámetros inferidos (en orden): 1. `ClienteID` (sin comillas: número o NULL)

### spValorTramita

- **SP:** `spValorTramita`
- **Línea:** 4156 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteID`, `Mes`, `Ano`, `ProductoID`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** **ninguna página**

Texto que arma el ASP:

```
spValorTramita {ClienteID},{Mes},{Ano},'{ProductoID}'
```

Parámetros inferidos (en orden): 1. `ClienteID` (sin comillas: número o NULL) · 2. `Mes` (sin comillas: número o NULL) · 3. `Ano` (sin comillas: número o NULL) · 4. `ProductoID` (texto)

### spInsertValorUF

- **SP:** `spInsertValorUF`
- **Línea:** 4177 · **Llamada:** parametrizado · **Argumentos VBScript:** `Mes`, `Ano`, `Valor`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `lstFlujoCaja.asp`, `lstFlujoCajaExcel.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| Mes | adInteger | IN | 0 | `sql.Int` |
| Ano | adInteger | IN | 0 | `sql.Int` |
| Valor | adDouble | IN | 0 | `sql.Float` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spSelectValorUF

- **SP:** `spSelectValorUF`
- **Línea:** 4200 · **Llamada:** parametrizado · **Argumentos VBScript:** `Mes`, `Ano`
- **Devuelve:** OUTPUT: Valor
- **Usada por:** `lstFlujoCaja.asp`, `lstFlujoCajaExcel.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| Mes | adInteger | IN | 0 | `sql.Int` |
| Ano | adInteger | IN | 0 | `sql.Int` |
| Valor | adDouble | OUT | 0 | `sql.Float` |

### spDeleteMeraTenencia

- **SP:** `spDeleteTransferencia`
- **Línea:** 4222 · **Llamada:** parametrizado · **Argumentos VBScript:** `ClienteID`, `MaestroID`
- **Devuelve:** OUTPUT: Status
- **Llama a otras funciones de `odbc.asp`:** `spDeleteTransferencia`
- **Usada por:** `frmMeraTenencia.asp`
- **Revisar:** La función se llama "MeraTenencia" pero ejecuta `spDeleteTransferencia`. ¿Error o SP compartido? Confirmar.

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| ClienteID | adInteger | IN | 0 | `sql.Int` |
| MaestroID | adInteger | IN | 0 | `sql.Int` |
| Status | adVarChar | OUT | 6 | `sql.VarChar(6)` |

### spListaHorariosUsuarios

- **SP:** `spListaHorariosUsuarios`
- **Línea:** 4245 · **Llamada:** sin parámetros · **Argumentos VBScript:** —
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `HorariosUsuarios.asp`

### spUpdateHorarios

- **SP:** `spUpdateHorarios`
- **Línea:** 4267 · **Llamada:** parametrizado · **Argumentos VBScript:** `UsuarioID`, `HoraInicio`, `HoraFin`, `Dias`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `HorariosUsuarios.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| UsuarioID | adInteger | IN | 0 | `sql.Int` |
| HoraInicio | adVarchar | IN | 10 | `sql.VarChar(10)` |
| HoraFin | adVarchar | IN | 10 | `sql.VarChar(10)` |
| Dias | adVarchar | IN | 7 | `sql.VarChar(7)` |
| Status | adVarChar | OUT | 6 | `sql.VarChar(6)` |

### spValidaHorario

- **SP:** `spValidaHorario`
- **Línea:** 4294 · **Llamada:** concatenado · **Argumentos VBScript:** `UsuarioID`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `common/validalogin.asp`

Texto que arma el ASP:

```
spValidaHorario {UsuarioID}
```

Parámetros inferidos (en orden): 1. `UsuarioID` (sin comillas: número o NULL)

### spInsertUserTrace

- **SP:** `spInsertUserTrace`
- **Línea:** 4316 · **Llamada:** concatenado · **Argumentos VBScript:** `UsuarioID`, `HostName`
- **Devuelve:** sin resultado (solo ejecuta)
- **Usada por:** `login.asp`

Texto que arma el ASP:

```
spInsertUserTrace {UsuarioID},'{HostName}'
```

Parámetros inferidos (en orden): 1. `UsuarioID` (sin comillas: número o NULL) · 2. `HostName` (texto)

### spDigitacion

- **SP:** `spDigitacion`
- **Línea:** 4331 · **Llamada:** parametrizado · **Argumentos VBScript:** `DigitacionID`, `UsuarioID`, `Formulario`, `HostName`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `Carga.asp`, `frmAlzamiento.asp`, `frmMeraTenencia.asp`, `frmPrimeraInscripcion.asp`, `frmReingreso.asp`, `frmReingresoMeraTenencia.asp`, `frmTransferencia.asp`, `frmTransferenciaBanco.asp`, `lstArchivoEnviar.asp`, `lstAvaluoFiscal.asp`, `lstControlPagos.asp`, `lstFlujoCaja.asp`, `lstFlujoCajaExcel.asp`, `lstGeneraDVD.asp`, `lstHistoricoCarga.asp`, `lstPDFEntrega.asp`, `lstProductos.asp`, `lstReporteDigitacion.asp`, `lstReporteEntrega.asp`, `lstReporteEntregaValija.asp`, `lstReporteGestion.asp`, `lstReporteValija.asp`, `lstReporteValijaPrint.asp`, `marcaHorario.asp`, `pagEntregaP.asp`, `vwListadoEntrega.asp`, `vwListadoEntregaRI.asp`, `vwListadoEntregaTR.asp`, `vwListadoEntregaTRBco.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| DigitacionID | adInteger | IN | 0 | `sql.Int` |
| UsuarioID | adInteger | IN | 0 | `sql.Int` |
| Formulario | adVarchar | IN | 50 | `sql.VarChar(50)` |
| HostName | adVarchar | IN | 50 | `sql.VarChar(50)` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spListaDiasDigitacion

- **SP:** `spListaDiasDigitacion`
- **Línea:** 4356 · **Llamada:** concatenado · **Argumentos VBScript:** `FechaInicio`, `FechaFin`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `lstReporteDigitacion.asp`

Texto que arma el ASP:

```
spListaDiasDigitacion '{FechaInicio}','{FechaFin}'
```

Parámetros inferidos (en orden): 1. `FechaInicio` (texto) · 2. `FechaFin` (texto)

### sp_selectObservacionesCorreo

- **SP:** `sp_selectObservacionesCorreo`
- **Línea:** 4381 · **Llamada:** sin parámetros · **Argumentos VBScript:** —
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `frmDocumento.asp`, `frmPrimeraInscripcion.asp`, `frmTransferencia.asp`, `frmTransferenciaBanco.asp`

### spSelDespachosImpresion

- **SP:** `spSelDespachosImpresion`
- **Línea:** 4402 · **Llamada:** concatenado · **Argumentos VBScript:** `MaestroID`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `printDespachoCorreo.asp`

Texto que arma el ASP:

```
spSelDespachosImpresion {chkEmpty(MaestroID,-1)}
```

Parámetros inferidos (en orden): 1. `chkEmpty(MaestroID,-1)` (sin comillas: número o NULL)

### spListaDocumentosObservacion

- **SP:** `spListaDocumentosObservacion`
- **Línea:** 4424 · **Llamada:** concatenado · **Argumentos VBScript:** `ObservacionID`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** **ninguna página**

Texto que arma el ASP:

```
spListaDocumentosObservacion {ObservacionID}
```

Parámetros inferidos (en orden): 1. `ObservacionID` (sin comillas: número o NULL)

### spLimpiaDespachoCorreo

- **SP:** `spLimpiaDespachoCorreo`
- **Línea:** 4448 · **Llamada:** parametrizado · **Argumentos VBScript:** `MaestroID`
- **Devuelve:** sin resultado (solo ejecuta)
- **Usada por:** `printDespachoCorreo.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| MaestroID | adInteger | IN | 0 | `sql.Int` |

### spListaImpresionDespachoCorreo

- **SP:** `spListaImpresionDespachoCorreo`
- **Línea:** 4465 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteID`, `TipoSolicitudID`, `AnoProceso`, `PPU`, `Inicio`, `Cantidad`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `pagPrintDespachoCorreo.asp`

Texto que arma el ASP:

```
spListaImpresionDespachoCorreo {ClienteID},'{TipoSolicitudID}',{AnoProceso},'{PPU}',{Inicio},{Cantidad}
```

Parámetros inferidos (en orden): 1. `ClienteID` (sin comillas: número o NULL) · 2. `TipoSolicitudID` (texto) · 3. `AnoProceso` (sin comillas: número o NULL) · 4. `PPU` (texto) · 5. `Inicio` (sin comillas: número o NULL) · 6. `Cantidad` (sin comillas: número o NULL)

### spExisteAlzamiento

- **SP:** `spExisteAlzamiento`
- **Línea:** 4491 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteID`, `PPU`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `frmTransferencia.asp`, `frmTransferenciaBanco.asp`

Texto que arma el ASP:

```
spExisteAlzamiento {ClienteID},'{PPU}'
```

Parámetros inferidos (en orden): 1. `ClienteID` (sin comillas: número o NULL) · 2. `PPU` (texto)

### spInsertDespachoCorreo

- **SP:** `spInsertDespachoCorreo`
- **Línea:** 4514 · **Llamada:** parametrizado · **Argumentos VBScript:** `RutCliente`, `NombreRazonSocialCliente`, `NOperacion`, `Direccion`, `Comuna`, `Ciudad`, `Contacto`, `TelefonoContacto`, `EmailContacto`, `TienePPU`, `TieneDelivery`, `Replegal1`, `Replegal2`, `Replegal3`, `Replegal4`, `Replegal5`, `Replegal6`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `cargaDespachoCorreo.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| RutCliente | adVarchar | IN | 15 | `sql.VarChar(15)` |
| NombreRazonSocialCliente | adVarchar | IN | 255 | `sql.VarChar(255)` |
| NOperacion | adVarchar | IN | 15 | `sql.VarChar(15)` |
| Direccion | adVarchar | IN | 255 | `sql.VarChar(255)` |
| Comuna | adVarchar | IN | 128 | `sql.VarChar(128)` |
| Ciudad | adVarchar | IN | 128 | `sql.VarChar(128)` |
| Contacto | adVarchar | IN | 255 | `sql.VarChar(255)` |
| TelefonoContacto | adVarchar | IN | 30 | `sql.VarChar(30)` |
| EmailContacto | adVarchar | IN | 255 | `sql.VarChar(255)` |
| TienePPU | adBoolean | IN | 0 | `sql.Bit` |
| TieneDelivery | adBoolean | IN | 0 | `sql.Bit` |
| Replegal1 | adVarchar | IN | 255 | `sql.VarChar(255)` |
| Replegal2 | adVarchar | IN | 255 | `sql.VarChar(255)` |
| Replegal3 | adVarchar | IN | 255 | `sql.VarChar(255)` |
| Replegal4 | adVarchar | IN | 255 | `sql.VarChar(255)` |
| Replegal5 | adVarchar | IN | 255 | `sql.VarChar(255)` |
| Replegal6 | adVarchar | IN | 255 | `sql.VarChar(255)` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spDatosCargaDespacho

- **SP:** `spDatosCargaDespacho`
- **Línea:** 4574 · **Llamada:** concatenado · **Argumentos VBScript:** `NroOperacion`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `frmDocumento.asp`, `frmPrimeraInscripcion.asp`, `frmTransferencia.asp`, `frmTransferenciaBanco.asp`

Texto que arma el ASP:

```
spDatosCargaDespacho '{NroOperacion}'
```

Parámetros inferidos (en orden): 1. `NroOperacion` (texto)

### spSelectTotalDocumento

- **SP:** `spSelectTotalDocumento`
- **Línea:** 4595 · **Llamada:** parametrizado · **Argumentos VBScript:** `ClienteID`, `NroOperacion`, `Rut`, `Estado`, `FechaInicio`, `FechaFin`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `vwDocumentos.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| ClienteID | adInteger | IN | 0 | `sql.Int` |
| NroOperacion | adVarchar | IN | 15 | `sql.VarChar(15)` |
| Rut | adVarchar | IN | 15 | `sql.VarChar(15)` |
| Estado | adVarchar | IN | 15 | `sql.VarChar(15)` |
| FechaRecepcionInicio | adVarchar | IN | 15 | `sql.VarChar(15)` |
| FechaRecepcionFin | adVarchar | IN | 15 | `sql.VarChar(15)` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spSelectDocumentos

- **SP:** `spSelectDocumentos`
- **Línea:** 4628 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteID`, `NroOperacion`, `Rut`, `Estado`, `FechaInicio`, `FechaFin`, `Inicio`, `Registros`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `vwDocumentos.asp`, `vwDocumentosExcel.asp`

Texto que arma el ASP:

```
spSelectDocumentos {ClienteID}, '{NroOperacion}','{Rut}',{Estado},'{FechaInicio}','{FechaFin}',{Inicio},{Registros}
```

Parámetros inferidos (en orden): 1. `ClienteID` (sin comillas: número o NULL) · 2. `NroOperacion` (texto) · 3. `Rut` (texto) · 4. `Estado` (sin comillas: número o NULL) · 5. `FechaInicio` (texto) · 6. `FechaFin` (texto) · 7. `Inicio` (sin comillas: número o NULL) · 8. `Registros` (sin comillas: número o NULL)

### spInsertDocumento

- **SP:** `spInsertDocumento`
- **Línea:** 4649 · **Llamada:** parametrizado · **Argumentos VBScript:** `ClienteID`, `MaestroDocumentoID`, `NroOperacion`, `FechaRecepcionBanco`, `RutCliente`, `RazonSocialCliente`, `DomicilioCliente`, `NumDomicilioCliente`, `ComplementoCliente`, `ComunaCliente`, `CiudadCliente`, `Contacto`, `TelefonoContacto`, `EMailContacto`, `ImprimirParaDespacho`, `EstadoEntrega`, `ObservacionCorreo`, `chkChileExpress`, `chkContratoLeasing`, `chkCuponera`, `chkEscrituras`, `chkModificacion`, `txtClaveCorreo`, `txtFechaEntregaChilexpress`, `Origen`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `frmDocumento.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| ClienteID | adInteger | IN | 0 | `sql.Int` |
| MaestroDocumentoID | adInteger | IN | 0 | `sql.Int` |
| NroOperacion | adVarchar | IN | 15 | `sql.VarChar(15)` |
| FechaRecepcionBanco | adVarchar | IN | 10 | `sql.VarChar(10)` |
| RutCliente | adVarchar | IN | 13 | `sql.VarChar(13)` |
| RazonSocialCliente | adVarchar | IN | 255 | `sql.VarChar(255)` |
| DomicilioCliente | adVarchar | IN | 255 | `sql.VarChar(255)` |
| NumDomicilioCliente | adVarchar | IN | 50 | `sql.VarChar(50)` |
| ComplementoCliente | adVarchar | IN | 50 | `sql.VarChar(50)` |
| ComunaCliente | adVarchar | IN | 60 | `sql.VarChar(60)` |
| CiudadCliente | adVarchar | IN | 60 | `sql.VarChar(60)` |
| Contacto | adVarchar | IN | 128 | `sql.VarChar(128)` |
| TelefonoContacto | adVarchar | IN | 60 | `sql.VarChar(60)` |
| EMailContacto | adVarchar | IN | 128 | `sql.VarChar(128)` |
| ImprimirParaDespacho | adBoolean | IN | 0 | `sql.Bit` |
| EstadoEntrega | adBoolean | IN | 0 | `sql.Bit` |
| ObservacionCorreo | adVarchar | IN | 128 | `sql.VarChar(128)` |
| ChileExpress | adBoolean | IN | 0 | `sql.Bit` |
| ContratoLeasing | adBoolean | IN | 0 | `sql.Bit` |
| Cuponera | adBoolean | IN | 0 | `sql.Bit` |
| Escrituras | adBoolean | IN | 0 | `sql.Bit` |
| Modificacion | adBoolean | IN | 0 | `sql.Bit` |
| ClaveCorreo | adVarchar | IN | 50 | `sql.VarChar(50)` |
| FechaEntregaChilexpress | adVarchar | IN | 10 | `sql.VarChar(10)` |
| Origen | adVarchar | IN | 50 | `sql.VarChar(50)` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spDatosMaestroDocumento

- **SP:** `spDatosMaestroDocumento`
- **Línea:** 4733 · **Llamada:** concatenado · **Argumentos VBScript:** `MaestroDocumentoID`, `NroOperacion`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `frmDocumento.asp`

Texto que arma el ASP:

```
spDatosMaestroDocumento {MaestroDocumentoID}, '{NroOperacion}'
```

Parámetros inferidos (en orden): 1. `MaestroDocumentoID` (sin comillas: número o NULL) · 2. `NroOperacion` (texto)

### spDeleteMaestroDocumento

- **SP:** `spDeleteMaestroDocumento`
- **Línea:** 4756 · **Llamada:** concatenado · **Argumentos VBScript:** `MaestroDocumentoID`
- **Devuelve:** sin resultado (solo ejecuta)
- **Usada por:** `frmDocumento.asp`

Texto que arma el ASP:

```
spDeleteMaestroDocumento {MaestroDocumentoID}
```

Parámetros inferidos (en orden): 1. `MaestroDocumentoID` (sin comillas: número o NULL)

### spLimpiaDespachoCorreoDocumento

- **SP:** `spLimpiaDespachoCorreoDocumento`
- **Línea:** 4775 · **Llamada:** parametrizado · **Argumentos VBScript:** `MaestroDocumentoID`
- **Devuelve:** sin resultado (solo ejecuta)
- **Usada por:** `printDespachoCorreo.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| MaestroDocumentoID | adInteger | IN | 0 | `sql.Int` |

### spTraeDireccionPorRut

- **SP:** `spTraeDireccionPorRut`
- **Línea:** 4793 · **Llamada:** concatenado · **Argumentos VBScript:** `Rut`, `txtNroOperacion`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `lstBuscaDireccion.asp`

Texto que arma el ASP:

```
spTraeDireccionPorRut '{Rut}', '{txtNroOperacion}'
```

Parámetros inferidos (en orden): 1. `Rut` (texto) · 2. `txtNroOperacion` (texto)

### spListadoDespachoCorreo

- **SP:** `spListadoDespachoCorreo`
- **Línea:** 4820 · **Llamada:** concatenado · **Argumentos VBScript:** `ClienteID`, `cmbProducto`, `txtPPU`, `txtNroOperacion`, `txtFechaDigitacion`, `txtFechaIngresoRNVM`, `txtFechaRecepcionBanco`, `cmbEstado`, `txtNroSolicitud`, `txtCorrelativo`, `IndicarAlerta`, `Origen`, `FechaCargaBanco`, `txtLstFechaDigitacionFin`, `txtLstFechaIngresoRNVMFin`, `txtLstFechaRecepcionBancoFin`, `txtLstFechaCargaBancoFin`, `txtLstCorrelativoEntregaFin`, `txtAnoCorrelativoInicio`, `txtAnoCorrelativoFin`, `cmbAnoProceso`, `txtLstRut`, `cmbCorrelativoCarga`, `chkTAG`, `chkSolicitaDespacho`, `Inicio`, `cantidad`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `lstProductos.asp`, `lstProductosExcel.asp`

Texto que arma el ASP:

```
spListadoDespachoCorreo {ClienteID},'{cmbProducto}','{txtPPU}','{txtNroOperacion}','{txtFechaDigitacion}','{txtFechaIngresoRNVM}','{txtFechaRecepcionBanco}',{cmbEstado},{txtNroSolicitud},{chkEmpty(txtCorrelativo,0)},{chkEmpty(IndicarAlerta,0)},'{Origen}','{FechaCargaBanco}','{txtLstFechaDigitacionFin}','{txtLstFechaIngresoRNVMFin}','{txtLstFechaRecepcionBancoFin}','{txtLstFechaCargaBancoFin}',{chkEmpty(txtLstCorrelativoEntregaFin,0)},{chkEmpty(txtAnoCorrelativoInicio,-1)},{chkEmpty(txtAnoCorrelativoFin,-1)},{cmbAnoProceso},'{txtLstRut}',{cmbCorrelativoCarga},{chkEmpty(chkTAG,"0")},{chkEmpty(chkSolicitaDespacho ,"0")},{Inicio},{Cantidad}
```

Parámetros inferidos (en orden): 1. `ClienteID` (sin comillas: número o NULL) · 2. `cmbProducto` (texto) · 3. `txtPPU` (texto) · 4. `txtNroOperacion` (texto) · 5. `txtFechaDigitacion` (texto) · 6. `txtFechaIngresoRNVM` (texto) · 7. `txtFechaRecepcionBanco` (texto) · 8. `cmbEstado` (sin comillas: número o NULL) · 9. `txtNroSolicitud` (sin comillas: número o NULL) · 10. `chkEmpty(txtCorrelativo,0)` (sin comillas: número o NULL) · 11. `chkEmpty(IndicarAlerta,0)` (sin comillas: número o NULL) · 12. `Origen` (texto) · 13. `FechaCargaBanco` (texto) · 14. `txtLstFechaDigitacionFin` (texto) · 15. `txtLstFechaIngresoRNVMFin` (texto) · 16. `txtLstFechaRecepcionBancoFin` (texto) · 17. `txtLstFechaCargaBancoFin` (texto) · 18. `chkEmpty(txtLstCorrelativoEntregaFin,0)` (sin comillas: número o NULL) · 19. `chkEmpty(txtAnoCorrelativoInicio,-1)` (sin comillas: número o NULL) · 20. `chkEmpty(txtAnoCorrelativoFin,-1)` (sin comillas: número o NULL) · 21. `cmbAnoProceso` (sin comillas: número o NULL) · 22. `txtLstRut` (texto) · 23. `cmbCorrelativoCarga` (sin comillas: número o NULL) · 24. `chkEmpty(chkTAG,"0")` (sin comillas: número o NULL) · 25. `chkEmpty(chkSolicitaDespacho ,"0")` (sin comillas: número o NULL) · 26. `Inicio` (sin comillas: número o NULL) · 27. `Cantidad` (sin comillas: número o NULL)

### spInsertCargaDocumento

- **SP:** `spInsertCargaDocumento`
- **Línea:** 4857 · **Llamada:** parametrizado · **Argumentos VBScript:** `ClienteID`, `RutCliente`, `NroOperacion`, `FechaRecepcionBanco`, `Origen`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `CargaDocumentos.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| ClienteID | adInteger | IN | 0 | `sql.Int` |
| RutCliente | adVarchar | IN | 13 | `sql.VarChar(13)` |
| NroOperacion | adVarchar | IN | 15 | `sql.VarChar(15)` |
| FechaRecepcionBanco | adVarchar | IN | 10 | `sql.VarChar(10)` |
| Origen | adVarchar | IN | 50 | `sql.VarChar(50)` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spTraeUltimaDireccionCliente

- **SP:** `spTraeUltimaDireccionCliente`
- **Línea:** 4895 · **Llamada:** concatenado · **Argumentos VBScript:** `txtRut`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `ajaxTraeDireccion.asp`

Texto que arma el ASP:

```
spTraeUltimaDireccionCliente '{txtRut}'
```

Parámetros inferidos (en orden): 1. `txtRut` (texto)

### spListaDocumentosChileExpress

- **SP:** `spListaDocumentosChileExpress`
- **Línea:** 4922 · **Llamada:** sin parámetros · **Argumentos VBScript:** —
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `vwChileExpress.asp`

### spuDesmarcaExcelChileExpress

- **SP:** `spuDesmarcaExcelChileExpress`
- **Línea:** 4948 · **Llamada:** sin parámetros · **Argumentos VBScript:** —
- **Devuelve:** sin resultado (solo ejecuta)
- **Usada por:** `vwDocumentos.asp`

### spAsignaCodigoDespachoCorreo

- **SP:** `spAsignaCodigoDespachoCorreo`
- **Línea:** 4961 · **Llamada:** parametrizado · **Argumentos VBScript:** `Asignar`, `ClaveCorreo`
- **Devuelve:** sin resultado (solo ejecuta)
- **Usada por:** `vwDocumentos.asp`, `vwDocumentosExcel.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| MaestroDocumentoID | adVarchar | IN | 7000 | `sql.VarChar(7000)` |
| ClaveCorreo | adVarchar | IN | 50 | `sql.VarChar(50)` |

### spu_SEL_FacturaEmitida

- **SP:** `spu_SEL_FacturaEmitida`
- **Línea:** 4983 · **Llamada:** concatenado · **Argumentos VBScript:** `FacturasEmitidasID`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `frmCargaFacturas.asp`

Texto que arma el ASP:

```
spu_SEL_FacturaEmitida {FacturasEmitidasID}
```

Parámetros inferidos (en orden): 1. `FacturasEmitidasID` (sin comillas: número o NULL)

### spu_INS_FacturaEmitida

- **SP:** `spu_INS_FacturaEmitida`
- **Línea:** 5007 · **Llamada:** parametrizado · **Argumentos VBScript:** `FacturasEmitidasID`, `TipoSolicitudID`, `Mes`, `Ano`, `NroFactura`, `Correlativos`, `PDF`, `ClienteID`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `frmCargaFacturas.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| FacturasEmitidasID | adInteger | IN | 0 | `sql.Int` |
| TipoSolicitudID | adVarchar | IN | 1 | `sql.VarChar(1)` |
| Mes | adInteger | IN | 0 | `sql.Int` |
| Ano | adInteger | IN | 0 | `sql.Int` |
| NroFactura | adVarchar | IN | 20 | `sql.VarChar(20)` |
| Correlativos | adVarchar | IN | 128 | `sql.VarChar(128)` |
| PDF | adVarchar | IN | 255 | `sql.VarChar(255)` |
| ClienteID | adInteger | IN | 0 | `sql.Int` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spu_SEL_FacturasEmitidas

- **SP:** `spu_SEL_FacturasEmitidas`
- **Línea:** 5047 · **Llamada:** concatenado · **Argumentos VBScript:** `TipoSolicitudID`, `Mes`, `Ano`, `txtCorrelativo`, `txtNroFactura`, `ClienteID`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `lstCargaFacturas.asp`

Texto que arma el ASP:

```
spu_SEL_FacturasEmitidas '{TipoSolicitudID}',{Mes},{Ano},'{txtCorrelativo}','{txtNroFactura}',{ClienteID}
```

Parámetros inferidos (en orden): 1. `TipoSolicitudID` (texto) · 2. `Mes` (sin comillas: número o NULL) · 3. `Ano` (sin comillas: número o NULL) · 4. `txtCorrelativo` (texto) · 5. `txtNroFactura` (texto) · 6. `ClienteID` (sin comillas: número o NULL)

### spu_SEL_PropuestasServicios

- **SP:** `spu_SEL_PropuestasServicios`
- **Línea:** 5073 · **Llamada:** concatenado · **Argumentos VBScript:** `TipoSolicitudID`, `ClienteID`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `lstPropuestas.asp`

Texto que arma el ASP:

```
spu_SEL_PropuestasServicios '{TipoSolicitudID}',{ClienteID}
```

Parámetros inferidos (en orden): 1. `TipoSolicitudID` (texto) · 2. `ClienteID` (sin comillas: número o NULL)

### spu_SEL_Propuesta

- **SP:** `spu_SEL_Propuesta`
- **Línea:** 5098 · **Llamada:** concatenado · **Argumentos VBScript:** `PropuestaID`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `frmPropuestas.asp`

Texto que arma el ASP:

```
spu_SEL_Propuesta {PropuestaID}
```

Parámetros inferidos (en orden): 1. `PropuestaID` (sin comillas: número o NULL)

### spu_INS_Propuesta

- **SP:** `spu_INS_Propuesta`
- **Línea:** 5123 · **Llamada:** parametrizado · **Argumentos VBScript:** `PropuestaID`, `TipoSolicitudID`, `Descripcion`, `PDF`, `ClienteID`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `frmPropuestas.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| PropuestaID | adInteger | IN | 0 | `sql.Int` |
| TipoSolicitudID | adVarchar | IN | 1 | `sql.VarChar(1)` |
| Descripcion | adVarchar | IN | 128 | `sql.VarChar(128)` |
| PDF | adVarchar | IN | 255 | `sql.VarChar(255)` |
| ClienteID | adInteger | IN | 0 | `sql.Int` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spu_SEL_ContratosAnexos

- **SP:** `spu_SEL_ContratosAnexos`
- **Línea:** 5158 · **Llamada:** concatenado · **Argumentos VBScript:** `TipoSolicitudID`, `ClienteID`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `lstContratos.asp`

Texto que arma el ASP:

```
spu_SEL_ContratosAnexos '{TipoSolicitudID}',{CLienteID}
```

Parámetros inferidos (en orden): 1. `TipoSolicitudID` (texto) · 2. `CLienteID` (sin comillas: número o NULL)

### spu_SEL_ContratoAnexo

- **SP:** `spu_SEL_ContratoAnexo`
- **Línea:** 5186 · **Llamada:** concatenado · **Argumentos VBScript:** `ContratoAnexoID`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `frmContratos.asp`

Texto que arma el ASP:

```
spu_SEL_ContratoAnexo {ContratoAnexoID}
```

Parámetros inferidos (en orden): 1. `ContratoAnexoID` (sin comillas: número o NULL)

### spu_INS_ContratoAnexo

- **SP:** `spu_INS_ContratoAnexo`
- **Línea:** 5211 · **Llamada:** parametrizado · **Argumentos VBScript:** `ContratoAnexoID`, `TipoSolicitudID`, `Descripcion`, `PDF`, `ClienteID`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `frmContratos.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| ContratoAnexoID | adInteger | IN | 0 | `sql.Int` |
| TipoSolicitudID | adVarchar | IN | 1 | `sql.VarChar(1)` |
| Descripcion | adVarchar | IN | 128 | `sql.VarChar(128)` |
| PDF | adVarchar | IN | 255 | `sql.VarChar(255)` |
| ClienteID | adInteger | IN | 0 | `sql.Int` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spu_SEL_ControlesEntregas

- **SP:** `spu_SEL_ControlesEntregas`
- **Línea:** 5246 · **Llamada:** concatenado · **Argumentos VBScript:** `TipoSolicitudID`, `Mes`, `Ano`, `txtCorrelativo`, `txtCorrelativoFin`, `ClienteID`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `lstControlEntregas.asp`

Texto que arma el ASP:

```
spu_SEL_ControlesEntregas '{TipoSolicitudID}',{Mes},{Ano},{txtCorrelativo},{txtCorrelativoFin},{ClienteID}
```

Parámetros inferidos (en orden): 1. `TipoSolicitudID` (texto) · 2. `Mes` (sin comillas: número o NULL) · 3. `Ano` (sin comillas: número o NULL) · 4. `txtCorrelativo` (sin comillas: número o NULL) · 5. `txtCorrelativoFin` (sin comillas: número o NULL) · 6. `ClienteID` (sin comillas: número o NULL)

### spu_SEL_ControlEntrega

- **SP:** `spu_SEL_ControlEntrega`
- **Línea:** 5272 · **Llamada:** concatenado · **Argumentos VBScript:** `ControlEntregaID`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `frmControlEntregas.asp`

Texto que arma el ASP:

```
spu_SEL_ControlEntrega {ControlEntregaID}
```

Parámetros inferidos (en orden): 1. `ControlEntregaID` (sin comillas: número o NULL)

### spu_INS_ControlEntrega

- **SP:** `spu_INS_ControlEntrega`
- **Línea:** 5296 · **Llamada:** parametrizado · **Argumentos VBScript:** `ControlEntregaID`, `TipoSolicitudID`, `Mes`, `Ano`, `Correlativos`, `PDF`, `ClienteID`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `frmControlEntregas.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| ControlEntregaID | adInteger | IN | 0 | `sql.Int` |
| TipoSolicitudID | adVarchar | IN | 1 | `sql.VarChar(1)` |
| Mes | adInteger | IN | 0 | `sql.Int` |
| Ano | adInteger | IN | 0 | `sql.Int` |
| Correlativos | adVarchar | IN | 128 | `sql.VarChar(128)` |
| PDF | adVarchar | IN | 255 | `sql.VarChar(255)` |
| ClienteID | adInteger | IN | 0 | `sql.Int` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spu_SEL_Liquidaciones

- **SP:** `spu_SEL_Liquidaciones`
- **Línea:** 5336 · **Llamada:** concatenado · **Argumentos VBScript:** `TipoSolicitudID`, `Mes`, `Ano`, `Correlativo`, `ClienteID`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `lstLiquidaciones.asp`

Texto que arma el ASP:

```
spu_SEL_Liquidaciones '{TipoSolicitudID}',{Mes},{Ano},'{Correlativo}',{ClienteID}
```

Parámetros inferidos (en orden): 1. `TipoSolicitudID` (texto) · 2. `Mes` (sin comillas: número o NULL) · 3. `Ano` (sin comillas: número o NULL) · 4. `Correlativo` (texto) · 5. `ClienteID` (sin comillas: número o NULL)

### spu_SEL_Liquidacion

- **SP:** `spu_SEL_Liquidacion`
- **Línea:** 5362 · **Llamada:** concatenado · **Argumentos VBScript:** `LiquidacionID`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `frmLiquidaciones.asp`

Texto que arma el ASP:

```
spu_SEL_Liquidacion {LiquidacionID}
```

Parámetros inferidos (en orden): 1. `LiquidacionID` (sin comillas: número o NULL)

### spu_INS_Liquidacion

- **SP:** `spu_INS_Liquidacion`
- **Línea:** 5386 · **Llamada:** parametrizado · **Argumentos VBScript:** `LiquidacionID`, `TipoSolicitudID`, `Mes`, `Ano`, `PDF`, `Correlativos`, `ClienteID`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `frmLiquidaciones.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| LiquidacionID | adInteger | IN | 0 | `sql.Int` |
| TipoSolicitudID | adVarchar | IN | 1 | `sql.VarChar(1)` |
| Mes | adInteger | IN | 0 | `sql.Int` |
| Ano | adInteger | IN | 0 | `sql.Int` |
| PDF | adVarchar | IN | 255 | `sql.VarChar(255)` |
| Correlativos | adVarchar | IN | 128 | `sql.VarChar(128)` |
| ClienteID | adInteger | IN | 0 | `sql.Int` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spu_DEL_FacturaEmitida

- **SP:** `spu_DEL_FacturaEmitida`
- **Línea:** 5425 · **Llamada:** parametrizado · **Argumentos VBScript:** `FacturaEmitidaID`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `frmCargaFacturas.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| FacturaEmitidaID | adInteger | IN | 0 | `sql.Int` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spu_DEL_Propuesta

- **SP:** `spu_DEL_Propuesta`
- **Línea:** 5453 · **Llamada:** parametrizado · **Argumentos VBScript:** `PropuestaID`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `frmPropuestas.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| PropuestaID | adInteger | IN | 0 | `sql.Int` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spu_DEL_ContratoAnexo

- **SP:** `spu_DEL_ContratoAnexo`
- **Línea:** 5478 · **Llamada:** parametrizado · **Argumentos VBScript:** `PropuestaID`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `frmContratos.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| PropuestaID | adInteger | IN | 0 | `sql.Int` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spu_DEL_ControlEntrega

- **SP:** `spu_DEL_ControlEntrega`
- **Línea:** 5503 · **Llamada:** parametrizado · **Argumentos VBScript:** `ControlEntregaID`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `frmControlEntregas.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| ControlEntregaID | adInteger | IN | 0 | `sql.Int` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spu_DEL_Liquidacion

- **SP:** `spu_DEL_Liquidacion`
- **Línea:** 5528 · **Llamada:** parametrizado · **Argumentos VBScript:** `LiquidacionID`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `frmLiquidaciones.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| LiquidacionID | adInteger | IN | 0 | `sql.Int` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spu_SEL_Procedimientos

- **SP:** `spu_SEL_Procedimientos`
- **Línea:** 5557 · **Llamada:** concatenado · **Argumentos VBScript:** `TipoSolicitudID`, `ClienteID`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `home.asp`

Texto que arma el ASP:

```
spu_SEL_Procedimientos '{TipoSolicitudID}',1
```

Parámetros inferidos (en orden): 1. `TipoSolicitudID` (texto)

### spu_SEL_Procedimiento

- **SP:** `spu_SEL_Procedimiento`
- **Línea:** 5581 · **Llamada:** concatenado · **Argumentos VBScript:** `ProcedimientoID`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** **ninguna página**

Texto que arma el ASP:

```
spu_SEL_Procedimiento {ProcedimientoID}
```

Parámetros inferidos (en orden): 1. `ProcedimientoID` (sin comillas: número o NULL)

### spu_INS_Procedimiento

- **SP:** `spu_INS_Procedimiento`
- **Línea:** 5606 · **Llamada:** parametrizado · **Argumentos VBScript:** `ProcedimientoID`, `TipoSolicitudID`, `Descripcion`, `PDF`, `ClienteID`
- **Devuelve:** OUTPUT: Status
- **Usada por:** **ninguna página**

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| ProcedimientoID | adInteger | IN | 0 | `sql.Int` |
| TipoSolicitudID | adVarchar | IN | 1 | `sql.VarChar(1)` |
| Descripcion | adVarchar | IN | 128 | `sql.VarChar(128)` |
| PDF | adVarchar | IN | 255 | `sql.VarChar(255)` |
| ClienteID | adInteger | IN | 0 | `sql.Int` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spu_DEL_Procedimiento

- **SP:** `spu_DEL_Procedimiento`
- **Línea:** 5640 · **Llamada:** parametrizado · **Argumentos VBScript:** `ProcedimientoID`
- **Devuelve:** OUTPUT: Status
- **Usada por:** **ninguna página**

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| ProcedimientoID | adInteger | IN | 0 | `sql.Int` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spInsertTransferenciaBanco

- **SP:** `spInsertTransferenciaBanco`
- **Línea:** 5669 · **Llamada:** parametrizado · **Argumentos VBScript:** `ClienteID`, `MaestroID`, `PPU`, `NroOperacion`, `TipoSolicitudID`, `NroSolicitudRNVM`, `FechaIngresoRNVM`, `EstadoRNVMID`, `NroFactura`, `FechaRecepcionBanco`, `TieneInscripcionOriginal`, `EstaEntregado`, `LimitacionID`, `TipoVehiculoID`, `MarcaID`, `ModeloID`, `AnoFabricacion`, `NroMotor`, `NroChasis`, `TipoDocumentoID`, `NroDocumento`, `LugarDocumento`, `FechaDocumento`, `EmisorDocumento`, `RutEmisorDocumento`, `PrecioVenta`, `DerechoMunicipal`, `NotarioID`, `RutPropietarioActual`, `NombreRazonSocialPropietarioActual`, `RutAdquirente`, `NombreRazonSocialAdquirente`, `DireccionAdquirente`, `NumeroDireccionAdquirente`, `ComplementoDireccionAdquirente`, `ClaveCorreo`, `URLPdf`, `ComunaPActual`, `CiudadPActual`, `ComunaAdquirente`, `CiudadAdquirente`, `EntregaListado`, `Color`, `AvaluoFiscal`, `Material`, `AvisoCAV`, `DireccionPropietarioActual`, `NumeroDireccionPropietarioActual`, `ComplementoDireccionPropietarioActual`, `Observaciones`, `Correlativo`, `ReenviarLimbo`, `Oficina`, `ObservacionesLimbo`, `Folio`, `FechaSolicitud`, `optLimitaciones`, `optZonaFranca`, `optMeraTenencia`, `txtPropietarioActual`, `txtOrigen`, `optRechazoPrimera`, `cmbValorNotaria`, `cmbValorTramita`, `cmbValorTransferencia`, `cmbValorCAV`, `cmbValorAlzamientoTransferencia`, `cmbValorDespachoCorreo`, `PPUDV`, `CodigoCliente`, `ImpuestoTGR`, `OficinaSolicitudMT`, `NroSolicitudMT`, `FechaSolicitudMT`, `NroSerieVin`, `CodigoDespachoCorreoT`, `EstadoEntrega`, `ObservacionCorreoID`, `ImprimirParaDespachoCorreo`, `Contacto`, `TelefonoContacto`, `chkSolicitudTransferencia`, `chkSolicitudAlzamiento`, `chkFacturaTransferencia`, `chkCertificadoAnotacionesVigentes`, `chkPagoF23TGR`, `chkBoletaNotaria`, `chkCesionDerechos`, `txtEntOficinaSolicitudMT`, `txtEntNroSolicitudMT`, `txtEntFechaSolicitudMT`, `txtEMailContacto`, `SolicitaDespacho`, `txtRutCliente`, `txtRazonSocialCliente`, `txtVencimientoContrato`, `txtDomicilioCliente`, `txtNumDomicilioCliente`, `txtComplementoCliente`, `txtComunaCliente`, `txtCiudadCliente`, `txtContactoPM`, `txtTelefonoContactoPM`, `txtEmailContactoPM`, `chkFotocopiaRUTBanco`, `chkCertificadoCombustibles`, `chkCertificadoLeasing`, `chkDetalleValores`, `chkPadron`, `chkCompraVenta`, `chkOrdenJudicial`, `chkRut`, `chkEC`, `chkF88`, `txtValorF88`, `txtFechaPadron`, `cboAnoFiltro`, `optMultas`, `txtEjecutivo`, `txtSucursal`, `txtNroValija`, `chkEntregaValija`, `txtFechaEntregaValija`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `frmTransferencia.asp`, `frmTransferenciaBanco.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| ClienteID | adInteger | IN | 0 | `sql.Int` |
| MaestroID | adInteger | IN | 0 | `sql.Int` |
| PPU | advarchar | IN | 8 | `sql.VarChar(8)` |
| NroOperacion | adVarChar | IN | 15 | `sql.VarChar(15)` |
| TipoSolicitudID | advarchar | IN | 1 | `sql.VarChar(1)` |
| NroSolicitudRNVM | adInteger | IN | 0 | `sql.Int` |
| FechaIngresoRNVM | adVarChar | IN | 10 | `sql.VarChar(10)` |
| EstadoRNVMID | adInteger | IN | 0 | `sql.Int` |
| NroFactura | adDouble | IN | 0 | `sql.Float` |
| FechaRecepcionBanco | adVarChar | IN | 10 | `sql.VarChar(10)` |
| TieneInscripcionOriginal | adBoolean | IN | 0 | `sql.Bit` |
| EstaEntregado | adBoolean | IN | 0 | `sql.Bit` |
| LimitacionID | adVarChar | IN | 2 | `sql.VarChar(2)` |
| TipoVehiculoID | adInteger | IN | 0 | `sql.Int` |
| MarcaID | adInteger | IN | 0 | `sql.Int` |
| ModeloID | adInteger | IN | 0 | `sql.Int` |
| AnoFabricacion | adSmallInt | IN | 0 | `sql.SmallInt` |
| Color | adVarChar | IN | 50 | `sql.VarChar(50)` |
| NroMotor | adVarChar | IN | 255 | `sql.VarChar(255)` |
| NroChasis | adVarChar | IN | 255 | `sql.VarChar(255)` |
| TipoDocumentoID | adInteger | IN | 0 | `sql.Int` |
| NroDocumento | adDouble | IN | 0 | `sql.Float` |
| LugarDocumento | adVarChar | IN | 255 | `sql.VarChar(255)` |
| FechaDocumento | adVarChar | IN | 10 | `sql.VarChar(10)` |
| EmisorDocumento | adVarChar | IN | 255 | `sql.VarChar(255)` |
| RutEmisorDocumento | adVarChar | IN | 13 | `sql.VarChar(13)` |
| PrecioVenta | adDouble | IN | 0 | `sql.Float` |
| DerechoMunicipal | adDouble | IN | 0 | `sql.Float` |
| NotarioID | adInteger | IN | 0 | `sql.Int` |
| RutPropietarioActual | adVarChar | IN | 13 | `sql.VarChar(13)` |
| NombreRazonSocialPropietarioActual | adVarChar | IN | 500 | `sql.VarChar(500)` |
| RutAdquirente | adVarChar | IN | 13 | `sql.VarChar(13)` |
| NombreRazonSocialAdquirente | adVarChar | IN | 500 | `sql.VarChar(500)` |
| DireccionAdquirente | adVarChar | IN | 255 | `sql.VarChar(255)` |
| NumeroDireccionAdquirente | adVarChar | IN | 10 | `sql.VarChar(10)` |
| ComplementoDireccionAdquirente | adVarChar | IN | 128 | `sql.VarChar(128)` |
| ClaveCorreo | adVarChar | IN | 50 | `sql.VarChar(50)` |
| URLPdf | adVarChar | IN | 50 | `sql.VarChar(50)` |
| DireccionPActual | adVarChar | IN | 255 | `sql.VarChar(255)` |
| NumeroDireccionPActual | adVarChar | IN | 255 | `sql.VarChar(255)` |
| ComplementoDireccionPActual | adVarChar | IN | 128 | `sql.VarChar(128)` |
| ComunaPActual | adVarChar | IN | 255 | `sql.VarChar(255)` |
| CiudadPActual | adVarChar | IN | 255 | `sql.VarChar(255)` |
| ComunaAdquirente | adVarChar | IN | 255 | `sql.VarChar(255)` |
| CiudadAdquirente | adVarChar | IN | 255 | `sql.VarChar(255)` |
| EntregaListado | adBoolean | IN | 0 | `sql.Bit` |
| AvaluoFiscal | adInteger | IN | 0 | `sql.Int` |
| Material | adVarChar | IN | 128 | `sql.VarChar(128)` |
| AvisoCAV | adBoolean | IN | 0 | `sql.Bit` |
| Observaciones | adVarChar | IN | 1128 | `sql.VarChar(1128)` |
| Correlativo | adInteger | IN | 255 | `sql.Int` |
| ReenviarLimbo | adBoolean | IN | 255 | `sql.Bit` |
| Oficina | adVarChar | IN | 255 | `sql.VarChar(255)` |
| ObservacionesLimbo | adVarChar | IN | 50 | `sql.VarChar(50)` |
| Folio | adDouble | IN | 0 | `sql.Float` |
| FechaSolicitud | adVarChar | IN | 10 | `sql.VarChar(10)` |
| Limitaciones | adInteger | IN | 0 | `sql.Int` |
| ZonaFranca | adInteger | IN | 0 | `sql.Int` |
| MeraTenencia | adInteger | IN | 0 | `sql.Int` |
| PropietarioActual | adVarChar | IN | 50 | `sql.VarChar(50)` |
| Origen | adVarChar | IN | 50 | `sql.VarChar(50)` |
| RechazoPrimera | adInteger | IN | 0 | `sql.Int` |
| ValorNotaria | adDouble | IN | 0 | `sql.Float` |
| ValorTramita | adDouble | IN | 0 | `sql.Float` |
| ValorTransferencia | adDouble | IN | 0 | `sql.Float` |
| ValorCAV | adDouble | IN | 0 | `sql.Float` |
| ValorAlzamientoTransferencia | adDouble | IN | 0 | `sql.Float` |
| ValorDespachoCorreo | adDouble | IN | 0 | `sql.Float` |
| PPUDV | adVarChar | IN | 1 | `sql.VarChar(1)` |
| CodigoCliente | adVarChar | IN | 20 | `sql.VarChar(20)` |
| ImpuestoTGR | adDouble | IN | 0 | `sql.Float` |
| OficinaSolicitudMT | adVarChar | IN | 50 | `sql.VarChar(50)` |
| NroSolicitudMT | adInteger | IN | 0 | `sql.Int` |
| FechaSolicitudMT | adVarChar | IN | 10 | `sql.VarChar(10)` |
| NroSerieVin | adVarChar | IN | 50 | `sql.VarChar(50)` |
| CodigoDespachoCorreo | advarchar | IN | 50 | `sql.VarChar(50)` |
| EstadoEntrega | adBoolean | IN | 0 | `sql.Bit` |
| ObservacionCorreoID | adDouble | IN | 0 | `sql.Float` |
| ImprimirParaDespachoCorreo | adBoolean | IN | 0 | `sql.Bit` |
| Contacto | advarchar | IN | 128 | `sql.VarChar(128)` |
| TelefonoContacto | advarchar | IN | 15 | `sql.VarChar(15)` |
| chkSolicitudTransferencia | adBoolean | IN | 0 | `sql.Bit` |
| chkSolicitudAlzamiento | adBoolean | IN | 0 | `sql.Bit` |
| chkFacturaTransferencia | adBoolean | IN | 0 | `sql.Bit` |
| chkCertificadoAnotacionesVigentes | adBoolean | IN | 0 | `sql.Bit` |
| chkPagoF23TGR | adBoolean | IN | 0 | `sql.Bit` |
| chkBoletaNotaria | adBoolean | IN | 0 | `sql.Bit` |
| chkCesionDerechos | adBoolean | IN | 0 | `sql.Bit` |
| txtEntOficinaSolicitudMT | adVarChar | IN | 50 | `sql.VarChar(50)` |
| txtEntNroSolicitudMT | adInteger | IN | 0 | `sql.Int` |
| txtEntFechaSolicitudMT | adVarChar | IN | 10 | `sql.VarChar(10)` |
| txtEMailContacto | adVarChar | IN | 128 | `sql.VarChar(128)` |
| SolicitaDespacho | adBoolean | IN | 0 | `sql.Bit` |
| RutCliente | advarchar | IN | 13 | `sql.VarChar(13)` |
| RazonSocialCliente | advarchar | IN | 500 | `sql.VarChar(500)` |
| VencimientoContrato | advarchar | IN | 10 | `sql.VarChar(10)` |
| DomicilioCliente | advarchar | IN | 255 | `sql.VarChar(255)` |
| NumDomicilioCliente | advarchar | IN | 10 | `sql.VarChar(10)` |
| ComplementoCliente | advarchar | IN | 128 | `sql.VarChar(128)` |
| ComunaCliente | advarchar | IN | 255 | `sql.VarChar(255)` |
| CiudadCliente | advarchar | IN | 255 | `sql.VarChar(255)` |
| ContactoTransferencia | advarchar | IN | 128 | `sql.VarChar(128)` |
| TelefonoContactoTransferencia | advarchar | IN | 50 | `sql.VarChar(50)` |
| EMailContactoTransferencia | advarchar | IN | 128 | `sql.VarChar(128)` |
| chkFotocopiaRUTBanco | adBoolean | IN | 0 | `sql.Bit` |
| chkCertificadoCombustibles | adBoolean | IN | 0 | `sql.Bit` |
| chkCertificadoLeasing | adBoolean | IN | 0 | `sql.Bit` |
| chkDetalleValores | adBoolean | IN | 0 | `sql.Bit` |
| chkPadron | adBoolean | IN | 0 | `sql.Bit` |
| chkCompraVenta | adBoolean | IN | 0 | `sql.Bit` |
| chkOrdenJudicial | adBoolean | IN | 0 | `sql.Bit` |
| chkRut | adBoolean | IN | 0 | `sql.Bit` |
| chkEC | adBoolean | IN | 0 | `sql.Bit` |
| F88 | adBoolean | IN | 0 | `sql.Bit` |
| ValorF88 | adDouble | IN | 0 | `sql.Float` |
| FechaPadron | advarchar | IN | 10 | `sql.VarChar(10)` |
| cboAnoFiltro | adDouble | IN | 10 | `sql.Float` |
| optMutas | adBoolean | IN | 10 | `sql.Bit` |
| txtSucursal | advarchar | IN | 100 | `sql.VarChar(100)` |
| txtEjecutivo | advarchar | IN | 100 | `sql.VarChar(100)` |
| txtNroValija | adDouble | IN | 0 | `sql.Float` |
| chkEntregaValija | adBoolean | IN | 0 | `sql.Bit` |
| txtFechaEntregaValija | adVarChar | IN | 10 | `sql.VarChar(10)` |
| Status | adVarChar | OUT | 6 | `sql.VarChar(6)` |

Parámetros comentados en el ASP: `ObservacionID`, `IndicarAlerta`, `FechaAlerta`

### spTraeDatosTransferenciaBanco

- **SP:** `spTraeDatosTransferenciaBanco`
- **Línea:** 6124 · **Llamada:** concatenado · **Argumentos VBScript:** `MaestroID`, `ClienteID`, `sPPU`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `frmTransferenciaBanco.asp`

Texto que arma el ASP:

```
spTraeDatosTransferenciaBanco {MaestroID},{ClienteID},'{sPPU}'
```

Parámetros inferidos (en orden): 1. `MaestroID` (sin comillas: número o NULL) · 2. `ClienteID` (sin comillas: número o NULL) · 3. `sPPU` (texto)

### spDeleteTransferenciaBanco

- **SP:** `spDeleteTransferenciaBanco`
- **Línea:** 6147 · **Llamada:** parametrizado · **Argumentos VBScript:** `ClienteID`, `MaestroID`
- **Devuelve:** OUTPUT: Status
- **Usada por:** **ninguna página**

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| ClienteID | adInteger | IN | 0 | `sql.Int` |
| MaestroID | adInteger | IN | 0 | `sql.Int` |
| Status | adVarChar | OUT | 6 | `sql.VarChar(6)` |

### spEsTransferenciaBanco

- **SP:** `spEsTransferenciaBanco`
- **Línea:** 6170 · **Llamada:** concatenado · **Argumentos VBScript:** `MaestroID`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** **ninguna página**

Texto que arma el ASP:

```
spEsTransferenciaBanco {MaestroID}
```

Parámetros inferidos (en orden): 1. `MaestroID` (sin comillas: número o NULL)

### spListaContribuciones

- **SP:** `spListaContribuciones`
- **Línea:** 6199 · **Llamada:** concatenado · **Argumentos VBScript:** `Ano`, `TipoCarga`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `contribuciones.asp`, `contribuciones2.asp`, `contribucionesN.asp`

Texto que arma el ASP:

```
spListaContribuciones {Ano},'{TipoCarga}'
```

Parámetros inferidos (en orden): 1. `Ano` (sin comillas: número o NULL) · 2. `TipoCarga` (texto)

### spActualizaContribucion

- **SP:** `spActualizaContribucion`
- **Línea:** 6230 · **Llamada:** parametrizado · **Argumentos VBScript:** `ID`, `Cod91APagar`, `Cod304APAgar`, `Cod94APagar`, `sindatos`, `cod91`, `cod304Aseo`, `Cod02012`, `Cod02013`, `Cod92012`, `Cod92013`, `Cod02014`, `Cod02011`, `Cod92014`, `Cod92011`, `txtCod154APagar`, `txtCod200APagar`, `txtCod154`, `txtCod200`, `txtCod94`, `Observaciones`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `contribuciones.asp`, `contribuciones2.asp`, `contribucionesN.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| ID | adInteger | IN | 0 | `sql.Int` |
| Cod91APagar | advarchar | IN | 50 | `sql.VarChar(50)` |
| Cod304APAgar | adVarChar | IN | 50 | `sql.VarChar(50)` |
| Cod94APagar | advarchar | IN | 50 | `sql.VarChar(50)` |
| sindatos | advarchar | IN | 50 | `sql.VarChar(50)` |
| cod91 | advarchar | IN | 50 | `sql.VarChar(50)` |
| cod304Aseo | advarchar | IN | 50 | `sql.VarChar(50)` |
| Cod02012 | advarchar | IN | 50 | `sql.VarChar(50)` |
| Cod02013 | advarchar | IN | 50 | `sql.VarChar(50)` |
| Cod92012 | advarchar | IN | 50 | `sql.VarChar(50)` |
| Cod92013 | advarchar | IN | 50 | `sql.VarChar(50)` |
| Cod02014 | advarchar | IN | 50 | `sql.VarChar(50)` |
| Cod02011 | advarchar | IN | 50 | `sql.VarChar(50)` |
| Cod92014 | advarchar | IN | 50 | `sql.VarChar(50)` |
| Cod92011 | advarchar | IN | 50 | `sql.VarChar(50)` |
| Cod154APagar | advarchar | IN | 50 | `sql.VarChar(50)` |
| Cod200APagar | advarchar | IN | 50 | `sql.VarChar(50)` |
| Cod154 | advarchar | IN | 50 | `sql.VarChar(50)` |
| Cod200 | advarchar | IN | 50 | `sql.VarChar(50)` |
| Cod94 | advarchar | IN | 50 | `sql.VarChar(50)` |
| Observaciones | advarchar | IN | 50 | `sql.VarChar(50)` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spCargaBancoTransferencias

- **SP:** `spCargaBancoTransferencias`
- **Línea:** 6309 · **Llamada:** parametrizado · **Argumentos VBScript:** `MAESTROID`, `CLIENTEID`, `PPU`, `NROOPERACION`, `NROFACTURA`, `RUTEMISORDOCUMENTO`, `EMISORDOCUMENTO`, `FECHACARGABANCO`, `TIPOVEHICULOID`, `RUTCLIENTE`, `ORIGEN`, `EJECUTIVO`, `SUCURSAL`, `CORRELATIVOCARGA`, `CONTACTO`, `TELEFONOCONTACTO`, `SOLICITADESPACHO`, `RAZONSOCIALCLIENTE`, `DOMICILIOCLIENTE`, `NUMDOMICILIOCLIENTE`, `COMPLEMENTOCLIENTE`, `COMUNACLIENTE`, `CIUDADCLIENTE`, `EMAILCONTACTO`, `RUTADQUIRENTE`, `CESIONDERECHOS`, `CODIGOCLIENTE`, `txtF88`, `txtValorPagadoF88`, `cboAnoFiltro`, `txtRazonSocialAdquirente`, `txtPrecioVenta`, `txtAvaluoFiscal`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `cargaBancoTransferencia.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| MAESTROID | adInteger | IN | 0 | `sql.Int` |
| CLIENTEID | adInteger | IN | 0 | `sql.Int` |
| PPU | advarchar | IN | 8 | `sql.VarChar(8)` |
| NROOPERACION | adVarChar | IN | 15 | `sql.VarChar(15)` |
| NROFACTURA | adDouble | IN | 0 | `sql.Float` |
| RUTEMISORDOCUMENTO | advarchar | IN | 13 | `sql.VarChar(13)` |
| EMISORDOCUMENTO | advarchar | IN | 500 | `sql.VarChar(500)` |
| FECHARECEPCIONBANCO | advarchar | IN | 10 | `sql.VarChar(10)` |
| TIPOVEHICULOID | adInteger | IN | 0 | `sql.Int` |
| RUTCLIENTE | advarchar | IN | 13 | `sql.VarChar(13)` |
| ORIGEN | advarchar | IN | 50 | `sql.VarChar(50)` |
| EJECUTIVO | advarchar | IN | 255 | `sql.VarChar(255)` |
| SUCURSAL | advarchar | IN | 255 | `sql.VarChar(255)` |
| CORRELATIVOCARGA | adInteger | IN | 0 | `sql.Int` |
| CONTACTO | advarchar | IN | 128 | `sql.VarChar(128)` |
| TELEFONOCONTACTO | advarchar | IN | 60 | `sql.VarChar(60)` |
| SOLICITADESPACHO | adInteger | IN | 1 | `sql.Int` |
| RAZONSOCIALCLIENTE | adVarChar | IN | 255 | `sql.VarChar(255)` |
| DOMICILIOCLIENTE | adVarChar | IN | 255 | `sql.VarChar(255)` |
| NUMDOMICILIOCLIENTE | adVarChar | IN | 255 | `sql.VarChar(255)` |
| COMPLEMENTOCLIENTE | adVarChar | IN | 128 | `sql.VarChar(128)` |
| COMUNACLIENTE | adVarChar | IN | 255 | `sql.VarChar(255)` |
| CIUDADCLIENTE | adVarChar | IN | 255 | `sql.VarChar(255)` |
| EMAILCONTACTO | adVarChar | IN | 128 | `sql.VarChar(128)` |
| RUTADQUIRENTE | adVarChar | IN | 13 | `sql.VarChar(13)` |
| CESIONDERECHOS | adInteger | IN | 1 | `sql.Int` |
| CODIGOCLIENTE | adVarChar | IN | 20 | `sql.VarChar(20)` |
| F88 | adInteger | IN | 1 | `sql.Int` |
| ValorPagadoF88 | adDouble | IN | 0 | `sql.Float` |
| AnoFiltro | adInteger | IN | 1 | `sql.Int` |
| RazonSocialAdquirente | adVarChar | IN | 255 | `sql.VarChar(255)` |
| PrecioVenta | adDouble | IN | 0 | `sql.Float` |
| AvaluoFiscal | adDouble | IN | 0 | `sql.Float` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spuSelInformeGestion

- **SP:** `spuSelInformeGestion`
- **Línea:** 6404 · **Llamada:** concatenado · **Argumentos VBScript:** `TipoProducto`, `Cliente`, `Ano`, `Mes`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `lstReporteGestion.asp`

Texto que arma el ASP:

```
spuSelInformeGestion '{TipoProducto}',{Cliente},{Ano},{Mes}
```

Parámetros inferidos (en orden): 1. `TipoProducto` (texto) · 2. `Cliente` (sin comillas: número o NULL) · 3. `Ano` (sin comillas: número o NULL) · 4. `Mes` (sin comillas: número o NULL)

### ExisteConPDF

- **SP:** `TMPExisteConPDF`
- **Línea:** 6426 · **Llamada:** sin parámetros · **Argumentos VBScript:** —
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `ExisteConPDF.asp`
- **Revisar:** Ejecuta `TMPExisteConPDF` (prefijo TMP: parece temporal).

### spSELProductosClienteAno

- **SP:** `spSELProductosClienteAno`
- **Línea:** 6447 · **Llamada:** concatenado · **Argumentos VBScript:** `Cliente`, `Ano`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `ListaParaExportarPDF.asp`

Texto que arma el ASP:

```
spSELProductosClienteAno {Cliente},{Ano}
```

Parámetros inferidos (en orden): 1. `Cliente` (sin comillas: número o NULL) · 2. `Ano` (sin comillas: número o NULL)

### spInsertDespacho

- **SP:** `spInsertDespacho`
- **Línea:** 6468 · **Llamada:** parametrizado · **Argumentos VBScript:** `MaestroDocumentoID`, `MaestroID`, `NroDespacho`, `Origen`, `Placas`, `Tag`, `Padron`, `Certificados`, `SOAP`, `SolicitaDespacho`, `ImprimirEntrega`, `EstadoEntrega`, `PDFEntrega`, `Observaciones`, `FechaRecepcionBanco`, `FechaEntregaCorreo`, `CodigoDespachoCorreo`, `FechaRecepcionCHXP`, `FechaEntregaChilexpress`, `CodigoDespachoCHXP`, `PDFEntregaCHXP`
- **Devuelve:** OUTPUT: Status
- **Usada por:** `frmPrimeraInscripcion.asp`

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| MaestroDocumentoID | adInteger | IN | 0 | `sql.Int` |
| MaestroID | adInteger | IN | 0 | `sql.Int` |
| NroDespacho | advarchar | IN | 15 | `sql.VarChar(15)` |
| Origen | adVarChar | IN | 50 | `sql.VarChar(50)` |
| Placas | adBoolean | IN | 0 | `sql.Bit` |
| Tag | adBoolean | IN | 0 | `sql.Bit` |
| Padron | adBoolean | IN | 0 | `sql.Bit` |
| Certificados | adBoolean | IN | 0 | `sql.Bit` |
| SOAP | adBoolean | IN | 0 | `sql.Bit` |
| SolicitaDespacho | adBoolean | IN | 0 | `sql.Bit` |
| ImprimirEntrega | adBoolean | IN | 0 | `sql.Bit` |
| EstadoEntrega | adBoolean | IN | 0 | `sql.Bit` |
| PDFEntrega | advarchar | IN | 255 | `sql.VarChar(255)` |
| Observaciones | advarchar | IN | 500 | `sql.VarChar(500)` |
| FechaRecepcionBanco | advarchar | IN | 10 | `sql.VarChar(10)` |
| FechaEntregaCorreo | advarchar | IN | 10 | `sql.VarChar(10)` |
| CodigoDespachoCorreo | adVarChar | IN | 50 | `sql.VarChar(50)` |
| FechaRecepcionCHXP | adVarChar | IN | 10 | `sql.VarChar(10)` |
| FechaEntregaChilexpress | adVarChar | IN | 10 | `sql.VarChar(10)` |
| CodigoDespachoCHXP | adVarChar | IN | 50 | `sql.VarChar(50)` |
| PDFEntregaCHXP | adVarChar | IN | 255 | `sql.VarChar(255)` |
| Status | adInteger | OUT | 0 | `sql.Int` |

### spSelectDespacho

- **SP:** `spSelectDespacho`
- **Línea:** 6539 · **Llamada:** concatenado · **Argumentos VBScript:** `MaestroID`, `NroDespacho`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `frmPrimeraInscripcion.asp`

Texto que arma el ASP:

```
spSelectDespacho {MaestroID},{NroDespacho}
```

Parámetros inferidos (en orden): 1. `MaestroID` (sin comillas: número o NULL) · 2. `NroDespacho` (sin comillas: número o NULL)

### spSelDatosPersona

- **SP:** `spSelDatosPersona`
- **Línea:** 6557 · **Llamada:** concatenado · **Argumentos VBScript:** `RUT`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `ajaxTraeDireccion.asp`

Texto que arma el ASP:

```
spSelDatosPersona '{RUT}'
```

Parámetros inferidos (en orden): 1. `RUT` (texto)

### spSELValidaMotor

- **SP:** `spSELValidaMotor`
- **Línea:** 6575 · **Llamada:** concatenado · **Argumentos VBScript:** `MarcaID`, `ModeloID`, `NroMotor`, `txtNroFactura`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `frmPrimeraInscripcion.asp`

Texto que arma el ASP:

```
spSELValidaMotor {MarcaID},{ModeloID},'{NroMotor}',{chkEmpty(txtNroFactura,0)}
```

Parámetros inferidos (en orden): 1. `MarcaID` (sin comillas: número o NULL) · 2. `ModeloID` (sin comillas: número o NULL) · 3. `NroMotor` (texto) · 4. `chkEmpty(txtNroFactura,0)` (sin comillas: número o NULL)

### spSELValidaChasis

- **SP:** `spSELValidaChasis`
- **Línea:** 6596 · **Llamada:** concatenado · **Argumentos VBScript:** `MarcaID`, `ModeloID`, `NroChasis`, `txtNroFactura`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `frmPrimeraInscripcion.asp`

Texto que arma el ASP:

```
spSELValidaChasis {MarcaID},{ModeloID},'{NroChasis}',{chkEmpty(txtNroFactura,0)}
```

Parámetros inferidos (en orden): 1. `MarcaID` (sin comillas: número o NULL) · 2. `ModeloID` (sin comillas: número o NULL) · 3. `NroChasis` (texto) · 4. `chkEmpty(txtNroFactura,0)` (sin comillas: número o NULL)

### spBuscaCodigoCIT

- **SP:** `spBuscaCodigoCIT`
- **Línea:** 6618 · **Llamada:** concatenado · **Argumentos VBScript:** `Codigo`
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `ajaxTraeCIT.asp`

Texto que arma el ASP:

```
spBuscaCodigoCIT '{Codigo}'
```

Parámetros inferidos (en orden): 1. `Codigo` (texto)

### spListadoValija

- **SP:** `spListadoValija`
- **Línea:** 6639 · **Llamada:** sin parámetros · **Argumentos VBScript:** —
- **Devuelve:** filas (getRows, por posición)
- **Usada por:** `lstReporteValija.asp`, `lstReporteValijaPrint.asp`

### spCargaPrettAvaluo

- **SP:** `spCargaBancoPrimeraInscripcion`
- **Línea:** 6659 · **Llamada:** parametrizado · **Argumentos VBScript:** `MaestroID`, `ClienteID`, `PPU`, `NroOperacion`, `FechaRecepcionBanco`
- **Devuelve:** OUTPUT: Status
- **Llama a otras funciones de `odbc.asp`:** `spCargaBancoPrimeraInscripcion`
- **Usada por:** `cargabancoPrettAvaluo.asp`
- **Revisar:** Ejecuta `spCargaBancoPrimeraInscripcion` (no un SP de "Prett/Avalúo"). Confirmar si es intencional.

| Parámetro | ADO | Dir. | Tamaño | `mssql` |
|---|---|---|---|---|
| MaestroID | adInteger | IN | 0 | `sql.Int` |
| ClienteID | adInteger | IN | 0 | `sql.Int` |
| PPU | advarchar | IN | 8 | `sql.VarChar(8)` |
| NroOperacion | adVarChar | IN | 15 | `sql.VarChar(15)` |
| FechaRecepcionBanco | advarchar | IN | 10 | `sql.VarChar(10)` |
| Status | adInteger | OUT | 0 | `sql.Int` |

## 5. Consultas de solo lectura para completar el catálogo en la BD

Ejecutar en la BD local de desarrollo (restaurada y anonimizada), **no en producción**. No modifican nada.

Parámetros reales (nombre, tipo, tamaño, OUTPUT, valor por defecto):

```sql
SELECT p.name AS sp, prm.parameter_id, prm.name, TYPE_NAME(prm.user_type_id) AS tipo,
       prm.max_length, prm.precision, prm.scale, prm.is_output, prm.has_default_value
FROM sys.procedures p
JOIN sys.parameters prm ON prm.object_id = p.object_id
WHERE p.name IN ('sp_GEST_admINS_Estados', 'sp_HistoricoCarga', 'sp_ListaAjuste', 'sp_ListaProductosPPU', 'sp_Meses', 'sp_selectObservacionesCorreo', 'sp_TipoVehiculo', 'spActualizaContribucion', 'spAsignaCodigoDespachoCorreo', 'spAsignaDatosMeraTenencia', 'spAsignaDatosPrimera', 'spAsignaDatosPrimeraCUENTA', 'spBuscaCodigoCIT', 'spBuscarParFacturaRut', 'spCalidadMeroTenedor', 'spCantidadListadoProducto', 'spCargaBancoAlzamiento', 'spCargaBancoPrimeraInscripcion', 'spCargaBancoReingreso', 'spCargaBancoTransferencia', 'spCargaBancoTransferenciaBanco', 'spCargaBancoTransferencias', 'spCargaPRETT', 'spDatosCargaDespacho', 'spDatosMaestroDocumento', 'spDatosMeraNroContrato', 'spDatosPrimeraInscripcionCertificados', 'spDeleteAlzamiento', 'spDeleteMaestroDocumento', 'spDeletePrimeraInscripcion', 'spDeleteRechazos', 'spDeleteRecords', 'spDeleteTransferencia', 'spDeleteTransferenciaBanco', 'spDesmarcaListadoPI', 'spDesmarcaListadoR', 'spDesmarcaListadoTR', 'spDigitacion', 'spEsTransferenciaBanco', 'spExisteAlzamiento', 'spGetCorrelativo', 'spGetDatosCliente', 'spGetDatosMeraTenenciaImprimir', 'spGetDatosPrimeraInscripcion', 'spGetDatosSolicitudImprimir', 'spGetDatosSolicitudTransferImprimir', 'spGetIcono', 'spGetLabelExcel', 'spGetListadoDatosPrimeraInscripcion', 'spGetListadoEntrega', 'spGetListadoEntregaRI', 'spGetListadoEntregaRIWord', 'spGetListadoEntregaTR', 'spGetListadoEntregaTRBco', 'spGetListadoEntregaTRWord', 'spGetListadoEntregaWord', 'spGetListadoValijaWord', 'spGetUltimoCorrelativo', 'spGrabaCobros', 'spGrabaReembolso', 'spHayAlertas', 'spInsertAlzamiento', 'spInsertCargaDocumento', 'spInsertCargaMeraTenencia', 'spInsertCostoMensual', 'spInsertDespacho', 'spInsertDespachoCorreo', 'spInsertDocumento', 'spInsertMeraTenencia', 'spInsertPrimeraInscripcion', 'spInsertRechazos', 'spInsertReingreso', 'spInsertReingresoMeraTenencia', 'spInsertTransferencia', 'spInsertTransferenciaBanco', 'spInsertUserTrace', 'spInsertValorUF', 'spLimpiaDespachoCorreo', 'spLimpiaDespachoCorreoDocumento', 'spListaArchivosDVD', 'spListaClientes', 'spListaClientesFlujo', 'spListaConsultasCliente', 'spListaContribuciones', 'spListaCostosAdicionales', 'spListaDiasDigitacion', 'spListadoAvaluoFiscal', 'spListadoControlPago', 'spListaDocumentosChileExpress', 'spListaDocumentosObservacion', 'spListadoDatosRepartir', 'spListadoDespachoCorreo', 'spListadoMonto', 'spListadoProductoNew', 'spListadoRegistro', 'spListadoRegistroEnviar', 'spListadoRegistroPreview', 'spListadoValija', 'spListaEntregas', 'spListaEntregaValija', 'spListaEstados', 'spListaHistoricoCarga', 'spListaHorariosUsuarios', 'spListaImpresionDespachoCorreo', 'spListaLimitaciones', 'spListaMarca', 'spListaModelos', 'spListaModelosPorMarca', 'spListaNotarios', 'spListaObservaciones', 'spListaTipoDocumentos', 'spListaTipoSolicitud', 'spListaTipoVehiculo', 'spListaTituloMeraTenencia', 'spLogin', 'spMarcaEnviados', 'spMarcaEnviar', 'spNaturalezaDocumento', 'spObervacionesLimbo', 'spSelDatosPersona', 'spSelDespachosImpresion', 'spSelectDespacho', 'spSelectDocumentos', 'spSelectTotalDocumento', 'spSelectValorUF', 'spSELProductosClienteAno', 'spSELValidaChasis', 'spSELValidaMotor', 'spTraeDatosAlzamiento', 'spTraeDatosAlzamientoTransferencia', 'spTraeDatosMeraTenencia', 'spTraeDatosMTEspecifica', 'spTraeDatosRechazo', 'spTraeDatosReingreso', 'spTraeDatosReingresoMeraTenencia', 'spTraeDatosTransferencia', 'spTraeDatosTransferenciaBanco', 'spTraeDatosVehiculo', 'spTraeDireccionPorRut', 'spTraeListaPPUContrato', 'spTraeUltimaDireccionCliente', 'spu_DEL_ContratoAnexo', 'spu_DEL_ControlEntrega', 'spu_DEL_FacturaEmitida', 'spu_DEL_Liquidacion', 'spu_DEL_Procedimiento', 'spu_DEL_Propuesta', 'spu_INS_ContratoAnexo', 'spu_INS_ControlEntrega', 'spu_INS_FacturaEmitida', 'spu_INS_Liquidacion', 'spu_INS_Procedimiento', 'spu_INS_Propuesta', 'spu_SEL_ContratoAnexo', 'spu_SEL_ContratosAnexos', 'spu_SEL_ControlEntrega', 'spu_SEL_ControlesEntregas', 'spu_SEL_FacturaEmitida', 'spu_SEL_FacturasEmitidas', 'spu_SEL_Liquidacion', 'spu_SEL_Liquidaciones', 'spu_SEL_Procedimiento', 'spu_SEL_Procedimientos', 'spu_SEL_Propuesta', 'spu_SEL_PropuestasServicios', 'spuDesmarcaExcelChileExpress', 'spUpdateHorarios', 'spuSelInformeGestion', 'spValidaHorario', 'spValoresProducto', 'spValoresReembolso', 'spValoresServicio', 'spValorTramita', 'TMPExisteConPDF')
ORDER BY p.name, prm.parameter_id;
```

Columnas del primer resultado de cada SP (no ejecuta el SP; falla en SP con tablas temporales o SQL dinámico,
que habrá que revisar a mano):

```sql
SELECT p.name AS sp, r.column_ordinal, r.name, r.system_type_name, r.is_nullable, r.error_message
FROM sys.procedures p
CROSS APPLY sys.dm_exec_describe_first_result_set_for_object(p.object_id, 0) r
WHERE p.name IN ('sp_GEST_admINS_Estados', 'sp_HistoricoCarga', 'sp_ListaAjuste', 'sp_ListaProductosPPU', 'sp_Meses', 'sp_selectObservacionesCorreo', 'sp_TipoVehiculo', 'spActualizaContribucion', 'spAsignaCodigoDespachoCorreo', 'spAsignaDatosMeraTenencia', 'spAsignaDatosPrimera', 'spAsignaDatosPrimeraCUENTA', 'spBuscaCodigoCIT', 'spBuscarParFacturaRut', 'spCalidadMeroTenedor', 'spCantidadListadoProducto', 'spCargaBancoAlzamiento', 'spCargaBancoPrimeraInscripcion', 'spCargaBancoReingreso', 'spCargaBancoTransferencia', 'spCargaBancoTransferenciaBanco', 'spCargaBancoTransferencias', 'spCargaPRETT', 'spDatosCargaDespacho', 'spDatosMaestroDocumento', 'spDatosMeraNroContrato', 'spDatosPrimeraInscripcionCertificados', 'spDeleteAlzamiento', 'spDeleteMaestroDocumento', 'spDeletePrimeraInscripcion', 'spDeleteRechazos', 'spDeleteRecords', 'spDeleteTransferencia', 'spDeleteTransferenciaBanco', 'spDesmarcaListadoPI', 'spDesmarcaListadoR', 'spDesmarcaListadoTR', 'spDigitacion', 'spEsTransferenciaBanco', 'spExisteAlzamiento', 'spGetCorrelativo', 'spGetDatosCliente', 'spGetDatosMeraTenenciaImprimir', 'spGetDatosPrimeraInscripcion', 'spGetDatosSolicitudImprimir', 'spGetDatosSolicitudTransferImprimir', 'spGetIcono', 'spGetLabelExcel', 'spGetListadoDatosPrimeraInscripcion', 'spGetListadoEntrega', 'spGetListadoEntregaRI', 'spGetListadoEntregaRIWord', 'spGetListadoEntregaTR', 'spGetListadoEntregaTRBco', 'spGetListadoEntregaTRWord', 'spGetListadoEntregaWord', 'spGetListadoValijaWord', 'spGetUltimoCorrelativo', 'spGrabaCobros', 'spGrabaReembolso', 'spHayAlertas', 'spInsertAlzamiento', 'spInsertCargaDocumento', 'spInsertCargaMeraTenencia', 'spInsertCostoMensual', 'spInsertDespacho', 'spInsertDespachoCorreo', 'spInsertDocumento', 'spInsertMeraTenencia', 'spInsertPrimeraInscripcion', 'spInsertRechazos', 'spInsertReingreso', 'spInsertReingresoMeraTenencia', 'spInsertTransferencia', 'spInsertTransferenciaBanco', 'spInsertUserTrace', 'spInsertValorUF', 'spLimpiaDespachoCorreo', 'spLimpiaDespachoCorreoDocumento', 'spListaArchivosDVD', 'spListaClientes', 'spListaClientesFlujo', 'spListaConsultasCliente', 'spListaContribuciones', 'spListaCostosAdicionales', 'spListaDiasDigitacion', 'spListadoAvaluoFiscal', 'spListadoControlPago', 'spListaDocumentosChileExpress', 'spListaDocumentosObservacion', 'spListadoDatosRepartir', 'spListadoDespachoCorreo', 'spListadoMonto', 'spListadoProductoNew', 'spListadoRegistro', 'spListadoRegistroEnviar', 'spListadoRegistroPreview', 'spListadoValija', 'spListaEntregas', 'spListaEntregaValija', 'spListaEstados', 'spListaHistoricoCarga', 'spListaHorariosUsuarios', 'spListaImpresionDespachoCorreo', 'spListaLimitaciones', 'spListaMarca', 'spListaModelos', 'spListaModelosPorMarca', 'spListaNotarios', 'spListaObservaciones', 'spListaTipoDocumentos', 'spListaTipoSolicitud', 'spListaTipoVehiculo', 'spListaTituloMeraTenencia', 'spLogin', 'spMarcaEnviados', 'spMarcaEnviar', 'spNaturalezaDocumento', 'spObervacionesLimbo', 'spSelDatosPersona', 'spSelDespachosImpresion', 'spSelectDespacho', 'spSelectDocumentos', 'spSelectTotalDocumento', 'spSelectValorUF', 'spSELProductosClienteAno', 'spSELValidaChasis', 'spSELValidaMotor', 'spTraeDatosAlzamiento', 'spTraeDatosAlzamientoTransferencia', 'spTraeDatosMeraTenencia', 'spTraeDatosMTEspecifica', 'spTraeDatosRechazo', 'spTraeDatosReingreso', 'spTraeDatosReingresoMeraTenencia', 'spTraeDatosTransferencia', 'spTraeDatosTransferenciaBanco', 'spTraeDatosVehiculo', 'spTraeDireccionPorRut', 'spTraeListaPPUContrato', 'spTraeUltimaDireccionCliente', 'spu_DEL_ContratoAnexo', 'spu_DEL_ControlEntrega', 'spu_DEL_FacturaEmitida', 'spu_DEL_Liquidacion', 'spu_DEL_Procedimiento', 'spu_DEL_Propuesta', 'spu_INS_ContratoAnexo', 'spu_INS_ControlEntrega', 'spu_INS_FacturaEmitida', 'spu_INS_Liquidacion', 'spu_INS_Procedimiento', 'spu_INS_Propuesta', 'spu_SEL_ContratoAnexo', 'spu_SEL_ContratosAnexos', 'spu_SEL_ControlEntrega', 'spu_SEL_ControlesEntregas', 'spu_SEL_FacturaEmitida', 'spu_SEL_FacturasEmitidas', 'spu_SEL_Liquidacion', 'spu_SEL_Liquidaciones', 'spu_SEL_Procedimiento', 'spu_SEL_Procedimientos', 'spu_SEL_Propuesta', 'spu_SEL_PropuestasServicios', 'spuDesmarcaExcelChileExpress', 'spUpdateHorarios', 'spuSelInformeGestion', 'spValidaHorario', 'spValoresProducto', 'spValoresReembolso', 'spValoresServicio', 'spValorTramita', 'TMPExisteConPDF')
ORDER BY p.name, r.column_ordinal;
```

SP de combos con nombre dinámico (`spCMB<sufijo>` y `spCMBInsert<sufijo>`):

```sql
SELECT name FROM sys.procedures WHERE name LIKE 'spCMB%' ORDER BY name;
```
