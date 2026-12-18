import { z } from 'zod';
import type { Permission } from '../permissions/permissions.js';

/**
 * Printed forms of Primera Inscripción and Transferencia, filled on top of the official form:
 * printSolicitud.asp, printSolicitudTransfer.asp, printTGR23.asp, printAlzamientoTransferencia.asp,
 * printAlzamiento.asp (Formulario Alzamiento) and printSolicitudMeraTenencia.asp (Mera Tenencia and
 * Reingreso Mera Tenencia). Each needs the permission of one of the forms that print it.
 */
export const DOCUMENTOS_IMPRESO = {
  solicitudPrimeraInscripcion: { permisos: ['primeraInscripcion.ver'] },
  solicitudTransferencia: { permisos: ['transferencia.ver'] },
  tgr23: { permisos: ['transferencia.ver'] },
  solicitudAlzamiento: { permisos: ['transferencia.ver'] },
  alzamiento: { permisos: ['alzamiento.ver'] },
  solicitudMeraTenencia: { permisos: ['meraTenencia.ver', 'reingresoMeraTenencia.ver'] },
} as const satisfies Record<string, { permisos: readonly Permission[] }>;

export type DocumentoImpreso = keyof typeof DOCUMENTOS_IMPRESO;

const documento = z.enum(
  Object.keys(DOCUMENTOS_IMPRESO) as [DocumentoImpreso, ...DocumentoImpreso[]],
);

export const impresoSchemas = {
  params: z.object({ documento, maestroId: z.coerce.number().int().positive() }).strict(),
};

/** Blank official forms used as background (api/assets/impresos); the TGR23 is pre-printed paper. */
export const FONDOS_IMPRESO = [
  'solicitud.jpg',
  'solicitud-transferencia.jpg',
  'alzamiento.jpg',
] as const;

export const fondoSchemas = {
  params: z.object({ nombre: z.enum(FONDOS_IMPRESO) }).strict(),
};

const texto = z.string().trim().max(200);

/**
 * Private data of the printouts (IMPRESOS_DIR/impresos.json): the solicitante and amounts that
 * constantes.asp had fixed and the notaries that printTGR23.asp had fixed. Personal data, kept outside the repository.
 */
export const datosImpresosSchema = z
  .object({
    solicitante: z
      .object({
        nombre: texto,
        domicilio: texto,
        run: texto,
        telefono: texto,
        // Only the Mera Tenencia solicitud prints them.
        comuna: texto.default(''),
        mail: texto.default(''),
      })
      .strict(),
    // "Dº Inscripción" and "Total" of the Mera Tenencia solicitud (cnsDInscripcion and
    // cnsTotalDInscripcion of constantes.asp), printed as written.
    meraTenencia: z
      .object({ derechoInscripcion: texto, total: texto })
      .strict()
      .default({ derechoInscripcion: '', total: '' }),
    notarios: z
      .array(
        z
          .object({
            id: z.number().int().positive(),
            nombre: texto,
            apellidoPaterno: texto,
            apellidoMaterno: texto,
            nombres: texto,
            calle: texto,
            numero: texto,
            complemento: texto.default(''),
            telefono: texto,
            ciudad: texto,
            rut: texto,
          })
          .strict(),
      )
      .default([]),
  })
  .strict();

export type DatosImpresos = z.output<typeof datosImpresosSchema>;
export type NotarioImpreso = DatosImpresos['notarios'][number];

/** Values ready to print, by name; the web places them on the form. */
export interface Impreso {
  documento: DocumentoImpreso;
  campos: Record<string, string>;
  /** TGR23 only: the notaries to choose from and the one of the record, if it is one of them. */
  notarios: NotarioImpreso[];
  notarioId: number | null;
}
