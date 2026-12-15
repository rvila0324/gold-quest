// Quest engine. No daily tracking: the game runs on two short check-ins.
//  - Weekly camp: update the savings balance and tick this week's challenges.
//  - Monthly check-in: after the statement arrives, enter a few totals. That fights the dragon
//    and judges the month's quests, and shapes next month's quests.
// Rules only: everything runs on the device.
import { cycleStart, cycleKey, cycleLabel, prevCycle, cycleLastDay, ord, weekKey } from "./dates.js";

export const BOSSES = {
  dummy: { n: "Training Dummy", d: "Hit it to learn the ropes", art: "dummy" },
  mimic: { n: "Leaky Chest Mimic", d: "Eats your savings", art: "mimic" },
  goblin: { n: "Cart Goblin", d: "Whispers “add to cart”", art: "goblin" },
  imp: { n: "Delivery Imp", d: "Rings the doorbell with your money", art: "imp" },
  slime: { n: "PayLater Slime", d: "Grows when you pay later", art: "slime" },
  wraith: { n: "Statement Wraith", d: "Says “pay next month lah”", art: "ghost" },
  moth: { n: "Coin Moth", d: "Nibbles your money in small bites", art: "moth" },
};

export const money = (cur, n) => {
  const v = Math.round(Number(n || 0) * 100) / 100, d = Number.isInteger(v) ? 0 : 2;
  return (v < 0 ? "-" : "") + cur + Math.abs(v).toLocaleString("en", { minimumFractionDigits: d, maximumFractionDigits: d });
};
const round = (n, to) => Math.max(to, Math.round(n / to) * to);
const hash = s => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
export function prevKey(k) {
  const [y, m] = k.split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}

// ---------- what the monthly check-in asks ----------
export const CAPS = { online: "Online shopping", delivery: "Food delivery" };
export function tracked(p) {
  const out = [];
  if (p.card) out.push({ key: "card", label: "Card statement total", hint: "The total on this statement." });
  if (p.habits.includes("online")) out.push({ key: "online", label: "Online shopping", hint: "Add up your Shopee, Lazada, Taobao (and so on) orders for this period. Each app's order history shows them." });
  if (p.habits.includes("delivery")) out.push({ key: "delivery", label: "Food delivery", hint: "Your GrabFood, foodpanda (and so on) orders for this period." });
  return out;
}
export const asksPayLater = p => p.habits.includes("paylater") || p.habits.includes("instalments");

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

/** The latest monthly total entered for a key ("card", "online", "delivery"). */
export function lastTotal(S, key) {
  const k = Object.keys(S.months).sort().reverse().find(k => S.months[k][key] != null);
  return k ? S.months[k][key] : null;
}

/** Choices for the card limit (key "card") or a cap, from the player's own check-ins when there are any. */
export function limitOptions(S, key) {
  const last = lastTotal(S, key);
  if (last) return [[1, "Same as last month"], [0.9, "10% less"], [0.8, "20% less"]].map(([f, label]) => ({ v: round(last * f, 10), label }));
  const p = S.profile, out = [];
  if (key === "card" && p.income) {
    const free = p.income - bills(p) - (p.autosave || 0);
    if (free > 0 && p.commitments.length) out.push({ v: round(free, 50), label: "Left after bills and savings" });
    [0.2, 0.3].forEach(f => out.push({ v: round(p.income * f, 50), label: `${f * 100}% of pay` }));
  }
  if (!out.length) (key === "card" ? [1000, 2000, 3000, 4000] : [200, 300, 500, 800]).forEach(v => out.push({ v, label: "" }));
  return out;
}

// ---------- weekly challenges ----------
const POOL = {
  online: [["no-online", "No online orders this week", 40], ["carts", "Clear your shopping carts without buying anything", 30],
    ["unsub", "Unsubscribe from 3 shop newsletters or app alerts", 30], ["wait48", "Wait 48 hours before any online buy", 30]],
  delivery: [["no-deliv", "No food delivery this week", 40], ["cook3", "Cook or tapau instead of delivery 3 times", 30],
    ["hide-app", "Log out of one delivery app for the week", 30]],
  paylater: [["no-pl", "No PayLater this week", 30], ["pl-list", "Write down what PayLater still owes", 30]],
  card: [["card-peek", "Open your card app once and check the running total", 30], ["debit", "Pay for small things with debit or cash this week", 30]],
  instalments: [["inst-list", "List every instalment and the month it ends", 30]],
  any: [["nospend", "Have one no-spend day", 30], ["sweep", "Move any leftover cash into savings", 30], ["sell", "Sell or give away one thing you don't use", 30],
    ["byo", "Bring your own drink or lunch twice", 30], ["subs", "Cancel one subscription you don't use", 40]],
};
const POOL_BOSS = { online: "goblin", delivery: "imp", paylater: "slime", instalments: "slime", card: "wraith", any: "moth" };

function weekChallenges(p, wk, lastIds) {
  const mine = p.habits.flatMap(h => (POOL[h] || []).map(c => [h, ...c]));
  const any = POOL.any.map(c => ["any", ...c]);
  let seed = hash(wk);
  const pick = (list, not = []) => {
    const fresh = list.filter(c => !lastIds.has(c[1]) && !not.includes(c[1]));
    const src = fresh.length ? fresh : list.filter(c => !not.includes(c[1]));
    return src[seed++ % src.length];
  };
  const a = pick(mine.length ? mine : any), b = pick(any, [a[1]]);
  return [a, b].map(([h, id, text, xp]) => ({ id: `w-${wk}-${id}`, cid: id, week: wk, stage: "Weekly", boss: POOL_BOSS[h], xp, text }));
}

// ---------- setup and long-run quests ----------
/** Quests that tick themselves once something is true. */
const CHECKS = {
  camp: S => !!S.week,
  checkin: S => Object.keys(S.months).length > 0,
  wish: S => S.wish.length > 0 || S.banished > 0,
  pay: S => S.profile.income > 0,
  bills: S => S.profile.commitments.length > 0,
  autosave: S => S.profile.autosave > 0,
  limit: S => S.profile.limit > 0,
  "cap:online": S => S.profile.caps.online > 0,
  "cap:delivery": S => S.profile.caps.delivery > 0,
  pl3: S => {
    const ks = Object.keys(S.months).sort().reverse();
    let run = 0;
    for (const k of ks) { if (S.months[k].newPL === false) run++; else break; }
    return run >= 3;
  },
};

function setupQuests(p) {
  const h = new Set(p.habits), cur = p.currency, q = [];
  const T = { boss: "dummy", stage: "Tutorial" }, U = { boss: "dummy", stage: "Scout" };
  q.push({ ...T, id: "t-camp", xp: 20, check: "camp", go: "camp", text: "Do your first weekly camp: update your savings" });
  q.push({ ...T, id: "t-check", xp: 30, check: "checkin", go: "checkin", text: p.card ? "Do your first monthly check-in with your last card statement" : "Do your first monthly check-in: how did last month go?" });
  q.push({ ...T, id: "t-wish", xp: 20, check: "wish", go: "chest", text: "Seal something you want in the Cursed wishlist" });
  q.push({ ...U, id: "s-pay", xp: 20, check: "pay", go: "me:income", text: "Scout the land: add your take-home pay" });
  q.push({ ...U, id: "s-bills", xp: 30, check: "bills", go: "me:bills", text: "Scout the land: list your fixed monthly bills" });
  if (p.card) q.push({ ...U, id: "s-limit", xp: 30, check: "limit", pick: "card", text: "Choose your card spending limit: that's your HP against the dragon" });
  q.push({ id: "s-pick-save", boss: "mimic", stage: "Start", xp: 20, check: "autosave", pick: "autosave", text: "Choose how much to save each payday" });
  if (p.autosave) q.push({ id: "s-autosave", boss: "mimic", stage: "Start", xp: 50, text: `Set an auto-transfer of ${money(cur, p.autosave)} to savings on payday (the ${ord(p.payday)})` });
  if (h.has("paylater")) q.push({ id: "s-paylater", boss: "slime", stage: "Start", xp: 50, text: "Turn off PayLater and remove saved cards from shopping apps" });
  if (h.has("online")) {
    q.push({ id: "s-cooloff", boss: "goblin", stage: "Start", xp: 50, text: `No online orders from the ${ord(p.cutoff + 1)} to the ${ord(p.payday)} (after cut-off, before payday)` });
    q.push({ id: "s-cap", boss: "goblin", stage: "Start", xp: 30, check: "cap:online", pick: "online", text: "Set your monthly online shopping cap" });
  }
  if (h.has("delivery")) {
    q.push({ id: "s-delivery", boss: "imp", stage: "Start", xp: 30, text: "Move food delivery apps off your home screen" });
    q.push({ id: "s-dcap", boss: "imp", stage: "Start", xp: 30, check: "cap:delivery", pick: "delivery", text: "Set your monthly food delivery cap" });
  }
  if (h.has("paylater") || h.has("instalments")) q.push({ id: "l-paylater", boss: "slime", stage: "Long run", xp: 200, check: "pl3", text: "No new PayLater or instalments for 3 check-ins in a row" });
  if (h.has("instalments")) q.push({ id: "l-instal", boss: "mimic", stage: "Long run", xp: 150, text: "When an instalment ends, move that money into your auto-transfer" });
  return q;
}

// ---------- monthly quests ----------
/** Quests for one statement month, shaped by the check-in of the month before. */
export function cycleQuests(S, st) {
  const p = S.profile, cur = p.currency, k = cycleKey(st), label = cycleLabel(k), pk = prevKey(k);
  const prev = S.months[pk], last = cycleLastDay(st), by = `by the ${ord(last.getDate())} of ${label.split(" ")[0]}`;
  const base = { cycle: k, stage: "Monthly" }, q = [];

  q.push({ ...base, id: `m-${k}-save`, boss: "mimic", xp: 100, judge: { dip: true }, text: `Keep your savings untouched ${by}` });
  if (p.card && prev?.card != null) q.push({ ...base, id: `m-${k}-card`, boss: "wraith", xp: 100, judge: { key: "card", max: prev.card - 0.01 },
    text: `Card statement lower than last month's ${money(cur, prev.card)}` });
  // Savings ladder: kept savings last month? Offer a small step up, never past what's left.
  if (p.autosave && prev && prev.dipped === false) {
    const next = p.autosave + (p.autosave < 1000 ? 50 : 100), left = leftover(p);
    if (left == null || next <= left) q.push({ ...base, stage: "Ladder", id: `m-${k}-ladder`, boss: "mimic", xp: 40, effect: { autosave: next },
      text: `Savings ladder: you kept your savings last month. Raise your auto-transfer from ${money(cur, p.autosave)} to ${money(cur, next)}` });
  }
  for (const t of tracked(p).filter(t => CAPS[t.key])) {
    const cap = p.caps[t.key], was = prev?.[t.key], boss = t.key === "online" ? "goblin" : "imp", name = CAPS[t.key].toLowerCase();
    if (cap) {
      q.push({ ...base, id: `m-${k}-cap-${t.key}`, boss, xp: 100, judge: { key: t.key, max: cap }, text: `Keep ${name} within ${money(cur, cap)} this month` });
      if (was > cap) q.push({ ...base, stage: "Comeback", id: `m-${k}-back-${t.key}`, boss, xp: 50, judge: { key: t.key, max: cap },
        text: `Comeback bonus: last month ${name} went ${money(cur, Math.round(was - cap))} over. Stay within ${money(cur, cap)}` });
      else if (was != null && was < cap * 0.75) {
        const to = round(Math.max(was * 1.1, cap * 0.5), 10);
        if (to < cap) q.push({ ...base, id: `m-${k}-tight-${t.key}`, boss, xp: 30, effect: { cap: { key: t.key, v: to } },
          text: `Only ${money(cur, Math.round(was))} on ${name} last month! Lower its cap to ${money(cur, to)}` });
      }
    } else if (was >= 50) {
      const max = round(was * 0.9, 10);
      q.push({ ...base, id: `m-${k}-trim-${t.key}`, boss, xp: 60, judge: { key: t.key, max }, text: `${CAPS[t.key]} was ${money(cur, Math.round(was))} last month. Keep it under ${money(cur, max)}` });
    }
  }
  if (S.judged[pk] === false && p.limit) q.push({ ...base, stage: "Comeback", id: `m-${k}-back-raid`, boss: "wraith", xp: 50, judge: { key: "card", max: p.limit },
    text: `Comeback bonus: the dragon won last month. Keep your card within ${money(cur, p.limit)}` });
  return q;
}

function upsert(S, t) {
  const old = S.quests[t.id];
  if (!old) S.quests[t.id] = { ...t, done: false };
  // Keep progress, refresh wording (the profile may have changed), never rewrite a finished quest.
  else if (!old.result) S.quests[t.id] = { ...t, done: old.done, doneAt: old.doneAt, ...(old.effect?.was != null ? { effect: { ...t.effect, was: old.effect.was } } : {}) };
}

/** Bring the save up to date for `now`. Returns events for pop-ups. */
export function advance(S, now = new Date()) {
  const p = S.profile, events = [];
  if (!p) return events;
  const st = cycleStart(now, p.cutoff), k = cycleKey(st), pk = cycleKey(prevCycle(st)), wk = weekKey(now);

  for (const q of Object.values(S.quests)) {
    if (q.result) continue;
    // A week is over: unticked challenges are missed (no penalty, they just go).
    if (q.week && q.week !== wk) q.result = q.done ? "won" : "missed";
    // A month's manual quests close when it ends; judged ones wait for that month's check-in, then close.
    if (q.cycle && q.cycle < k && (!q.judge || q.cycle < pk)) q.result = q.done ? "won" : "missed";
  }

  const setup = setupQuests(p), ids = new Set(setup.map(t => t.id));
  // A habit was turned off: drop its unfinished setup quests (finished ones keep their XP).
  for (const q of Object.values(S.quests)) if (!q.cycle && !q.week && !q.done && !ids.has(q.id)) delete S.quests[q.id];
  setup.forEach(t => upsert(S, t));
  for (const q of Object.values(S.quests)) if (q.check && !q.done && CHECKS[q.check]?.(S)) { q.done = true; q.doneAt = Date.now(); }

  const fresh = !Object.values(S.quests).some(q => q.cycle === k);
  const month = cycleQuests(S, st), mids = new Set(month.map(t => t.id));
  for (const q of Object.values(S.quests)) if (q.cycle === k && !q.done && !q.migrated && !mids.has(q.id)) delete S.quests[q.id];
  month.forEach(t => upsert(S, t));
  if (fresh && Object.keys(S.months).length) events.push({ type: "newMonth", key: k });

  if (!Object.values(S.quests).some(q => q.week === wk)) {
    const lastIds = new Set(Object.values(S.quests).filter(q => q.week === weekKey(now, 1)).map(q => q.cid));
    weekChallenges(p, wk, lastIds).forEach(t => upsert(S, t));
  }
  return events;
}

/** The statement month waiting for a check-in, or null. */
export function dueCheckIn(S, now = new Date()) {
  const pk = cycleKey(prevCycle(cycleStart(now, S.profile.cutoff)));
  return pk in S.months ? null : pk;
}

/**
 * Record a month's totals and judge it. data: { card, online, delivery, dipped, newPL }.
 * The dragon: within the card limit wins. With no limit, beating last month's statement wins.
 * The very first check-in with nothing to compare is a scouting run.
 */
export function checkIn(S, k, data) {
  const p = S.profile;
  S.months[k] = { ...data, at: Date.now() };
  let win = null;
  const prevCard = S.months[prevKey(k)]?.card;
  if (p.card && data.card != null) win = p.limit ? data.card <= p.limit : prevCard != null ? data.card < prevCard : null;
  S.judged[k] = win;
  if (win) S.wins++;
  let cleared = 0, total = 0;
  for (const q of Object.values(S.quests)) {
    if (q.cycle !== k || !q.judge || q.result) continue;
    const v = q.judge.dip ? null : data[q.judge.key];
    const ok = q.judge.dip ? data.dipped === false : v != null && v <= q.judge.max;
    q.done = ok; q.result = ok ? "won" : "lost"; total++;
    if (ok) { cleared++; q.doneAt = Date.now(); }
  }
  return { key: k, win, card: data.card, limit: p.limit, prevCard, cleared, total };
}

/** Quests to show now. */
export function visibleQuests(S, now = new Date()) {
  const st = cycleStart(now, S.profile.cutoff), k = cycleKey(st), wk = weekKey(now);
  return Object.values(S.quests).filter(q => {
    if (q.week) return q.week === wk;
    if (q.cycle) return q.cycle === k || (!q.result && q.judge);
    return true;
  });
}

export { cycleLabel };
