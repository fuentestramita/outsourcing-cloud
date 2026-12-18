import { useId, useState } from 'react';
import { useParams } from 'react-router';
import { HttpError } from '../../shared/lib/http';
import {
  DOCUMENTOS_IMPRESO,
  urlFondoImpreso,
  useImpreso,
  type DocumentoImpreso,
  type Impreso,
} from './api';
import { FORMATOS, type DocumentoPosicionado } from './formatos';
import styles from './impresos.module.css';
import { SolicitudMeraTenencia } from './SolicitudMeraTenencia';

function mensajeError(error: Error) {
  if (error instanceof HttpError && error.code === 'CLIENTE_REQUERIDO') {
    return 'Debe seleccionar un cliente en Inicio antes de imprimir.';
  }
  return error instanceof HttpError && error.status < 500
    ? error.message
    : 'No se pudo cargar el formulario.';
}

const esDocumento = (v: string | undefined): v is DocumentoImpreso =>
  (DOCUMENTOS_IMPRESO as readonly (string | undefined)[]).includes(v);

function Formulario({ impreso, documento }: { impreso: Impreso; documento: DocumentoPosicionado }) {
  const formato = FORMATOS[documento];
  const [notarioId, setNotarioId] = useState(impreso.notarioId);
  const [observacion, setObservacion] = useState('');
  const idNotario = useId();

  const campo = (nombre: string) => impreso.campos[nombre] ?? '';
  const notario = impreso.notarios.find((n) => n.id === notarioId) ?? null;
  const posiciones = formato.posiciones(campo, notario).filter((p) => p.texto !== '');

  return (
    <div className={styles.pagina}>
      <div className={styles.barra}>
        <h1>{formato.titulo}</h1>
        {formato.conNotario && (
          <>
            <label htmlFor={idNotario}>Notario</label>
            <select
              id={idNotario}
              value={notarioId ?? ''}
              onChange={(e) => {
                setNotarioId(e.target.value === '' ? null : Number(e.target.value));
              }}
            >
              <option value="">(ninguno)</option>
              {impreso.notarios.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.nombre}
                </option>
              ))}
            </select>
          </>
        )}
        <button
          type="button"
          onClick={() => {
            window.print();
          }}
        >
          Imprimir
        </button>
      </div>
      <main className={`${styles.hoja} ${styles[formato.estilo]}`}>
        {formato.fondo && (
          <img
            className={styles.fondo}
            src={urlFondoImpreso(formato.fondo.nombre)}
            alt=""
            height={formato.fondo.alto}
          />
        )}
        {posiciones.map((p, i) => (
          <p
            key={i}
            className={p.chico ? `${styles.dato} ${styles.chico}` : styles.dato}
            style={{ top: p.top, left: p.left }}
          >
            {p.texto}
          </p>
        ))}
        {formato.observacion && (
          <div className={`${styles.dato} ${styles.observacion}`}>
            <textarea
              aria-label="Observaciones"
              rows={4}
              value={observacion}
              onChange={(e) => {
                setObservacion(e.target.value);
              }}
            />
            <p className={styles.textoObservacion}>{observacion}</p>
          </div>
        )}
      </main>
    </div>
  );
}

function Hoja({ documento, maestroId }: { documento: DocumentoImpreso; maestroId: number }) {
  const { data, error, isPending } = useImpreso(documento, maestroId);
  if (isPending) {
    return (
      <p className={styles.mensaje} role="status">
        Cargando formulario…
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
  if (data.documento === 'solicitudMeraTenencia') return <SolicitudMeraTenencia impreso={data} />;
  return <Formulario impreso={data} documento={data.documento} />;
}

/**
 * Print page of a form (Solicitud, TGR23, Solicitud de Alzamiento), outside the common layout: the
 * text over the official form, as printSolicitud.asp and the others. As there, the user types the
 * observations (or chooses the notary) and prints with the button.
 */
export default function ImprimirFormularioPage() {
  const { documento, maestroId } = useParams();
  const id = Number(maestroId);
  if (!esDocumento(documento) || !Number.isInteger(id) || id <= 0) {
    return (
      <p className={styles.mensaje} role="alert">
        El formulario pedido no existe.
      </p>
    );
  }
  return <Hoja documento={documento} maestroId={id} />;
}
