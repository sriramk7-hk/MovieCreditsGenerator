import http from 'http';
import { Registry, collectDefaultMetrics } from 'prom-client';

export function createWorkerMetricsServer(port: number, workerName: string): http.Server {
  const workerRegistry = new Registry();
  collectDefaultMetrics({ register: workerRegistry });

  const server = http.createServer(async (_req, res) => {
    res.writeHead(200, { 'Content-Type': workerRegistry.contentType });
    res.end(await workerRegistry.metrics());
  });

  server.listen(port, () => console.log(`[${workerName}] Metrics on :${port}`));
  process.on('SIGTERM', () => server.close());

  return server;
}
