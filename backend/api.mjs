import { validateAssignment, validateSubmission } from '../frontend/validation.mjs';

export function setResponseHeaders(response) {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('Content-Security-Policy', "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
  response.setHeader('X-Content-Type-Options', 'nosniff');
}

export class RequestError extends Error {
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

export function createApiHandler(getStore) {
  return async (request, response, path = request.url.split('?')[0]) => {
    setResponseHeaders(response);
    const method = request.method;

    try {
      if (method === 'GET' && path === '/api/assignees') {
        const store = await getStore();
        return json(response, 200, await store.assignees());
      }
      if (method === 'GET' && path === '/api/assignments') {
        const store = await getStore();
        return json(response, 200, await store.assignments());
      }
      if (method === 'POST' && path === '/api/assignments') {
        const body = await readJson(request);
        const store = await getStore();
        const { value, errors } = validateAssignment(body, await store.assignees());
        if (respondToValidation(response, errors)) return;
        return json(response, 201, await store.assign(value));
      }
      const submission = /^\/api\/assignments\/([1-9]\d*)\/submission$/.exec(path);
      if (method === 'PUT' && submission && Number.isSafeInteger(Number(submission[1]))) {
        const { value, errors } = validateSubmission(await readJson(request));
        if (respondToValidation(response, errors)) return;
        const store = await getStore();
        const saved = await store.submit(Number(submission[1]), value.submissionUrl);
        if (!saved) throw new RequestError(404, 'This assignment could not be found.');
        return json(response, 200, saved);
      }
      throw new RequestError(404, 'This page or action could not be found.');
    } catch (error) {
      if (error instanceof RequestError) return json(response, error.status, { message: error.message });
      console.error(error);
      return json(response, 500, { message: 'Something went wrong. Please try again.' });
    }
  };
}
