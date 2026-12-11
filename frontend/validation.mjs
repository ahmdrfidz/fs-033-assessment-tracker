export function validateAssignment(input, assignees) {
  const title = typeof input?.title === 'string' ? input.title.trim() : '';
  const assigneeId = input?.assigneeId;
  const errors = {};

  if (!title || title.length > 120) errors.title = 'Enter a title between 1 and 120 characters.';
  if (!assignees.some((person) => person.id === assigneeId)) {
    errors.assigneeId = 'Choose an assignee from the list.';
  }

  return { value: { title, assigneeId }, errors };
}

export function validateSubmission(input) {
  const submissionUrl = typeof input?.submissionUrl === 'string' ? input.submissionUrl.trim() : '';
  const hasHttpScheme = /^https?:\/\//i.test(submissionUrl);
  const hasInvalidCharacters = /[\s\\]/u.test(submissionUrl);

  if (submissionUrl.length <= 2048 && hasHttpScheme && !hasInvalidCharacters) {
    const url = URL.parse(submissionUrl);
    if (url?.hostname && !url.username && !url.password && url.href.length <= 2048) {
      return { value: { submissionUrl: url.href }, errors: {} };
    }
  }

  return {
    value: { submissionUrl },
    errors: { submissionUrl: 'Enter a valid HTTP or HTTPS link without credentials (up to 2,048 characters).' },
  };
}
