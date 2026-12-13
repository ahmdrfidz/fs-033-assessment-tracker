import { createApiHandler, RequestError } from '../backend/api.mjs';
import { blobStore } from '../backend/blob-store.mjs';

function getStore() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    throw new RequestError(503, 'The workspace database is not configured.');
  }
  return blobStore;
}

const handleApi = createApiHandler(getStore);

export default function tracker(request, response) {
  const url = new URL(request.url, 'http://localhost');
  const route = url.searchParams.get('trackerRoute');
  const path = url.pathname === '/api/tracker' && route !== null
    ? '/api/' + route
    : url.pathname;
  return handleApi(request, response, path);
}
