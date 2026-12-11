import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { validateAssignment, validateSubmission } from '../frontend/validation.mjs';
import { openStore } from './store.mjs';

const defaultDbPath = fileURLToPath(new URL('../data/assessments.sqlite', import.meta.url));
const frontendBuild = new URL('../frontend/dist/', import.meta.url);
const assetTypes = new Map([
  ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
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

class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function json(response, status, body) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(body));
}

async function readJson(request) {
  if (request.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new RequestError(415, 'Use application/json.');
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > 16384) {
      request.resume();
      throw new RequestError(413, 'The request is too large.');
    }
    chunks.push(chunk);
  }
  try {
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error();
    return body;
  } catch {
    throw new RequestError(400, 'Enter a valid JSON object.');
  }
}

function respondToValidation(response, errors) {
  if (!Object.keys(errors).length) return false;
  json(response, 400, { message: 'Check the highlighted fields.', errors });
  return true;
}

export function buildServer({ dbPath = defaultDbPath, demo = false } = {}) {
  const staticFiles = loadFrontend();
  const store = openStore(dbPath, { demo });
  const server = createServer({ requestTimeout: 15000 }, async (request, response) => {
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('Content-Security-Policy', "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    response.setHeader('X-Content-Type-Options', 'nosniff');
    const path = request.url.split('?')[0];
    const method = request.method;

    try {
      const asset = staticFiles.get(path);
      if (method === 'GET' && asset) {
        response.writeHead(200, { 'Content-Type': asset.type });
        response.end(asset.bytes);
        return;
      }
      if (method === 'GET' && path === '/api/assignees') return json(response, 200, store.assignees());
      if (method === 'GET' && path === '/api/assignments') return json(response, 200, store.assignments());
      if (method === 'POST' && path === '/api/assignments') {
        const { value, errors } = validateAssignment(await readJson(request), store.assignees());
        if (respondToValidation(response, errors)) return;
        return json(response, 201, store.assign(value));
      }
      const submission = /^\/api\/assignments\/([1-9]\d*)\/submission$/.exec(path);
      if (method === 'PUT' && submission && Number.isSafeInteger(Number(submission[1]))) {
        const { value, errors } = validateSubmission(await readJson(request));
        if (respondToValidation(response, errors)) return;
        const saved = store.submit(Number(submission[1]), value.submissionUrl);
        if (!saved) throw new RequestError(404, 'This assignment could not be found.');
        return json(response, 200, saved);
      }
      throw new RequestError(404, 'This page or action could not be found.');
    } catch (error) {
      if (error instanceof RequestError) return json(response, error.status, { message: error.message });
      console.error(error);
      return json(response, 500, { message: 'Something went wrong. Please try again.' });
    }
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
