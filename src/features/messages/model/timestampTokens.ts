// Discord-style timestamp tokens: <t:1700000000> or <t:1700000000:R>.
// Each reader sees the time in their own locale and time zone.

export type TimestampStyle = "t" | "T" | "d" | "D" | "f" | "F" | "R";

export const TIMESTAMP_TOKEN = /<t:(-?\d{1,13})(?::([tTdDfFR]))?>/g;

export function splitTimestamps(text: string): Array<string | { seconds: number; style: TimestampStyle }> {
  const parts: Array<string | { seconds: number; style: TimestampStyle }> = [];
  let last = 0;
  for (const match of text.matchAll(TIMESTAMP_TOKEN)) {
    const index = match.index ?? 0;
    if (index > last) parts.push(text.slice(last, index));
    parts.push({ seconds: Number(match[1]), style: (match[2] as TimestampStyle) || "f" });
    last = index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

const RELATIVE_UNITS: Array<[Intl.RelativeTimeFormatUnit, number]> = [
  ["year", 365 * 24 * 3600], ["month", 30 * 24 * 3600], ["week", 7 * 24 * 3600],
  ["day", 24 * 3600], ["hour", 3600], ["minute", 60], ["second", 1]
];

export function formatTimestamp(seconds: number, style: TimestampStyle, now = Date.now(), locale?: string): string {
  const date = new Date(seconds * 1000);
  if (Number.isNaN(date.getTime())) return "Invalid date";
  if (style === "R") {
    const delta = Math.round((date.getTime() - now) / 1000);
    const [unit, size] = RELATIVE_UNITS.find(([, length]) => Math.abs(delta) >= length) || ["second", 1];
    return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(Math.round(delta / size), unit);
  }
  const options: Record<Exclude<TimestampStyle, "R">, Intl.DateTimeFormatOptions> = {
    t: { timeStyle: "short" },
    T: { timeStyle: "medium" },
    d: { dateStyle: "short" },
    D: { dateStyle: "long" },
    f: { dateStyle: "long", timeStyle: "short" },
    F: { dateStyle: "full", timeStyle: "short" }
  };
  return new Intl.DateTimeFormat(locale, options[style]).format(date);
}
