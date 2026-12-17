import { describe, expect, it, vi } from 'vitest';
import type { ProcInputs } from '../../db/exec-proc.js';
import { CARGAS, type Contexto, type Producto } from './cargas.js';
import type { Celda } from './hoja.js';
import { FilaError, LectorFila } from './valores.js';

/** A row with the given cells (by column index); the rest empty. */
function fila(celdas: Record<number, Celda>, largo = 52): LectorFila {
  const valores = Array.from({ length: largo }, (_, i) => celdas[i] ?? null);
  return new LectorFila({ numero: 5, celdas: valores }, []);
}

function contexto(cambios: Partial<Contexto> = {}): Contexto {
  return { clienteId: 3, modo: -1, tipoVehiculo: vi.fn(() => Promise.resolve(7)), ...cambios };
}

const valores = (entradas: ProcInputs) =>
  Object.fromEntries(Object.entries(entradas).map(([k, v]) => [k, v.value]));

async function preparar(producto: Producto, celdas: Record<number, Celda>, ctx = contexto()) {
  return CARGAS[producto].preparar(fila(celdas), ctx);
}

describe('Mera Tenencia', () => {
  it('maps the columns of cargabanco.asp', async () => {
    const p = await preparar('M', {
      0: 'BCDF12X',
      1: 9876543,
      2: '2',
      3: 1234567,
      4: 8,
      7: 'x'.repeat(25),
      8: '0000',
      9: 'Mero Tenedor',
      10: 'OP-1',
      12: 1,
      13: '3',
      19: '15/03/2016',
      20: 2016,
    });
    expect(p).not.toBeNull();
    const v = valores(p?.entradas ?? {});
    expect(v).toMatchObject({
      ClienteID: 3,
      MaestroID: -1,
      PPU: 'BCDF12',
      NroOperacion: 'OP-1',
      TipoSolicitudID: 'M',
      RutPropietarioActual: '1234567-8',
      RutMeroTenedor: '9876543-2',
      RutSolicitante: '-',
      Tribunal: null,
      AnoCausa: null,
      TituloMeraTenenciaID: 1,
      CalidadMeraTenenciaID: 3,
      EstadoRNVMID: 6,
      FechaRecepcionBanco: '15/03/2016',
      AnoFiltro: 2016,
    });
    expect(Object.keys(v)).toHaveLength(39);
    expect(p?.historico).toEqual({
      tipo: 'M',
      ppu: 'BCDF12X',
      nroOperacion: 'OP-1',
      nroFactura: null,
    });
    expect(p?.duplicado).toEqual(['BCDF12X', 'OP-1', '9876543-2', 'Mero Tenedor']);
  });

  it('skips rows without N° documento and rejects text in a numeric column', async () => {
    expect(await preparar('M', { 0: 'BCDF12' })).toBeNull();
    await expect(preparar('M', { 10: 'OP', 12: 'uno' })).rejects.toThrow(FilaError);
  });
});

describe('Primera Inscripción', () => {
  it('maps the 52 columns, looks up the vehicle type and turns SI into bits', async () => {
    const tipoVehiculo = vi.fn(() => Promise.resolve(7));
    const ctx = contexto({ modo: -2, tipoVehiculo });
    const p = await preparar(
      'P',
      {
        0: 'N/A',
        1: 'OP-9',
        2: 'x'.repeat(25),
        3: 1234567,
        4: 8,
        7: 'AUTOMOVIL',
        41: 'si',
        42: 5,
        44: 'NO',
        51: 'SI',
      },
      ctx,
    );
    const v = valores(p?.entradas ?? {});
    expect(v).toMatchObject({
      MaestroID: -2,
      PPU: null,
      NroOperacion: 'OP-9',
      NroFactura: null,
      EstadoRNVMID: 1,
      TipoVehiculoID: 7,
      RutAdquirente: '1234567-8',
      SolicitaDespacho: true,
      F88: false,
      chkTAG: true,
      AnoFiltro: new Date().getFullYear(),
    });
    expect(Object.keys(v)).toHaveLength(54);
    expect(tipoVehiculo).toHaveBeenCalledWith('AUTOMOVIL');
    expect(await preparar('P', { 5: 'solo nombre' })).toBeNull();
  });
});

describe('Transferencia', () => {
  it('maps A–AF and the vehicle columns AG–AQ, with the ASP rules', async () => {
    const p = await preparar('T', {
      0: 'BCDF12',
      1: 'OP-2',
      2: 1500,
      3: 1234567,
      4: 8,
      5: 'Emisor SA',
      7: 'CAMIONETA',
      8: '1234567-8',
      17: 'Otro nombre',
      24: '7654321-0',
      25: 'SI',
      32: 'SI',
      37: 'Marca X',
    });
    const v = valores(p?.entradas ?? {});
    expect(v).toMatchObject({
      NroFactura: 1500,
      RUTEMISOR: '1234567-8',
      // Client = issuer: the issuer's name.
      RAZONSOCIALCLIENTE: 'Emisor SA',
      // Cesión de derechos: no buyer RUT.
      RUTADQUIRENTE: '',
      CESIONDERECHO: true,
      Limitaciones: true,
      MeraTenencia: false,
      TipoVehiculo: 'CAMIONETA',
      Marca: 'Marca X',
      TIPODEVEHICULOOLD: null,
      ValorPagadoF88: 0,
      CorrelativoCarga: 0,
    });
    expect(Object.keys(v)).toHaveLength(44);
    expect(p?.historico).toMatchObject({ tipo: 'T', nroFactura: 1500 });
    expect(await preparar('T', { 1: 'sin ppu' })).toBeNull();
  });
});

describe('Alzamiento and Reingreso', () => {
  it('send PPU, operation and reception date, and record their own product in the history', async () => {
    const a = await preparar('A', { 0: 'BCDF12', 1: 'OP', 6: '01/02/2016' });
    expect(valores(a?.entradas ?? {})).toEqual({
      MaestroID: -1,
      ClienteID: 3,
      PPU: 'BCDF12',
      NroOperacion: 'OP',
      FechaRecepcionBanco: '01/02/2016',
    });
    expect(a?.historico).toEqual({ tipo: 'A', ppu: 'BCDF12', nroOperacion: 'OP', nroFactura: 0 });
    const r = await preparar('R', { 0: 'BCDF12', 6: '01/02/2016' });
    expect(r?.historico?.tipo).toBe('R');
    expect(r?.duplicado).toEqual(['BCDF12', '', '01/02/2016']);
  });
});

describe('PRE-TRANSFERENCIA', () => {
  it('joins the PPU from two columns and sends type T', async () => {
    const p = await preparar('X', {
      0: 445566,
      1: 1234567,
      2: 8,
      12: ' 12',
      13: 'BCDF ',
      18: 1000.5,
    });
    expect(valores(p?.entradas ?? {})).toMatchObject({
      MaestroID: -1,
      PPU: 'BCDF12',
      NroOperacion: 445566,
      TipoSolicitudID: 'T',
      RutAdquirente: '1234567-8',
      AvaluoFiscal: 1000.5,
    });
    expect(p?.historico).toBeUndefined();
    expect(CARGAS.X.forzable).toBe(false);
  });
});

describe('Despacho Correo', () => {
  it('adds the check digit, pads the RUT to 10 and takes only an exact SI', async () => {
    const p = await preparar('D', { 0: 1234567, 1: 'Cliente', 13: 'SI', 14: 'si' });
    expect(valores(p?.entradas ?? {})).toMatchObject({
      RutCliente: '01234567-4',
      NombreRazonSocialCliente: 'Cliente',
      TienePPU: true,
      TieneDelivery: false,
    });
  });
});

describe('Documentos', () => {
  it('computes the check digit for Santander and joins it from the file for the rest', async () => {
    const santander = await preparar('C', { 0: '12.345.678', 2: 'OP' }, contexto({ clienteId: 2 }));
    expect(valores(santander?.entradas ?? {})).toMatchObject({
      ClienteID: 2,
      RutCliente: '12345678-5',
    });
    const otro = await preparar('C', { 0: 7654321, 1: '6', 2: 'OP' });
    expect(valores(otro?.entradas ?? {}).RutCliente).toBe('7654321-6');
    expect(await preparar('C', { 2: 'sin rut' })).toBeNull();
  });
});
