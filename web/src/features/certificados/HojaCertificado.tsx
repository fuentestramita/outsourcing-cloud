import { urlImagenCertificado, type Certificado, type Firma } from './api';
import styles from './certificados.module.css';

/** Header of the bank: its name or its logo (from the private templates). */
function Encabezado({ encabezado }: { encabezado: Certificado['encabezado'] }) {
  if (!encabezado) return null;
  if ('texto' in encabezado) return <strong>{encabezado.texto}</strong>;
  return (
    <img
      src={urlImagenCertificado(encabezado.imagen)}
      alt="Logo del banco"
      width={encabezado.ancho ?? 245}
    />
  );
}

/** One signature: the image alone, or name and position written over it (Santander). */
function FirmaCertificado({ firma }: { firma: Firma }) {
  const estilo = firma.margenSuperior ? { paddingTop: firma.margenSuperior } : undefined;
  if (!firma.lineas) {
    return (
      <div style={estilo}>
        <img src={urlImagenCertificado(firma.imagen)} alt="Firma" />
      </div>
    );
  }
  return (
    <div style={estilo}>
      <div
        className={styles.firmaConTexto}
        style={{ backgroundImage: `url("${urlImagenCertificado(firma.imagen)}")` }}
      >
        {firma.lineas.map((linea, i) =>
          linea.negrita ? (
            <strong key={i} className={styles.lineaFirma}>
              {linea.texto}
            </strong>
          ) : (
            <span key={i} className={styles.lineaFirmaChica}>
              {linea.texto || '\u00a0'}
            </span>
          ),
        )}
      </div>
    </div>
  );
}

function Firmas({ firmas }: { firmas: Firma[] }) {
  if (firmas.length === 0) return null;
  return (
    <div className={styles.firmas}>
      {firmas.map((firma, i) => (
        <FirmaCertificado key={i} firma={firma} />
      ))}
    </div>
  );
}

/** Vehicle table of Leasing and Copec (Copec without "Patente" when the record has no PPU). */
function TablaVehiculo({ c }: { c: Certificado }) {
  const conPatente = c.tipo === 'leasing' || c.vehiculo.ppu !== '';
  return (
    <table className={styles.vehiculo}>
      <thead>
        <tr>
          <th scope="col">Tipo de Vehículo</th>
          <th scope="col">Marca</th>
          <th scope="col">Modelo</th>
          <th scope="col">Color</th>
          {conPatente && <th scope="col">Patente</th>}
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>{c.vehiculo.tipo}</td>
          <td>{c.vehiculo.marca}</td>
          <td>{c.vehiculo.modelo}</td>
          <td>{c.vehiculo.color}</td>
          {conPatente && <td>{c.vehiculo.ppu}</td>}
        </tr>
      </tbody>
    </table>
  );
}

/** CertificadoLeasing.asp and CertificadoLeasingCopec.asp: same body, different last paragraph. */
function CertificadoLeasing({ c }: { c: Certificado }) {
  const banco = c.emisor.nombre;
  return (
    <>
      <header className={styles.cabecera}>
        <span />
        <div className={styles.logo}>
          <Encabezado encabezado={c.encabezado} />
        </div>
        <p className={styles.numeros}>
          Nro.Factura:<strong>{c.nroFactura}</strong>
          <br />
          Nro.Operación:<strong>{c.nroOperacion}</strong>
        </p>
      </header>
      <h1 className={styles.titulo}>
        {c.tipo === 'leasing' ? 'CERTIFICADO OBTENCIÓN DE TAG' : 'CERTIFICADO'}
      </h1>
      <div className={styles.cuerpo}>
        <p>
          En Santiago, {c.fecha}, {banco}, Rut {c.emisor.rut}, certifica que el Señor(es){' '}
          {c.razonSocialCliente}, Rut {c.rutCliente}, mantiene el siguiente contrato de leasing con
          este banco.
        </p>
        <p>
          Contrato vigente {c.nroOperacion} según contrato de arrendamiento con opción de compra, y
          vencimiento de fecha {c.vencimiento} suscrito con el {banco}.
        </p>
        <p>El bien en arrendamiento es el siguiente:</p>
        <TablaVehiculo c={c} />
        {c.tipo === 'leasing' ? (
          <p>
            Se extiende el presente certificado a petición del Señor(es) {c.razonSocialCliente},
            para tramitar la obtención del dispositivo electrónico de tele peaje (TAG), todos los
            gastos derivados de este trámite, así como los pagos que deban efectuarse por el uso del
            servicio de peaje, será de cargo del Señor(es) {c.razonSocialCliente}, sin ninguna
            responsabilidad para el {banco}.
          </p>
        ) : (
          <p>
            Se extiende el presente certificado a petición del Señor(es) {c.razonSocialCliente},
            para tramitar la obtención de la tarjeta de Combustible COPEC Card, todos los gastos
            derivados de este trámite, serán de cargo de los Señores {c.razonSocialCliente}, sin
            ninguna responsabilidad para el {banco}.
          </p>
        )}
        <Firmas firmas={c.firmas} />
      </div>
    </>
  );
}

/** CertificadoTAG.asp: the body comes from the private templates, already filled by the API. */
function CertificadoTag({ c }: { c: Certificado }) {
  return (
    <>
      <header className={styles.logoTag}>
        <Encabezado encabezado={c.encabezado} />
      </header>
      <h1 className={styles.titulo}>CERTIFICADO</h1>
      <div className={styles.cuerpo}>
        {c.parrafos.map((parrafo, i) => (
          <p key={i}>{parrafo}</p>
        ))}
        <Firmas firmas={c.firmas} />
        <p>Santiago, {c.fecha}</p>
      </div>
    </>
  );
}

/** The body of one certificate: Leasing and Copec share it, TAG has its own. */
export function ContenidoCertificado({ c }: { c: Certificado }) {
  return c.tipo === 'tag' ? <CertificadoTag c={c} /> : <CertificadoLeasing c={c} />;
}
