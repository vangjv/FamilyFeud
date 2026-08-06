import fs from 'node:fs';
import http, { type ServerResponse } from 'node:http';
import path from 'node:path';

const host = '127.0.0.1';
const port = 4300;
const root = path.resolve(process.cwd(), 'dist', 'AngularSpecKitTemplate', 'browser');
const indexFile = path.join(root, 'index.html');

const contentTypes: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

function sendFile(response: ServerResponse, filePath: string): void {
  const extension = path.extname(filePath).toLowerCase();
  response.writeHead(200, {
    'Cache-Control': 'no-store',
    'Content-Type': contentTypes[extension] || 'application/octet-stream',
  });
  fs.createReadStream(filePath).pipe(response);
}

export default async function globalSetup(): Promise<() => Promise<void>> {
  if (!fs.existsSync(indexFile)) {
    throw new Error(`Production build not found at ${indexFile}. Run npm run build first.`);
  }

  const server = http.createServer((request, response) => {
    const pathname = decodeURIComponent(new URL(request.url || '/', `http://${host}:${port}`).pathname);
    const relativePath = pathname === '/' ? 'index.html' : pathname.slice(1);
    const requestedFile = path.resolve(root, relativePath);
    const insideRoot = requestedFile === root || requestedFile.startsWith(`${root}${path.sep}`);

    if (!insideRoot) {
      response.writeHead(403).end('Forbidden');
      return;
    }

    fs.stat(requestedFile, (error, stats) => {
      if (!error && stats.isFile()) {
        sendFile(response, requestedFile);
        return;
      }

      // Angular routes such as /host and /board use the SPA entrypoint.
      sendFile(response, indexFile);
    });
  });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => resolve());
  });

  return async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  };
}
