import sql from 'mssql';
import { z } from 'zod';
import { execProc, type ProcExecutor } from '../../db/exec-proc.js';
import { parseRow } from '../../db/row.js';

const PROC = {
  lista: 'spSelectDocumentos_v2',
  asignar: 'spAsignaCodigoDespachoCorreo_v2',
  datos: 'spDatosMaestroDocumento',
  guardar: 'spInsertDocumento',
  eliminar: 'spDeleteMaestroDocumento',
  despacho: 'spDatosCargaDespacho',
  observaciones: 'sp_selectObservacionesCorreo',
  direccion: 'spTraeUltimaDireccionCliente_v2',
} as const;

const ID = sql.Numeric(18, 0);
const texto = z.string().nullable();
const bit = z.boolean().nullable();

// spSelectDocumentos_v2 (db/scripts/014). Total is null on the export blocks (AntesDeID <> -1).
const filaLista = z.object({
  MaestroDocumentoID: z.coerce.number().int(),
  NroOperacion: texto,
  FechaRecepcionBanco: texto,
  CodigoDespachoCorreo: texto,
  RutCliente: texto,
  EstadoEntrega: bit,
  Observacion: texto,
  ChileExpress: bit,
  ClaveCorreo: texto,
  RazonSocialCliente: texto,
  DireccionCliente: texto,
  NumeroDireccionCliente: texto,
  ComplementoDireccionCliente: texto,
  ComunaCliente: texto,
  CiudadCliente: texto,
  ContactoCliente: texto,
  TelefonoContacto: texto,
  EmailContacto: texto,
  FechaEntregaChilexpress: texto,
  Total: z.coerce.number().int().nullable(),
});

export type DocumentoListaRow = z.infer<typeof filaLista>;

const filaDatos = z.object({
  MaestroDocumentoID: z.coerce.number().int(),
  NroOperacion: texto,
  FechaDigitado: texto,
  FechaRecepcionBanco: texto,
  CodigoDespachoCorreo: texto,
  RutCliente: texto,
  RazonSocialCliente: texto,
  DireccionCliente: texto,
  NumeroDireccionCliente: texto,
  ComplementoDireccionCliente: texto,
  ComunaCliente: texto,
  CiudadCliente: texto,
  ContactoCliente: texto,
  TelefonoContacto: texto,
  EmailContacto: texto,
  ImprimirParaDespachoCorreo: bit,
  EstadoEntrega: bit,
  ObservacionCorreoID: texto,
  ChileExpress: bit,
  ContratoLeasing: bit,
  Cuponeras: bit,
  Escrituras: bit,
  Modificacion: bit,
  ClaveCorreo: texto,
  FechaEntregaChilexpress: texto,
  FechaEntregaCorreo: texto,
  Origen: texto,
});

export type DocumentoRow = z.infer<typeof filaDatos>;

const filaDespacho = z.object({
  RutCliente: texto,
  NombreRazonSocialCliente: texto,
  Direccion: texto,
  Comuna: texto,
  Ciudad: texto,
  Contacto: texto,
  TelefonoContacto: texto,
  EmailContacto: texto,
});

export type DespachoRow = z.infer<typeof filaDespacho>;

const filaObservacion = z.object({
  ObservacionCorreoID: z.coerce.number().int(),
  Observacion: texto,
});

const filaDireccion = z.object({
  RAZONSOCIAL: texto,
  DIRECCION: texto,
  NUMERO: texto,
  COMPLEMENTO: texto,
  COMUNA: texto,
  CIUDAD: texto,
});

export type DireccionRow = z.infer<typeof filaDireccion>;

export interface FiltroLista {
  nroOperacion: string;
  rut: string;
  soloEntregados: boolean;
  /** dd/mm/aaaa or ''. */
  desde: string;
  hasta: string;
  /** -1 = from the newest; otherwise only ids below it (export blocks). */
  antesDeId: number;
  page: number;
  pageSize: number;
}

/** What spInsertDocumento stores. Texts go as '' and dates as null when empty. */
export interface GuardarDocumento {
  /** null for a new document. */
  id: number | null;
  clienteId: number;
  origen: string;
  nroOperacion: string;
  fechaRecepcionBanco: string | null;
  rutCliente: string;
  razonSocial: string;
  direccion: string;
  numero: string;
  complemento: string;
  comuna: string;
  ciudad: string;
  contacto: string;
  telefono: string;
  email: string;
  imprimirParaDespacho: boolean;
  estadoEntrega: boolean;
  /** '-1' = none, as the ASP sends it. */
  observacionCorreo: string;
  chileExpress: boolean;
  contratoLeasing: boolean;
  cuponera: boolean;
  escrituras: boolean;
  modificacion: boolean;
  claveCorreo: string;
  fechaEntregaChilexpress: string | null;
}

export interface DocumentosRepository {
  lista(filtro: FiltroLista): Promise<{ rows: DocumentoListaRow[]; total: number }>;
  /** By id (nroOperacion '') or by operation (id -1). */
  datos(id: number, nroOperacion: string): Promise<DocumentoRow[]>;
  guardar(datos: GuardarDocumento): Promise<number>;
  eliminar(id: number): Promise<void>;
  despacho(nroOperacion: string): Promise<DespachoRow | null>;
  observaciones(): Promise<{ id: number; texto: string }[]>;
  direccion(rut: string): Promise<DireccionRow | null>;
  /** Returns how many documents were updated. */
  asignarChileExpress(ids: readonly number[], claveCorreo: string): Promise<number>;
}

const statusId = z.object({ Status: z.coerce.number().int().positive() });
const statusCantidad = z.object({ Status: z.coerce.number().int().min(0) });

export function createDocumentosRepository(db: ProcExecutor): DocumentosRepository {
  return {
    async lista(f) {
      const { rows } = await execProc(db, PROC.lista, {
        NroOperacion: { type: sql.VarChar(15), value: f.nroOperacion },
        Rut: { type: sql.VarChar(13), value: f.rut },
        SoloEntregados: { type: sql.Bit, value: f.soloEntregados },
        FechaRecepcionInicio: { type: sql.VarChar(10), value: f.desde },
        FechaRecepcionFin: { type: sql.VarChar(10), value: f.hasta },
        AntesDeID: { type: ID, value: f.antesDeId },
        Pagina: { type: sql.Int, value: f.page },
        TamanoPagina: { type: sql.Int, value: f.pageSize },
      });
      const parsed = rows.map((value) => parseRow(PROC.lista, filaLista, value));
      return { rows: parsed, total: parsed[0]?.Total ?? 0 };
    },

    async datos(id, nroOperacion) {
      const { rows } = await execProc(db, PROC.datos, {
        MaestroDocumentoID: { type: ID, value: id },
        NroOperacion: { type: sql.VarChar(15), value: nroOperacion },
      });
      return rows.map((value) => parseRow(PROC.datos, filaDatos, value));
    },

    async guardar(d) {
      const { output } = await execProc(
        db,
        PROC.guardar,
        {
          ClienteID: { type: sql.SmallInt, value: d.clienteId },
          MaestroDocumentoID: { type: ID, value: d.id ?? -1 },
          NroOperacion: { type: sql.VarChar(12), value: d.nroOperacion },
          FechaRecepcionBanco: { type: sql.VarChar(10), value: d.fechaRecepcionBanco },
          RutCliente: { type: sql.VarChar(13), value: d.rutCliente },
          RazonSocialCliente: { type: sql.VarChar(255), value: d.razonSocial },
          DomicilioCliente: { type: sql.VarChar(255), value: d.direccion },
          NumDomicilioCliente: { type: sql.VarChar(50), value: d.numero },
          ComplementoCliente: { type: sql.VarChar(50), value: d.complemento },
          ComunaCliente: { type: sql.VarChar(60), value: d.comuna },
          CiudadCliente: { type: sql.VarChar(60), value: d.ciudad },
          Contacto: { type: sql.VarChar(128), value: d.contacto },
          TelefonoContacto: { type: sql.VarChar(60), value: d.telefono },
          EMailContacto: { type: sql.VarChar(128), value: d.email },
          ImprimirParaDespacho: { type: sql.Bit, value: d.imprimirParaDespacho },
          EstadoEntrega: { type: sql.Bit, value: d.estadoEntrega },
          ObservacionCorreo: { type: sql.VarChar(128), value: d.observacionCorreo },
          ChileExpress: { type: sql.Bit, value: d.chileExpress },
          ContratoLeasing: { type: sql.Bit, value: d.contratoLeasing },
          Cuponera: { type: sql.Bit, value: d.cuponera },
          Escrituras: { type: sql.Bit, value: d.escrituras },
          Modificacion: { type: sql.Bit, value: d.modificacion },
          ClaveCorreo: { type: sql.VarChar(50), value: d.claveCorreo },
          FechaEntregaChilexpress: { type: sql.VarChar(10), value: d.fechaEntregaChilexpress },
          Origen: { type: sql.VarChar(50), value: d.origen },
        },
        { Status: ID },
      );
      return parseRow(PROC.guardar, statusId, output).Status;
    },

    async eliminar(id) {
      await execProc(db, PROC.eliminar, { MaestroDocumentoID: { type: ID, value: id } });
    },

    async despacho(nroOperacion) {
      const { rows } = await execProc(db, PROC.despacho, {
        NOperacion: { type: sql.VarChar(15), value: nroOperacion },
      });
      return rows.length === 0 ? null : parseRow(PROC.despacho, filaDespacho, rows[0]);
    },

    async observaciones() {
      const { rows } = await execProc(db, PROC.observaciones);
      return rows.map((value) => {
        const r = parseRow(PROC.observaciones, filaObservacion, value);
        return { id: r.ObservacionCorreoID, texto: (r.Observacion ?? '').trim() };
      });
    },

    async direccion(rut) {
      const { rows } = await execProc(db, PROC.direccion, {
        Rut: { type: sql.VarChar(15), value: rut },
      });
      return rows.length === 0 ? null : parseRow(PROC.direccion, filaDireccion, rows[0]);
    },

    async asignarChileExpress(ids, claveCorreo) {
      const { output } = await execProc(
        db,
        PROC.asignar,
        {
          MaestroDocumentoIDs: { type: sql.VarChar(8000), value: ids.join(',') },
          ClaveCorreo: { type: sql.VarChar(50), value: claveCorreo },
        },
        { Status: sql.Int },
      );
      return parseRow(PROC.asignar, statusCantidad, output).Status;
    },
  };
}
