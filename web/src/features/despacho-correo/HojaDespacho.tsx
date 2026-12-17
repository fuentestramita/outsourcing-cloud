import { CodigoBarras } from './CodigoBarras';
import styles from './despacho-correo.module.css';
import type { HojaDespacho as Hoja } from './schemas';

/** Reception box the addressee fills in, as the ASP sheet. */
const RECEPCION = [
  'Rut :',
  'Nombre :',
  'Fono Contacto :',
  'e-Mail Contacto :',
  'Fecha/Hora Recepción :',
];

/** One dispatch sheet with the layout and texts of printDespachoCorreo.asp. */
export function HojaDespacho({ hoja, fecha }: { hoja: Hoja; fecha: string }) {
  return (
    <article className={styles.hoja} aria-label={`Despacho ${hoja.codigo}`}>
      <header className={styles.encabezado}>
        <div>
          <p className={styles.banco}>{hoja.banco}</p>
          <p className={styles.ppu}>{hoja.ppu}</p>
          <p className={styles.dato}>N° Entrega : {hoja.entrega}</p>
          <p className={styles.dato}>{fecha}</p>
          <p className={styles.dato}>{hoja.tipoSolicitud}</p>
        </div>
        <CodigoBarras codigo={hoja.codigo} />
      </header>

      <dl className={styles.destinatario}>
        <div>
          <dt>Cliente:</dt> <dd>{hoja.cliente}</dd>
        </div>
        <div>
          <dt>N° Operacion:</dt> <dd>{hoja.nroOperacion}</dd>
        </div>
        <div>
          <dt>Dirección:</dt> <dd>{hoja.direccion}</dd>
        </div>
        <div>
          <dt>Contacto:</dt> <dd>{hoja.contacto}</dd>
        </div>
        <div>
          <dt>Teléfono:</dt> <dd>{hoja.telefono}</dd>
        </div>
      </dl>

      <h2 className={styles.tituloDocumentos}>Documentos</h2>
      <div className={styles.cuerpo}>
        <ul className={styles.documentos}>
          {hoja.documentos.map((documento) => (
            <li key={documento}>{documento}</li>
          ))}
        </ul>
        <div className={styles.recepcion}>
          <p className={styles.firma}>Firma:</p>
          {RECEPCION.map((campo) => (
            <p key={campo}>{campo}</p>
          ))}
        </div>
      </div>

      <p className={styles.contacto}>
        <b>CONTACTO</b>: +569 622 73 527 / +569 622 73 999 - <b>e-mail</b>: contacto1@tramita.cl
      </p>
    </article>
  );
}
