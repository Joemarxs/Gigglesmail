/**
 * Add to calendar, without any library.
 *  - "Google Calendar" opens Google's own add-event page with everything filled in.
 *  - "Apple, Outlook and others" downloads an .ics file; phones open it straight in the calendar app.
 * Times are worked out in the wedding's own time zone, then written in UTC, so the event lands at
 * the right hour in every guest's calendar (daylight saving included).
 */

export interface CalEvent {
  title: string;
  start: Date;
  end: Date;
  location?: string;
  description?: string;
  /** Minutes before the start that the calendar should remind the guest */
  remindMinutes?: number;
}

export interface ScheduleRow { time: string; title: string; note: string }

const FALLBACK_TZ = 'Africa/Nairobi';
const HOUR = 3600_000;

/** How many milliseconds the zone is ahead of UTC at that moment. */
function offsetMs(at: number, tz: string): number {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
    }).formatToParts(new Date(at));
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
    const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour') % 24, get('minute'), get('second'));
    return asUtc - Math.floor(at / 1000) * 1000;
  } catch {
    return 3 * HOUR; // East Africa Time never changes, so it is a safe fallback
  }
}

/** A wall-clock time in a time zone, as the real moment it happens. */
export function zonedToUtc(y: number, mo: number, d: number, h: number, mi: number, tz: string): Date {
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const o1 = offsetMs(guess, tz);
  let t = guess - o1;
  const o2 = offsetMs(t, tz);
  if (o2 !== o1) t = guess - o2;
  return new Date(t);
}

/** "2027-06-12 14:00" (or just the date) into its parts. Returns null when it is not a date. */
export function parseWhen(text: string): { y: number; mo: number; d: number; h: number; mi: number; hasTime: boolean } | null {
  const m = /(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T]+(\d{1,2})(?:[:.](\d{2}))?)?/.exec(text || '');
  if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3];
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const hasTime = m[4] !== undefined;
  const h = hasTime ? +m[4] : 12, mi = m[5] ? +m[5] : 0;
  if (h > 23 || mi > 59) return null;
  return { y, mo, d, h, mi, hasTime };
}

/** "2:00 pm", "2pm", "14:00", "2.30 p.m." into hours and minutes. Returns null when it is not a time. */
export function parseClock(text: string): { h: number; mi: number } | null {
  const m = /(\d{1,2})(?:\s*[:.h]\s*(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?/i.exec((text || '').trim());
  if (!m) return null;
  let h = +m[1];
  const mi = m[2] ? +m[2] : 0, suffix = (m[3] || '').toLowerCase().replace(/\./g, '');
  if (mi > 59) return null;
  if (suffix) {
    if (h < 1 || h > 12) return null;
    if (suffix === 'pm' && h < 12) h += 12;
    if (suffix === 'am' && h === 12) h = 0;
  } else if (h > 23) return null;
  return { h, mi };
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'event';

/** All the events for one wedding: the whole day, and one for each moment of the schedule. */
export function weddingEvents(o: {
  names: string; dateISO: string; timezone: string; venue: string; address: string; mapLink: string; welcome: string; schedule: ScheduleRow[];
}): { day: CalEvent; moments: (CalEvent | null)[] } | null {
  const when = parseWhen(o.dateISO);
  if (!when) return null;
  const tz = o.timezone || FALLBACK_TZ;
  const main = zonedToUtc(when.y, when.mo, when.d, when.h, when.mi, tz);
  const location = [o.venue, o.address].filter(Boolean).join(', ');
  const wedding = `${o.names}'s wedding`;

  // each moment on the wedding day; if a time is earlier than the one before it, it is after midnight
  const starts: (Date | null)[] = [];
  let prev = -Infinity;
  for (const r of o.schedule) {
    const clock = parseClock(r.time);
    if (!clock) { starts.push(null); continue; }
    let t = zonedToUtc(when.y, when.mo, when.d, clock.h, clock.mi, tz).getTime();
    while (t < prev) t += 24 * HOUR;
    prev = t; starts.push(new Date(t));
  }
  const moments: (CalEvent | null)[] = o.schedule.map((r, i) => {
    const s = starts[i];
    if (!s || !r.title) return null;
    const next = starts.slice(i + 1).find((x) => x && x.getTime() > s.getTime());
    const end = next ? new Date(next.getTime()) : new Date(s.getTime() + HOUR);
    return {
      title: `${r.title} · ${wedding}`, start: s, end, location,
      description: [r.note, o.mapLink && /^https?:\/\//i.test(o.mapLink) ? `Map: ${o.mapLink}` : ''].filter(Boolean).join('\n'),
      remindMinutes: 60,
    };
  });

  const real = starts.filter((x): x is Date => !!x);
  const dayStart = new Date(Math.min(main.getTime(), ...real.map((x) => x.getTime())));
  const lastMoment = moments.filter((x): x is CalEvent => !!x).pop();
  const dayEnd = new Date(Math.max(lastMoment ? lastMoment.end.getTime() : 0, main.getTime() + (real.length ? HOUR : 3 * HOUR)));
  const lines = o.schedule.filter((r) => r.title).map((r) => `${r.time ? r.time + ': ' : ''}${r.title}`);
  const day: CalEvent = {
    title: wedding, start: dayStart, end: dayEnd, location,
    description: [o.welcome.replace(/\*+/g, ''), lines.length ? `\nThe day:\n${lines.join('\n')}` : '', o.mapLink && /^https?:\/\//i.test(o.mapLink) ? `\nMap: ${o.mapLink}` : ''].filter(Boolean).join('\n').trim(),
    remindMinutes: 24 * 60,
  };
  return { day, moments };
}

/* ───────────── Google Calendar ───────────── */

const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

export function googleUrl(e: CalEvent): string {
  const q = new URLSearchParams({ action: 'TEMPLATE', text: e.title, dates: `${stamp(e.start)}/${stamp(e.end)}` });
  if (e.description) q.set('details', e.description);
  if (e.location) q.set('location', e.location);
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
}

/* ───────────── .ics file ───────────── */

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** Lines in an .ics file may not be longer than 75 bytes, so long ones continue on the next line after a space. */
function fold(line: string): string {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = '', bytes = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    if (bytes + b > (out.length ? 74 : 75)) { out.push(cur); cur = ''; bytes = 0; }
    cur += ch; bytes += b;
  }
  out.push(cur);
  return out.join('\r\n ');
}

export function buildIcs(events: CalEvent[]): string {
  const now = stamp(new Date());
  const L: string[] = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Giggles Mail//Wedding invitation//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const e of events) {
    L.push('BEGIN:VEVENT', `UID:${slug(e.title)}-${e.start.getTime()}@gigglesmail.com`, `DTSTAMP:${now}`, `DTSTART:${stamp(e.start)}`, `DTEND:${stamp(e.end)}`, `SUMMARY:${esc(e.title)}`);
    if (e.location) L.push(`LOCATION:${esc(e.location)}`);
    if (e.description) L.push(`DESCRIPTION:${esc(e.description)}`);
    L.push('STATUS:CONFIRMED', 'TRANSP:OPAQUE', 'SEQUENCE:0');
    if (e.remindMinutes) {
      const m = e.remindMinutes;
      L.push('BEGIN:VALARM', `TRIGGER:-${m % 1440 === 0 ? `P${m / 1440}D` : `PT${m}M`}`, 'ACTION:DISPLAY', `DESCRIPTION:${esc(e.title)}`, 'END:VALARM');
    }
    L.push('END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.map(fold).join('\r\n') + '\r\n';
}

/** Hands the .ics to the browser; phones offer to add it to the calendar. */
export function downloadIcs(name: string, events: CalEvent[]) {
  const blob = new Blob([buildIcs(events)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `${slug(name)}.ics`; a.rel = 'noopener';
  document.body.appendChild(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
