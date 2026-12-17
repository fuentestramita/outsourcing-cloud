import { PRIMER_ANO } from '../../shared/lib/periodo';
import { aUf, deUf, type ConsultaFlujoCaja, type Filtros } from './schemas';

function entero(valor: string | null, min: number, max: number): number | undefined {
  if (!valor || !/^\d+$/.test(valor)) return undefined;
  const numero = Number(valor);
  return numero >= min && numero <= max ? numero : undefined;
}

/** Reads the query from the URL; anything invalid is left out (the current year by default). */
export function leerConsulta(params: URLSearchParams, hoy = new Date()): ConsultaFlujoCaja {
  const consulta: ConsultaFlujoCaja = {
    ano: entero(params.get('ano'), PRIMER_ANO, hoy.getFullYear() + 1) ?? hoy.getFullYear(),
  };
  const cliente = entero(params.get('cliente'), 1, 32_767);
  if (cliente) consulta.cliente = cliente;
  const mes = entero(params.get('mes'), 1, 12);
  if (mes) consulta.mes = mes;
  const uf = Number(params.get('uf'));
  if (params.get('uf') && Number.isFinite(uf) && uf > 0) consulta.uf = uf;
  return consulta;
}

export function escribirConsulta(consulta: ConsultaFlujoCaja): Record<string, string> {
  const params: Record<string, string> = {};
  for (const [clave, valor] of Object.entries(consulta)) {
    if (valor !== undefined) params[clave] = String(valor);
  }
  return params;
}

export const filtrosDe = (c: ConsultaFlujoCaja): Filtros => ({
  cliente: c.cliente === undefined ? '' : String(c.cliente),
  mes: c.mes === undefined ? '' : String(c.mes),
  ano: String(c.ano),
  uf: c.uf === undefined ? '' : deUf(c.uf),
});

export function consultaDe(f: Filtros): ConsultaFlujoCaja {
  const consulta: ConsultaFlujoCaja = { ano: Number(f.ano) };
  if (f.cliente) consulta.cliente = Number(f.cliente);
  if (f.mes) consulta.mes = Number(f.mes);
  if (f.uf) consulta.uf = aUf(f.uf);
  return consulta;
}
