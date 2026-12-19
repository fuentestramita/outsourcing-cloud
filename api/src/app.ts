import { randomUUID } from 'node:crypto';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import type { Env } from './config/env.js';
import type { ProcExecutor } from './db/exec-proc.js';
import { createRequireAuth } from './middleware/auth.js';
import { requireCsrfHeader } from './middleware/csrf.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { createArchivosClient, type ArchivosClient } from './modules/archivos/archivos.client.js';
import { createArchivosRouter } from './modules/archivos/archivos.routes.js';
import { createArchivosService } from './modules/archivos/archivos.service.js';
import { createAuthController } from './modules/auth/auth.controller.js';
import { createAuthRepository } from './modules/auth/auth.repository.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createAuthService } from './modules/auth/auth.service.js';
import { createSessionManager } from './modules/auth/session.js';
import { createClientesController } from './modules/clientes/clientes.controller.js';
import { createClientesRepository } from './modules/clientes/clientes.repository.js';
import { createClientesRouter } from './modules/clientes/clientes.routes.js';
import { createClientesService } from './modules/clientes/clientes.service.js';
import { createHealthRouter } from './modules/health/health.routes.js';
import { createHistoricoCargaRouter } from './modules/historico-carga/historico-carga.routes.js';
import { contratosConfig } from './modules/contratos/contratos.config.js';
import { createAvaluoFiscalRouter } from './modules/avaluo-fiscal/avaluo-fiscal.routes.js';
import { createConsultasLimboRouter } from './modules/consultas-limbo/consultas-limbo.routes.js';
import { createDireccionesRouter } from './modules/direcciones/direcciones.routes.js';
import { createDocumentosRouter } from './modules/documentos/documentos.routes.js';
import { createControlPagosRouter } from './modules/control-pagos/control-pagos.routes.js';
import {
  createPlantillasStore,
  type PlantillasStore,
} from './modules/certificados/certificados.plantillas.js';
import { createCertificadosRouter } from './modules/certificados/certificados.routes.js';
import {
  createDatosImpresosStore,
  type DatosImpresosStore,
} from './modules/impresos/impresos.datos.js';
import { createImpresosRouter } from './modules/impresos/impresos.routes.js';
import { createPdfEntregaRouter } from './modules/pdf-entrega/pdf-entrega.routes.js';
import { createGeneraDvdRouter } from './modules/genera-dvd/genera-dvd.routes.js';
import { createFlujoCajaRouter } from './modules/flujo-caja/flujo-caja.routes.js';
import { createProductosRouter } from './modules/productos/productos.routes.js';
import { createReporteEntregasRouter } from './modules/reporte-entregas/reporte-entregas.routes.js';
import { createReporteDigitacionRouter } from './modules/reporte-digitacion/reporte-digitacion.routes.js';
import { createContribucionesRouter } from './modules/contribuciones/contribuciones.routes.js';
import { createDespachoCorreoRouter } from './modules/despacho-correo/despacho-correo.routes.js';
import { createArchivoRegistroRouter } from './modules/archivo-registro/archivo-registro.routes.js';
import { createEntregasRouter } from './modules/entregas/entregas.routes.js';
import { createCargaBancoRouter } from './modules/carga-banco/carga-banco.routes.js';
import { createReingresoRouter } from './modules/reingreso/reingreso.routes.js';
import { createListasRouter } from './modules/listas/listas.routes.js';
import { createAlzamientoRouter } from './modules/alzamiento/alzamiento.routes.js';
import { createMeraTenenciaRouter } from './modules/mera-tenencia/mera-tenencia.routes.js';
import { createPrimeraInscripcionRouter } from './modules/primera-inscripcion/primera-inscripcion.routes.js';
import {
  TRANSFERENCIA,
  TRANSFERENCIA_BANCO,
} from './modules/transferencia/transferencia.config.js';
import { createTransferenciaRouter } from './modules/transferencia/transferencia.routes.js';
import { createReingresoMeraTenenciaRouter } from './modules/reingreso-mera-tenencia/reingreso-mera-tenencia.routes.js';
import { createChileExpressRouter } from './modules/chile-express/chile-express.routes.js';
import { createHorariosRouter } from './modules/horarios/horarios.routes.js';
import { createReporteValijaRouter } from './modules/reporte-valija/reporte-valija.routes.js';
import { createReporteGestionRouter } from './modules/reporte-gestion/reporte-gestion.routes.js';
import { createDigitacionRouter } from './modules/digitacion/digitacion.routes.js';
import { createControlEntregasRouter } from './modules/control-entregas/control-entregas.routes.js';
import { createDocumentosProductoRouter } from './modules/documentos-producto/documentos-producto.routes.js';
import { facturasConfig } from './modules/facturas/facturas.config.js';
import { createDocumentosPeriodoRouter } from './modules/documentos-periodo/documentos-periodo.routes.js';
import { liquidacionesConfig } from './modules/liquidaciones/liquidaciones.config.js';
import { propuestasConfig } from './modules/propuestas/propuestas.config.js';
import type { Logger } from './shared/logger.js';

export interface AppDeps {
  env: Pick<
    Env,
    | 'CORS_ORIGINS'
    | 'TRUST_PROXY_HOPS'
    | 'SESSION_SECRET'
    | 'SESSION_IDLE_MINUTES'
    | 'SESSION_MAX_HOURS'
    | 'COOKIE_DOMAIN'
    | 'COOKIE_SECURE'
    | 'MERA_TENENCIA_RUT_SOLICITANTE'
    | 'MERA_TENENCIA_TELEFONO_SOLICITANTE'
    | 'FILE_API_URL'
    | 'FILE_API_KEY'
    | 'FILE_API_TIMEOUT_MS'
    | 'FILE_URL_TTL_SECONDS'
    | 'CERTIFICADOS_DIR'
    | 'IMPRESOS_DIR'
  >;
  logger: Logger;
  /** Database access (the connection pool); tests pass a fake. */
  db: ProcExecutor;
  isDatabaseReady: () => boolean;
  /** Client of the file service (api-file); tests pass a fake. */
  archivosClient?: ArchivosClient;
  /** Private templates of the certificates; tests pass a fake. */
  plantillasCertificados?: PlantillasStore;
  /** Private data of the printed forms (solicitante, notaries); tests pass a fake. */
  datosImpresos?: DatosImpresosStore;
}

const REQUEST_ID = /^[\w-]{8,64}$/;
const probePaths = new Set(['/health', '/ready']);

/** Builds the Express app without listening, so tests can use it with supertest. */
export function createApp({
  env,
  logger,
  db,
  isDatabaseReady,
  archivosClient = createArchivosClient(env, logger),
  plantillasCertificados = createPlantillasStore(env.CERTIFICADOS_DIR),
  datosImpresos = createDatosImpresosStore(env.IMPRESOS_DIR),
}: AppDeps): Express {
  const app = express();

  app.disable('x-powered-by');
  // Behind the platform's load balancer: trust exactly that many proxies to get the client IP.
  app.set('trust proxy', env.TRUST_PROXY_HOPS);

  app.use(
    pinoHttp({
      logger,
      genReqId: (req, res) => {
        const incoming = req.headers['x-request-id'];
        const id =
          typeof incoming === 'string' && REQUEST_ID.test(incoming) ? incoming : randomUUID();
        res.setHeader('X-Request-Id', id);
        return id;
      },
      customLogLevel: (_req, res, error) => {
        if (error || res.statusCode >= 500) return 'error';
        if (res.statusCode >= 400) return 'warn';
        return 'info';
      },
      autoLogging: { ignore: (req) => probePaths.has(req.url) },
    }),
  );

  app.use(helmet());
  app.use(
    cors({
      origin: (origin, callback) => {
        // Same-origin requests and tools without Origin are not subject to CORS.
        callback(null, origin === undefined || env.CORS_ORIGINS.includes(origin));
      },
      credentials: true,
      allowedHeaders: ['Content-Type', 'X-Requested-With', 'X-Request-Id'],
      exposedHeaders: ['X-Request-Id'],
      maxAge: 600,
    }),
  );

  app.use(createHealthRouter({ isDatabaseReady }));

  app.use(
    '/api',
    rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: 'draft-8', legacyHeaders: false }),
    (_req, res, next) => {
      res.setHeader('Cache-Control', 'no-store');
      next();
    },
    express.json({ limit: '100kb' }),
    cookieParser(),
    requireCsrfHeader,
  );

  const sessions = createSessionManager(env);
  const auth = createAuthService(createAuthRepository(db));
  const clientes = createClientesService(createClientesRepository(db));
  const requireAuth = createRequireAuth(sessions, auth);
  const archivos = createArchivosService(archivosClient, env, logger);

  app.use(
    '/api/auth',
    createAuthRouter(createAuthController({ auth, clientes, sessions }), requireAuth),
  );
  app.use('/api/archivos', createArchivosRouter(archivos, requireAuth));
  app.use('/api/clientes', createClientesRouter(createClientesController(clientes), requireAuth));
  app.use('/api/propuestas', createDocumentosProductoRouter(db, requireAuth, propuestasConfig));
  app.use('/api/contratos', createDocumentosProductoRouter(db, requireAuth, contratosConfig));
  app.use('/api/control-entregas', createControlEntregasRouter(db, requireAuth, archivos));
  app.use('/api/pdf-entrega', createPdfEntregaRouter(archivos, requireAuth));
  app.use('/api/genera-dvd', createGeneraDvdRouter(db, archivos, requireAuth));
  app.use('/api/certificados', createCertificadosRouter(db, plantillasCertificados, requireAuth));
  app.use('/api/impresos', createImpresosRouter(db, datosImpresos, requireAuth));
  app.use(
    '/api/liquidaciones',
    createDocumentosPeriodoRouter(db, requireAuth, liquidacionesConfig, archivos),
  );
  app.use(
    '/api/facturas',
    createDocumentosPeriodoRouter(db, requireAuth, facturasConfig, archivos),
  );
  app.use('/api/historico-carga', createHistoricoCargaRouter(db, requireAuth));
  app.use('/api/direcciones', createDireccionesRouter(db, requireAuth));
  app.use('/api/consultas-limbo', createConsultasLimboRouter(db, requireAuth));
  app.use('/api/avaluo-fiscal', createAvaluoFiscalRouter(db, requireAuth));
  app.use('/api/documentos', createDocumentosRouter(db, requireAuth, archivos));
  app.use('/api/control-pagos', createControlPagosRouter(db, requireAuth, archivos));
  app.use('/api/flujo-caja', createFlujoCajaRouter(db, requireAuth));
  app.use('/api/productos', createProductosRouter(db, requireAuth, archivos));
  app.use('/api/reporte-entregas', createReporteEntregasRouter(db, requireAuth));
  app.use('/api/reporte-gestion', createReporteGestionRouter(db, requireAuth));
  app.use('/api/reporte-digitacion', createReporteDigitacionRouter(db, requireAuth));
  app.use('/api/reporte-valija', createReporteValijaRouter(db, requireAuth));
  app.use('/api/horarios', createHorariosRouter(db, requireAuth));
  app.use('/api/contribuciones', createContribucionesRouter(db, requireAuth));
  app.use('/api/despacho-correo', createDespachoCorreoRouter(db, requireAuth));
  app.use('/api/chile-express', createChileExpressRouter(db, requireAuth));
  app.use('/api/archivo-registro', createArchivoRegistroRouter(db, requireAuth));
  app.use('/api/entregas', createEntregasRouter(db, requireAuth));
  app.use('/api/carga-banco', createCargaBancoRouter(db, requireAuth, logger));
  app.use('/api/reingreso', createReingresoRouter(db, requireAuth, archivos));
  app.use('/api/listas', createListasRouter(db, requireAuth));
  app.use('/api/alzamiento', createAlzamientoRouter(db, requireAuth, archivos));
  app.use(
    '/api/mera-tenencia',
    createMeraTenenciaRouter(
      db,
      requireAuth,
      {
        rut: env.MERA_TENENCIA_RUT_SOLICITANTE,
        telefono: env.MERA_TENENCIA_TELEFONO_SOLICITANTE,
      },
      archivos,
    ),
  );
  app.use(
    '/api/reingreso-mera-tenencia',
    createReingresoMeraTenenciaRouter(db, requireAuth, archivos),
  );
  app.use('/api/primera-inscripcion', createPrimeraInscripcionRouter(db, requireAuth, archivos));
  app.use(
    '/api/transferencia',
    createTransferenciaRouter(db, requireAuth, archivos, TRANSFERENCIA),
  );
  app.use(
    '/api/transferencia-banco',
    createTransferenciaRouter(db, requireAuth, archivos, TRANSFERENCIA_BANCO),
  );
  app.use('/api/digitacion', createDigitacionRouter(db, requireAuth, env.SESSION_SECRET));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
