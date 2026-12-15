// Dakar uses UTC year-round. A date and an hour here always refer to Dakar.
export function today(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

export function validDate(date, now = new Date()) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const instant = new Date(date + 'T00:00:00Z');
  return Number.isFinite(instant.getTime()) && today(instant) === date && date >= today(now);
}

export function future(date, time, now = new Date()) {
  return Date.parse(date + 'T' + time + ':00Z') > now.getTime();
}

export function validGuests(guests) {
  return Number.isInteger(guests) && guests >= 1 && guests <= 6;
}

export function canChange(status, next, isAdmin) {
  if (next === 'cancelled') return status === 'pending' || status === 'confirmed';
  return isAdmin && status === 'pending' && ['confirmed', 'declined'].includes(next);
}

export function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  error.publicMessage = message;
  throw error;
}
