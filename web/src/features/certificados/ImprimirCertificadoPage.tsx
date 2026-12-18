import { useParams } from 'react-router';
import {
  PRODUCTOS_CERTIFICADO,
  TIPOS_CERTIFICADO,
  useCertificado,
  type ProductoCertificado,
  type TipoCertificado,
} from './api';
import styles from './certificados.module.css';
import { ContenidoCertificado } from './HojaCertificado';
import { mensajeError, useImprimirAlCargar } from './imprimir';

const esProducto = (v: string | undefined): v is ProductoCertificado =>
  (PRODUCTOS_CERTIFICADO as readonly (string | undefined)[]).includes(v);
const esTipo = (v: string | undefined): v is TipoCertificado =>
  (TIPOS_CERTIFICADO as readonly (string | undefined)[]).includes(v);

function Hoja({
  producto,
  tipo,
  maestroId,
}: {
  producto: ProductoCertificado;
  tipo: TipoCertificado;
  maestroId: number;
}) {
  const { data, error, isPending } = useCertificado(producto, tipo, maestroId);
  const hoja = useImprimirAlCargar(data !== undefined);

  if (isPending) {
    return (
      <p className={styles.mensaje} role="status">
        Cargando certificado…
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
  return (
    <main ref={hoja} className={styles.hoja}>
      <ContenidoCertificado c={data} />
    </main>
  );
}

/**
 * Print page of a certificate (Cert.L., Cert.Copec, Aut.TAG), outside the common layout: only the
 * sheet on a white page, and the print dialog as soon as it is ready.
 */
export default function ImprimirCertificadoPage() {
  const { producto, tipo, maestroId } = useParams();
  const id = Number(maestroId);
  if (!esProducto(producto) || !esTipo(tipo) || !Number.isInteger(id) || id <= 0) {
    return (
      <p className={styles.mensaje} role="alert">
        El certificado pedido no existe.
      </p>
    );
  }
  return <Hoja producto={producto} tipo={tipo} maestroId={id} />;
}
