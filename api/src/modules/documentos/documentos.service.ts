import { NotFoundError } from '../../shared/errors.js';
import type { ColumnaExcel } from '../../shared/excel.js';
import { enlacesCliente, type ContextoCliente } from '../archivos/archivos.contexto.js';
import type { ArchivosService, EnlaceArchivo } from '../archivos/archivos.service.js';
import type {
  DespachoRow,
  DocumentoListaRow,
  DocumentoRow,
  DocumentosRepository,
} from './documentos.repository.js';
import type {
  DatosDocumento,
  FiltrosDocumentos,
  ListaDocumentosQuery,
} from './documentos.schemas.js';

export interface DocumentoListado {
  id: number;
  rutCliente: string;
  nroOperacion: string;
  fechaRecepcionBanco: string;
  codigoDespachoCorreo: string;
  claveCorreo: string;
  estadoEntrega: boolean;
  observacion: string;
  /** "Excel ChilExpress" mark. */
  chileExpress: boolean;
  /** Expected PDF names, in the active client's folder as the ASP. */
  pdfDespachoCorreo: string | null;
  pdfChileExpress: string | null;
}

/** A row of the list: with the links to its PDFs when the files exist. */
export interface FilaDocumento extends DocumentoListado {
  enlaceDespachoCorreo: EnlaceArchivo | null;
  enlaceChileExpress: EnlaceArchivo | null;
}

export interface PaginaDocumentos {
  items: FilaDocumento[];
  total: number;
  page: number;
  pageSize: number;
}

export interface Documento extends DatosDocumento {
  /** null when the operation has no document yet (search by operation). */
  id: number | null;
  codigoDespachoCorreo: string;
  fechaDigitado: string;
  fechaEntrega: string;
  /** Expected PDF names; the links come from GET /:id/archivos. */
  pdfEntrega: string | null;
  pdfChileExpress: string | null;
}

export interface DireccionCliente {
  razonSocial: string;
  direccion: string;
  numero: string;
  complemento: string;
  comuna: string;
  ciudad: string;
}

/** Rows read per block when exporting: memory stays bounded however many documents match. */
export const BLOQUE_EXCEL = 5000;

const t = (valor: string | null): string => (valor ?? '').trim();

/** As the ASP: "<código sin espacios>.pdf" and "D<clave sin espacios>.pdf". */
const nombrePdf = (prefijo: string, codigo: string): string | null =>
  codigo === '' ? null : `${prefijo}${codigo.replaceAll(' ', '')}.pdf`;

const ENTREGADA = 'Entrega Efectuada';

/** Same headers as the file vwDocumentosExcel.asp generated. */
export const COLUMNAS_EXCEL: readonly ColumnaExcel<DocumentoListaRow>[] = [
  { titulo: 'Fecha Recepción Banco', ancho: 12, valor: (r) => t(r.FechaRecepcionBanco) },
  { titulo: 'Nro.Operación', ancho: 14, valor: (r) => t(r.NroOperacion) },
  { titulo: 'Estado Entrega', ancho: 18, valor: (r) => (r.EstadoEntrega ? ENTREGADA : '') },
  { titulo: 'Código Despacho Correo', ancho: 22, valor: (r) => t(r.CodigoDespachoCorreo) },
  { titulo: 'Código ChileExpress', ancho: 18, valor: (r) => t(r.ClaveCorreo) },
  { titulo: 'Rut Cliente', ancho: 13, valor: (r) => t(r.RutCliente) },
  { titulo: 'Razón Social', ancho: 36, valor: (r) => t(r.RazonSocialCliente) },
  { titulo: 'Dirección', ancho: 36, valor: (r) => t(r.DireccionCliente) },
  { titulo: 'Número', ancho: 9, valor: (r) => t(r.NumeroDireccionCliente) },
  { titulo: 'Complemento', ancho: 20, valor: (r) => t(r.ComplementoDireccionCliente) },
  { titulo: 'Comuna', ancho: 18, valor: (r) => t(r.ComunaCliente) },
  { titulo: 'Ciudad', ancho: 18, valor: (r) => t(r.CiudadCliente) },
  { titulo: 'Contacto', ancho: 24, valor: (r) => t(r.ContactoCliente) },
  { titulo: 'Teléfono', ancho: 14, valor: (r) => t(r.TelefonoContacto) },
  { titulo: 'E-Mail', ancho: 28, valor: (r) => t(r.EmailContacto) },
  { titulo: 'Observación Entrega', ancho: 28, valor: (r) => t(r.Observacion) },
  { titulo: 'Fecha Entrega Chilexpress', ancho: 12, valor: (r) => t(r.FechaEntregaChilexpress) },
];

function toListado(r: DocumentoListaRow): DocumentoListado {
  const codigo = t(r.CodigoDespachoCorreo);
  const clave = t(r.ClaveCorreo);
  return {
    id: r.MaestroDocumentoID,
    rutCliente: t(r.RutCliente),
    nroOperacion: t(r.NroOperacion),
    fechaRecepcionBanco: t(r.FechaRecepcionBanco),
    codigoDespachoCorreo: codigo,
    claveCorreo: clave,
    estadoEntrega: r.EstadoEntrega === true,
    observacion: t(r.Observacion),
    chileExpress: r.ChileExpress === true,
    pdfDespachoCorreo: nombrePdf('', codigo),
    pdfChileExpress: nombrePdf('D', clave),
  };
}

function observacionId(valor: string | null): number | null {
  const n = Number(t(valor));
  return t(valor) !== '' && Number.isInteger(n) && n >= 0 ? n : null;
}

function toDocumento(r: DocumentoRow): Documento {
  const codigo = t(r.CodigoDespachoCorreo);
  const clave = t(r.ClaveCorreo);
  return {
    id: r.MaestroDocumentoID,
    origen: t(r.Origen),
    nroOperacion: t(r.NroOperacion),
    fechaRecepcionBanco: t(r.FechaRecepcionBanco),
    rutCliente: t(r.RutCliente),
    razonSocial: t(r.RazonSocialCliente),
    direccion: t(r.DireccionCliente),
    numero: t(r.NumeroDireccionCliente),
    complemento: t(r.ComplementoDireccionCliente),
    comuna: t(r.ComunaCliente),
    ciudad: t(r.CiudadCliente),
    contacto: t(r.ContactoCliente),
    telefono: t(r.TelefonoContacto),
    email: t(r.EmailContacto),
    contratoLeasing: r.ContratoLeasing === true,
    cuponera: r.Cuponeras === true,
    escrituras: r.Escrituras === true,
    modificacion: r.Modificacion === true,
    imprimirParaDespacho: r.ImprimirParaDespachoCorreo === true,
    chileExpress: r.ChileExpress === true,
    estadoEntrega: r.EstadoEntrega === true,
    observacionCorreoId: observacionId(r.ObservacionCorreoID),
    claveCorreo: clave,
    fechaEntregaChilexpress: t(r.FechaEntregaChilexpress),
    codigoDespachoCorreo: codigo,
    fechaDigitado: t(r.FechaDigitado),
    fechaEntrega: t(r.FechaEntregaCorreo),
    pdfEntrega: nombrePdf('', codigo),
    pdfChileExpress: nombrePdf('D', clave),
  };
}

function documentoVacio(nroOperacion: string): Documento {
  return {
    id: null,
    origen: '',
    nroOperacion,
    fechaRecepcionBanco: '',
    rutCliente: '',
    razonSocial: '',
    direccion: '',
    numero: '',
    complemento: '',
    comuna: '',
    ciudad: '',
    contacto: '',
    telefono: '',
    email: '',
    contratoLeasing: false,
    cuponera: false,
    escrituras: false,
    modificacion: false,
    imprimirParaDespacho: false,
    chileExpress: false,
    estadoEntrega: false,
    observacionCorreoId: null,
    claveCorreo: '',
    fechaEntregaChilexpress: '',
    codigoDespachoCorreo: '',
    fechaDigitado: '',
    fechaEntrega: '',
    pdfEntrega: null,
    pdfChileExpress: null,
  };
}

/**
 * Rule of frmDocumento.asp: when the document has no contact yet, its empty fields are filled with
 * the mail dispatch load of the same operation (spDatosCargaDespacho). Nothing is saved until the
 * user presses Guardar.
 */
export function completarConDespacho(doc: Documento, despacho: DespachoRow | null): Documento {
  if (!despacho || doc.contacto !== '') return doc;
  const o = (actual: string, sugerido: string | null) => (actual === '' ? t(sugerido) : actual);
  return {
    ...doc,
    rutCliente: o(doc.rutCliente, despacho.RutCliente),
    razonSocial: o(doc.razonSocial, despacho.NombreRazonSocialCliente),
    direccion: o(doc.direccion, despacho.Direccion),
    comuna: o(doc.comuna, despacho.Comuna),
    ciudad: o(doc.ciudad, despacho.Ciudad),
    contacto: o(doc.contacto, despacho.Contacto),
    telefono: o(doc.telefono, despacho.TelefonoContacto),
    email: o(doc.email, despacho.EmailContacto),
  };
}

const NO_EXISTE = 'El documento no existe';

/*
 * Documents are not filtered by client: the ASP lists every document and 91% of the rows have no
 * ClienteID (user decision, 2026-12-15). A new document is stored with the active client, as the ASP.
 */
const candidato = (nombre: string | null): string[] => (nombre ? [nombre] : []);

export function createDocumentosService(
  repository: DocumentosRepository,
  archivos: ArchivosService,
) {
  function filtro(q: FiltrosDocumentos) {
    return {
      nroOperacion: q.nroOperacion ?? '',
      rut: q.rut ?? '',
      soloEntregados: q.soloEntregados,
      desde: q.desde ?? '',
      hasta: q.hasta ?? '',
    };
  }

  async function porId(id: number): Promise<Documento> {
    const row = (await repository.datos(id, '')).find((r) => r.MaestroDocumentoID === id);
    if (!row) throw new NotFoundError(NO_EXISTE);
    return toDocumento(row);
  }

  async function obtener(id: number): Promise<Documento> {
    const doc = await porId(id);
    if (doc.nroOperacion === '') return doc;
    return completarConDespacho(doc, await repository.despacho(doc.nroOperacion));
  }

  async function guardar(clienteId: number, id: number | null, d: DatosDocumento) {
    const guardado = await repository.guardar({
      ...d,
      id,
      clienteId,
      fechaRecepcionBanco: d.fechaRecepcionBanco || null,
      fechaEntregaChilexpress: d.fechaEntregaChilexpress || null,
      observacionCorreo: d.observacionCorreoId === null ? '-1' : String(d.observacionCorreoId),
    });
    return porId(guardado);
  }

  return {
    /** As the ASP, the PDFs are looked up in the active client's folder whatever the row's client. */
    async lista(contexto: ContextoCliente, q: ListaDocumentosQuery): Promise<PaginaDocumentos> {
      const { rows, total } = await repository.lista({
        ...filtro(q),
        antesDeId: -1,
        page: q.page,
        pageSize: q.pageSize,
      });
      const items = rows.map(toListado);
      const enlaces = await archivos.enlaces(
        contexto,
        items.flatMap((d) => [
          { carpeta: contexto.carpeta, candidatos: candidato(d.pdfDespachoCorreo) },
          { carpeta: contexto.carpeta, candidatos: candidato(d.pdfChileExpress) },
        ]),
      );
      return {
        items: items.map((d, i) => ({
          ...d,
          enlaceDespachoCorreo: enlaces[2 * i] ?? null,
          enlaceChileExpress: enlaces[2 * i + 1] ?? null,
        })),
        total,
        page: q.page,
        pageSize: q.pageSize,
      };
    },

    /** Links of the PDFs of frmDocumento.asp, only those that exist. */
    async archivos(contexto: ContextoCliente, id: number) {
      const doc = await porId(id);
      return enlacesCliente(archivos, contexto, {
        pdfEntrega: candidato(doc.pdfEntrega),
        pdfChileExpress: candidato(doc.pdfChileExpress),
      });
    },

    /** Every matching row, read in blocks of BLOQUE_EXCEL by id (newest first). */
    async *excel(q: FiltrosDocumentos): AsyncGenerator<DocumentoListaRow> {
      let antesDeId = -1;
      for (;;) {
        const { rows } = await repository.lista({
          ...filtro(q),
          antesDeId,
          page: 1,
          pageSize: BLOQUE_EXCEL,
        });
        yield* rows;
        const ultimo = rows.at(-1);
        if (rows.length < BLOQUE_EXCEL || !ultimo) return;
        antesDeId = ultimo.MaestroDocumentoID;
      }
    },

    obtener,

    /** frmDocumento.asp "buscar": the document of the operation, or a new one filled from the dispatch load. */
    async buscar(nroOperacion: string): Promise<Documento> {
      const rows = await repository.datos(-1, nroOperacion);
      // The procedure has no order: the newest document of the operation is taken.
      const row = rows.reduce<DocumentoRow | undefined>(
        (max, r) => (max && max.MaestroDocumentoID > r.MaestroDocumentoID ? max : r),
        undefined,
      );
      const despacho = await repository.despacho(nroOperacion);
      if (!row && !despacho)
        throw new NotFoundError('No existe un documento con ese N° de operación');
      return completarConDespacho(row ? toDocumento(row) : documentoVacio(nroOperacion), despacho);
    },

    crear: (clienteId: number, d: DatosDocumento) => guardar(clienteId, null, d),

    async modificar(clienteId: number, id: number, d: DatosDocumento) {
      await porId(id);
      return guardar(clienteId, id, d);
    },

    async eliminar(id: number) {
      await porId(id);
      await repository.eliminar(id);
    },

    observaciones: () => repository.observaciones(),

    /** "?" button next to the RUT: the last address registered for it in any product. */
    async direccion(rut: string): Promise<DireccionCliente | null> {
      const r = await repository.direccion(rut);
      if (!r) return null;
      return {
        razonSocial: t(r.RAZONSOCIAL),
        direccion: t(r.DIRECCION),
        numero: t(r.NUMERO),
        complemento: t(r.COMPLEMENTO),
        comuna: t(r.COMUNA),
        ciudad: t(r.CIUDAD),
      };
    },

    /** "Asignar": ChileExpress code for the chosen documents; then every "Excel ChilExpress" mark is cleared. */
    async asignarChileExpress(ids: readonly number[], claveCorreo: string) {
      return { actualizados: await repository.asignarChileExpress(ids, claveCorreo) };
    },
  };
}

export type DocumentosService = ReturnType<typeof createDocumentosService>;
