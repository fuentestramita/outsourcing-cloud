import type { Request } from 'express';
import { getAuth, getCliente } from '../../middleware/auth.js';
import type { Permission } from '../permissions/permissions.js';
import type { ArchivosService, ContextoEnlace, EnlaceArchivo } from './archivos.service.js';

/** Shared folder of the bank documents (Liquidaciones, Facturas, Control de entregas). */
export const CARPETA_DOCUMENTOS_BANCO = 'DOCUMENTOS BANCO';

/** Links of a screen of the active client: valid for this user, client and permission. */
export interface ContextoCliente extends ContextoEnlace {
  clienteId: number;
  /** The client's folder on the file server: its name, as the ASP used Session("NombreCliente"). */
  carpeta: string;
}

export function contextoCliente(req: Request, permiso: Permission): ContextoCliente {
  const cliente = getCliente(req);
  return { userId: getAuth(req).user.id, clienteId: cliente.id, carpeta: cliente.nombre, permiso };
}

/**
 * Links of the active client's files, by name: for each key, the file names to try in order
 * (empty = no file). One call to the file service for all of them.
 */
export async function enlacesCliente<K extends string>(
  archivos: ArchivosService,
  contexto: ContextoCliente,
  candidatos: Record<K, string[]>,
): Promise<Record<K, EnlaceArchivo | null>> {
  const claves = Object.keys(candidatos) as K[];
  const enlaces = await archivos.enlaces(
    contexto,
    claves.map((clave) => ({ carpeta: contexto.carpeta, candidatos: candidatos[clave] })),
  );
  return Object.fromEntries(claves.map((clave, i) => [clave, enlaces[i] ?? null])) as Record<
    K,
    EnlaceArchivo | null
  >;
}

/** "<prefijo><ppu>.pdf" and then "<ppu>.pdf": how the product forms of the ASP look up their PDF. */
export const pdfDePlaca = (prefijo: string, ppu: string | null): string[] => {
  const placa = (ppu ?? '').trim();
  return placa ? [`${prefijo}${placa}.pdf`, `${placa}.pdf`] : [];
};

/** "<producto>E<correlativo>-<año>.pdf": the delivery PDF that lstPDFEntrega.asp looks for. */
export const pdfEntrega = (producto: string, correlativo: number, ano: number): string =>
  `${producto}E${String(correlativo)}-${String(ano)}.pdf`;

/** A single name, or none when the value it comes from is empty. */
export const pdfUnico = (valor: string | null | undefined, prefijo = ''): string[] => {
  const v = (valor ?? '').trim();
  return v ? [`${prefijo}${v}.pdf`] : [];
};
