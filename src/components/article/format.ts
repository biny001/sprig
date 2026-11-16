// Deterministic formatters (UTC, fixed locale) so server and client render the same string.

const dateFmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/** "Nov 15, 2026" */
export const formatDate = (iso: string) => dateFmt.format(new Date(iso));

/** Words in a markdown string (markup characters ignored). */
export function countWords(md: string) {
  const text = md.replace(/[#>*`_[\]()]/g, " ").trim();
  return text ? text.split(/\s+/).length : 0;
}

/** ~220 wpm, never 0 once there is text. */
export const readingMinutes = (words: number) => (words === 0 ? 0 : Math.max(1, Math.round(words / 220)));
