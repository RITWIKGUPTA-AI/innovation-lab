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

export function toLocalIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getRelativeIsoDate(offsetDays = 0): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  return toLocalIsoDate(d);
}

export function getTodayIsoDate(): string {
  return getRelativeIsoDate(0);
}

export function formatDisplayDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const monthIdx = Number(parts[1]) - 1;
  const day = parts[2].padStart(2, '0');
  return `${day} ${MONTHS[monthIdx] || 'Jan'} ${year}`;
}

export function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const monthIdx = Number(parts[1]) - 1;
  const day = parts[2].padStart(2, '0');
  return `${day} ${MONTHS[monthIdx] || 'Jan'}`;
}

export function formatWeekdayShort(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return '';
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return WEEKDAYS[d.getDay()] || '';
}

export function getTodayDisplayDate(): string {
  return formatDisplayDate(getTodayIsoDate());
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
  const tomorrowIso = getRelativeIsoDate(1);
  const options: QuickDateOption[] = [];

  for (let i = 0; i < count; i += 1) {
    const iso = getRelativeIsoDate(startOffset + i);
    const shortTag =
      iso === todayIso
        ? 'Today'
        : iso === tomorrowIso
        ? 'Tomorrow'
        : formatWeekdayShort(iso);
    options.push({
      value: iso,
      label: formatShortDate(iso),
      sub: shortTag,
      shortTag: iso === todayIso ? 'Today' : formatShortDate(iso),
    });
  }

  return options;
}
