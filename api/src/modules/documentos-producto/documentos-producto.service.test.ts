import { describe, expect, it, vi } from 'vitest';
import type {
  DocumentoProductoRow,
  DocumentosProductoRepository,
} from './documentos-producto.repository.js';
import { createDocumentosProductoService, nombrePdf } from './documentos-producto.service.js';

function setup(rows: DocumentoProductoRow[]) {
  const guardar = vi.fn(({ id }: { id: number | null }) => Promise.resolve(id ?? 99));
  const eliminar = vi.fn(() => Promise.resolve());
  const repository: DocumentosProductoRepository = {
    lista: (_clienteId, producto) =>
      Promise.resolve(rows.filter((r) => producto === '' || r.producto === producto)),
    guardar,
    eliminar,
  };
  const service = createDocumentosProductoService(repository, {
    etiquetaPdf: 'PROPUESTAS',
    noEncontrado: 'La propuesta no existe',
  });
  return { guardar, eliminar, service };
}

const propias: DocumentoProductoRow[] = [
  { id: 7, producto: 'T', descripcion: 'Leasing', pdf: 'T2_PROPUESTAS_Leasing' },
  { id: 3, producto: 'P', descripcion: 'Crédito', pdf: null },
];

describe('nombrePdf', () => {
  it('follows the rule of frmPropuestas.asp and frmContratos.asp', () => {
    expect(nombrePdf('PROPUESTAS', 'T', 2, 'Leasing operativo 2026')).toBe(
      'T2_PROPUESTAS_Leasing_operativo_2026',
    );
    expect(nombrePdf('CONTRATOANEXO', 'P', 3, 'Anexo 1')).toBe('P3_CONTRATOANEXO_Anexo_1');
  });
});

describe('DocumentosProductoService', () => {
  it('lists the proposals of the client by id, with the product name', async () => {
    const { service } = setup(propias);
    expect(await service.lista(2)).toEqual([
      {
        id: 3,
        producto: 'P',
        productoNombre: 'Primera Inscripción',
        descripcion: 'Crédito',
        pdf: null,
      },
      {
        id: 7,
        producto: 'T',
        productoNombre: 'Transferencia',
        descripcion: 'Leasing',
        pdf: 'T2_PROPUESTAS_Leasing',
      },
    ]);
  });

  it('shows an unknown product code as is', async () => {
    const { service } = setup([{ id: 1, producto: 'X', descripcion: 'Vieja', pdf: null }]);
    expect((await service.lista(2))[0]?.productoNombre).toBe('X');
  });

  it('creates with id -1 semantics, the PDF name and the client of the session', async () => {
    const { service, guardar } = setup([
      ...propias,
      {
        id: 99,
        producto: 'A',
        descripcion: 'Nueva propuesta',
        pdf: 'A2_PROPUESTAS_Nueva_propuesta',
      },
    ]);
    const creada = await service.crear(2, { producto: 'A', descripcion: 'Nueva propuesta' });
    expect(guardar).toHaveBeenCalledWith({
      id: null,
      clienteId: 2,
      producto: 'A',
      descripcion: 'Nueva propuesta',
      pdf: 'A2_PROPUESTAS_Nueva_propuesta',
    });
    expect(creada.id).toBe(99);
  });

  it('refuses to read, modify or delete a proposal of another client', async () => {
    const { service, guardar, eliminar } = setup(propias);
    await expect(service.obtener(2, 500)).rejects.toMatchObject({ status: 404 });
    await expect(
      service.modificar(2, 500, { producto: 'P', descripcion: 'x' }),
    ).rejects.toMatchObject({ status: 404 });
    await expect(service.eliminar(2, 500)).rejects.toMatchObject({ status: 404 });
    expect(guardar).not.toHaveBeenCalled();
    expect(eliminar).not.toHaveBeenCalled();
  });

  it('modifies and deletes its own proposals', async () => {
    const { service, guardar, eliminar } = setup(propias);
    await service.modificar(2, 7, { producto: 'M', descripcion: 'Otra' });
    expect(guardar).toHaveBeenCalledWith(
      expect.objectContaining({ id: 7, producto: 'M', pdf: 'M2_PROPUESTAS_Otra' }),
    );
    await service.eliminar(2, 3);
    expect(eliminar).toHaveBeenCalledWith(3);
  });
});
