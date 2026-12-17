import sql from 'mssql';
import { z } from 'zod';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';
import type { ReimpresionQuery } from './despacho-correo.schemas.js';

const PROC = {
  despachos: 'spSelDespachosImpresion',
  limpiar: 'spLimpiaDespachoCorreo',
  limpiarDocumento: 'spLimpiaDespachoCorreoDocumento',
  lista: 'spListaImpresionDespachoCorreo',
} as const;

const texto = z.string().nullable();
/** bit columns: NULL counts as not checked. */
const si = z.coerce.boolean();

// spSelDespachosImpresion: Maestro rows (and MaestroDocumentos rows, TipoSolicitudID 'Z', whose
// MaestroID column is the MaestroDocumentoID). Only the columns the sheet uses.
const despacho = z.object({
  MaestroID: z.coerce.number().int(),
  codigodespachocorreo: texto,
  ClienteID: z.coerce.number().int(),
  Cliente: texto,
  PPU: texto,
  CorrelativoEntrega: z.coerce.number().int().nullable(),
  AnoCorrelativo: z.coerce.number().int().nullable(),
  NroOperacion: texto,
  TipoSolicitudID: z.string(),
  TipoSolicitud: texto,
  RazonSocialCliente: texto,
  DomicilioCliente: texto,
  NumDomicilioCliente: texto,
  ComplementoCliente: texto,
  ComunaCliente: texto,
  CiudadCliente: texto,
  Contacto: texto,
  TelefonoContacto: texto,
  chkFotocopiaLegalizada: si,
  chkFotocopiaLegalizadaDI: si,
  chk1U: si,
  chk2U: si,
  chk3U: si,
  chk4U: si,
  chkSolicitudPrimera: si,
  chkCertificadoLeasing: si,
  chkCertificadoCombustibles: si,
  chkContratoTelevia: si,
  chkConvenioPAC: si,
  chkDispositivoTelevia: si,
  chkContratoLeasing: si,
  chkPadron: si,
  SolicitudTransferencia: si,
  SolicitudAlzamiento: si,
  FacturaTransferencia: si,
  CertificadoAnotacionesVigentes: si,
  PagoF23TGR: si,
  BoletaNotaria: si,
  CesionDerechos: si,
  NroPlacas: z.coerce.number().int().nullable(),
  PendienteContrato: si,
  PendienteAnotacionMeratenencia: si,
  DespachoExterno: si,
  FotocopiaLegalizadaNotaCredito: si,
  FotocopiaLegalizadaCert5594: si,
  FotocopiaRUTBanco: si,
  Cuponeras: si,
  Escrituras: si,
  Modificacion: si,
  chkDetalleValores: si,
  chkCompraventa: si,
  chkOrdenJudicial: si,
  NombreRazonSocialAdquirente: texto,
  DireccionAdquirente: texto,
  NumeroDireccionAdquirente: texto,
  ComplementoDireccionAdquirente: texto,
  ComunaAdquirente: texto,
  CiudadAdquirente: texto,
  InformativoSeguro: si,
  ImprimirParaDespachoPadron: si,
  CodigoDespachoPadron: texto,
  chkPlacas: si,
});

export type DespachoRow = z.infer<typeof despacho>;

// spListaImpresionDespachoCorreo: one page of the client's Maestro rows with a dispatch code.
const fila = z.object({
  TotalRegistros: z.coerce.number().int(),
  MaestroID: z.coerce.number().int(),
  TipoSolicitud: texto,
  PPU: texto,
});

export type ReimpresionRow = z.infer<typeof fila>;

/** -1: every pending dispatch (mass print). */
export const TODOS_PENDIENTES = -1;

export interface DespachoCorreoRepository {
  despachos(maestroId: number): Promise<DespachoRow[]>;
  limpiar(maestroId: number): Promise<void>;
  limpiarDocumento(maestroDocumentoId: number): Promise<void>;
  lista(clienteId: number, q: ReimpresionQuery): Promise<{ rows: ReimpresionRow[]; total: number }>;
}

const id = (valor: number) => ({ type: sql.Numeric(18, 0), value: valor });

export function createDespachoCorreoRepository(db: ProcExecutor): DespachoCorreoRepository {
  return {
    async despachos(maestroId) {
      const { rows } = await execProc(db, PROC.despachos, { maestroID: id(maestroId) });
      return rows.map((value) => parseRow(PROC.despachos, despacho, value));
    },

    async limpiar(maestroId) {
      await execProc(db, PROC.limpiar, { MaestroID: id(maestroId) });
    },

    async limpiarDocumento(maestroDocumentoId) {
      await execProc(db, PROC.limpiarDocumento, { MaestroDocumentoID: id(maestroDocumentoId) });
    },

    async lista(clienteId, q) {
      // The procedure returns the rows from @Inicio to @Inicio + @Cantidad (both included).
      const { rows } = await execProc(db, PROC.lista, {
        ClienteID: id(clienteId),
        TipoSolicitudID: { type: sql.VarChar(1), value: q.producto ?? '' },
        AnoProceso: { type: sql.Int, value: q.ano },
        PPU: { type: sql.VarChar(8), value: q.ppu },
        Inicio: { type: sql.SmallInt, value: (q.page - 1) * q.pageSize + 1 },
        Cantidad: { type: sql.SmallInt, value: q.pageSize - 1 },
      });
      const parsed = rows.map((value) => parseRow(PROC.lista, fila, value));
      return { rows: parsed, total: parsed[0]?.TotalRegistros ?? 0 };
    },
  };
}
