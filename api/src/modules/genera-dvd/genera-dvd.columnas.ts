import type { ColumnaExcel } from '../../shared/excel.js';
import { ppuConDigito } from '../../shared/ppu.js';
import { fecha, miles, texto } from '../productos/productos.columnas.js';
import type { CampoDvd, FilaDvd, Valor } from './genera-dvd.repository.js';
import type { ProductoDvd } from './genera-dvd.schemas.js';

/*
 * The Excel files of lstGeneraDVD.asp (ListadoTransferencia, ListadoPrimeraInscripcion, ...), one
 * per product, with the ASP titles in the ASP order (CLAUDE.md §10.1). In several products the ASP
 * wrote fewer or more values than titles, so the data sat under another title: here each value
 * goes with its title (user decision, 2026-12-18). The three values the ASP wrote without a title
 * take the one another ASP listing gives them. Details in docs/modulos/genera-dvd.md.
 */

type Celda = (f: FilaDvd) => string;

const t =
  (campo: CampoDvd): Celda =>
  (f) =>
    texto(f[campo]);
const d =
  (campo: CampoDvd): Celda =>
  (f) =>
    fecha(f[campo]);
/** replace(x, vbCRLF, ""). */
const sinSaltos =
  (campo: CampoDvd): Celda =>
  (f) =>
    texto(f[campo]).replace(/\r\n/g, '');
const pesos =
  (campo: CampoDvd): Celda =>
  (f) =>
    `$ ${miles(f[campo], 0)}`;
const verdadero = (v: Valor) => v === true || v === 1 || v === '1';
const siNo =
  (campo: CampoDvd): Celda =>
  (f) =>
    verdadero(f[campo]) ? 'SI' : 'NO';
const ppu: Celda = (f) => ppuConDigito(texto(f.PPU));
const domicilio: Celda = (f) =>
  `${texto(f.DireccionAdquirente)} ${texto(f.NumeroDireccionAdquirente)}`;

/** Alzamiento: the delivery observation by its id. The ASP's "Devolución" branch is unreachable (it repeats "2"). */
const OBSERVACION_ALZAMIENTO: Record<string, string> = {
  '1': 'Alzamiento',
  '2': 'Corrección',
  '3': 'Reingreso',
};

interface Planilla {
  /** File name without extension and without "_<mes>_<año>", as the ASP. */
  archivo: string;
  /** Title and its value. */
  columnas: [string, Celda][];
}

const PLANILLAS: Record<ProductoDvd, Planilla> = {
  T: {
    archivo: 'Transferencia',
    columnas: [
      ['Origen', t('Origen')],
      ['Fecha Recepción Banco', d('FechaRecepcionBanco')],
      ['Tipo Producto', t('TipoSolicitud')],
      ['Nro.Operación', t('NroOperacion')],
      ['Estado Alzamiento', (f) => texto(f.EstadoAlzamiento).toUpperCase()],
      ['PPU', ppu],
      ['Estado RNVM', t('Estado')],
      ['Folio', t('Folio')],
      ['Nro.Solicitud', t('NroSolicitudRNVM')],
      ['Oficina', t('Oficina')],
      ['Fecha Ingreso RNVM', d('FechaIngresoRNVM')],
      ['Nro.Factura', t('NroFactura')],
      ['Fecha Factura', d('FechaDocumento')],
      ['Avaluo Fiscal', t('AvaluoFiscal')],
      ['Derecho Municipal', t('DerechoMunicipal')],
      ['Rut Propietario Actual', t('RutPropietarioActual')],
      ['Nombre/Razón Soc.PropietarioActual', t('NombreRazonSocialPropietarioActual')],
      ['Rut Adquirente', t('RutAdquirente')],
      ['Nombre/Razón Soc.Adquirente', t('NombreRazonSocialAdquirente')],
      ['Domicilio Adquirente', domicilio],
      ['Complemento Adquirente', t('ComplementoDireccionAdquirente')],
      ['Comuna', t('ComunaAdquirente')],
      ['Ciudad', t('CiudadAdquirente')],
      ['Tipo Vehiculo', t('TipoVehiculo')],
      ['Marca', t('Marca')],
      ['Color', t('Color')],
      ['Modelo', t('Modelo')],
      ['Año Fabricación', t('AnoFabricacion')],
      ['Nro.Motor', t('NroMotor')],
      ['Nro.Chasis', t('NroChasis')],
      ['Nro.Serie', t('NroSerieVIN')],
      ['Nro.VIN', t('NroVIN')],
      ['Clave Correo', t('ClaveCorreo')],
      ['Nro.Entrega Formulario y TXT', t('CorrelativoEntrega')],
      ['Fecha Digitado', d('FechaDigitado')],
      ['Observaciones', sinSaltos('Comentario2')],
      ['Valor Tramita', (f) => `UF ${miles(f.ValorTramita, 2)}`],
      ['Valor Notaria', pesos('ValorNotaria')],
      ['Valor Transferencia', pesos('ValorTransferencia')],
      ['Valor CAV', pesos('ValorCAV')],
      ['Valor Alzamiento', pesos('ValorAlzamientoTransferencia')],
      ['Valor DespachoCorreo', pesos('ValordespachoCorreo')],
      ['Codigo Despacho Correo', sinSaltos('CodigoDespachoCorreo')],
      ['Contacto', sinSaltos('Contacto')],
      ['Teléfono Contacto', sinSaltos('TelefonoContacto')],
    ],
  },
  P: {
    archivo: 'Primeras',
    columnas: [
      ['Fecha Recepción Banco', d('FechaRecepcionBanco')],
      ['Tipo Producto', t('TipoSolicitud')],
      ['Vcto.Ct.L.', d('VctoCtoL')],
      ['Codigo Cliente', t('CodigoCliente')],
      ['Nro.Operación', t('NroOperacion')],
      ['N°Material/Bien', t('Material')],
      ['Nro.Operación M.T.', t('NroOperacionMT')],
      ['Estado M.T.', t('EstadoMT')],
      ['PPU', ppu],
      ['Estado RNVM', t('Estado')],
      ['Folio', t('Folio')],
      ['Nro.Solicitud', t('NroSolicitudRNVM')],
      ['Fecha Solicitud', d('FechaSolicitudRNVM')],
      ['Oficina', t('Oficina')],
      ['Fecha Ingreso RNVM', d('FechaIngresoRNVM')],
      ['Nro.Factura', t('NroFactura')],
      ['Rut Factura', t('RutEmisorDocumento')],
      ['Fecha Factura', d('FechaDocumento')],
      ['Lugar Factura', t('LugarDocumento')],
      ['Rut Adquirente', t('RutAdquirente')],
      ['Nombre/Razón Soc.Adquirente', t('NombreRazonSocialAdquirente')],
      ['Domicilio Adquirente', domicilio],
      ['Complemento Adquirente', t('ComplementoDireccionAdquirente')],
      ['Comuna', t('ComunaAdquirente')],
      ['Ciudad', t('CiudadAdquirente')],
      ['Tipo Vehiculo', t('TipoVehiculo')],
      ['Marca', t('Marca')],
      ['Color', t('Color')],
      ['Modelo', t('Modelo')],
      ['Año Fabricación', t('AnoFabricacion')],
      ['Nro.Motor', t('NroMotor')],
      ['Nro.Chasis', t('NroChasis')],
      ['Nro.Serie', t('NroSerieVIN')],
      ['Nro.VIN', t('NroVIN')],
      ['Puertas', t('NroPuertas')],
      ['Asientos', t('NroAsientos')],
      ['Carga', t('Carga')],
      ['Unidad de Carga', t('UnidadCarga')],
      ['PBV', t('PesoBruto')],
      ['Unidad de Peso', t('UnidadPeso')],
      ['Tracción', t('Traccion')],
      ['Potencia de Motor', t('PotenciaMotor')],
      ['Unidad Potencia', t('UnidadPotencia')],
      ['Carroceria', t('Carroceria')],
      ['Otra Carroceria', t('OtraCarroceria')],
      ['Nro.y Disposición Ejes', t('NroEjesDisponibles')],
      ['Nro.Entrega', t('CorrelativoEntrega')],
      ['Fecha Digitado', d('FechaDigitado')],
      ['Valor Notaria', (f) => miles(f.ValorNotaria, 0)],
      ['TAG', siNo('TieneTAG')],
      ['Fecha Ingreso TAG', t('FechaIngresoTAG')],
      ['Codigo Despacho Correo', t('CodigoDespachoCorreo')],
      ['Contacto', t('Contacto')],
      ['Teléfono Contacto', t('TelefonoContacto')],
    ],
  },
  M: {
    archivo: 'MeraTenencias',
    columnas: [
      ['Origen', t('Origen')],
      ['Fecha Recepción Banco', d('FechaRecepcionBanco')],
      ['Tipo Producto', t('TipoSolicitud')],
      ['Nro.Operación', t('NroOperacion')],
      ['Estado Primera', t('EstadoPrimera')],
      ['PPU', ppu],
      ['Estado RNVM', t('Estado')],
      ['Fecha Anotación', d('FechaAnotacion')],
      ['Folio', t('Folio')],
      ['Oficina', t('Oficina')],
      ['Fecha Ingreso RNVM', d('FechaIngresoRNVM')],
      ['Rut Propietario Actual', t('RutPropietarioActual')],
      ['Nombre/Razón Soc.PropietarioActual', t('NombreRazonSocialPropietarioActual')],
      ['Rut Mero Tenedor', t('RutMeroTenedor')],
      ['Nombre/Razón Soc.Mero Tenedor', t('NombreRazonSocialMeroTenedor')],
      ['Titulo Mera Tenencia', t('TituloMeraTenencia')],
      ['Calidad Mero Tenedor', t('CalidadMeroTenedor')],
      ['Tipo Documento', t('TipoDocumento')],
      ['Naturaleza Documento', t('NaturalezaAdquisicion')],
      ['Nro.Documento', t('NroDocumento')],
      ['Fecha Documento', d('FechaDocumento')],
      ['Lugar Documento', t('LugarDocumento')],
      ['Autorizante Documento', t('Autori')],
      ['Tribunal', t('Tribunal')],
      ['Año Causa', t('AnoCausa')],
      ['Rut Solicitante', t('RutSolicitante')],
      ['Teléfono Solicitante', t('TelefonoSolicitante')],
      ['Nro Entrega Formulario y TXT', t('CorrelativoEntrega')],
      ['Fecha Digitado', d('FechaDigitado')],
      ['Observaciones', sinSaltos('Comentario2')],
    ],
  },
  R: {
    archivo: 'Reingresos',
    columnas: [
      ['Fecha Carga', t('FechaCargaLimbo')],
      ['Tipo Producto', t('TipoSolicitud')],
      ['Nro.Operación', t('NroOperacion')],
      ['N°Material/Bien', t('Material')],
      ['PPU', ppu],
      ['Folio', t('Folio')],
      ['N°Solicitud Reingreso', t('NroSolicitudRNVM')],
      ['Fecha Solicitud Reingreso', d('FechaIngresoRNVM')],
      ['Oficina Reingreso', t('Oficina')],
      ['Estado Solicitud Reingreso', t('Estado')],
      ['Fecha Solicitud a banco', d('FechaSolicitudBanco')],
      ['CAV. 15 Dias', d('FechaAlerta')],
    ],
  },
  A: {
    archivo: 'Alzamiento',
    columnas: [
      ['Fecha Ingreso RNVM', d('FechaIngresoRNVM')],
      ['Tipo Producto', t('TipoSolicitud')],
      ['Nro.Operación', t('NroOperacion')],
      ['N°Material/Bien', t('Material')],
      ['PPU', ppu],
      ['Estado RNVM', t('Estado')],
      ['Folio', t('Folio')],
      ['N°Solicitud', t('NroSolicitudRNVM')],
      ['Fecha Solicitud', d('FechaSolicitudRNVM')],
      ['Oficina', t('Oficina')],
      ['Fecha Recepcion Banco', d('FechaRecepcionBanco')],
      ['Observacion Entrega', (f) => OBSERVACION_ALZAMIENTO[texto(f.ObservacionID)] ?? ''],
      ['Observaciones', sinSaltos('Comentario2')],
      ['Inscripción Original', siNo('TieneInscripcionOriginal2')],
      ['Anotación Mera Tenencia', siNo('AnotacionMeraTenencia')],
      ['Anotación Prohibiciones', siNo('AnotacionProhibiciones')],
      ['Declaración Jurada', siNo('DeclaracionJurada')],
      ['Mandato Cia.Seguros', siNo('MandatoCiaSeguro')],
      ['Copia Contrato Leasing', siNo('CopiaContratoLeasing')],
    ],
  },
  D: {
    archivo: 'ReingresoMeraTenencia',
    columnas: [
      ['Fecha Recepción Banco', d('FechaRecepcionBanco')],
      ['Tipo Producto', t('TipoSolicitud')],
      ['Nro.Operación', t('NroOperacion')],
      ['N°Material/Bien', t('Material')],
      ['Origen', t('Origen')],
      ['PPU', ppu],
      ['Estado RNVM', t('Estado')],
      ['Fecha Anotación', d('FechaAnotacion')],
      ['Folio', t('Folio')],
      ['Oficina', t('Oficina')],
      ['Fecha Ingreso RNVM', d('FechaIngresoRNVM')],
      ['Rut Propietario Actual', t('RutPropietarioActual')],
      ['Nombre/Razón Soc.PropietarioActual', t('NombreRazonSocialPropietarioActual')],
      ['Rut Mero Tenedor', t('RutMeroTenedor')],
      ['Nombre/Razón Soc.Mero Tenedor', t('NombreRazonSocialMeroTenedor')],
      ['Titulo Mera Tenencia', t('TituloMeraTenencia')],
      ['Calidad Mero Tenedor', t('CalidadMeroTenedor')],
      ['Tipo Documento', t('TipoDocumento')],
      ['Naturaleza Documento', t('NaturalezaAdquisicion')],
      ['Nro.Documento', t('NroDocumento')],
      ['Fecha Documento', d('FechaDocumento')],
      ['Lugar Documento', t('LugarDocumento')],
      ['Autorizante Documento', t('Autori')],
      ['Tribunal', t('Tribunal')],
      ['Año Causa', t('AnoCausa')],
      ['Rut Solicitante', t('RutSolicitante')],
      ['Teléfono Solicitante', t('TelefonoSolicitante')],
      ['Nro Entrega Formulario y TXT', t('CorrelativoEntrega')],
      ['Fecha Digitado', d('FechaDigitado')],
      ['Observaciones', t('Comentario2')],
    ],
  },
};

/** "<archivo>_<mes>_<año>" as the ASP named the file ("Todos" when every year). */
export function nombreBase(producto: ProductoDvd, mes: number, ano: number): string {
  return `${PLANILLAS[producto].archivo}_${String(mes)}_${ano === -1 ? 'Todos' : String(ano)}`;
}

export function columnasDvd(producto: ProductoDvd): ColumnaExcel<FilaDvd>[] {
  return PLANILLAS[producto].columnas.map(([titulo, valor]) => ({
    titulo,
    ancho: Math.max(12, Math.min(40, titulo.length + 2)),
    valor,
  }));
}
