// Save shape, levels, badges, XP and migration from v2. Pure: no DOM, no storage.
import { cycleKey, cycleStart } from "./dates.js";

export const VERSION = 4;

export const CATEGORIES = ["Online shopping", "Food delivery", "Food", "Groceries", "Transport", "Bills", "Fun", "Other"];

export const HABITS = {
  card: { label: "Credit card bill feels like free money", boss: "wraith" },
  online: { label: "Online shopping impulse buys", boss: "goblin" },
  paylater: { label: "Using PayLater / buy now pay later", boss: "slime" },
  instalments: { label: "Paying off instalments", boss: "slime" },
  delivery: { label: "Too much food delivery", boss: "imp" },
};

export function defaultProfile() {
  return {
    hero: "Hero",
    currency: "RM",
    payday: 25,
    cutoff: 24,
    income: 0,
    autosave: 0,
    card: false,
    limit: 0,
    caps: {}, // { online: n, delivery: n }
    goal: { name: "Emergency fund", target: 10000 },
    habits: [],
    commitments: [],
  };
}

export function blankState() {
  return {
    version: VERSION,
    profile: null, // null until onboarding is done
    sav: 0,
    savHist: [],
    streak: 0,
    week: "",
    log: [],
    wish: [],
    banished: 0,
    wins: 0,
    judged: {},
    months: {}, // statement month "2027-01" → { card, online, delivery, dipped, newPL, at }
    lastBackup: 0,
    first: 0,
    quests: {},
    seen: {}, // badge ids already celebrated
    settings: { sound: true },
    created: 0,
  };
}

export const LV = [
  [0, "Rookie"], [150, "Saver"], [400, "Cart Tamer"], [700, "Budget Knight"], [1000, "Vault Keeper"],
  [1300, "Money Boss"], [1800, "Gold Guardian"], [2400, "Treasure Lord"], [3200, "Legend"], [4200, "Mythic Saver"],
];

export const xp = S =>
  Object.values(S.quests).reduce((a, q) => a + (q.done ? q.xp : 0), 0) + S.banished * 20 + S.wins * 100;
export const level = S => LV.filter(l => xp(S) >= l[0]).length;

/** Gear the hero wears at each level. */
export const GEAR = [
  [2, "sword", "Wooden sword"], [3, "shield", "Coin shield"], [4, "helmet", "Iron helmet"],
  [5, "cape", "Red cape"], [6, "crown", "Gold crown"], [7, "armour", "Gold armour"],
];
export const gearFor = lv => GEAR.filter(g => lv >= g[0]).map(g => g[1]);

const setupIds = S => Object.values(S.quests).filter(q => q.stage === "Start");
/** Three cycles in a row where every quest of that cycle is done. */
function monthStreak(S) {
  const byCycle = {};
  Object.values(S.quests).forEach(q => {
    if (!q.cycle) return;
    (byCycle[q.cycle] ||= []).push(q);
  });
  const keys = Object.keys(byCycle).sort();
  let run = 0, best = 0, prev = null;
  for (const k of keys) {
    const [y, m] = k.split("-").map(Number), idx = y * 12 + m;
    const all = byCycle[k].every(q => q.done);
    run = all ? (prev !== null && idx === prev + 1 ? run + 1 : 1) : 0;
    prev = idx;
    best = Math.max(best, run);
  }
  return best;
}

export function badges(S) {
  const goal = S.profile?.goal?.target || 10000, cur = S.profile?.currency || "RM";
  const pct = p => S.sav >= goal * p;
  const amt = p => cur + Math.round(goal * p).toLocaleString("en");
  const setup = setupIds(S);
  return [
    ["setup", "🧰", "Setup complete", "Finish every Start quest", () => setup.length > 0 && setup.every(q => q.done)],
    ["streak3", "🔥", "3-month streak", "Clear every quest in 3 statement months in a row", () => monthStreak(S) >= 3],
    ["paylater", "🚫", "PayLater free", "3 months with no new PayLater", () => !!S.quests["l-paylater"]?.done],
    ["g30", "🥉", "First " + amt(0.3), "Savings reach 30% of your goal", () => pct(0.3)],
    ["g50", "🥈", amt(0.5) + " club", "Savings reach half your goal", () => pct(0.5)],
    ["g100", "🥇", S.profile?.goal?.name || "Goal reached", "Savings reach your goal", () => pct(1)],
    ["dragon", "🐉", "Dragon slayer", "Finish a statement month under your limit", () => S.wins >= 1],
    ["curse", "✨", "Curse breaker", "Banish 5 wishlist items", () => S.banished >= 5],
    ["camp", "⛺", "Camp regular", "4 Sunday camps in a row", () => S.streak >= 4],
  ].map(([id, icon, name, how, f]) => ({ id, icon, name, how, on: f() }));
}

const num = (v, d = 0) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : d);
const str = (v, d = "", max = 120) => (typeof v === "string" ? v.slice(0, max) : d);

/** Make any loaded or imported object safe to use. Throws on something that is not a save. */
export function normalize(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("That file is not a Gold Quest save.");
  if (!raw.version && "done" in raw) raw = migrateV2(raw);
  if (!raw.version) throw new Error("That file is not a Gold Quest save.");
  if (raw.version > VERSION) throw new Error("That save is from a newer version of Gold Quest. Update the app first.");
  const S = { ...blankState(), ...raw, version: VERSION };
  if (S.profile) {
    const p = { ...defaultProfile(), ...S.profile };
    p.hero = str(p.hero, "Hero", 24);
    p.currency = str(p.currency, "RM", 4);
    p.payday = Math.min(28, Math.max(1, Math.round(num(p.payday, 25)) || 1));
    p.cutoff = Math.min(27, Math.max(1, Math.round(num(p.cutoff, 24)) || 1));
    ["income", "autosave", "limit"].forEach(k => (p[k] = num(p[k])));
    // v3 keyed caps by spend type name; v4 by habit.
    const OLD = { "Online shopping": "online", "Food delivery": "delivery" };
    p.caps = Object.fromEntries(Object.entries(p.caps || {}).map(([k, v]) => [OLD[k] || k, num(v)]).filter(([k]) => k === "online" || k === "delivery"));
    if (typeof S.profile.card !== "boolean") p.card = p.habits?.includes?.("card") || num(p.limit) > 0;
    p.goal = { name: str(p.goal?.name, "Savings goal", 40), target: num(p.goal?.target, 10000) || 10000 };
    p.habits = (Array.isArray(p.habits) ? p.habits : []).filter(h => h in HABITS);
    p.commitments = (Array.isArray(p.commitments) ? p.commitments : [])
      .filter(c => c && typeof c === "object")
      .map(c => ({ id: str(c.id, uid(), 20), n: str(c.n, "Item", 60), a: num(c.a), end: str(c.end, "", 10) }));
    S.profile = p;
  }
  S.sav = num(S.sav);
  S.savHist = arr(S.savHist).filter(e => e && Number.isFinite(e.t)).map(e => ({ t: e.t, a: num(e.a) }));
  S.streak = num(S.streak);
  S.week = str(S.week, "", 12);
  S.log = arr(S.log).filter(e => e && Number.isFinite(e.t) && num(e.a) > 0)
    .map(e => ({ id: str(e.id, uid(), 20), a: num(e.a), c: CATEGORIES.includes(e.c) ? e.c : "Other", t: e.t, n: str(e.n, "", 60) }));
  S.wish = arr(S.wish).filter(w => w && typeof w.n === "string")
    .map(w => ({ id: str(w.id, uid(), 20), n: str(w.n, "Item", 80), p: num(w.p), u: num(w.u) }));
  S.banished = num(S.banished);
  S.wins = num(S.wins);
  S.first = num(S.first);
  S.created = num(S.created);
  S.judged = obj(S.judged);
  S.lastBackup = num(S.lastBackup);
  S.months = Object.fromEntries(Object.entries(obj(S.months)).filter(([k, v]) => /^\d{4}-\d{2}$/.test(k) && v && typeof v === "object").map(([k, v]) => {
    const m = { at: num(v.at) };
    for (const f of ["card", "online", "delivery"]) if (v[f] != null && Number.isFinite(Number(v[f]))) m[f] = num(v[f]);
    for (const f of ["dipped", "newPL"]) if (typeof v[f] === "boolean") m[f] = v[f];
    return [k, m];
  }));
  S.seen = obj(S.seen);
  S.settings = { sound: true, ...obj(S.settings) };
  S.quests = Object.fromEntries(Object.values(obj(S.quests)).filter(q => q && typeof q.id === "string" && typeof q.text === "string")
    .map(q => [q.id, { ...q, xp: num(q.xp), done: !!q.done }]));
  return S;
}
const arr = v => (Array.isArray(v) ? v : []);
const obj = v => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// ---- v2 → v3 ----
// v2 quest ids → v3 ids. Monthly v2 quests were fixed to the Jan–Mar 2027 statement months.
const V2_MAP = {
  s1: "s-autosave", s2: "s-paylater", s3: "s-cooloff", s4: "s-cap", l1: "l-paylater", l2: "l-instal",
};
const V2_TEXT = {
  s1: { text: "Set auto-transfer of RM1,500 on the 22nd", xp: 50, boss: "mimic", stage: "Start" },
  s2: { text: "Turn off PayLater and remove saved cards", xp: 50, boss: "slime", stage: "Start" },
  s3: { text: "No online orders from the 19th to the 22nd", xp: 50, boss: "goblin", stage: "Start" },
  s4: { text: "Add up 3 months of online shopping and set a cap", xp: 30, boss: "goblin", stage: "Start" },
  l1: { text: "No new PayLater or instalments for 3 months", xp: 200, boss: "slime", stage: "Long run" },
  l2: { text: "Move finished instalment money into auto-transfer", xp: 150, boss: "mimic", stage: "Long run" },
};
const V2_MONTH = { j: "2027-01", f: "2027-02", m: "2027-03" };
const V2_MONTH_KIND = { 1: "card", 2: "save", 3: "cap-online-shopping" };

export function migrateV2(v) {
  const p = {
    ...defaultProfile(),
    payday: 22, cutoff: 18, autosave: 1500,
    card: true, limit: num(v.limit, 3000), caps: { online: num(v.cap, 500) },
    goal: { name: "Emergency fund", target: 10000 },
    habits: ["card", "online", "paylater", "instalments"],
  };
  const quests = {};
  for (const [k, on] of Object.entries(v.done || {})) {
    if (!on) continue;
    if (V2_MAP[k]) quests[V2_MAP[k]] = { id: V2_MAP[k], ...V2_TEXT[k], done: true, migrated: true };
    else if (V2_MONTH[k[0]] && V2_MONTH_KIND[k[1]]) {
      const id = `m-${V2_MONTH[k[0]]}-${V2_MONTH_KIND[k[1]]}`, kind = V2_MONTH_KIND[k[1]];
      quests[id] = {
        id, xp: 100, done: true, cycle: V2_MONTH[k[0]], migrated: true, stage: "Monthly",
        boss: { card: "wraith", save: "mimic", "cap-online-shopping": "goblin" }[kind],
        text: { card: "Card statement lower than last month", save: "Savings untouched", "cap-online-shopping": "Online shopping within cap" }[kind],
      };
    }
  }
  // v2 judged keys are cycle start dates "2026-11-19"; v3 names a cycle by its closing month.
  const judged = {};
  for (const [k, val] of Object.entries(v.judged || {})) {
    const [y, m, d] = k.split("-").map(Number);
    if (y && m && d) judged[cycleKey(cycleStart(new Date(y, m - 1, d), 18))] = val;
  }
  return {
    version: VERSION,
    profile: p,
    sav: num(v.sav),
    streak: num(v.streak), week: str(v.week, "", 12),
    log: arr(v.log).map(e => ({ ...e })),
    wish: arr(v.wish).map(w => ({ ...w })),
    banished: num(v.banished), wins: num(v.wins), judged, first: num(v.first),
    quests,
    migratedFrom: 2,
  };
}
