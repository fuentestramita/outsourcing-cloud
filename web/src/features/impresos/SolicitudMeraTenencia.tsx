import { useId, useState } from 'react';
import type { Impreso } from './api';
import styles from './impresos.module.css';

/**
 * The ASP kept the last observations typed (a session cookie) and offered them again, over the ones of the
 * record, in the next solicitud. Same here, in the browser.
 */
const CLAVE_OBSERVACION = 'tramita.observacionMeraTenencia';

const leerObservacion = (deRegistro: string) => {
  try {
    // As the ASP: an empty saved text falls back to the record.
    const guardada = localStorage.getItem(CLAVE_OBSERVACION) ?? '';
    return guardada === '' ? deRegistro : guardada;
  } catch {
    return deRegistro;
  }
};

const guardarObservacion = (texto: string) => {
  try {
    localStorage.setItem(CLAVE_OBSERVACION, texto);
  } catch {
    // Without storage the observations are simply not remembered.
  }
};

type Campo = (nombre: string) => string;

function Datos({ titulo, filas, c }: { titulo?: string; filas: [string, string][]; c: Campo }) {
  return (
    <div>
      {titulo && <h2 className={styles.mtSubtitulo}>{titulo}</h2>}
      <dl className={styles.mtDatos}>
        {filas.map(([etiqueta, campo]) => (
          <div key={campo}>
            <dt>{etiqueta}</dt>
            <dd>{c(campo)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/**
 * printSolicitudMeraTenencia.asp: "SOLICITUD DE ANOTACION TITULO MERA TENENCIA", a sheet of its own (not
 * over an official form), with the same sections, labels and order.
 */
export function SolicitudMeraTenencia({ impreso }: { impreso: Impreso }) {
  const c: Campo = (nombre) => impreso.campos[nombre] ?? '';
  const [observacion, setObservacion] = useState(() => leerObservacion(c('observaciones')));
  const idObservacion = useId();

  const imprimir = () => {
    guardarObservacion(observacion);
    window.print();
  };

  return (
    <div className={styles.pagina}>
      <main className={styles.meraTenencia}>
        <h1 className={styles.mtTitulo}>SOLICITUD DE ANOTACION TITULO MERA TENENCIA</h1>

        <section className={styles.mtSeccion}>
          <div>
            <Datos filas={[['Oficina', 'oficina']]} c={c} />
            <Datos
              titulo="DATOS DEL VEHÍCULO"
              filas={[
                ['Nº Operación', 'nroOperacion'],
                ['Nº Motor', 'nroMotor'],
                ['Nº Chasis', 'nroChasis'],
              ]}
              c={c}
            />
          </div>
          <div className={styles.mtLateral}>
            <Datos filas={[['P.P.U.:', 'ppu']]} c={c} />
          </div>
        </section>

        <section className={styles.mtSeccion}>
          <Datos
            titulo="DATOS DEL ACTUAL PROPIETARIO"
            filas={[
              ['Razón Social', 'razonSocialPropietario'],
              ['RUT', 'rutPropietario'],
            ]}
            c={c}
          />
        </section>

        <section className={styles.mtSeccion}>
          <Datos
            titulo="TÍTULO DE MERA TENENCIA"
            filas={[['Título', 'tituloMeraTenencia']]}
            c={c}
          />
        </section>

        <section className={styles.mtSeccion}>
          <Datos
            titulo="DATOS DEL MERO TENEDOR"
            filas={[
              ['Calidad', 'calidadMeroTenedor'],
              ['RUT', 'rutMeroTenedor'],
              ['Nombre', 'nombreMeroTenedor'],
            ]}
            c={c}
          />
        </section>

        <section className={styles.mtSeccion}>
          <Datos
            titulo="DATOS DEL SOLICITANTE"
            filas={[
              ['Nombre', 'solicitanteNombre'],
              ['RUT', 'solicitanteRun'],
              ['Domicilio', 'solicitanteDomicilio'],
              ['Comuna', 'solicitanteComuna'],
            ]}
            c={c}
          />
          <Datos
            filas={[
              ['Telefono', 'solicitanteTelefono'],
              ['Mail', 'solicitanteMail'],
            ]}
            c={c}
          />
        </section>

        <section className={styles.mtSeccion}>
          <Datos
            titulo="DESCRIPCIÓN DE LOS DOCUMENTOS"
            filas={[
              ['Tipo Escritura', 'tipoEscritura'],
              ['Naturaleza', 'naturaleza'],
              ['Repertorio', 'repertorio'],
              ['Fecha Escritura', 'fechaEscritura'],
              ['Lugar Escritura', 'lugarEscritura'],
              ['Notario Publico', 'notario'],
            ]}
            c={c}
          />
          <Datos
            titulo="AUTORIZACIÓN"
            filas={[
              ['Dº Inscripcion', 'derechoInscripcion'],
              ['Total', 'total'],
            ]}
            c={c}
          />
        </section>

        <section className={styles.mtObservaciones}>
          <label htmlFor={idObservacion}>Observaciones :</label>
          <textarea
            id={idObservacion}
            rows={4}
            value={observacion}
            onChange={(e) => {
              setObservacion(e.target.value);
            }}
          />
          <p className={styles.textoObservacion}>{observacion}</p>
        </section>

        <div className={styles.mtBotones}>
          <button type="button" onClick={imprimir}>
            Imprimir
          </button>
          <button
            type="button"
            onClick={() => {
              window.close();
            }}
          >
            Salir
          </button>
        </div>
      </main>
    </div>
  );
}
