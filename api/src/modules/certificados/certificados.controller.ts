import type { RequestHandler } from 'express';
import { filtroSp } from '../productos/productos.service.js';
import { PAGE_SIZE_ASP } from '../productos/productos.schemas.js';
import type { ProductosRepository } from '../productos/productos.repository.js';
import { getAuth, getCliente } from '../../middleware/auth.js';
import { getValidated } from '../../middleware/validate.js';
import { ForbiddenError, NotFoundError } from '../../shared/errors.js';
import { hasPermission } from '../permissions/permissions.js';
import {
  PRODUCTOS_CERTIFICADO,
  emitirSchemas,
  imagenSchemas,
  masivosSchemas,
} from './certificados.schemas.js';
import type { CertificadosService } from './certificados.service.js';

const TIPO_IMAGEN = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' } as const;

export function createCertificadosController(
  service: CertificadosService,
  productos: ProductosRepository,
) {
  /** POST: opening a certificate adds 1 to the correlativo, as the ASP did. */
  const emitir: RequestHandler = async (req, res) => {
    const { params, body } = getValidated(res, emitirSchemas);
    const producto = PRODUCTOS_CERTIFICADO[params.producto];
    if (!hasPermission(getAuth(req).user.perfil, producto.permiso)) throw new ForbiddenError();
    if (!(producto.tipos as readonly string[]).includes(params.tipo)) {
      throw new NotFoundError('Este formulario no tiene ese certificado.');
    }
    const certificado = await service.emitir(getCliente(req).id, params.tipo, body.maestroId);
    res.set('Cache-Control', 'no-store').json(certificado);
  };

  const imagen: RequestHandler = async (req, res) => {
    const { params } = getValidated(res, imagenSchemas);
    const contenido = await service.imagen(getCliente(req).id, params.nombre);
    const extension = params.nombre.split('.').pop()?.toLowerCase() as keyof typeof TIPO_IMAGEN;
    res
      .set('Cache-Control', 'private, max-age=300')
      .set('Content-Type', TIPO_IMAGEN[extension])
      .send(contenido);
  };

  /**
   * Certificados Masivos (button of Productos): the first 120 records of the list filter, as
   * certificadosmasivos.asp (it always read the first page of the filter).
   */
  const masivos: RequestHandler = async (req, res) => {
    const { query } = getValidated(res, masivosSchemas);
    const clienteId = getCliente(req).id;
    const { rows } = await productos.lista(filtroSp(clienteId, query), 1, PAGE_SIZE_ASP);
    const certificados = await service.masivos(
      clienteId,
      rows.map((r) => Number(r.MaestroID)),
    );
    res.set('Cache-Control', 'no-store').json({ certificados });
  };

  return { emitir, imagen, masivos };
}
