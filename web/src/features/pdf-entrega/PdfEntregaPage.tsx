import { SearchOutlined } from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, Button, Spin } from 'antd';
import { useForm } from 'react-hook-form';
import { useSearchParams } from 'react-router';
import { useAtajos } from '../../shared/hooks/use-atajos';
import { opcionesAno } from '../../shared/lib/periodo';
import { CampoPdf, CampoSelect, CampoTexto, GrupoCampos } from '../../shared/ui/form';
import { EncabezadoPantalla, ErrorCarga } from '../../shared/ui/pantalla';
import { useSesionActiva } from '../auth/sesion-context';
import { useRegistroDigitacion } from '../digitacion/use-registro-digitacion';
import { usePdfEntrega } from './api';
import styles from './pdf-entrega.module.css';
import { filtrosSchema, leerConsulta, OPCIONES_PRODUCTO_ENTREGA, type Filtros } from './schemas';

/**
 * PDF Entrega (lstPDFEntrega.asp): looks for the PDF of one delivery ("<producto>E<n°>-<año>.pdf")
 * in the active client's folder and links it when it exists.
 */
export default function PdfEntregaPage() {
  useRegistroDigitacion('pdfEntrega');
  const sesion = useSesionActiva();
  const [params, setParams] = useSearchParams();
  const consulta = leerConsulta(params);
  const resultado = usePdfEntrega(consulta);
  const cliente = sesion.cliente?.nombre ?? 'el cliente activo';

  // The last search stays in the URL, so Back and reload show it again.
  const { control, handleSubmit } = useForm<Filtros>({
    resolver: zodResolver(filtrosSchema),
    values: consulta ?? {
      producto: 'P',
      nroEntrega: '',
      ano: String(new Date().getFullYear()),
    },
  });

  const buscar = handleSubmit((filtros) => {
    setParams({ ...filtros, nroEntrega: filtros.nroEntrega.trim() });
  });

  useAtajos({ F3: () => void buscar() });

  return (
    <>
      <EncabezadoPantalla
        titulo="PDF de entrega"
        ayuda={`Busca el PDF de una entrega de ${cliente} por producto, número y año. Los campos marcados con * son obligatorios.`}
        acciones={
          <Button icon={<SearchOutlined />} onClick={() => void buscar()}>
            Buscar (F3)
          </Button>
        }
      />

      <form onSubmit={(event) => void buscar(event)} noValidate>
        <GrupoCampos legend="Filtros">
          <CampoSelect
            control={control}
            name="producto"
            label="Producto"
            options={OPCIONES_PRODUCTO_ENTREGA}
          />
          <CampoTexto
            control={control}
            name="nroEntrega"
            label="Nro. entrega"
            maxLength={6}
            required
            autoFocus
          />
          <CampoSelect
            control={control}
            name="ano"
            label="Año proceso"
            options={opcionesAno()}
            searchable
          />
          <div className={styles.botones}>
            <Button htmlType="submit" type="primary">
              Buscar
            </Button>
          </div>
        </GrupoCampos>
      </form>

      {consulta !== null && (
        <section aria-live="polite" className={styles.resultado}>
          {resultado.isError ? (
            <ErrorCarga error={resultado.error} onReintentar={() => void resultado.refetch()} />
          ) : resultado.isPending ? (
            <Spin />
          ) : resultado.data.enlace ? (
            <GrupoCampos legend="Resultado">
              <CampoPdf label="PDF entrega" enlace={resultado.data.enlace} />
            </GrupoCampos>
          ) : (
            <Alert
              type="warning"
              showIcon
              title={`No existe PDF de entrega para el cliente ${cliente} (${resultado.data.nombre}).`}
            />
          )}
        </section>
      )}
    </>
  );
}
