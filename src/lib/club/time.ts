// Время клуба: Хабаровск, UTC+10 круглый год.
export const CLUB_TZ = 'Asia/Vladivostok';
const OFFSET = '+10:00';

export function clubToday(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: CLUB_TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export function addDays(date: string, n: number) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export const clubIso = (date: string, time: string) => `${date}T${time}:00${OFFSET}`;

export const isDate = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
