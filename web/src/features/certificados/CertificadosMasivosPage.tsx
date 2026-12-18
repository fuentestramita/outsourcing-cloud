import { useSearchParams } from 'react-router';
import { leerConsulta } from '../productos/consulta-url';
import { useCertificadosMasivos } from './api';
import styles from './certificados.module.css';
import { ContenidoCertificado } from './HojaCertificado';
import { mensajeError, useImprimirAlCargar } from './imprimir';

/**
 * Certificados Masivos (certificadosmasivos.asp), outside the common layout: the Leasing and Copec
 * certificates of the first 120 records of the Productos filter, one per sheet, and the print dialog
 * once they are on the page.
 */
export default function CertificadosMasivosPage() {
  const [params] = useSearchParams();
  const { filtros } = leerConsulta(params);
  const { data, error, isPending } = useCertificadosMasivos(filtros);
  const hojas = useImprimirAlCargar(data !== undefined && data.length > 0);

  if (isPending) {
    return (
      <p className={styles.mensaje} role="status">
        Cargando certificados…
      </p>
    );
  }
  if (error) {
    return (
      <p className={styles.mensaje} role="alert">
        {mensajeError(error)}
      </p>
    );
  }
  if (data.length === 0) {
    return (
      <p className={styles.mensaje} role="status">
        No hay registros con estos filtros.
      </p>
    );
  }
  return (
    <main ref={hojas} aria-label="Certificados masivos">
      {data.map((c, i) => (
        <article key={i} className={`${styles.hoja} ${styles.saltoPagina}`}>
          <ContenidoCertificado c={c} />
        </article>
      ))}
    </main>
  );
}
