export const schema = [
  `CREATE TABLE IF NOT EXISTS assignees (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    initials TEXT NOT NULL
  ) STRICT`,
  `CREATE TABLE IF NOT EXISTS assignments (
    id INTEGER PRIMARY KEY,
    title TEXT NOT NULL,
    assignee_id INTEGER NOT NULL REFERENCES assignees(id),
    assigned_at TEXT NOT NULL,
    submission_url TEXT,
    submitted_at TEXT,
    CHECK ((submission_url IS NULL) = (submitted_at IS NULL))
  ) STRICT`,
];

export const people = [
  [1, 'Avery Vale', 'AV'],
  [2, 'Maya Solen', 'MS'],
  [3, 'Noah Arden', 'NA'],
  [4, 'Sana Wren', 'SW'],
];

export const insertPerson = 'INSERT OR IGNORE INTO assignees VALUES (?, ?, ?)';
export const listPeople = 'SELECT id, name, initials FROM assignees ORDER BY name';

const assignmentRows = `
  SELECT a.id, a.title, a.assignee_id AS assigneeId, p.name AS assigneeName,
    p.initials, a.assigned_at AS assignedAt, a.submission_url AS submissionUrl,
    a.submitted_at AS submittedAt
  FROM assignments AS a
  JOIN assignees AS p ON p.id = a.assignee_id
`;

export const listAssignments = assignmentRows + ' ORDER BY a.id DESC';
export const findAssignment = assignmentRows + ' WHERE a.id = ?';
export const insertAssignment = 'INSERT INTO assignments (title, assignee_id, assigned_at) VALUES (?, ?, ?)';
export const updateSubmission = `
  UPDATE assignments SET submission_url = ?, submitted_at = ?
  WHERE id = ? AND submission_url IS NOT ?
`;
