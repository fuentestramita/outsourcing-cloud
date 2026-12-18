import { FileExcelOutlined, FileZipOutlined } from '@ant-design/icons';
import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, App, Button } from 'antd';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { CampoSelect, CampoTexto, GrupoCampos } from '../../shared/ui/form';
import { EncabezadoPantalla } from '../../shared/ui/pantalla';
import { useStatus } from '../../shared/ui/status/use-status';
import { useSesionActiva } from '../auth/sesion-context';
import { useRegistroDigitacion } from '../digitacion/use-registro-digitacion';
import { useDescargarExcelDvd, useDescargarZipDvd, type ResultadoZip } from './api';
import styles from './genera-dvd.module.css';
import {
  filtrosSchema,
  OPCIONES_MES_DVD,
  OPCIONES_PRODUCTO_DVD,
  opcionesAnoDvd,
  type Filtros,
} from './schemas';

const cantidad = (n: number) => n.toLocaleString('es-CL');

function mensajeZip({ registros, archivos }: ResultadoZip): string {
  const de = `de ${cantidad(registros)} ${registros === 1 ? 'registro' : 'registros'}`;
  return archivos === 0
    ? `No hay PDF para los registros encontrados (${cantidad(registros)}).`
    : `Se descargan ${cantidad(archivos)} PDF ${de}.`;
}

/**
 * Genera DVD (lstGeneraDVD.asp). The ASP wrote the Excel of the listing and copied each record's
 * PDF to a folder of the server, to burn a DVD. Here both are downloads: the Excel from the API
 * and the PDFs in a ZIP straight from the file server.
 */
export default function GeneraDvdPage() {
  useRegistroDigitacion('generaDvd');
  const { message } = App.useApp();
  const { setStatus } = useStatus();
  const sesion = useSesionActiva();
  const cliente = sesion.cliente?.nombre ?? 'el cliente activo';
  const excel = useDescargarExcelDvd();
  const zip = useDescargarZipDvd();
  const [resultado, setResultado] = useState<string | null>(null);

  const hoy = new Date();
  const { control, handleSubmit } = useForm<Filtros>({
    resolver: zodResolver(filtrosSchema),
    defaultValues: {
      producto: 'P',
      mes: String(hoy.getMonth() + 1),
      ano: String(hoy.getFullYear()),
      correlativoInicio: '',
      correlativoFin: '',
      nroOperacion: '',
    },
  });

  const fallo = (error: Error) => {
    setStatus(error.message, 'error');
    void message.error(error.message);
  };

  const descargarExcel = handleSubmit((filtros) => {
    setResultado(null);
    excel.mutate(filtros, {
      onSuccess: () => {
        setStatus('Excel generado');
      },
      onError: fallo,
    });
  });

  const descargarZip = handleSubmit((filtros) => {
    setResultado(null);
    zip.mutate(filtros, {
      onSuccess: (r) => {
        const texto = mensajeZip(r);
        setResultado(texto);
        setStatus(texto);
      },
      onError: fallo,
    });
  });

  const ocupado = excel.isPending || zip.isPending;
  const acciones = (
    <>
      <Button
        icon={<FileExcelOutlined />}
        onClick={() => void descargarExcel()}
        loading={excel.isPending}
        disabled={ocupado}
      >
        Descargar Excel
      </Button>
      <Button
        type="primary"
        icon={<FileZipOutlined />}
        onClick={() => void descargarZip()}
        loading={zip.isPending}
        disabled={ocupado}
      >
        Descargar PDF (ZIP)
      </Button>
    </>
  );

  return (
    <>
      <EncabezadoPantalla
        titulo="Genera DVD"
        ayuda={`Descarga el Excel del listado y los PDF de ${cliente} por producto, mes y año de proceso, para grabar el DVD. Los campos marcados con * son obligatorios.`}
        acciones={acciones}
      />

      <form
        onSubmit={(event) => {
          event.preventDefault();
        }}
        noValidate
      >
        <GrupoCampos legend="Filtros">
          <CampoSelect
            control={control}
            name="producto"
            label="Producto"
            options={OPCIONES_PRODUCTO_DVD}
            required
          />
          <CampoSelect
            control={control}
            name="mes"
            label="Mes"
            options={OPCIONES_MES_DVD}
            required
          />
          <CampoSelect
            control={control}
            name="ano"
            label="Año proceso"
            options={opcionesAnoDvd(hoy)}
            searchable
            required
          />
          <CampoTexto
            control={control}
            name="correlativoInicio"
            label="Correlativo entrega desde"
            maxLength={5}
          />
          <CampoTexto
            control={control}
            name="correlativoFin"
            label="Correlativo entrega hasta"
            maxLength={5}
            help="Vacío: solo el correlativo inicial."
          />
          <CampoTexto control={control} name="nroOperacion" label="Nro. Operación" maxLength={15} />
        </GrupoCampos>
      </form>

      {resultado !== null && (
        <section aria-live="polite" className={styles.resultado}>
          <Alert type="info" showIcon title={resultado} />
        </section>
      )}
    </>
  );
}
