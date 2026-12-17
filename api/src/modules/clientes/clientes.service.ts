import type { ClientesRepository } from './clientes.repository.js';

export interface ClienteActivo {
  id: number;
  nombre: string;
  /** File name of the client logo in lower case (the web serves it), or null when there is none. */
  logo: string | null;
}

export interface ClientesService {
  /** Clients that can be chosen as the active client, in the order of spListaClientes. */
  activos(): Promise<ClienteActivo[]>;
  /** The active client with that id, or null (unknown or inactive). */
  findActivo(id: number): Promise<ClienteActivo | null>;
}

const IMAGE_FILE = /^[\w .()-]+\.(?:png|jpe?g|gif|svg|webp)$/i;

/**
 * Only the file name of the ASP path or URL (e.g. "images/bancos/bItau.jpg" → "bItau.jpg"), and only if it
 * is a plain image name: the value is never used as a URL.
 */
export function logoDe(boton: string | null): string | null {
  const archivo = boton?.trim().split(/[?#]/)[0]?.split(/[\\/]/).pop() ?? '';
  // Lower case: the files are stored that way and static hosting is case sensitive (IIS is not).
  return IMAGE_FILE.test(archivo) ? archivo.toLowerCase() : null;
}

/*
 * Like home.asp, every user can work with any active client: the ASP has no per-user client
 * list. If one is added later, this is the only place to change.
 */
export function createClientesService(repository: ClientesRepository): ClientesService {
  async function activos(): Promise<ClienteActivo[]> {
    const clientes = await repository.lista();
    // Same order as the ASP home page: users find their clients by position and logo.
    return clientes
      .filter((cliente) => cliente.activo)
      .map(({ id, nombre, boton }) => ({ id, nombre, logo: logoDe(boton) }));
  }

  return {
    activos,
    async findActivo(id) {
      return (await activos()).find((cliente) => cliente.id === id) ?? null;
    },
  };
}
