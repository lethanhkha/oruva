const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validate YYYY-MM-DD represents a real calendar date.
 */
export function isValidDateString(value: string): boolean {
  if (!DATE_REGEX.test(value)) return false;
  const [yearStr, monthStr, dayStr] = value.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

/**
 * Convert a Date to YYYY-MM-DD in the given IANA timezone.
 * Falls back to Asia/Ho_Chi_Minh if timezone is invalid.
 */
export function getDateStringInTimezone(date: Date, timeZone = 'Asia/Ho_Chi_Minh'): string {
  const format = (tz: string) => {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);

    const year = parts.find((p) => p.type === 'year')?.value ?? '1970';
    const month = parts.find((p) => p.type === 'month')?.value ?? '01';
    const day = parts.find((p) => p.type === 'day')?.value ?? '01';
    return `${year}-${month}-${day}`;
  };

  try {
    return format(timeZone);
  } catch {
    return format('Asia/Ho_Chi_Minh');
  }
}

/**
 * Return ISO weekday for a YYYY-MM-DD date string: 1 = Monday (T2) .. 7 = Sunday (CN).
 */
export function getIsoWeekday(dateStr: string): number {
  const [year, month, day] = dateStr.split('-').map(Number);
  const utcDay = new Date(Date.UTC(year!, month! - 1, day!)).getUTCDay();
  return utcDay === 0 ? 7 : utcDay;
}

/**
 * Add (or subtract) calendar days to a YYYY-MM-DD date string without timezone drift.
 */
export function addDaysToDateString(dateStr: string, deltaDays: number): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(year!, month! - 1, day! + deltaDays));
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Return HH:mm (24-hour, zero-padded) for a Date in the given IANA timezone.
 * Falls back to Asia/Ho_Chi_Minh if timezone is invalid.
 */
export function getTimeStringInTimezone(date: Date, timeZone = 'Asia/Ho_Chi_Minh'): string {
  const format = (tz: string) => {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(date);

    let hour = parts.find((p) => p.type === 'hour')?.value ?? '00';
    if (hour === '24') hour = '00';
    const minute = parts.find((p) => p.type === 'minute')?.value ?? '00';
    return `${hour.padStart(2, '0')}:${minute.padStart(2, '0')}`;
  };

  try {
    return format(timeZone);
  } catch {
    return format('Asia/Ho_Chi_Minh');
  }
}

/**
 * Return Monday..Sunday (7 YYYY-MM-DD strings) for the week containing `dateStr`.
 */
export function getWeekDateStrings(dateStr: string): string[] {
  const isoDay = getIsoWeekday(dateStr); // 1..7
  const monday = addDaysToDateString(dateStr, -(isoDay - 1));
  return Array.from({ length: 7 }, (_, idx) => addDaysToDateString(monday, idx));
}
