import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import path from 'path';
import { toNodeHandler } from 'better-auth/node';
import router from './routes/index.routes';
import { BASE_API } from './constants/constants';
import { errorHandler } from './middleware/error.middleware';
import { InitializeServer } from './utils/util';
import DB from './utils/db';
import { init as initSocket } from './utils/socket';
import { initAuth, getAuth } from './lib/auth';
// import { handleWebhook } from './controllers/billing.controller'; // Uncomment when Stripe keys are configured
import morgan from 'morgan';
import { httpMetricsMiddleware, metricsEndpoint } from './middleware/metrics.middleware';
import { startQueueStatsCollector, METRICS_ENABLED } from './lib/metrics';

// ---- App Setup ----
const app = express();
const httpServer = createServer(app);
app.set('trust proxy', 1);

const CLIENT_URL: string = process.env.CLIENT_URL ?? 'http://localhost:3000';
const PORT = process.env.SERVER_PORT;

console.log('[boot] CLIENT_URL =', CLIENT_URL);
console.log('[boot] SERVER PORT =', PORT);
console.log('[boot] BETTER_AUTH_SECRET set =', !!process.env.BETTER_AUTH_SECRET);
console.log('[boot] NODE_ENV =', process.env.NODE_ENV);

const io = initSocket(httpServer);

// ---- Middleware ----
app.use(morgan('dev'));

// Stripe webhook — must be registered BEFORE express.json() to receive the raw body
// app.post('/api/webhooks/stripe', express.raw({ type: 'application/json' }), handleWebhook);

// CORS — allow the client origin with credentials so Better-Auth cookies work
const corsOrigin: string = CLIENT_URL;
app.use(cors({ origin: corsOrigin, credentials: true }));

// Log every incoming request origin for debugging
app.use((req, _res, next) => {
  console.log(`[req] ${req.method} ${req.path}  origin=${req.headers.origin ?? '(none)'}`);
  next();
});

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve rendered output files statically
const outputDir = process.env.OUTPUT_DIR ?? './output';
app.use('/output', express.static(path.resolve(outputDir)));

// ---- Metrics (unauthenticated — registered before DB.init and route mounting) ----
app.use(httpMetricsMiddleware);
app.get('/metrics', metricsEndpoint);

// ---- Bootstrap: connect DB → init auth → register routes → start server ----
DB.init((err: any) => {
  if (err) {
    console.error('[boot] DB connection failed:', err);
    throw err;
  }
  console.log('[boot] DB connected — initialising auth...');

  try {
    initAuth();
    console.log('[boot] Better-Auth initialised OK');
  } catch (authErr) {
    console.error('[boot] Better-Auth initAuth() threw:', authErr);
    throw authErr;
  }

  // Handler created once — after auth is fully initialised
  const betterAuthHandler = toNodeHandler(getAuth());
  console.log('[boot] Better-Auth handler ready — mounting /api/auth/*');

  app.all('/api/auth/*', (req, res) => {
    console.log(`[auth] → ${req.method} ${req.url}`);
    betterAuthHandler(req, res);
  });

  app.use(BASE_API, router.WITH_TOKEN());
  app.use(errorHandler);

  httpServer.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    console.log(`📡 Socket.io ready — CORS origin: ${CLIENT_URL}`);
    InitializeServer();
    if (METRICS_ENABLED) startQueueStatsCollector(15_000);
  });
});
