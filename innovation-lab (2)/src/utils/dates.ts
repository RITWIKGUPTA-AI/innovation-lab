export const IST_TIME_ZONE = 'Asia/Kolkata';

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Returns YYYY-MM-DD in Asia/Kolkata (IST) timezone.
 */
export function toIstIsoDate(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value || '2026';
  const month = parts.find((p) => p.type === 'month')?.value || '01';
  const day = parts.find((p) => p.type === 'day')?.value || '01';
  return `${year}-${month}-${day}`;
}

export function getRelativeIsoDate(offsetDays = 0): string {
  const todayIst = toIstIsoDate(new Date());
  const [y, m, d] = todayIst.split('-').map(Number);
  const anchor = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  anchor.setUTCDate(anchor.getUTCDate() + offsetDays);
  return toIstIsoDate(anchor);
}

export function getTodayIsoDate(): string {
  return getRelativeIsoDate(0);
}

export function formatDisplayDate(isoDate: string | null | undefined): string {
  if (!isoDate) return '—';
  const clean = isoDate.trim();
  const dateOnly = clean.slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateOnly);
  if (!match) {
    const parsed = parseUtcTimestamp(clean);
    if (!parsed) return clean;
    return formatDisplayDate(toIstIsoDate(parsed));
  }
  const [, year, month, day] = match;
  const monthIdx = Number(month) - 1;
  return `${day} ${MONTHS[monthIdx] || month} ${year}`;
}

export function formatShortDate(isoDate: string): string {
  const parts = isoDate.slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  const monthIdx = Number(parts[1]) - 1;
  const day = parts[2].padStart(2, '0');
  return `${day} ${MONTHS[monthIdx] || 'Jan'}`;
}

export function formatWeekdayShort(isoDate: string): string {
  const parts = isoDate.slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return '';
  const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2], 12, 0, 0));
  return WEEKDAYS[d.getUTCDay()] || '';
}

export function getTodayDisplayDate(): string {
  return formatDisplayDate(getTodayIsoDate());
}

/**
 * Parses Postgres/ISO UTC timestamps safely.
 * If a timestamp string lacks a timezone designator, treats it as UTC.
 */
export function parseUtcTimestamp(value: string | null | undefined): Date | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  // Handle "YYYY-MM-DD HH:mm:ss(.sss)(+00|Z)"
  let normalized = trimmed;
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(normalized)) {
    normalized = normalized.replace(' ', 'T');
  }
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(normalized)) {
    const hasZone = /(?:Z|[+-]\d{2}(?::?\d{2})?)$/i.test(normalized);
    if (!hasZone) {
      normalized += 'Z';
    }
  }

  const dt = new Date(normalized);
  if (Number.isNaN(dt.getTime())) return null;
  return dt;
}

/**
 * Formats a UTC timestamp in Asia/Kolkata (IST), 12-hour format (e.g., "02:15 PM").
 * If the database view already formatted the time (e.g. "02:15 PM"), preserves it cleanly.
 */
export function formatIstTime12h(value: string | null | undefined): string {
  if (!value) return '—';
  const trimmed = value.trim();
  if (!trimmed) return '—';

  // Already 12-hour clock string from a Postgres view
  if (/^\d{1,2}:\d{2}(?::\d{2})?\s?(AM|PM)$/i.test(trimmed)) {
    return trimmed.replace(/:\d{2}(?=\s?(?:AM|PM)$)/i, '').toUpperCase();
  }

  // Bare 24-hour time string (e.g. "14:30:00") — assume UTC if coming from DB time
  const bareTime = /^(\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?$/.exec(trimmed);
  if (bareTime) {
    const today = getTodayIsoDate();
    const utcDate = new Date(`${today}T${bareTime[1]}:${bareTime[2]}:${bareTime[3] || '00'}Z`);
    if (!Number.isNaN(utcDate.getTime())) {
      return new Intl.DateTimeFormat('en-IN', {
        timeZone: IST_TIME_ZONE,
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      })
        .format(utcDate)
        .toUpperCase();
    }
  }

  const parsed = parseUtcTimestamp(trimmed);
  if (!parsed) return trimmed;

  return new Intl.DateTimeFormat('en-IN', {
    timeZone: IST_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
    .format(parsed)
    .toUpperCase();
}

export function formatIstDateTime12h(value: string | null | undefined): string {
  if (!value) return '—';
  const parsed = parseUtcTimestamp(value);
  if (!parsed) return value;
  const dateLabel = formatDisplayDate(toIstIsoDate(parsed));
  const timeLabel = formatIstTime12h(value);
  return `${dateLabel}, ${timeLabel} IST`;
}

export function getIstHour24(value: string | null | undefined): number | null {
  const parsed = parseUtcTimestamp(value);
  if (!parsed) return null;
  const hourStr = new Intl.DateTimeFormat('en-GB', {
    timeZone: IST_TIME_ZONE,
    hour: '2-digit',
    hour12: false,
  }).format(parsed);
  const hour = Number(hourStr);
  return Number.isNaN(hour) ? null : hour;
}

export function formatDurationLabel(
  checkInIso: string | null | undefined,
  checkOutIso: string | null | undefined
): string {
  const start = parseUtcTimestamp(checkInIso);
  if (!start) return '—';
  const end = parseUtcTimestamp(checkOutIso) || new Date();
  const diffMins = Math.max(0, Math.round((end.getTime() - start.getTime()) / 60000));
  if (diffMins < 60) return `${diffMins}m`;
  const hrs = Math.floor(diffMins / 60);
  const mins = diffMins % 60;
  return mins === 0 ? `${hrs}h` : `${hrs}h ${mins}m`;
}

export interface QuickDateOption {
  value: string;
  label: string;
  sub: string;
  shortTag: string;
}

export function getUpcomingDateOptions(
  count: number,
  startOffset = 0
): QuickDateOption[] {
  const todayIso = getTodayIsoDate();
  const yesterdayIso = getRelativeIsoDate(-1);
  const tomorrowIso = getRelativeIsoDate(1);
  const options: QuickDateOption[] = [];

  for (let i = 0; i < count; i += 1) {
    const iso = getRelativeIsoDate(startOffset + i);
    const shortTag =
      iso === todayIso
        ? 'Today'
        : iso === yesterdayIso
        ? 'Yesterday'
        : iso === tomorrowIso
        ? 'Tomorrow'
        : formatWeekdayShort(iso);
    options.push({
      value: iso,
      label: formatShortDate(iso),
      sub: shortTag,
      shortTag:
        iso === todayIso
          ? 'Today'
          : iso === yesterdayIso
          ? 'Yesterday'
          : formatShortDate(iso),
    });
  }

  return options;
}
