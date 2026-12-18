const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

const toMinutes = (value) => {
  if (typeof value !== 'string' || !TIME_PATTERN.test(value)) throw new Error('Time must use HH:MM format.');
  const [hours, minutes] = value.split(':').map(Number);
  return hours * 60 + minutes;
};

export function validateTimeRange(start, end) {
  const startMinutes = toMinutes(start);
  const endMinutes = toMinutes(end);
  if (startMinutes < 7 * 60 || startMinutes >= 21 * 60 || endMinutes > 21 * 60) throw new Error('Time must be within 07:00–21:00.');
  if (endMinutes <= startMinutes) throw new Error('End time must be later than start time.');
  return true;
}

export function hasSlotConflict(slot, slots) {
  const slotDay = slot?.day ?? slot?.day_of_week;
  if (!slot || !Array.isArray(slots) || !slot.room_id || !slotDay || !slot.start_time || !slot.end_time) {
    throw new Error('A room, day, start time, and end time are required.');
  }
  const start = toMinutes(slot.start_time);
  const end = toMinutes(slot.end_time);
  if (end <= start) throw new Error('End time must be later than start time.');
  return slots.some((other) => {
    const otherDay = other?.day ?? other?.day_of_week;
    if (!other?.room_id || !otherDay || !other?.start_time || !other?.end_time) throw new Error('Every slot needs a room, day, start time, and end time.');
    return Number(other.room_id) === Number(slot.room_id)
      && String(otherDay).toLowerCase() === String(slotDay).toLowerCase()
      && start < toMinutes(other.end_time)
      && end > toMinutes(other.start_time);
  });
}

export function classStatus(meeting, now = new Date()) {
  if (!meeting?.date || !meeting?.start_time || !meeting?.end_time || !(now instanceof Date) || Number.isNaN(now.valueOf())) {
    throw new Error('A meeting date, start time, end time, and valid current time are required.');
  }
  const start = new Date(`${meeting.date}T${meeting.start_time}:00+08:00`);
  const end = new Date(`${meeting.date}T${meeting.end_time}:00+08:00`);
  if (Number.isNaN(start.valueOf()) || Number.isNaN(end.valueOf()) || end <= start) throw new Error('Meeting date and times are invalid.');
  if (now >= end) return 'PAST';
  if (now >= start) return 'ONGOING';
  const minutesUntil = (start - now) / 60000;
  return minutesUntil <= 60 ? 'NEXT' : 'UPCOMING';
}

export function attendanceStatus(scanTime, start, graceMin) {
  if (!Number.isFinite(graceMin) || graceMin < 0) throw new Error('Grace minutes must be zero or greater.');
  const startMinutes = toMinutes(start);
  if (scanTime === null || scanTime === undefined || scanTime === '') return 'ABSENT';
  let timeText = scanTime;
  if (scanTime instanceof Date && !Number.isNaN(scanTime.valueOf())) {
    timeText = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Manila', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(scanTime);
  } else if (typeof scanTime === 'string' && !TIME_PATTERN.test(scanTime)) {
    const parsed = new Date(scanTime);
    if (!Number.isNaN(parsed.valueOf())) timeText = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Manila', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(parsed);
  }
  const scanMinutes = typeof timeText === 'string' && TIME_PATTERN.test(timeText) ? toMinutes(timeText) : NaN;
  if (!Number.isFinite(scanMinutes)) throw new Error('Scan time must use HH:MM format.');
  return scanMinutes <= startMinutes + graceMin ? 'PRESENT' : 'LATE';
}

export function petitionFeeShare(totalFee, signers) {
  if (!Number.isFinite(totalFee) || totalFee < 0) throw new Error('Fee must be zero or greater.');
  if (!Number.isInteger(signers) || signers < 1) throw new Error('At least one signer is required.');
  return Math.round((totalFee / signers) * 100) / 100;
}

export function validateSchoolEmail(email, domain) {
  if (typeof email !== 'string' || typeof domain !== 'string' || !domain.trim()) throw new Error('Email and school domain are required.');
  const normalizedEmail = email.trim().toLowerCase();
  const normalizedDomain = domain.trim().replace(/^@/, '').toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) throw new Error('Enter a valid email address.');
  return normalizedEmail.endsWith(`@${normalizedDomain}`);
}

export function validatePassword(password) {
  if (typeof password !== 'string' || password.length < 8 || !/[a-z]/i.test(password) || !/\d/.test(password)) {
    throw new Error('Password must be at least 8 characters and include a letter and a number.');
  }
  return true;
}
