import { PrinterOutlined } from '@ant-design/icons';
import { Button } from 'antd';
import { rutaImpreso, type DocumentoImpreso } from './api';

type Producto =
  'primeraInscripcion' | 'transferencia' | 'alzamiento' | 'meraTenencia' | 'reingresoMeraTenencia';

const SOLICITUD_MERA_TENENCIA = {
  documento: 'solicitudMeraTenencia',
  texto: 'Imprimir Solicitud',
  ayuda: 'Imprimir la solicitud de anotación de mera tenencia',
} as const;

/** Buttons with the ASP texts. */
const BOTONES: Record<Producto, { documento: DocumentoImpreso; texto: string; ayuda: string }[]> = {
  primeraInscripcion: [
    {
      documento: 'solicitudPrimeraInscripcion',
      texto: 'Impr.Solicitud',
      ayuda: 'Imprimir la solicitud de inscripción',
    },
  ],
  alzamiento: [
    {
      documento: 'alzamiento',
      texto: 'Imprimir Solicitud',
      ayuda: 'Imprimir la solicitud de alzamiento',
    },
  ],
  meraTenencia: [SOLICITUD_MERA_TENENCIA],
  reingresoMeraTenencia: [SOLICITUD_MERA_TENENCIA],
  transferencia: [
    {
      documento: 'solicitudTransferencia',
      texto: 'Imprimir Solicitud',
      ayuda: 'Imprimir la solicitud de transferencia',
    },
    { documento: 'tgr23', texto: 'Imprimir TGR23', ayuda: 'Imprimir el formulario TGR23' },
    {
      documento: 'solicitudAlzamiento',
      texto: 'Impr.Sol.Alzamiento',
      ayuda: 'Imprimir la solicitud de alzamiento',
    },
  ],
};

/** Printed forms of a saved record: each opens its print page in another window, as the ASP. */
export function BotonesImpresos({
  producto,
  maestroId,
}: {
  producto: Producto;
  maestroId: number;
}) {
  return BOTONES[producto].map(({ documento, texto, ayuda }) => (
    <Button
      key={documento}
      icon={<PrinterOutlined />}
      title={ayuda}
      aria-label={`${texto}: ${ayuda} (se abre en otra ventana)`}
      onClick={() =>
        window.open(rutaImpreso(documento, maestroId), '_blank', 'popup=yes,width=840,height=700')
      }
    >
      {texto}
    </Button>
  ));
}
