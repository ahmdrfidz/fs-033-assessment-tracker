import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BlobError, BlobPreconditionFailedError, get, put } from '@vercel/blob';
import { RequestError } from './api.mjs';
import { openStore } from './store.mjs';

const databasePath = 'assessment-tracker.sqlite';

async function run(operation, write = false) {
  const directory = await mkdtemp(join(tmpdir(), 'assessment-'));
  const file = join(directory, 'tracker.sqlite');

  try {
    for (let attempt = 0; attempt < 4; attempt++) {
      const snapshot = await get(databasePath, { access: 'private', useCache: false });
      if (snapshot) {
        await writeFile(file, Buffer.from(await new Response(snapshot.stream).arrayBuffer()));
      }

      const database = openStore(file);
      let result;
      try {
        result = operation(database);
      } finally {
        database.close();
      }

      if (!write || result === undefined) return result;

      try {
        await put(databasePath, await readFile(file), {
          access: 'private',
          contentType: 'application/vnd.sqlite3',
          allowOverwrite: Boolean(snapshot),
          ifMatch: snapshot?.blob.etag,
        });
        return result;
      } catch (error) {
        const createdConcurrently = !snapshot
          && error instanceof BlobError
          && /already exists/i.test(error.message);
        if (!(error instanceof BlobPreconditionFailedError) && !createdConcurrently) throw error;
        await rm(file, { force: true });
      }
    }
    throw new RequestError(409, 'The workspace changed while saving. Please try again.');
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

export const blobStore = {
  assignees: () => run((database) => database.assignees()),
  assignments: () => run((database) => database.assignments()),
  assign: (value) => run((database) => database.assign(value), true),
  submit: (id, url) => run((database) => database.submit(id, url), true),
};
