export function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const IST_OFFSET_MS = 330 * 60 * 1000; // India has one time zone and no daylight saving

/**
 * Dates are shown in Indian time and formatted by hand, not with toLocaleString: the server runs in UTC and the
 * browser in the visitor's zone, and any difference in the text breaks hydration.
 */
function inIndia(value: string | Date) {
  const d = new Date(new Date(value).getTime() + IST_OFFSET_MS);
  return { day: d.getUTCDate(), month: MONTHS[d.getUTCMonth()], year: d.getUTCFullYear(), hours: d.getUTCHours(), minutes: d.getUTCMinutes() };
}

/** "3 Dec 2026" */
export function formatDate(value: string | Date | null | undefined) {
  if (!value) return null;
  const { day, month, year } = inIndia(value);
  return `${day} ${month} ${year}`;
}

/** "3 Dec 2026, 2:09 pm IST" */
export function formatDateTime(value: string | Date) {
  const { day, month, year, hours, minutes } = inIndia(value);
  const clock = `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${hours < 12 ? "am" : "pm"}`;
  return `${day} ${month} ${year}, ${clock} IST`;
}

/** Only allow same-site relative redirects after login. */
export function safeNext(value: unknown, fallback = "/dashboard") {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") && !next.startsWith("//") ? next : fallback;
}
