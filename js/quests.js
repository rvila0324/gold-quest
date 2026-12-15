// Quest generator and month judging. Rules only: runs on the device, nothing leaves it.
import { cycleStart, cycleEnd, cycleKey, cycleLabel, prevCycle, nextCycle, inCycle, ord } from "./dates.js";

export const BOSSES = {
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

/** Suggested monthly auto-transfer: half of what is left after commitments, rounded to 100. */
export function suggestAutosave(p) {
  const left = (p.income || 0) - p.commitments.reduce((a, c) => a + c.a, 0);
  return left > 0 ? round(left * 0.5, 100) : 0;
}

function setupQuests(p) {
  const h = new Set(p.habits), cur = p.currency, q = [];
  const save = p.autosave || suggestAutosave(p);
  q.push({ id: "s-autosave", boss: "mimic", stage: "Start", xp: 50,
    text: save ? `Set an auto-transfer of ${money(cur, save)} to savings on payday (the ${ord(p.payday)})` : `Set an auto-transfer to savings on payday (the ${ord(p.payday)})` });
  if (h.has("paylater")) q.push({ id: "s-paylater", boss: "slime", stage: "Start", xp: 50, text: "Turn off PayLater and remove saved cards from shopping apps" });
  if (h.has("online")) {
    q.push({ id: "s-cooloff", boss: "goblin", stage: "Start", xp: 50, text: `No online orders from the ${ord(p.cutoff + 1)} to the ${ord(p.payday)} (after cut-off, before payday)` });
    q.push({ id: "s-cap", boss: "goblin", stage: "Start", xp: 30, text: "Add up 3 months of online shopping and set a monthly cap" });
  }
  if (h.has("delivery")) q.push({ id: "s-delivery", boss: "imp", stage: "Start", xp: 30, text: "Move food delivery apps off your home screen" });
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
