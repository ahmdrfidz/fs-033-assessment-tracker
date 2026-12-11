import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildServer } from '../server.mjs';
import { validateSubmission } from '../../frontend/validation.mjs';

async function start(dbPath, demo = false) {
  const server = buildServer({ dbPath, demo });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;

  return {
    async send(path, method = 'GET', body) {
      const response = await fetch(base + path, {
        method,
        headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      return { status: response.status, data: await response.json() };
    },
    close: () => new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())),
  };
}

test('assigns a task and preserves its submission through a server restart', async (context) => {
  const folder = await mkdtemp(join(tmpdir(), 'fs033-'));
  const path = join(folder, 'tracker.sqlite');
  let app = await start(path);
  context.after(async () => {
    try {
      await app?.close();
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  });

  assert.deepEqual(await app.send('/api/assignments'), { status: 200, data: [] });
  const people = await app.send('/api/assignees');
  assert.equal(people.data.length, 4);

  const created = await app.send('/api/assignments', 'POST', {
    title: '  Verify keyboard controls  ',
    assigneeId: people.data[0].id,
  });
  assert.equal(created.status, 201);
  assert.equal(created.data.title, 'Verify keyboard controls');
  assert.equal(created.data.assigneeName, people.data[0].name);
  assert.equal(created.data.submissionUrl, null);

  const endpoint = '/api/assignments/' + created.data.id + '/submission';
  const saved = await app.send(endpoint, 'PUT', { submissionUrl: 'https://example.com/submissions/ui' });
  assert.equal(saved.status, 200);
  assert.equal(saved.data.submissionUrl, 'https://example.com/submissions/ui');
  assert.ok(saved.data.submittedAt);
  assert.deepEqual(await app.send(endpoint, 'PUT', { submissionUrl: saved.data.submissionUrl }), saved);

  await app.close();
  app = undefined;
  app = await start(path);
  assert.deepEqual(await app.send('/api/assignments'), { status: 200, data: [saved.data] });

  const edited = await app.send(endpoint, 'PUT', { submissionUrl: 'https://example.com/submissions/revised' });
  assert.equal(edited.status, 200);
  assert.equal(edited.data.submissionUrl, 'https://example.com/submissions/revised');
  assert.deepEqual((await app.send('/api/assignments')).data, [edited.data]);
});

test('rejects invalid fields, unknown assignment IDs, and oversized requests', async (context) => {
  const app = await start(':memory:');
  context.after(app.close);

  const badTitle = await app.send('/api/assignments', 'POST', { title: '  ', assigneeId: 1 });
  assert.equal(badTitle.status, 400);
  assert.ok(badTitle.data.errors.title);
  const badAssignee = await app.send('/api/assignments', 'POST', { title: 'Review spec', assigneeId: 999 });
  assert.equal(badAssignee.status, 400);
  assert.ok(badAssignee.data.errors.assigneeId);
  assert.equal((await app.send('/api/assignments', 'POST', [])).status, 400);
  assert.equal((await app.send('/api/assignments', 'POST', { title: 'x'.repeat(17000) })).status, 413);

  const created = await app.send('/api/assignments', 'POST', { title: 'Review spec', assigneeId: 1 });
  for (const submissionUrl of ['example.com/demo', 'http://', 'https://bad host.test/', 'ftp://example.com/']) {
    const result = await app.send('/api/assignments/' + created.data.id + '/submission', 'PUT', { submissionUrl });
    assert.equal(result.status, 400);
    assert.ok(result.data.errors.submissionUrl);
  }
  const missing = await app.send('/api/assignments/999/submission', 'PUT', { submissionUrl: 'https://example.com/' });
  assert.equal(missing.status, 404);
  assert.deepEqual((await app.send('/api/assignments')).data, [created.data]);
});

test('optional demo seed has an example of each status', async (context) => {
  const app = await start(':memory:', true);
  context.after(app.close);
  const { data } = await app.send('/api/assignments');
  assert.equal(data.length, 2);
  assert.equal(data.filter((item) => item.submissionUrl).length, 1);
});

test('browser and API share URL validation and normalization', () => {
  assert.ok(validateSubmission({ submissionUrl: 'https://user:pass@example.com/' }).errors.submissionUrl);
  assert.ok(validateSubmission({ submissionUrl: 'https://example.com/' + 'x'.repeat(2048) }).errors.submissionUrl);
  assert.equal(validateSubmission({ submissionUrl: ' HTTPS://EXAMPLE.COM ' }).value.submissionUrl, 'https://example.com/');
});
