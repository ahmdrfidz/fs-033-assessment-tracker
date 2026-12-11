import React, { useEffect, useRef, useState } from 'react';
import AssignmentDialog from './AssignmentDialog.jsx';

const dateFormat = new Intl.DateTimeFormat('en', { dateStyle: 'medium' });

async function request(path, { method = 'GET', data, signal } = {}) {
  const response = await fetch(path, {
    method,
    signal,
    headers: data ? { 'Content-Type': 'application/json' } : undefined,
    body: data ? JSON.stringify(data) : undefined,
  });
  const result = await response.json();
  if (!response.ok) {
    const error = new Error(result.message);
    error.fields = result.errors;
    throw error;
  }
  return result;
}

function AssignmentSummary({ assignments, ready }) {
  const submitted = assignments.filter((item) => item.submissionUrl).length;
  const total = assignments.length;

  return (
    <section aria-label="Assignment totals" className="summary">
      <div>
        <span className="summary-label">Total assigned</span>
        <strong>{ready ? total : '—'}</strong>
      </div>
      <div>
        <span className="summary-label">
          <span className="dot pending" aria-hidden="true" /> Awaiting submission
        </span>
        <strong>{ready ? total - submitted : '—'}</strong>
      </div>
      <div>
        <span className="summary-label">
          <span className="dot submitted" aria-hidden="true" /> Submitted
        </span>
        <strong>{ready ? submitted : '—'}</strong>
      </div>
    </section>
  );
}

function AssignmentRow({ assignment, onEdit }) {
  const { id, title, assignedAt, initials, assigneeName, submissionUrl } = assignment;
  const statusClass = submissionUrl ? 'submitted' : 'pending';
  const buttonText = submissionUrl ? 'Edit link' : 'Record link';

  return (
    <li className="record">
      <div className="record-task">
        <h3 className="record-title">{title}</h3>
        <p className="assigned">Assigned {dateFormat.format(new Date(assignedAt))}</p>
      </div>
      <div className="person">
        <span className="avatar" aria-hidden="true">{initials}</span>
        <span className="person-name">{assigneeName}</span>
      </div>
      <div className="record-status">
        <span className={'status ' + statusClass}>
          <span className="dot" aria-hidden="true" />
          <span>{submissionUrl ? 'Submitted' : 'Awaiting submission'}</span>
        </span>
        {submissionUrl && (
          <a
            className="submission"
            href={submissionUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={'Open submission for ' + title + ' in a new tab'}
          >
            Open submission
          </a>
        )}
      </div>
      <button
        type="button"
        className="secondary record-action"
        id={'assignment-action-' + id}
        aria-label={buttonText + ' for ' + title}
        onClick={(event) => onEdit(event, assignment)}
      >
        {buttonText}
      </button>
    </li>
  );
}

function AssignmentList({ phase, assignments, onOpen, onRetry }) {
  let content;
  if (phase === 'loading') {
    content = <div className="list-state" role="status"><p>Loading assignments…</p></div>;
  } else if (phase === 'failed') {
    content = (
      <div className="list-state">
        <h3>Could not load the workspace</h3>
        <p>Check that the local server is running and try again.</p>
        <button type="button" className="secondary" onClick={onRetry}>Retry</button>
      </div>
    );
  } else if (assignments.length === 0) {
    content = (
      <div className="list-state empty">
        <div className="empty-symbol" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <h3>No assignments yet</h3>
        <p>Assign a task to get started.</p>
        <button type="button" className="secondary" onClick={onOpen}>Assign task</button>
      </div>
    );
  } else {
    content = (
      <ul className="records">
        {assignments.map((item) => <AssignmentRow key={item.id} assignment={item} onEdit={onOpen} />)}
      </ul>
    );
  }

  return (
    <section className="workspace" aria-labelledby="list-title">
      <div className="workspace-header">
        <h2 id="list-title">Assignment list</h2>
      </div>
      {content}
    </section>
  );
}

export default function App() {
  const [phase, setPhase] = useState('loading');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [assignees, setAssignees] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState(null);
  const focusAfterClose = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    Promise.all([request('/api/assignees', { signal }), request('/api/assignments', { signal })])
      .then(([people, records]) => {
        if (signal.aborted) return;
        setAssignees(people);
        setAssignments(records);
        setPhase('ready');
      })
      .catch(() => {
        if (!signal.aborted) setPhase('failed');
      });

    return () => controller.abort();
  }, [loadAttempt]);

  useEffect(() => {
    if (dialog) return;
    focusAfterClose.current?.();
    focusAfterClose.current = null;
  }, [dialog]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 4500);
    return () => clearTimeout(timer);
  }, [notice]);

  function reloadAssignments() {
    setPhase('loading');
    setLoadAttempt((attempt) => attempt + 1);
  }

  function openDialog(event, assignment = null) {
    const trigger = event.currentTarget;
    focusAfterClose.current = () => trigger.focus();
    setDialog({ assignment });
  }

  async function saveAssignment(data) {
    const { assignment } = dialog;
    let saved;
    if (assignment) {
      saved = await request('/api/assignments/' + assignment.id + '/submission', { method: 'PUT', data });
      setAssignments((items) => items.map((item) => item.id === saved.id ? saved : item));
      setNotice({ message: 'Submission link saved.' });
    } else {
      saved = await request('/api/assignments', { method: 'POST', data });
      setAssignments((items) => [saved, ...items]);
      setNotice({ message: 'Task assigned.' });
    }
    focusAfterClose.current = () => document.getElementById('assignment-action-' + saved.id)?.focus();
    setDialog(null);
  }

  return (
    <>
      <header className="masthead">
        <div className="page masthead-inner">
          <a className="brand" href="/">Assessment Tracker</a>
          <span className="demo-note">
            <span aria-hidden="true" /> Simulation workspace
          </span>
        </div>
      </header>

      <main className="page">
        <section className="intro" aria-labelledby="page-title">
          <div>
            <h1 id="page-title">Assessments</h1>
            <p>Assign tasks and keep track of submission links.</p>
          </div>
          <button type="button" className="primary" disabled={phase !== 'ready'} onClick={openDialog}>
            <span aria-hidden="true">+</span> Assign task
          </button>
        </section>

        <AssignmentSummary assignments={assignments} ready={phase === 'ready'} />
        <AssignmentList phase={phase} assignments={assignments} onOpen={openDialog} onRetry={reloadAssignments} />
        <p className="notice" role="status" hidden={!notice}>{notice?.message}</p>
      </main>

      {dialog && (
        <AssignmentDialog
          assignment={dialog.assignment}
          assignees={assignees}
          onCancel={() => setDialog(null)}
          onSave={saveAssignment}
        />
      )}
    </>
  );
}
