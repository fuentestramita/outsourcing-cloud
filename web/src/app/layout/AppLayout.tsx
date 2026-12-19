import { LogoutOutlined } from '@ant-design/icons';
import { Button, Menu, Spin } from 'antd';
import { Suspense } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { useLogout } from '../../features/auth/hooks/use-sesion';
import { useSesionActiva } from '../../features/auth/sesion-context';
import { useStatus } from '../../shared/ui/status/use-status';
import styles from './AppLayout.module.css';
import { esPendiente, inicio, mainMenu, menuVisible, opcionActual } from './main-menu';

/** Common screen structure (CLAUDE.md §7.1): top bar, main menu, content and status bar. */
export function AppLayout() {
  const { pathname } = useLocation();
  const sesion = useSesionActiva();
  const logout = useLogout();
  const menu = menuVisible(mainMenu, sesion.permisos);
  const selected = opcionActual(menu, pathname);

  return (
    <div className={styles.shell}>
      <a href="#contenido" className={`${styles.skipLink} visually-hidden-focusable`}>
        Saltar al contenido
      </a>

      <header className={styles.topBar}>
        <span className={styles.brand}>tramita</span>
        <span className={styles.system}>Outsourcing</span>
        <div className={styles.session}>
          <span>
            Usuario: <strong>{sesion.usuario.nombre}</strong>
          </span>
          <span>
            Cliente:{' '}
            {sesion.cliente ? (
              <strong>{sesion.cliente.nombre}</strong>
            ) : (
              <Link to="/" className={styles.sessionLink}>
                sin seleccionar
              </Link>
            )}
          </span>
          <Link to="/cambio-clave" className={styles.sessionLink}>
            Cambiar Clave
          </Link>
          <Button
            size="small"
            icon={<LogoutOutlined />}
            loading={logout.isPending}
            onClick={() => {
              logout.mutate();
            }}
          >
            Salir
          </Button>
        </div>
      </header>

      <nav className={styles.nav} aria-label="Menú principal">
        <Menu
          mode="horizontal"
          triggerSubMenuAction="click"
          selectedKeys={selected ? [selected] : []}
          items={[
            { key: inicio.path, label: <NavLink to={inicio.path}>{inicio.label}</NavLink> },
            ...menu.map((grupo) => ({
              key: grupo.label,
              label: grupo.label,
              children: grupo.items.map((item) =>
                esPendiente(item)
                  ? {
                      key: `pendiente:${grupo.label}:${item.label}`,
                      disabled: true,
                      label: (
                        <span>
                          {item.label} <span className={styles.pendiente}>(pendiente)</span>
                        </span>
                      ),
                    }
                  : {
                      key: item.path ?? item.label,
                      label: <NavLink to={item.path ?? '/'}>{item.label}</NavLink>,
                    },
              ),
            })),
          ]}
        />
      </nav>

      <main id="contenido" className={styles.main} tabIndex={-1}>
        <Suspense fallback={<Spin aria-label="Cargando" />}>
          <Outlet />
        </Suspense>
      </main>

      <StatusBar />
    </div>
  );
}

function StatusBar() {
  const { message, tone } = useStatus();
  return (
    <footer className={styles.statusBar}>
      <span role="status" className={tone === 'error' ? styles.statusError : undefined}>
        {message}
      </span>
      <span>Ctrl+G Guardar · F3 Buscar · Esc Cancelar</span>
    </footer>
  );
}
