const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const dayFmt = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
const timeFmt = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });
const dateTimeFmt = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
});

/** Parses yyyy-mm-dd as a local date (avoids the UTC shift of `new Date('2026-12-18')`). */
export function parseLocalDate(value: string): Date {
  const [y, m, d] = value.slice(0, 10).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export const formatDate = (iso: string) => dateFmt.format(parseLocalDate(iso));
const shortFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
/** "18 Dec" for this year, "18 Dec 2025" otherwise. */
export function formatShortDate(iso: string, now = new Date()): string {
  const date = parseLocalDate(iso);
  return date.getFullYear() === now.getFullYear() ? shortFmt.format(date) : dateFmt.format(date);
}
export const formatDay = (date: Date) => dayFmt.format(date);
export const formatTime = (iso: string) => timeFmt.format(new Date(iso));
export const formatDateTime = (iso: string) => dateTimeFmt.format(new Date(iso));

export function todayIso(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** "3 days ago" style relative time for recent events. */
export function timeAgo(iso: string, now = Date.now()): string {
  const seconds = Math.round((now - new Date(iso).getTime()) / 1000);
  if (seconds < 45) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? 'yesterday' : `${days} days ago`;
}

export const fullName = (c: { firstname: string; lastname: string }) => `${c.firstname} ${c.lastname}`;

export const initials = (c: { firstname: string; lastname: string }) =>
  `${c.firstname.charAt(0)}${c.lastname.charAt(0)}`.toUpperCase();

export function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}
