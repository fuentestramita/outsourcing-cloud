import { z } from 'zod';
import { enlaceArchivoSchema } from '../../shared/lib/archivos';
import { claveFecha, esFechaValida } from '../../shared/lib/fecha';
import { CODIGOS_PRODUCTO } from '../../shared/lib/productos';
import { limpiarRut } from '../../shared/lib/rut';

export const TODOS = 'todos';
export const DESPACHO_CORREO = 'C';
/** "-- Mantener --" of "Asignar Año Filtro". */
export const MANTENER = 'mantener';

/** Answer of GET /api/productos: the columns of the product and each row already formatted. */
export const paginaProductosSchema = z.object({
  vista: z.enum(CODIGOS_PRODUCTO),
  columnas: z.array(
    z.object({
      titulo: z.string(),
      tipo: z.enum(['monto', 'pdf']).optional(),
      abreFormulario: z.boolean().optional(),
    }),
  ),
  items: z.array(
    z.object({
      id: z.number(),
      /** What the columns with `abreFormulario` need to open the product form. */
      registro: z.object({ producto: z.string(), ppu: z.string() }),
      celdas: z.array(z.string()),
      /** By column position: the PDF cells whose file exists. */
      enlaces: z.record(z.string(), enlaceArchivoSchema),
    }),
  ),
  total: z.number(),
  page: z.number(),
  pageSize: z.number(),
});

export type PaginaProductos = z.infer<typeof paginaProductosSchema>;
export type FilaProducto = PaginaProductos['items'][number];

export const estadosSchema = z.object({
  items: z.array(z.object({ id: z.number(), nombre: z.string() })),
});

export const eliminadosSchema = z.object({ eliminados: z.number() });
export const asignadosSchema = z.object({ asignados: z.number() });

const fecha = z
  .string()
  .trim()
  .refine((v) => v === '' || esFechaValida(v), { error: 'Fecha no válida (dd/mm/aaaa)' });

const correlativo = z
  .string()
  .trim()
  .regex(/^\d{0,5}$/, 'Solo números, hasta 5 dígitos')
  .refine((v) => v === '' || Number(v) > 0, 'Debe ser mayor que 0');

const texto = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo ${String(max)} caracteres`);

const RANGOS_FECHA = [
  ['digitacionDesde', 'digitacionHasta'],
  ['recepcionDesde', 'recepcionHasta'],
  ['ingresoRnvmDesde', 'ingresoRnvmHasta'],
  ['cargaBancoDesde', 'cargaBancoHasta'],
] as const;

/** Filter form: same limits and rules as the API (api/src/modules/productos/*.schemas.ts). */
export const filtrosSchema = z
  .object({
    producto: z.string(),
    soloAlerta: z.boolean(),
    anos: z.array(z.string()).min(1, 'Seleccione al menos un año'),
    ppu: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9]{0,8}$/, 'Solo letras y números, hasta 8'),
    nroOperacion: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9-]{0,15}$/, 'Solo letras, números y guion, hasta 15'),
    tag: z.boolean(),
    digitacionDesde: fecha,
    digitacionHasta: fecha,
    recepcionDesde: fecha,
    recepcionHasta: fecha,
    ingresoRnvmDesde: fecha,
    ingresoRnvmHasta: fecha,
    cargaBancoDesde: fecha,
    cargaBancoHasta: fecha,
    correlativoDesde: correlativo,
    correlativoHasta: correlativo,
    rut: z
      .string()
      .trim()
      .refine((v) => v === '' || /^\d{6,8}[0-9K]$/.test(limpiarRut(v)), {
        error: 'RUT no válido (ej.: 12.345.678-5)',
      }),
    correlativoCarga: z.string(),
    nroDocumento: z
      .string()
      .trim()
      .regex(/^\d{0,10}$/, 'Solo números, hasta 10 dígitos'),
    estados: z.array(z.string()),
    origen: texto(50),
    sla: texto(10),
    solicitaDespacho: z.boolean(),
    chkRut: z.boolean(),
    chkEc: z.boolean(),
    chkF88: z.boolean(),
  })
  .superRefine((f, ctx) => {
    for (const [desde, hasta] of RANGOS_FECHA) {
      const d = f[desde];
      const h = f[hasta];
      if (!d && h) {
        ctx.addIssue({ code: 'custom', path: [desde], message: 'Ingrese la fecha inicial' });
      }
      if (d && h && esFechaValida(d) && esFechaValida(h) && claveFecha(d) > claveFecha(h)) {
        ctx.addIssue({
          code: 'custom',
          path: [hasta],
          message: 'Debe ser igual o posterior a la fecha inicial',
        });
      }
    }
    if (
      f.correlativoDesde &&
      f.correlativoHasta &&
      Number(f.correlativoDesde) > Number(f.correlativoHasta)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['correlativoHasta'],
        message: 'Debe ser mayor o igual que el correlativo inicial',
      });
    }
    if (f.producto === DESPACHO_CORREO) {
      if (!f.anos.includes(TODOS) && f.anos.length > 1) {
        ctx.addIssue({
          code: 'custom',
          path: ['anos'],
          message: 'Despacho Correo admite un solo año o Todos',
        });
      }
      if (f.estados.length > 1) {
        ctx.addIssue({
          code: 'custom',
          path: ['estados'],
          message: 'Despacho Correo admite un solo estado',
        });
      }
    }
  });

export type Filtros = z.infer<typeof filtrosSchema>;

/** Filters as the API takes them (query string); they live in the URL. */
export type FiltrosProducto = Record<string, string>;

const ALGUN_DATO = 'Marque o escriba al menos un dato para asignar';

/** "Asignar automáticamente" (same limits as the API). */
export const asignacionSchema = z
  .object({
    fechaIngresoRnvm: z.boolean(),
    fechaAnotacion: z.boolean(),
    anoFiltro: z.string(),
    origen: texto(20),
    asignaFolio: z.boolean(),
    folio: z
      .string()
      .trim()
      .regex(/^\d{0,16}$/, 'Solo números, hasta 16 dígitos'),
    asignaOficina: z.boolean(),
    oficina: texto(50),
    observaciones: texto(20),
    reenviarLimbo: z.boolean(),
    correlativoEntrega: z
      .string()
      .trim()
      .regex(/^\d{0,9}$/, 'Solo números'),
    enviarRegistro: z.boolean(),
    estado: z.string(),
    claveCorreo: texto(20),
    sla: texto(10),
  })
  .refine(
    (d) =>
      d.fechaIngresoRnvm ||
      d.fechaAnotacion ||
      d.anoFiltro !== MANTENER ||
      d.origen ||
      d.asignaFolio ||
      d.asignaOficina ||
      d.observaciones ||
      d.reenviarLimbo ||
      d.correlativoEntrega ||
      d.enviarRegistro ||
      d.estado ||
      d.claveCorreo ||
      d.sla,
    { path: ['fechaIngresoRnvm'], error: ALGUN_DATO },
  );

export type Asignacion = z.infer<typeof asignacionSchema>;

export const asignacionVacia: Asignacion = {
  fechaIngresoRnvm: false,
  fechaAnotacion: false,
  anoFiltro: MANTENER,
  origen: '',
  asignaFolio: false,
  folio: '',
  asignaOficina: false,
  oficina: '',
  observaciones: '',
  reenviarLimbo: false,
  correlativoEntrega: '',
  enviarRegistro: false,
  estado: '',
  claveCorreo: '',
  sla: '',
};

/** Body of POST /api/productos/asignar. */
export function datosAsignacion(d: Asignacion) {
  return {
    ...d,
    anoFiltro:
      d.anoFiltro === MANTENER || d.anoFiltro === TODOS ? d.anoFiltro : Number(d.anoFiltro),
    estado: d.estado === '' ? null : Number(d.estado),
  };
}
