import React, { useEffect, useRef, useState } from 'react';
import { validateAssignment, validateSubmission } from './validation.mjs';

function Field({ name, label, error, children }) {
  const errorId = name + '-error';

  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      {children({
        id: name,
        name,
        required: true,
        'aria-describedby': errorId,
        'aria-invalid': error ? true : undefined,
      })}
      <p className="error" id={errorId} hidden={!error}>{error}</p>
    </div>
  );
}

export default function AssignmentDialog({ assignment, assignees, onCancel, onSave }) {
  const dialogRef = useRef(null);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const isSubmission = Boolean(assignment);
  const heading = isSubmission
    ? (assignment.submissionUrl ? 'Edit submission link' : 'Record submission link')
    : 'Assign task';

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    dialog.querySelector('input').focus();
    return () => dialog.close();
  }, []);

  useEffect(() => {
    dialogRef.current.querySelector('[aria-invalid="true"]')?.focus();
  }, [errors]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy) return;

    const formData = new FormData(event.currentTarget);
    const validation = isSubmission
      ? validateSubmission({ submissionUrl: formData.get('submissionUrl') })
      : validateAssignment({
        title: formData.get('title'),
        assigneeId: Number(formData.get('assigneeId')),
      }, assignees);

    setErrors(validation.errors);
    setMessage('');
    if (Object.keys(validation.errors).length) return;

    setBusy(true);
    try {
      await onSave(validation.value);
    } catch (error) {
      setBusy(false);
      setErrors(error.fields ?? {});
      if (!error.fields) setMessage('Could not save. ' + error.message);
    }
  }

  function handleCancel(event) {
    event.preventDefault();
    if (!busy) onCancel();
  }

  return (
    <dialog ref={dialogRef} aria-labelledby="dialog-heading" onCancel={handleCancel}>
      <form noValidate aria-busy={busy || undefined} onSubmit={handleSubmit}>
        <div className="dialog-heading">
          <h2 id="dialog-heading">{heading}</h2>
          <button type="button" className="close" aria-label="Close" onClick={onCancel} disabled={busy}>×</button>
        </div>

        {isSubmission ? (
          <>
            <p className="dialog-context">{assignment.title} · {assignment.assigneeName}</p>
            <Field name="submissionUrl" label="Submission URL" error={errors.submissionUrl}>
              {(props) => (
                <input
                  {...props}
                  type="url"
                  maxLength={2048}
                  placeholder="https://example.com/submission"
                  defaultValue={assignment.submissionUrl ?? ''}
                  disabled={busy}
                />
              )}
            </Field>
          </>
        ) : (
          <>
            <Field name="title" label="Task title" error={errors.title}>
              {(props) => (
                <input {...props} maxLength={120} placeholder="e.g. Build an accessible form" disabled={busy} />
              )}
            </Field>
            <Field name="assigneeId" label="Assignee" error={errors.assigneeId}>
              {(props) => (
                <select {...props} defaultValue="" disabled={busy}>
                  <option value="">Choose an assignee</option>
                  {assignees.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                </select>
              )}
            </Field>
          </>
        )}

        <p className="error" role="alert" hidden={!message}>{message}</p>
        <div className="dialog-actions">
          <button type="button" className="secondary" disabled={busy} onClick={onCancel}>Cancel</button>
          <button type="submit" className="primary" disabled={busy}>{isSubmission ? 'Save link' : 'Assign task'}</button>
        </div>
      </form>
    </dialog>
  );
}
