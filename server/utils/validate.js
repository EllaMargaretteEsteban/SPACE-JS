import HttpError from './HttpError.js';

export function requireFields(body, fields, status = 422) {
  const errors = {};
  for (const field of fields) {
    if (body[field] === undefined || body[field] === null || String(body[field]).trim() === '') errors[field] = ['This field is required.'];
  }
  if (Object.keys(errors).length) throw new HttpError(status, 'The given data was invalid.', 'VALIDATION_FAILED', errors);
}

export function positiveId(value, label = 'id') {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) throw new HttpError(400, `Invalid ${label}.`, 'BAD_REQUEST');
  return id;
}
