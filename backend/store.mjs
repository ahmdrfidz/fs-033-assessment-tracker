import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const people = [
  [1, 'Avery Vale', 'AV'],
  [2, 'Maya Solen', 'MS'],
  [3, 'Noah Arden', 'NA'],
  [4, 'Sana Wren', 'SW'],
];

export function openStore(path, { demo = false } = {}) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path, { timeout: 2500 });

  db.exec(`
    CREATE TABLE IF NOT EXISTS assignees (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      initials TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS assignments (
      id INTEGER PRIMARY KEY,
      title TEXT NOT NULL,
      assignee_id INTEGER NOT NULL REFERENCES assignees(id),
      assigned_at TEXT NOT NULL,
      submission_url TEXT,
      submitted_at TEXT,
      CHECK ((submission_url IS NULL) = (submitted_at IS NULL))
    ) STRICT;
  `);

  const seedPerson = db.prepare('INSERT OR IGNORE INTO assignees VALUES (?, ?, ?)');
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

  const assignmentRows = `
    SELECT a.id, a.title, a.assignee_id AS assigneeId, p.name AS assigneeName,
      p.initials, a.assigned_at AS assignedAt, a.submission_url AS submissionUrl,
      a.submitted_at AS submittedAt
    FROM assignments AS a
    JOIN assignees AS p ON p.id = a.assignee_id
  `;
  const list = db.prepare(assignmentRows + ' ORDER BY a.id DESC');
  const find = db.prepare(assignmentRows + ' WHERE a.id = ?');
  const assignees = db.prepare('SELECT id, name, initials FROM assignees ORDER BY name');
  const insert = db.prepare('INSERT INTO assignments (title, assignee_id, assigned_at) VALUES (?, ?, ?)');
  const save = db.prepare(`
    UPDATE assignments SET submission_url = ?, submitted_at = ?
    WHERE id = ? AND submission_url IS NOT ?
  `);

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
