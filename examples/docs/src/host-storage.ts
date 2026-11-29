import { createServer, type Server } from 'node:http';
import {
  createHostHandler,
  createMemoryStorage,
  createPdfService,
  launchPlaywright,
  type PdfService,
} from '../../../src/server/index.js';

export interface RunningHost {
  readonly server: Server;
  readonly pdf: PdfService;
}

export function startHost(port: number, token: string): RunningHost {
  const storage = createMemoryStorage();
  const pdf = createPdfService({ launchBrowser: () => launchPlaywright() });
  const handler = createHostHandler({
    storage,
    pdf,
    authorize: (request) => request.headers['authorization'] === `Bearer ${token}`,
  });
  const server = createServer(handler);
  server.listen(port, '127.0.0.1');
  return { server, pdf };
}
