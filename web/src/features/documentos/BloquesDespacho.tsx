import { useForm } from 'react-hook-form';
import { CampoCasilla, CampoTexto, GrupoCampos } from '../../shared/ui/form';
import styles from './documentos.module.css';

interface Bloque {
  titulo: string;
  productos: readonly string[];
  /** Only the first block has the ChileExpress delivery PDF in the ASP. */
  pdfChileExpress: boolean;
}

/** The four dispatch blocks of frmDocumento.asp, with the same titles and products. */
const BLOQUES: readonly Bloque[] = [
  {
    titulo: 'Despacho 1 placas',
    productos: ['Placas', 'Tag', 'Padrón', 'L/C', 'SOAP'],
    pdfChileExpress: true,
  },
  {
    titulo: 'Despacho 2 padrón, certificado L/C',
    productos: ['Tag', 'Padrón', 'L/C', 'SOAP'],
    pdfChileExpress: false,
  },
  { titulo: 'Despacho 3 TAG', productos: ['Tag', 'Contrato'], pdfChileExpress: false },
  { titulo: 'Despacho 4 contrato', productos: ['Contrato'], pdfChileExpress: false },
];

type Valores = Record<string, string | boolean>;

/** Text fields after the check boxes, in the ASP order. */
const TEXTOS = [
  ['pdfEntrega', 'PDF entrega'],
  ['observaciones', 'Observaciones'],
  ['fechaRecepcion', 'Fecha recepción'],
  ['fechaEntrega', 'Fecha entrega'],
  ['codigoDespacho', 'Código despacho'],
  ['fechaRecepcionChx', 'Fecha recepción CHXP'],
  ['fechaEntregaChx', 'Fecha entrega CHXP'],
  ['codigoDespachoChx', 'Código despacho CHXP'],
] as const;

function BloqueDespacho({ titulo, productos, pdfChileExpress }: Bloque) {
  // Never loaded nor saved (as in the ASP): every field is empty and read-only.
  const { control } = useForm<Valores>({ defaultValues: {} });
  const texto = (name: string, label: string) => (
    <CampoTexto key={name} control={control} name={name} label={label} readOnly />
  );

  return (
    <GrupoCampos legend={titulo} unaColumna>
      {texto('origen', 'Origen')}
      {productos.map((p) => (
        <CampoCasilla
          key={p}
          control={control}
          name={`producto-${p}`}
          label={`Producto ${p}`}
          readOnly
        />
      ))}
      <CampoCasilla control={control} name="solicitaDespacho" label="Solicita despacho" readOnly />
      <CampoCasilla
        control={control}
        name="imprimirEntrega"
        label="Imprimir para entrega"
        readOnly
      />
      <CampoCasilla
        control={control}
        name="estadoEntrega"
        label="Estado entrega"
        texto="Entrega efectuada"
        readOnly
      />
      {TEXTOS.map(([name, label]) => texto(name, label))}
      {pdfChileExpress && texto('pdfEntregaChx', 'PDF entrega CHXP')}
    </GrupoCampos>
  );
}

/**
 * Dispatch blocks shown as in frmDocumento.asp (user decision, 2026-12-15). They belong to vehicle
 * procedures (MaestroID + NroDespacho): a document has none, so they always stay empty.
 */
export function BloquesDespacho() {
  return (
    <section aria-label="Despachos">
      <p className={styles.notaDespachos}>
        Los despachos 1 a 4 se registran en los trámites de vehículos; en un documento quedan
        vacíos, como en el sistema anterior.
      </p>
      <div className={styles.despachos}>
        {BLOQUES.map((b) => (
          <BloqueDespacho key={b.titulo} {...b} />
        ))}
      </div>
    </section>
  );
}
