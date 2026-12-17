import { useSesionActiva } from '../../auth/sesion-context';
import { tienePermiso } from '../../auth/types';
import { SeleccionCliente } from '../components/SeleccionCliente';
import styles from './HomePage.module.css';

export default function HomePage() {
  const sesion = useSesionActiva();
  const puedeSeleccionar = tienePermiso(sesion, 'clientes.seleccionar');

  return (
    <>
      <h1 className={styles.title}>Inicio</h1>
      <p className={styles.help}>
        {sesion.cliente
          ? `Trabajando con ${sesion.cliente.nombre}. Seleccione una opción del menú o presione otro cliente para cambiarlo.`
          : 'Presione el logo del cliente con el que va a trabajar.'}
      </p>
      {puedeSeleccionar && <SeleccionCliente sesion={sesion} />}
    </>
  );
}
