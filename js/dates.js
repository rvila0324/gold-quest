// Date rules. Pure functions: every one takes the dates it needs, so tests can fake "now".
//
// A "statement month" (cycle) runs from the day after the card cut-off to the cut-off day
// of the next month. With cut-off 18 that is the 19th to the 18th. Cut-off is kept to 1–27
// so the cycle start (cut-off + 1) exists in every month.

export const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const DAY_MS = 864e5;

export const day = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const fmt = d => d.getDate() + " " + MON[d.getMonth()];
export const ord = n => n + (n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
export const clampDay = (n, max = 27) => Math.min(max, Math.max(1, Math.round(Number(n)) || 1));

export function cycleStart(d, cutoff) {
  const s = clampDay(cutoff) + 1;
  return d.getDate() >= s ? new Date(d.getFullYear(), d.getMonth(), s) : new Date(d.getFullYear(), d.getMonth() - 1, s);
}
/** First moment after the cycle (exclusive end). */
export const cycleEnd = st => new Date(st.getFullYear(), st.getMonth() + 1, st.getDate());
/** The cut-off day itself, the last day of the cycle. */
export const cycleLastDay = st => new Date(st.getFullYear(), st.getMonth() + 1, st.getDate() - 1);
export const prevCycle = st => new Date(st.getFullYear(), st.getMonth() - 1, st.getDate());
export const nextCycle = st => cycleEnd(st);
/** A cycle is named by the month its statement closes in: 19 Dec – 18 Jan is "2027-01". */
export function cycleKey(st) {
  const e = cycleLastDay(st);
  return e.getFullYear() + "-" + String(e.getMonth() + 1).padStart(2, "0");
}
export function cycleLabel(key) {
  const [y, m] = key.split("-").map(Number);
  return MON[m - 1] + " " + y;
}
export const inCycle = (t, st) => t >= st.getTime() && t < cycleEnd(st).getTime();

/** Next payday on or after the day after t: items sealed on payday unseal the following payday. */
export function nextPayday(t, payday) {
  const d = new Date(t), p = clampDay(payday, 28);
  return d.getDate() < p ? new Date(d.getFullYear(), d.getMonth(), p) : new Date(d.getFullYear(), d.getMonth() + 1, p);
}

/** Week key: the Sunday that starts the week, as Y-M-D. */
export function weekKey(now, off = 0) {
  const d = new Date(now);
  d.setDate(d.getDate() - d.getDay() - 7 * off);
  return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
}
