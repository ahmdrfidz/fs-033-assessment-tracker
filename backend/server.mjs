import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createApiHandler, setResponseHeaders } from './api.mjs';
import { openStore } from './store.mjs';

const defaultDbPath = fileURLToPath(new URL('../data/assessments.sqlite', import.meta.url));
const frontendBuild = new URL('../frontend/dist/', import.meta.url);
const assetTypes = new Map([
  ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
]);

function loadFrontend() {
  const files = new Map();
  const index = new URL('index.html', frontendBuild);
  if (!existsSync(index)) return files;

  files.set('/', { type: 'text/html; charset=utf-8', bytes: readFileSync(index) });
  const assets = new URL('assets/', frontendBuild);
  for (const entry of readdirSync(assets, { withFileTypes: true })) {
    const type = assetTypes.get(extname(entry.name));
    if (!entry.isFile() || !type) continue;

    files.set('/assets/' + entry.name, {
      type,
      bytes: readFileSync(new URL(entry.name, assets)),
    });
  }
  return files;
}

export function buildServer({ dbPath = defaultDbPath, demo = false } = {}) {
  const staticFiles = loadFrontend();
  const store = openStore(dbPath, { demo });
  const handleApi = createApiHandler(() => store);
  const server = createServer({ requestTimeout: 15000 }, (request, response) => {
    const path = request.url.split('?')[0];
    const asset = staticFiles.get(path);
    if (request.method === 'GET' && asset) {
      setResponseHeaders(response);
      response.writeHead(200, { 'Content-Type': asset.type });
      response.end(asset.bytes);
      return;
    }
    return handleApi(request, response, path);
  });
  server.on('close', () => store.close());
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const demo = process.argv.includes('--demo');
  const port = Number(process.env.PORT ?? 3000);
  const dbPath = process.env.ASSESSMENT_DB
    || (demo ? defaultDbPath.replace(/\.sqlite$/, '-demo.sqlite') : defaultDbPath);
  const server = buildServer({ dbPath, demo });
  server.listen(port, '127.0.0.1', () => {
    console.log('Assessment Tracker is ready at http://127.0.0.1:' + server.address().port);
  });
}
