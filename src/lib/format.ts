const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const rupeesExact = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/** ₹4,820 — whole rupees, for totals. */
export const money = (n: number) => rupees.format(Math.round(n));
/** ₹12.50 — for prices of one unit. */
export const price = (n: number) => rupeesExact.format(n);
export const pct = (n: number) => `${Math.round(n * 100)}%`;

export const ts = (iso: string) => Date.parse(iso);
export const nowIso = () => new Date().toISOString();

export function startOfDay(d = new Date()): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function daysAgo(n: number): Date {
  const x = startOfDay();
  x.setDate(x.getDate() - n);
  return x;
}

/** Whole days between that date and today (0 = today). */
export function daysSince(iso: string): number {
  return Math.round((startOfDay().getTime() - startOfDay(new Date(iso)).getTime()) / 86_400_000);
}

export const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });

export const longDate = (d: Date) =>
  d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

export const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function ago(iso: string): string {
  const d = daysSince(iso);
  if (d <= 0) return 'today';
  if (d === 1) return 'yesterday';
  return `${d} days ago`;
}

/** Parses a typed number; empty or invalid gives null. */
export function num(v: string): number | null {
  if (v.trim() === '') return null;
  const n = Number(v.replace(/[,₹\s]/g, ''));
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function uid(): string {
  if (typeof crypto.randomUUID === 'function' && window.isSecureContext) return crypto.randomUUID();
  // Fallback for plain-http testing on a phone over Wi-Fi.
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
