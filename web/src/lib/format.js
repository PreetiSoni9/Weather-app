/** Pure display-formatting helpers. All conversions happen client-side so the API stays metric-only. */

export function toDisplayTemp(celsius, unit = 'c') {
  if (celsius === null || celsius === undefined || Number.isNaN(Number(celsius))) return null;
  const value = unit === 'f' ? (Number(celsius) * 9) / 5 + 32 : Number(celsius);
  return Math.round(value);
}

export function formatTemp(celsius, unit = 'c', { withUnit = false } = {}) {
  const value = toDisplayTemp(celsius, unit);
  if (value === null) return '–';
  const suffix = withUnit ? `°${unit.toUpperCase()}` : '°';
  return `${value}${suffix}`;
}

export function formatWind(kmh, unit = 'c') {
  if (kmh === null || kmh === undefined) return '–';
  if (unit === 'f') return `${Math.round(Number(kmh) * 0.621371)} mph`;
  return `${Math.round(Number(kmh))} km/h`;
}

/** "2026-12-20T15:00" (location-local, no offset) -> { hour: "15", label: "15:00" } */
export function localHourLabel(localIso) {
  if (!localIso) return '';
  const timePart = localIso.includes('T') ? localIso.split('T')[1] : localIso.split(' ')[1] || '';
  return timePart.slice(0, 5);
}

/** "2026-12-20T15:30" -> "Sun, 20 Dec · 15:30" */
export function formatLocalDateTime(localIso) {
  if (!localIso) return '';
  const [datePart, timePart = ''] = localIso.split(/[T ]/);
  const [y, m, d] = datePart.split('-').map(Number);
  if (!y || !m || !d) return localIso;
  const date = new Date(Date.UTC(y, m - 1, d, 12));
  const day = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(date);
  return timePart ? `${day} · ${timePart.slice(0, 5)}` : day;
}

/** "2026-12-20" -> "Today" / "Tomorrow" / "Mon" (relative to the location's local date) */
export function dayLabel(dateStr, index, localToday) {
  if (index === 0) return 'Today';
  if (index === 1) return 'Tomorrow';
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d, 12));
  return new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' }).format(date);
}

/** "2026-12-20" -> "20 Dec" */
export function shortDate(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const date = new Date(Date.UTC(y, m - 1, d, 12));
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(date);
}

/** ISO timestamp (with offset) formatted in a specific IANA timezone, e.g. alert validity windows. */
export function formatInZone(iso, timeZone) {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const options = { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false };
  try {
    return new Intl.DateTimeFormat('en-GB', { ...options, timeZone: timeZone || undefined }).format(date);
  } catch {
    return new Intl.DateTimeFormat('en-GB', options).format(date);
  }
}

/** Coarse relative age from a number of seconds. */
export function relativeAge(seconds) {
  if (seconds === null || seconds === undefined) return '';
  const s = Math.max(0, Math.round(seconds));
  if (s < 45) return 'just now';
  const mins = Math.round(s / 60);
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

/** Stability / severity ordering for alerts. */
export const SEVERITY_STYLES = {
  extreme: {
    card: 'border-rose-400/50 bg-rose-500/15',
    badge: 'bg-rose-500 text-white',
    dot: 'bg-rose-400',
    label: 'Extreme',
  },
  severe: {
    card: 'border-orange-400/50 bg-orange-500/15',
    badge: 'bg-orange-500 text-slate-950',
    dot: 'bg-orange-400',
    label: 'Severe',
  },
  moderate: {
    card: 'border-amber-300/45 bg-amber-400/12',
    badge: 'bg-amber-300 text-slate-950',
    dot: 'bg-amber-300',
    label: 'Moderate',
  },
  minor: {
    card: 'border-yellow-200/35 bg-yellow-300/10',
    badge: 'bg-yellow-200 text-slate-950',
    dot: 'bg-yellow-200',
    label: 'Minor',
  },
  unknown: {
    card: 'border-sky-300/40 bg-sky-400/10',
    badge: 'bg-sky-300 text-slate-950',
    dot: 'bg-sky-300',
    label: 'Advisory',
  },
};

export function severityStyle(key) {
  return SEVERITY_STYLES[key] || SEVERITY_STYLES.unknown;
}

/** Sky gradient accents keyed by semantic condition icon. All variants stay
 *  within a deep-blue family so the app keeps one coherent blue identity. */
export function skyTheme(icon, isDay = true) {
  switch (icon) {
    case 'clear':
      return isDay
        ? 'from-sky-400/35 via-blue-700/25 to-[#020817]'
        : 'from-blue-700/35 via-[#0a1c42]/45 to-[#020817]';
    case 'partly-cloudy':
      return isDay
        ? 'from-sky-500/25 via-blue-800/25 to-[#020817]'
        : 'from-indigo-700/25 via-blue-900/30 to-[#020817]';
    case 'rain':
    case 'drizzle':
    case 'heavy-rain':
      return 'from-cyan-600/25 via-blue-900/35 to-[#020817]';
    case 'thunder':
      return 'from-indigo-600/30 via-blue-900/35 to-[#020817]';
    case 'snow':
    case 'sleet':
      return 'from-cyan-400/20 via-blue-800/25 to-[#020817]';
    case 'fog':
      return 'from-slate-500/20 via-blue-900/30 to-[#020817]';
    default:
      return 'from-blue-600/30 via-[#081b3f]/45 to-[#020817]';
  }
}
