const DAYS_ID = ['MIN', 'SEN', 'SEL', 'RAB', 'KAM', 'JUM', 'SAB'] as const;
const MONTHS_ID = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MEI',
  'JUN',
  'JUL',
  'AGU',
  'SEP',
  'OKT',
  'NOV',
  'DES',
] as const;

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function getLocalDayKey(epochMs: number): string {
  const d = new Date(epochMs);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function formatDayHeader(epochMs: number, now: Date = new Date()): string {
  const targetKey = getLocalDayKey(epochMs);
  const todayKey = getLocalDayKey(now.getTime());
  if (targetKey === todayKey) {
    return 'HARI INI';
  }

  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (targetKey === getLocalDayKey(yesterday.getTime())) {
    return 'KEMARIN';
  }

  const d = new Date(epochMs);
  return `${DAYS_ID[d.getDay()]}, ${d.getDate()} ${MONTHS_ID[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatTimeOnly(epochMs: number): string {
  const d = new Date(epochMs);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function formatShortDate(epochMs: number, now: Date = new Date()): string {
  const targetKey = getLocalDayKey(epochMs);
  if (targetKey === getLocalDayKey(now.getTime())) {
    return 'Hari ini';
  }
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (targetKey === getLocalDayKey(yesterday.getTime())) {
    return 'Kemarin';
  }
  const d = new Date(epochMs);
  return `${d.getDate()} ${MONTHS_ID[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatCycleLabel(startDate: Date, inclusiveEndDate: Date): string {
  const s = `${startDate.getDate()} ${MONTHS_ID[startDate.getMonth()]}`;
  const sameYear = startDate.getFullYear() === inclusiveEndDate.getFullYear();
  const e = `${inclusiveEndDate.getDate()} ${MONTHS_ID[inclusiveEndDate.getMonth()]} ${inclusiveEndDate.getFullYear()}`;
  return sameYear ? `${s} – ${e}` : `${s} ${startDate.getFullYear()} – ${e}`;
}

export function parseLocalDateInput(input: string, preserveTimeFromMs: number): number | null {
  const trimmed = input.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const base = new Date(preserveTimeFromMs);
  const candidate = new Date(year, month - 1, day, base.getHours(), base.getMinutes(), 0, 0);
  // Guard against calendar rollover like 2026-02-31 -> March 3
  if (
    candidate.getFullYear() !== year ||
    candidate.getMonth() !== month - 1 ||
    candidate.getDate() !== day
  ) {
    return null;
  }
  return candidate.getTime();
}
