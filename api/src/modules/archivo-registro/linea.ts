/*
 * Fixed-width line of the Registro file, as ArchivoRegistro.asp writes it. Helpers ported from
 * common/general.asp, quirks included:
 *   strSpacePre: left-pads and keeps the LAST `largo` characters (a longer value is cut on the left).
 *   strSpacePost: right-pads but never cuts (a longer value keeps its full length).
 */

export interface RegistroRow {
  PPU: string | null;
  RutPropietarioActual: string | null;
  TituloMeraTenenciaID: number | null;
  CalidadMeraTenenciaID: number | null;
  RutMeroTenedor: string | null;
  RutSolicitante: string | null;
  TelefonoSolicitante: string | null;
  TipoDocumentoID: number | null;
  NaturalezaDocumentoID: number | null;
  NroDocumento: number | null;
  FechaDocumento: string | null;
  LugarDocumento: string | null;
  AutorizanteDocumento: string | null;
  Tribunal: string | null;
  AnoCausa: number | null;
}

/** chkEmpty(valor, ""): NULL becomes an empty text. */
export const texto = (valor: string | number | null): string =>
  valor === null ? '' : String(valor);

export function rellenoIzquierda(valor: string | number | null, caracter: string, largo: number) {
  return (caracter.repeat(largo) + texto(valor)).slice(-largo);
}

export function rellenoDerecha(valor: string | number | null, caracter: string, largo: number) {
  return texto(valor).padEnd(largo, caracter);
}

const rut = (valor: string | null) => rellenoIzquierda(texto(valor).replaceAll('-', ''), '0', 9);

export function lineaRegistro(f: RegistroRow): string {
  return [
    rellenoDerecha(f.PPU, ' ', 6).toUpperCase(),
    rut(f.RutPropietarioActual).toUpperCase(),
    rellenoIzquierda(f.TituloMeraTenenciaID, '0', 2),
    rellenoIzquierda(f.CalidadMeraTenenciaID, '0', 2),
    rut(f.RutMeroTenedor).toUpperCase(),
    rut(f.RutSolicitante).toUpperCase(),
    rellenoIzquierda(f.TelefonoSolicitante, '0', 8),
    texto(f.TipoDocumentoID),
    texto(f.NaturalezaDocumentoID),
    rellenoDerecha(f.NroDocumento, ' ', 13),
    rellenoIzquierda(f.FechaDocumento, '0', 8),
    rellenoDerecha(f.LugarDocumento, ' ', 26).toUpperCase(),
    rellenoDerecha(f.AutorizanteDocumento, ' ', 24).slice(0, 24).toUpperCase(),
    rellenoDerecha(f.Tribunal, ' ', 25).toUpperCase(),
    rellenoIzquierda(f.AnoCausa, '0', 4),
  ].join('');
}

/** Whole file: one line per row, each ended with CRLF as FileSystemObject writes it. */
export function archivoRegistro(filas: readonly RegistroRow[]): string {
  return filas.map((f) => lineaRegistro(f) + '\r\n').join('');
}

/**
 * The ASP wrote the file with FileSystemObject in the server's ANSI code page. Characters of
 * Latin-1 (Ñ, tildes) keep their byte; anything else becomes "?", as that conversion does.
 */
export function codificarAnsi(contenido: string): Buffer {
  return Buffer.from(
    Array.from(contenido, (c) => {
      const code = c.codePointAt(0) ?? 0x3f;
      return code <= 0xff ? code : 0x3f;
    }),
  );
}
