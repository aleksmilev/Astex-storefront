const ZONE = 'Europe/Sofia';

const partsFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function sofiaParts(iso: string | Date): Record<string, string> {
  const parts: Record<string, string> = {};
  for (const p of partsFormat.formatToParts(typeof iso === 'string' ? new Date(iso) : iso)) {
    parts[p.type] = p.value;
  }
  return parts;
}

/** `dd.mm.yy, HH:mm` in Europe/Sofia, e.g. "28.12.26, 17:05" (demo fmtDateTime). Empty for invalid input. */
export function formatDateTime(iso: string | Date | null | undefined): string {
  if (!iso) return '';
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  if (Number.isNaN(date.getTime())) return '';
  const p = sofiaParts(date);
  return `${p['day']}.${p['month']}.${p['year'].slice(-2)}, ${p['hour']}:${p['minute']}`;
}

/** `dd.mm.yyyy` for a `YYYY-MM-DD` business date, or for the Sofia date of a timestamp. */
export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return '';
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-');
    return `${d}.${m}.${y}`;
  }
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '';
  const p = sofiaParts(date);
  return `${p['day']}.${p['month']}.${p['year']}`;
}
