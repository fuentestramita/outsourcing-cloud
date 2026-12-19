import { Spin } from 'antd';
import { lazy, Suspense } from 'react';
import type { RouteObject } from 'react-router';
import { RequireAuth } from '../features/auth/components/RequireAuth';
import { productosEntrega, rutaEntrega } from '../features/entregas/config';
import { AppLayout } from './layout/AppLayout';
import { TRANSFERENCIA, TRANSFERENCIA_BANCO } from '../features/transferencia/tipos';
import { RouteErrorPage } from './pages/RouteErrorPage';

// One lazy chunk per module (CLAUDE.md §7 rule 11).
const LoginPage = lazy(() => import('../features/auth/pages/LoginPage'));
const HomePage = lazy(() => import('../features/home/pages/HomePage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));
const ListaPropuestasPage = lazy(() => import('../features/propuestas/ListaPropuestasPage'));
const PropuestaPage = lazy(() => import('../features/propuestas/PropuestaPage'));
const ListaContratosPage = lazy(() => import('../features/contratos/ListaContratosPage'));
const ContratoPage = lazy(() => import('../features/contratos/ContratoPage'));
const ListaLiquidacionesPage = lazy(
  () => import('../features/liquidaciones/ListaLiquidacionesPage'),
);
const LiquidacionPage = lazy(() => import('../features/liquidaciones/LiquidacionPage'));
const ListaFacturasPage = lazy(() => import('../features/facturas/ListaFacturasPage'));
const FacturaPage = lazy(() => import('../features/facturas/FacturaPage'));
const AvaluoFiscalPage = lazy(() => import('../features/avaluo-fiscal/AvaluoFiscalPage'));
const ListaDocumentosPage = lazy(() => import('../features/documentos/ListaDocumentosPage'));
const DocumentoPage = lazy(() => import('../features/documentos/DocumentoPage'));
const ListaControlPagosPage = lazy(() => import('../features/control-pagos/ListaControlPagosPage'));
const ListaProductosPage = lazy(() => import('../features/productos/ListaProductosPage'));
const ListaReporteEntregasPage = lazy(
  () => import('../features/reporte-entregas/ListaReporteEntregasPage'),
);
const ReporteGestionPage = lazy(() => import('../features/reporte-gestion/ReporteGestionPage'));
const ReporteDigitacionPage = lazy(
  () => import('../features/reporte-digitacion/ReporteDigitacionPage'),
);
const ContribucionesPage = lazy(() => import('../features/contribuciones/ContribucionesPage'));
const DespachoMasivoPage = lazy(() => import('../features/despacho-correo/DespachoMasivoPage'));
const ReimpresionPage = lazy(() => import('../features/despacho-correo/ReimpresionPage'));
const ImprimirDespachosPage = lazy(
  () => import('../features/despacho-correo/ImprimirDespachosPage'),
);
const ReingresoPage = lazy(() => import('../features/reingreso/ReingresoPage'));
const AlzamientoPage = lazy(() => import('../features/alzamiento/AlzamientoPage'));
const ReingresoMeraTenenciaPage = lazy(
  () => import('../features/reingreso-mera-tenencia/ReingresoMeraTenenciaPage'),
);
const MeraTenenciaPage = lazy(() => import('../features/mera-tenencia/MeraTenenciaPage'));
const PrimeraInscripcionPage = lazy(
  () => import('../features/primera-inscripcion/PrimeraInscripcionPage'),
);
const CambioClavePage = lazy(() => import('../features/auth/pages/CambioClavePage'));
const TransferenciaPage = lazy(() => import('../features/transferencia/TransferenciaPage'));
const CargaBancoPage = lazy(() => import('../features/carga-banco/CargaBancoPage'));
const ArchivoRegistroPage = lazy(() => import('../features/archivo-registro/ArchivoRegistroPage'));
const ChileExpressPage = lazy(() => import('../features/chile-express/ChileExpressPage'));
const HorariosPage = lazy(() => import('../features/horarios/HorariosPage'));
const ReporteValijaPage = lazy(() => import('../features/reporte-valija/ReporteValijaPage'));
const ImprimirValijaPage = lazy(() => import('../features/reporte-valija/ImprimirValijaPage'));
const EntregaPage = lazy(() => import('../features/entregas/EntregaPage'));
const ImprimirReporteEntregaPage = lazy(
  () => import('../features/reporte-entregas/ImprimirReporteEntregaPage'),
);
const ImprimirEntregaPage = lazy(() => import('../features/entregas/ImprimirEntregaPage'));
const ImprimirFormularioPage = lazy(() => import('../features/impresos/ImprimirFormularioPage'));
const CertificadosMasivosPage = lazy(
  () => import('../features/certificados/CertificadosMasivosPage'),
);
const ImprimirCertificadoPage = lazy(
  () => import('../features/certificados/ImprimirCertificadoPage'),
);
const FlujoCajaPage = lazy(() => import('../features/flujo-caja/FlujoCajaPage'));
const ReporteConsultasLimboPage = lazy(
  () => import('../features/consultas-limbo/ReporteConsultasLimboPage'),
);
const BusquedaDireccionesPage = lazy(
  () => import('../features/direcciones/BusquedaDireccionesPage'),
);
const ListaHistoricoCargaPage = lazy(
  () => import('../features/historico-carga/ListaHistoricoCargaPage'),
);
const PdfEntregaPage = lazy(() => import('../features/pdf-entrega/PdfEntregaPage'));
const GeneraDvdPage = lazy(() => import('../features/genera-dvd/GeneraDvdPage'));
const ListaControlEntregasPage = lazy(
  () => import('../features/control-entregas/ListaControlEntregasPage'),
);

export const routes: RouteObject[] = [
  {
    path: '/login',
    element: (
      <Suspense fallback={<Spin aria-label="Cargando" fullscreen />}>
        <LoginPage />
      </Suspense>
    ),
    errorElement: <RouteErrorPage />,
  },
  {
    // Print view of the dispatch sheets: with a session but outside the common layout, as
    // printDespachoCorreo.asp (only the sheets on a white page).
    path: '/despacho-correo/imprimir',
    element: (
      <RequireAuth>
        <Suspense fallback={<Spin aria-label="Cargando" fullscreen />}>
          <ImprimirDespachosPage />
        </Suspense>
      </RequireAuth>
    ),
    errorElement: <RouteErrorPage />,
  },
  {
    // Print view of the dispatch sheets: with a session but outside the common layout, as
    // printDespachoCorreo.asp (only the sheets on a white page).
    path: '/despacho-correo/imprimir/:id',
    element: (
      <RequireAuth>
        <Suspense fallback={<Spin aria-label="Cargando" fullscreen />}>
          <ImprimirDespachosPage />
        </Suspense>
      </RequireAuth>
    ),
    errorElement: <RouteErrorPage />,
  },
  {
    // Print view of Reporte Valija: with a session but outside the common layout, as
    // lstReporteValijaPrint.asp (only the list on a white page).
    path: '/reporte-valija/imprimir',
    element: (
      <RequireAuth>
        <Suspense fallback={<Spin aria-label="Cargando" fullscreen />}>
          <ImprimirValijaPage />
        </Suspense>
      </RequireAuth>
    ),
    errorElement: <RouteErrorPage />,
  },
  {
    // Printed forms (Solicitud, TGR23, Solicitud de Alzamiento) of Primera Inscripción and Transferencia:
    // with a session but outside the common layout, as printSolicitud.asp and the others.
    path: '/impresos/:documento/:maestroId',
    element: (
      <RequireAuth>
        <Suspense fallback={<Spin aria-label="Cargando" fullscreen />}>
          <ImprimirFormularioPage />
        </Suspense>
      </RequireAuth>
    ),
    errorElement: <RouteErrorPage />,
  },
  {
    // Certificados Masivos (button of Productos), with the list filters in the URL; outside the layout.
    path: '/certificados/masivos',
    element: (
      <RequireAuth>
        <Suspense fallback={<Spin aria-label="Cargando" fullscreen />}>
          <CertificadosMasivosPage />
        </Suspense>
      </RequireAuth>
    ),
    errorElement: <RouteErrorPage />,
  },
  {
    // Certificates (Cert.L., Cert.Copec, Aut.TAG) of Primera Inscripción and Transferencia: with a
    // session but outside the common layout, as CertificadoLeasing.asp and the others printed them.
    path: '/certificados/:producto/:tipo/:maestroId',
    element: (
      <RequireAuth>
        <Suspense fallback={<Spin aria-label="Cargando" fullscreen />}>
          <ImprimirCertificadoPage />
        </Suspense>
      </RequireAuth>
    ),
    errorElement: <RouteErrorPage />,
  },
  {
    // "Imprimir" of Reporte de Entregas: the sheet of a past delivery, outside the common layout.
    path: '/reporte-entregas/imprimir/:producto/:ano/:nroEntrega',
    element: (
      <RequireAuth>
        <Suspense fallback={<Spin aria-label="Cargando" fullscreen />}>
          <ImprimirReporteEntregaPage />
        </Suspense>
      </RequireAuth>
    ),
    errorElement: <RouteErrorPage />,
  },
  {
    // Sheet of a delivery (ENTREGAS): with a session but outside the common layout, as the ASP
    // pages printed it.
    path: '/entregas/:producto/imprimir/:ano/:correlativo',
    element: (
      <RequireAuth>
        <Suspense fallback={<Spin aria-label="Cargando" fullscreen />}>
          <ImprimirEntregaPage />
        </Suspense>
      </RequireAuth>
    ),
    errorElement: <RouteErrorPage />,
  },
  {
    element: (
      <RequireAuth>
        <AppLayout />
      </RequireAuth>
    ),
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'cambio-clave', element: <CambioClavePage /> },
      { path: 'propuestas', element: <ListaPropuestasPage /> },
      { path: 'propuestas/nueva', element: <PropuestaPage /> },
      { path: 'propuestas/:id', element: <PropuestaPage /> },
      { path: 'contratos', element: <ListaContratosPage /> },
      { path: 'contratos/nueva', element: <ContratoPage /> },
      { path: 'contratos/:id', element: <ContratoPage /> },
      { path: 'control-entregas', element: <ListaControlEntregasPage /> },
      { path: 'pdf-entrega', element: <PdfEntregaPage /> },
      { path: 'liquidaciones', element: <ListaLiquidacionesPage /> },
      { path: 'liquidaciones/nueva', element: <LiquidacionPage /> },
      { path: 'liquidaciones/:id', element: <LiquidacionPage /> },
      { path: 'facturas', element: <ListaFacturasPage /> },
      { path: 'facturas/nueva', element: <FacturaPage /> },
      { path: 'facturas/:id', element: <FacturaPage /> },
      { path: 'historico-carga', element: <ListaHistoricoCargaPage /> },
      { path: 'direcciones', element: <BusquedaDireccionesPage /> },
      { path: 'consultas-limbo', element: <ReporteConsultasLimboPage /> },
      { path: 'avaluo-fiscal', element: <AvaluoFiscalPage /> },
      { path: 'documentos', element: <ListaDocumentosPage /> },
      { path: 'documentos/nuevo', element: <DocumentoPage /> },
      { path: 'documentos/:id', element: <DocumentoPage /> },
      { path: 'control-pagos', element: <ListaControlPagosPage /> },
      { path: 'productos', element: <ListaProductosPage /> },
      { path: 'reporte-entregas', element: <ListaReporteEntregasPage /> },
      { path: 'reporte-gestion', element: <ReporteGestionPage /> },
      { path: 'reporte-digitacion', element: <ReporteDigitacionPage /> },
      { path: 'reporte-valija', element: <ReporteValijaPage /> },
      { path: 'horarios', element: <HorariosPage /> },
      { path: 'contribuciones', element: <ContribucionesPage /> },
      { path: 'despacho-correo', element: <DespachoMasivoPage /> },
      { path: 'despacho-correo/reimprimir', element: <ReimpresionPage /> },
      { path: 'chile-express', element: <ChileExpressPage /> },
      { path: 'carga-banco', element: <CargaBancoPage /> },
      { path: 'reingreso', element: <ReingresoPage /> },
      { path: 'alzamiento', element: <AlzamientoPage /> },
      { path: 'reingreso-mera-tenencia', element: <ReingresoMeraTenenciaPage /> },
      { path: 'mera-tenencia', element: <MeraTenenciaPage /> },
      { path: 'primera-inscripcion', element: <PrimeraInscripcionPage /> },
      {
        path: 'transferencia',
        element: <TransferenciaPage key="transferencia" tipo={TRANSFERENCIA} />,
      },
      {
        path: 'transferencia-banco',
        element: <TransferenciaPage key="transferencia-banco" tipo={TRANSFERENCIA_BANCO} />,
      },
      // One page per ENTREGAS option; `key` gives each its own state.
      ...productosEntrega.map((producto) => ({
        path: rutaEntrega(producto).slice(1),
        element: <EntregaPage key={producto} producto={producto} />,
      })),
      { path: 'archivo-registro', element: <ArchivoRegistroPage /> },
      { path: 'genera-dvd', element: <GeneraDvdPage /> },
      { path: 'flujo-caja', element: <FlujoCajaPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
