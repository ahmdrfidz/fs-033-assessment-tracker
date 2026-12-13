import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  findAssignment, insertAssignment, insertPerson, listAssignments, listPeople,
  people, schema, updateSubmission,
} from './queries.mjs';

export function openStore(path, { demo = false } = {}) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path, { timeout: 2500 });

  db.exec(schema.join(';'));

  const seedPerson = db.prepare(insertPerson);
  db.exec('BEGIN IMMEDIATE');
  try {
    for (const person of people) seedPerson.run(...person);
    if (demo && !db.prepare('SELECT 1 FROM assignments LIMIT 1').get()) {
      const addSample = db.prepare(`
        INSERT INTO assignments (title, assignee_id, assigned_at, submission_url, submitted_at)
        VALUES (?, ?, ?, ?, ?)
      `);
      addSample.run('Design a REST API', 2, '2026-12-10T03:00:00Z', 'https://example.com/demo/api', '2026-12-10T08:00:00Z');
      addSample.run('Build an accessible form', 1, '2026-12-11T03:00:00Z', null, null);
    }
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    db.close();
    throw error;
  }

  const list = db.prepare(listAssignments);
  const find = db.prepare(findAssignment);
  const assignees = db.prepare(listPeople);
  const insert = db.prepare(insertAssignment);
  const save = db.prepare(updateSubmission);

  return {
    assignees: () => assignees.all(),
    assignments: () => list.all(),
    assign({ title, assigneeId }) {
      const { lastInsertRowid } = insert.run(title, assigneeId, new Date().toISOString());
      return find.get(lastInsertRowid);
    },
    submit(id, submissionUrl) {
      save.run(submissionUrl, new Date().toISOString(), id, submissionUrl);
      return find.get(id);
    },
    close: () => db.close(),
  };
}
