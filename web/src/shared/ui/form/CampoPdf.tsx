import { FilePdfFilled, FilePdfOutlined } from '@ant-design/icons';
import { App, Input } from 'antd';
import { useId } from 'react';
import { abrirArchivo, type EnlaceArchivo } from '../../lib/archivos';
import { Campo } from './Campo';
import styles from './campo-pdf.module.css';
import readOnly from './form-read-only.module.css';

interface CampoPdfProps {
  label: string;
  /** The PDF, if it exists; null when it does not, undefined while it is looked up. */
  enlace: EnlaceArchivo | null | undefined;
}

/**
 * Read-only PDF field of a form. As the ASP, it shows the name only when the file exists, with a
 * link that opens it in a new tab.
 */
export function CampoPdf({ label, enlace }: CampoPdfProps) {
  const id = useId();
  return (
    <Campo id={id} label={label}>
      {(aria) => (
        <div className={styles.fila}>
          <Input {...aria} value={enlace?.nombre ?? ''} readOnly className={readOnly.soloLectura} />
          {enlace && <EnlacePdf enlace={enlace} />}
        </div>
      )}
    </Campo>
  );
}

/**
 * Opens a PDF in a new tab (also for table cells). A button, not a link: the download is a POST of
 * a short-lived token, so there is no URL to show, copy or keep in the history.
 */
export function EnlacePdf({ enlace, texto = 'Abrir' }: { enlace: EnlaceArchivo; texto?: string }) {
  const abrir = useAbrirPdf(enlace);
  return (
    <button
      type="button"
      onClick={abrir}
      className={styles.enlace}
      aria-label={`${texto} ${enlace.nombre} (se abre en otra pestaña)`}
    >
      <FilePdfOutlined aria-hidden="true" /> {texto}
    </button>
  );
}

/**
 * PDF cell of a list: a red PDF icon that opens the file when it exists, empty when it does not.
 * The file name goes in the accessible name and in the tooltip.
 */
export function CeldaPdf({ enlace }: { enlace: EnlaceArchivo | null | undefined }) {
  const abrir = useAbrirPdf(enlace);
  if (!enlace) return null;
  return (
    <button
      type="button"
      onClick={abrir}
      className={styles.icono}
      title={enlace.nombre}
      aria-label={`Abrir ${enlace.nombre} (se abre en otra pestaña)`}
    >
      <FilePdfFilled aria-hidden="true" />
    </button>
  );
}

/** Opens the PDF on click; if it fails (pop-up blocked, file gone), says why. */
function useAbrirPdf(enlace: EnlaceArchivo | null | undefined) {
  const { message } = App.useApp();
  return () => {
    if (!enlace) return;
    abrirArchivo(enlace.ref).catch((error: unknown) => {
      void message.error(error instanceof Error ? error.message : 'No se pudo abrir el PDF.');
    });
  };
}
