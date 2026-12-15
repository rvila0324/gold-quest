// Quest generator and month judging. Rules only: runs on the device, nothing leaves it.
import { cycleStart, cycleEnd, cycleKey, cycleLabel, prevCycle, nextCycle, inCycle, ord, DAY_MS as DAY } from "./dates.js";

export const BOSSES = {
  dummy: { n: "Training Dummy", d: "Hit it to learn the ropes", art: "dummy" },
  mimic: { n: "Leaky Chest Mimic", d: "Eats your savings", art: "mimic" },
  goblin: { n: "Cart Goblin", d: "Whispers “add to cart”", art: "goblin" },
  slime: { n: "PayLater Slime", d: "Grows when you pay later", art: "slime" },
  wraith: { n: "Statement Wraith", d: "Says “pay next month lah”", art: "ghost" },
  imp: { n: "Delivery Imp", d: "Rings the doorbell with your money", art: "imp" },
  moth: { n: "Coin Moth", d: "Nibbles your money in small bites", art: "moth" },
};

const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, "-");
export const money = (cur, n) => {
  const v = Math.round(Number(n || 0) * 100) / 100, d = Number.isInteger(v) ? 0 : 2;
  return (v < 0 ? "-" : "") + cur + Math.abs(v).toLocaleString("en", { minimumFractionDigits: d, maximumFractionDigits: d });
};
const round = (n, to) => Math.max(to, Math.round(n / to) * to);

export function spent(S, st, cat) {
  return S.log.filter(e => inCycle(e.t, st) && (!cat || e.c === cat)).reduce((a, e) => a + e.a, 0);
}
export function byCategory(S, st) {
  const out = {};
  S.log.filter(e => inCycle(e.t, st)).forEach(e => (out[e.c] = (out[e.c] || 0) + e.a));
  return out;
}
const loggedIn = (S, st) => S.log.some(e => inCycle(e.t, st));

const bills = p => p.commitments.reduce((a, c) => a + c.a, 0);
/** What is left each month after fixed bills, or null when pay or bills are unknown. */
export function leftover(p) {
  return p.income && p.commitments.length ? p.income - bills(p) : null;
}

/** Choices for the payday auto-transfer. Never a single guess: the player picks. */
export function saveOptions(p) {
  const left = leftover(p);
  const opts = p.income
    ? [5, 10, 15, 20].map(pc => ({ v: round(p.income * pc / 100, 50), label: `${pc}% of pay` }))
    : [100, 300, 500, 1000].map(v => ({ v, label: "" }));
  return opts.map(o => ({ ...o, warn: left != null && o.v > left ? "more than what's left after bills" : "" }));
}

const dayKey = t => new Date(t).toDateString();
/** Spending in the last `days` days, scaled to a month, once there is at least a week of logs. */
export function monthlyPace(S, cat, now = new Date(), days = 30) {
  const from = now.getTime() - days * DAY;
  const rows = S.log.filter(e => e.t >= from && e.t <= now.getTime());
  const logged = new Set(rows.map(e => dayKey(e.t))).size;
  if (logged < 7) return null;
  const first = Math.min(...rows.map(e => e.t));
  const span = Math.max(7, Math.ceil((now.getTime() - first) / DAY));
  const total = rows.filter(e => !cat || e.c === cat).reduce((a, e) => a + e.a, 0);
  return total * 30 / Math.min(days, span);
}

/** Choices for a cap (cat) or the monthly limit (no cat), from the player's own logs when there are enough. */
export function limitOptions(S, cat, now = new Date()) {
  const pace = monthlyPace(S, cat, now);
  if (pace != null && pace > 0) {
    return [[1, "Your pace now"], [0.9, "10% less"], [0.8, "20% less"]].map(([f, label]) => ({ v: round(pace * f, 10), label }));
  }
  const p = S.profile, out = [];
  if (!cat && p.income) {
    const free = p.income - bills(p) - (p.autosave || 0);
    if (free > 0 && p.commitments.length) out.push({ v: round(free, 50), label: "Left after bills and savings" });
    [0.2, 0.3].forEach(f => out.push({ v: round(p.income * f, 50), label: `${f * 100}% of pay` }));
  }
  if (!out.length) (cat ? [200, 300, 500, 800] : [1000, 2000, 3000, 4000]).forEach(v => out.push({ v, label: "" }));
  return out;
}

export const loggedDays = S => new Set(S.log.map(e => dayKey(e.t))).size;

/** Quests that tick themselves once something is true. Checked on every change. */
const CHECKS = {
  log: S => S.log.length > 0,
  wish: S => S.wish.length > 0 || S.banished > 0,
  camp: S => !!S.week,
  pay: S => S.profile.income > 0,
  bills: S => S.profile.commitments.length > 0,
  log7: S => loggedDays(S) >= 7,
  autosave: S => S.profile.autosave > 0,
  limit: S => S.profile.limit > 0,
  "cap:Online shopping": S => S.profile.caps["Online shopping"] > 0,
  "cap:Food delivery": S => S.profile.caps["Food delivery"] > 0,
};

function setupQuests(p) {
  const h = new Set(p.habits), cur = p.currency, q = [];
  const T = { boss: "dummy", stage: "Tutorial" }, U = { boss: "dummy", stage: "Scout" };
  q.push({ ...T, id: "t-log", xp: 20, check: "log", go: "raid", text: "Log your first spend: anything you paid for today" });
  q.push({ ...T, id: "t-wish", xp: 20, check: "wish", go: "chest", text: "Seal something you want in the Cursed wishlist" });
  q.push({ ...T, id: "t-camp", xp: 20, check: "camp", go: "chest", text: "Do your first camp check-in in the Chest tab" });
  q.push({ ...U, id: "s-pay", xp: 20, check: "pay", go: "me:income", text: "Scout the land: add your take-home pay" });
  q.push({ ...U, id: "s-bills", xp: 30, check: "bills", go: "me:bills", text: "Scout the land: list your fixed monthly bills" });
  q.push({ ...U, id: "s-log7", xp: 50, check: "log7", go: "raid", text: "Count your gold: log spends on 7 different days" });
  q.push({ ...U, id: "s-limit", xp: 30, check: "limit", pick: "limit", text: "Choose your monthly spend limit, to face the dragon" });
  q.push({ id: "s-pick-save", boss: "mimic", stage: "Start", xp: 20, check: "autosave", pick: "autosave", text: "Choose how much to save each payday" });
  if (p.autosave) q.push({ id: "s-autosave", boss: "mimic", stage: "Start", xp: 50,
    text: `Set an auto-transfer of ${money(cur, p.autosave)} to savings on payday (the ${ord(p.payday)})` });
  if (h.has("paylater")) q.push({ id: "s-paylater", boss: "slime", stage: "Start", xp: 50, text: "Turn off PayLater and remove saved cards from shopping apps" });
  if (h.has("online")) {
    q.push({ id: "s-cooloff", boss: "goblin", stage: "Start", xp: 50, text: `No online orders from the ${ord(p.cutoff + 1)} to the ${ord(p.payday)} (after cut-off, before payday)` });
    q.push({ id: "s-cap", boss: "goblin", stage: "Start", xp: 30, check: "cap:Online shopping", pick: "cap:Online shopping", text: "Set your monthly online shopping cap" });
  }
  if (h.has("delivery")) {
    q.push({ id: "s-delivery", boss: "imp", stage: "Start", xp: 30, text: "Move food delivery apps off your home screen" });
    q.push({ id: "s-dcap", boss: "imp", stage: "Start", xp: 30, check: "cap:Food delivery", pick: "cap:Food delivery", text: "Set your monthly food delivery cap" });
  }
  if (h.has("card")) q.push({ id: "s-card", boss: "wraith", stage: "Start", xp: 30, text: "Write down this month's card statement total, so you can beat it" });
  if (h.has("paylater") || h.has("instalments")) q.push({ id: "l-paylater", boss: "slime", stage: "Long run", xp: 200, text: "No new PayLater or instalments for 3 months" });
  if (h.has("instalments")) q.push({ id: "l-instal", boss: "mimic", stage: "Long run", xp: 150, text: "When an instalment ends, move that money into your auto-transfer" });
  return q;
}

/** Quests for one statement month, shaped by how the month before went. */
export function cycleQuests(S, st) {
  const p = S.profile, h = new Set(p.habits), cur = p.currency, k = cycleKey(st), label = cycleLabel(k);
  const prev = prevCycle(st), pk = cycleKey(prev);
  const hadPrev = loggedIn(S, prev) && pk in S.judged;
  const prevCats = hadPrev ? byCategory(S, prev) : {};
  const q = [];
  const base = { cycle: k, stage: "Monthly" };

  q.push({ ...base, id: `m-${k}-save`, boss: "mimic", xp: 100, text: `${label}: savings untouched` });
  // Savings ladder: kept the transfer last month? Offer a small step up, never past what's left.
  if (p.autosave && S.quests[`m-${pk}-save`]?.done) {
    const next = p.autosave + (p.autosave < 1000 ? 50 : 100), left = leftover(p);
    if (left == null || next <= left) q.push({ ...base, stage: "Ladder", id: `m-${k}-ladder`, boss: "mimic", xp: 40, effect: { autosave: next },
      text: `Savings ladder: you kept your savings last month. Raise your auto-transfer from ${money(cur, p.autosave)} to ${money(cur, next)}` });
  }
  if (h.has("card")) q.push({ ...base, id: `m-${k}-card`, boss: "wraith", xp: 100, text: `${label}: card statement lower than last month` });

  for (const [cat, cap] of Object.entries(p.caps)) {
    if (!cap) continue;
    const boss = cat === "Online shopping" ? "goblin" : cat === "Food delivery" ? "imp" : "moth";
    q.push({ ...base, id: `m-${k}-cap-${slug(cat)}`, boss, xp: 100, auto: { cat, max: cap }, text: `${label}: ${cat.toLowerCase()} within ${money(cur, cap)}` });
    if (!hadPrev) continue;
    const was = prevCats[cat] || 0;
    if (was > cap) {
      q.push({ ...base, stage: "Comeback", id: `m-${k}-back-${slug(cat)}`, boss, xp: 50, auto: { cat, max: cap },
        text: `Comeback bonus: last month ${cat.toLowerCase()} went ${money(cur, Math.round(was - cap))} over. Stay within ${money(cur, cap)} this time` });
    } else if (was < cap * 0.75) {
      const to = round(Math.max(was * 1.1, cap * 0.5), 10);
      if (to < cap) q.push({ ...base, id: `m-${k}-tight-${slug(cat)}`, boss, xp: 30, effect: { cap: { cat, v: to } },
        text: `You spent only ${money(cur, Math.round(was))} on ${cat.toLowerCase()} last month. Lower its cap to ${money(cur, to)}` });
    }
  }

  // The biggest spend type last month that has no cap: a 10% trim challenge.
  const open = Object.entries(prevCats).filter(([c, a]) => !p.caps[c] && a >= 50).sort((a, b) => b[1] - a[1])[0];
  if (open) {
    const [cat, was] = open, max = round(was * 0.9, 10);
    q.push({ ...base, id: `m-${k}-trim-${slug(cat)}`, boss: "moth", xp: 60, auto: { cat, max },
      text: `${cat} was your biggest uncapped spend last month (${money(cur, Math.round(was))}). Keep it under ${money(cur, max)}` });
  }
  if (hadPrev && S.judged[pk] === false && p.limit) {
    q.push({ ...base, stage: "Comeback", id: `m-${k}-back-raid`, boss: "wraith", xp: 50, auto: { max: p.limit },
      text: `Comeback bonus: the dragon won last month. Stay within ${money(cur, p.limit)} this month` });
  }
  return q;
}

function upsert(S, t) {
  const old = S.quests[t.id];
  if (!old) S.quests[t.id] = { ...t, done: false };
  // Keep progress, refresh wording (the profile may have changed), but never rewrite a finished month.
  else if (!old.result) S.quests[t.id] = { ...t, done: old.done, doneAt: old.doneAt };
}

/**
 * Bring the save up to date for `now`: judge every finished statement month once,
 * then make sure this month's quests exist. Returns what happened, for pop-ups.
 */
export function advance(S, now = new Date()) {
  const p = S.profile, events = [];
  if (!p) return events;
  const cur = cycleStart(now, p.cutoff);

  if (S.first) {
    for (let st = cycleStart(new Date(S.first), p.cutoff); st < cur; st = nextCycle(st)) {
      const k = cycleKey(st);
      if (k in S.judged) continue;
      const any = loggedIn(S, st);
      // A month with nothing logged is skipped, not won: no free wins for not playing.
      if (!any) { S.judged[k] = null; continue; }
      const total = spent(S, st), win = p.limit ? total <= p.limit : null;
      S.judged[k] = win;
      if (win) S.wins++;
      const autos = Object.values(S.quests).filter(q => q.cycle === k && q.auto && !q.result);
      let cleared = 0;
      for (const q of autos) {
        const ok = (q.auto.cat ? spent(S, st, q.auto.cat) : total) <= q.auto.max;
        q.done = ok; q.result = ok ? "won" : "lost"; if (ok) { q.doneAt = Date.now(); cleared++; }
      }
      events.push({ type: "judged", key: k, win, total, cleared, autos: autos.length });
    }
  }
  // Lock older months so their wording never changes.
  Object.values(S.quests).forEach(q => { if (q.cycle && q.cycle < cycleKey(prevCycle(cur)) && !q.result) q.result = q.done ? "won" : "missed"; });

  const setup = setupQuests(p), ids = new Set(setup.map(t => t.id));
  // A habit was turned off: drop its unfinished setup quests (finished ones keep their XP).
  Object.values(S.quests).forEach(q => { if (!q.cycle && !q.done && !ids.has(q.id)) delete S.quests[q.id]; });
  setup.forEach(t => upsert(S, t));
  for (const q of Object.values(S.quests)) {
    if (q.check && !q.done && CHECKS[q.check]?.(S)) { q.done = true; q.doneAt = Date.now(); }
  }
  const k = cycleKey(cur);
  const fresh = !Object.values(S.quests).some(q => q.cycle === k);
  const month = cycleQuests(S, cur), mids = new Set(month.map(t => t.id));
  Object.values(S.quests).forEach(q => { if (q.cycle === k && !q.done && !q.migrated && !mids.has(q.id)) delete S.quests[q.id]; });
  month.forEach(t => upsert(S, t));
  if (fresh && Object.keys(S.judged).length) events.push({ type: "newMonth", key: k });
  return events;
}

/** Quests to show now: setup and long run until done, this month, and last month's (statements arrive late). */
export function visibleQuests(S, now = new Date()) {
  const cur = cycleStart(now, S.profile.cutoff), k = cycleKey(cur), pk = cycleKey(prevCycle(cur));
  return Object.values(S.quests).filter(q => {
    if (!q.cycle) return true;
    if (q.cycle === k) return true;
    return q.cycle === pk && !q.auto;
  });
}

/** Live progress for an automatic quest in the current month. */
export function autoProgress(S, q, now = new Date()) {
  const st = cycleStart(now, S.profile.cutoff);
  if (!q.auto || q.cycle !== cycleKey(st)) return null;
  const used = q.auto.cat ? spent(S, st, q.auto.cat) : spent(S, st);
  return { used, max: q.auto.max, ok: used <= q.auto.max };
}

export { cycleEnd };
