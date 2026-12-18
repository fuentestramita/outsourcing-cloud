import { PrinterOutlined } from '@ant-design/icons';
import { Button } from 'antd';
import { rutaCertificado, type ProductoCertificado, type TipoCertificado } from './api';

/** Buttons with the ASP texts: Cert.L., Cert.Copec and (Primera Inscripción only) Aut.TAG. */
const BOTONES: Record<
  ProductoCertificado,
  { tipo: TipoCertificado; texto: string; ayuda: string }[]
> = {
  primeraInscripcion: [
    { tipo: 'leasing', texto: 'Cert.L.', ayuda: 'Imprimir certificado de leasing' },
    { tipo: 'copec', texto: 'Cert.Copec', ayuda: 'Imprimir certificado Copec' },
    { tipo: 'tag', texto: 'Aut.TAG', ayuda: 'Imprimir autorización TAG' },
  ],
  transferencia: [
    { tipo: 'leasing', texto: 'Cert.L.', ayuda: 'Imprimir certificado de leasing' },
    { tipo: 'copec', texto: 'Cert.Copec', ayuda: 'Imprimir certificado Copec' },
  ],
};

/**
 * Certificate buttons of a saved record: each opens its print page in another window, as the ASP
 * (the print dialog opens there by itself).
 */
export function BotonesCertificados({
  producto,
  maestroId,
}: {
  producto: ProductoCertificado;
  maestroId: number;
}) {
  return BOTONES[producto].map(({ tipo, texto, ayuda }) => (
    <Button
      key={tipo}
      icon={<PrinterOutlined />}
      title={ayuda}
      aria-label={`${texto}: ${ayuda} (se abre en otra ventana)`}
      onClick={() => window.open(rutaCertificado(producto, tipo, maestroId), '_blank', 'popup=yes')}
    >
      {texto}
    </Button>
  ));
}
