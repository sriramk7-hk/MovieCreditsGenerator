import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import path from 'path';
import router from './routes/index.routes';
import { BASE_API } from './constants/constants';
import { errorHandler } from './middleware/error.middleware';
import { InitializeServer } from './utils/util';
import DB from './utils/db';
import { init as initSocket } from './utils/socket';
import morgan from 'morgan';

// ---- App Setup ----
const app = express();
const httpServer = createServer(app);
const CLIENT_URL = process.env.CLIENT_URL

DB.init((err: any) => {
  if (err) {
    throw err;
  }
})

const io = initSocket(httpServer)

// ---- Middleware ----
app.use(morgan("dev"))
app.use(cors({ origin: "*", credentials: true }));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Serve rendered output files statically
const outputDir = process.env.OUTPUT_DIR ?? './output';
app.use('/output', express.static(path.resolve(outputDir)));

// ---- Routes ----

app.use(BASE_API, router.WITH_TOKEN());

app.use(errorHandler);


const PORT = process.env.CLIENT_PORT

httpServer.listen(PORT, () => {
  console.log(`🚀 Server running on http://localhost:${PORT}`);
  console.log(`📡 Socket.io ready — CORS origin: ${CLIENT_URL}`);
  InitializeServer()
});