import sql from 'mssql';
import { z } from 'zod';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';
import type { FiltrosDvd } from './genera-dvd.schemas.js';

const PROC = 'spListaArchivosDVD';

/** A cell as the driver returns it; genera-dvd.columnas.ts decides how to show it. */
const valor = z.union([z.string(), z.number(), z.boolean(), z.date(), z.null()]);
export type Valor = z.infer<typeof valor>;

/**
 * Columns of spListaArchivosDVD that the Excel files of lstGeneraDVD.asp use. The procedure
 * repeats some columns with another name (Comentario2, TieneInscripcionOriginal2, Autori): the ASP
 * read those copies by position, so the same ones are read here. Every name is required so a
 * change in the procedure fails loudly instead of leaving empty columns.
 */
export const CAMPOS_DVD = [
  'PPU',
  'NroOperacion',
  'TipoSolicitudID',
  'TipoSolicitud',
  'NroSolicitudRNVM',
  'FechaIngresoRNVM',
  'Estado',
  'NroFactura',
  'FechaRecepcionBanco',
  'ObservacionID',
  'NroPuertas',
  'NroAsientos',
  'TipoVehiculo',
  'Marca',
  'Modelo',
  'AnoFabricacion',
  'Color',
  'NroMotor',
  'NroChasis',
  'Carga',
  'UnidadCarga',
  'NroSerieVIN',
  'PesoBruto',
  'UnidadPeso',
  'Traccion',
  'PotenciaMotor',
  'UnidadPotencia',
  'Carroceria',
  'OtraCarroceria',
  'NroEjesDisponibles',
  'TipoDocumento',
  'NroDocumento',
  'NaturalezaAdquisicion',
  'LugarDocumento',
  'FechaDocumento',
  'RutEmisorDocumento',
  'AvaluoFiscal',
  'DerechoMunicipal',
  'RutPropietarioActual',
  'NombreRazonSocialPropietarioActual',
  'RutAdquirente',
  'NombreRazonSocialAdquirente',
  'DireccionAdquirente',
  'NumeroDireccionAdquirente',
  'ComplementoDireccionAdquirente',
  'ComunaAdquirente',
  'CiudadAdquirente',
  'ClaveCorreo',
  'FechaAlerta',
  'FechaDigitado',
  'FechaSolicitudRNVM',
  'Oficina',
  'NroVIN',
  'Material',
  'RutMeroTenedor',
  'NombreRazonSocialMeroTenedor',
  'FechaAnotacion',
  'FechaSolicitudBanco',
  'TituloMeraTenencia',
  'CalidadMeroTenedor',
  'RutSolicitante',
  'Tribunal',
  'AnoCausa',
  'Folio',
  'TelefonoSolicitante',
  'Comentario2',
  'CorrelativoEntrega',
  'Origen',
  'Autori',
  'TieneInscripcionOriginal2',
  'AnotacionMeraTenencia',
  'AnotacionProhibiciones',
  'DeclaracionJurada',
  'MandatoCiaSeguro',
  'CopiaContratoLeasing',
  'FechaCargaLimbo',
  'EstadoAlzamiento',
  'ValorTramita',
  'EstadoMT',
  'NroOperacionMT',
  'EstadoPrimera',
  'ValorNotaria',
  'ValorTransferencia',
  'ValorCAV',
  'ValorAlzamientoTransferencia',
  'ValordespachoCorreo',
  'VctoCtoL',
  'CodigoCliente',
  'TieneTAG',
  'FechaIngresoTAG',
  'Contacto',
  'TelefonoContacto',
  'CodigoDespachoCorreo',
] as const;

export type CampoDvd = (typeof CAMPOS_DVD)[number];
export type FilaDvd = Record<CampoDvd, Valor>;

const filaDvd = z.object(
  Object.fromEntries(CAMPOS_DVD.map((c) => [c, valor])) as Record<CampoDvd, typeof valor>,
);

/** spListaArchivosDVD takes -1 for an unused filter, as the ASP sent it. */
const SIN_FILTRO = -1;

export function createGeneraDvdRepository(db: ProcExecutor) {
  return {
    async lista(clienteId: number, f: FiltrosDvd): Promise<FilaDvd[]> {
      const { rows } = await execProc<unknown>(db, PROC, {
        TipoSolicitudID: { type: sql.VarChar(1), value: f.producto },
        ClienteID: { type: sql.SmallInt, value: clienteId },
        Mes: { type: sql.SmallInt, value: f.mes },
        anoProceso: { type: sql.Int, value: f.ano },
        CorrelativoInicio: { type: sql.SmallInt, value: f.correlativoInicio ?? SIN_FILTRO },
        // Without a final number, the initial one alone (the ASP sent -1 and found nothing).
        CorrelativoFin: {
          type: sql.SmallInt,
          value: f.correlativoFin ?? f.correlativoInicio ?? SIN_FILTRO,
        },
        NroOperacion: { type: sql.Numeric(18, 0), value: f.nroOperacion ?? SIN_FILTRO },
      });
      return rows.map((row) => parseRow(PROC, filaDvd, row));
    },
  };
}

export type GeneraDvdRepository = ReturnType<typeof createGeneraDvdRepository>;
