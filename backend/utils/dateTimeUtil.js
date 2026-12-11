const KOLKATA_TZ = 'Asia/Kolkata';

function getKolkataDateString(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: KOLKATA_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);

  const map = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }
  return `${map.year}-${map.month}-${map.day}`;
}

function getDayBoundsInKolkata(dateStr) {
  const target = dateStr && String(dateStr).trim() ? String(dateStr).trim() : getKolkataDateString();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(target);
  if (!match) {
    const err = new Error('Invalid date format. Expected YYYY-MM-DD.');
    err.statusCode = 400;
    throw err;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcCheck = new Date(Date.UTC(year, month - 1, day));
  if (
    Number.isNaN(utcCheck.getTime()) ||
    utcCheck.getUTCFullYear() !== year ||
    utcCheck.getUTCMonth() + 1 !== month ||
    utcCheck.getUTCDate() !== day
  ) {
    const err = new Error('Invalid calendar date. Expected a valid YYYY-MM-DD date.');
    err.statusCode = 400;
    throw err;
  }

  const start = new Date(`${target}T00:00:00.000+05:30`);
  const end = new Date(`${target}T23:59:59.999+05:30`);
  return { dateStr: target, start, end };
}

function formatSlipDate(dateVal) {
  if (!dateVal) return '-';
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return '-';
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: KOLKATA_TZ,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).formatToParts(d);
  const m = {};
  for (const p of parts) m[p.type] = p.value;
  return `${m.day}-${m.month}-${m.year}`;
}

function formatSlipTime(dateVal) {
  if (!dateVal) return '-';
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return '-';
  return new Intl.DateTimeFormat('en-US', {
    timeZone: KOLKATA_TZ,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  }).format(d);
}

function calculateDuration(entryTime, exitTime) {
  if (!entryTime || !exitTime) {
    return 'In Progress';
  }
  const entry = new Date(entryTime);
  const exit = new Date(exitTime);
  const diffMs = Math.max(0, exit.getTime() - entry.getTime());
  const totalMinutes = Math.floor(diffMs / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  return `${hours} ${hours === 1 ? 'hour' : 'hours'} ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
}

module.exports = {
  KOLKATA_TZ,
  getKolkataDateString,
  getDayBoundsInKolkata,
  formatSlipDate,
  formatSlipTime,
  calculateDuration
};
