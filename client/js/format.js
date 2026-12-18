const manila = 'Asia/Manila';

export function formatPeso(amount) {
  if (!Number.isFinite(amount)) throw new Error('A numeric amount is required.');
  return new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(amount);
}

export function formatDate(value, options = {}) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.valueOf())) throw new Error('A valid date is required.');
  return new Intl.DateTimeFormat('en-PH', { dateStyle: 'medium', ...options, timeZone: manila }).format(date);
}

export function formatTime(value, options = {}) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.valueOf())) throw new Error('A valid date is required.');
  return new Intl.DateTimeFormat('en-PH', { hour: 'numeric', minute: '2-digit', ...options, timeZone: manila }).format(date);
}
