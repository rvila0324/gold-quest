import test from "node:test";
import assert from "node:assert/strict";
import { cycleStart, cycleKey, cycleLastDay, nextPayday, weekKey } from "../js/dates.js";
import { blankState, normalize, xp, level, badges, defaultProfile } from "../js/state.js";
import { advance, visibleQuests, saveOptions, limitOptions, dueCheckIn, checkIn, tracked, prevKey } from "../js/quests.js";

const D = (y, m, d, hh = 12) => new Date(y, m - 1, d, hh);
const player = (over = {}) => {
  const S = blankState();
  S.profile = { ...defaultProfile(), payday: 22, cutoff: 18, card: true, limit: 3000, caps: { online: 500 }, habits: ["card", "online", "paylater", "instalments"], autosave: 1500, ...over };
  S.created = D(2026, 12, 1).getTime();
  return S;
};

test("statement month runs from the 19th to the 18th", () => {
  assert.deepEqual(cycleStart(D(2026, 12, 15), 18), D(2026, 11, 19, 0));
  assert.equal(cycleKey(D(2026, 12, 19, 0)), "2027-01");
  assert.deepEqual(cycleLastDay(D(2026, 12, 19, 0)), D(2027, 1, 18, 0));
  assert.equal(prevKey("2027-01"), "2026-12");
  assert.equal(prevKey("2027-03"), "2027-02");
});

test("payday and week keys", () => {
  assert.deepEqual(nextPayday(D(2026, 12, 15).getTime(), 22), D(2026, 12, 22, 0));
  assert.deepEqual(nextPayday(D(2026, 12, 22).getTime(), 22), D(2027, 1, 22, 0));
  assert.equal(weekKey(D(2026, 12, 15)), "2026-12-13");
});

test("first run: tutorial, scouting, setup, monthly and two weekly challenges", () => {
  const S = player({ autosave: 0, limit: 0 });
  advance(S, D(2026, 12, 15));
  const ids = Object.keys(S.quests);
  for (const id of ["t-camp", "t-check", "t-wish", "s-pay", "s-bills", "s-limit", "s-pick-save", "s-paylater", "s-cooloff", "s-cap", "l-paylater", "m-2026-12-save"]) assert.ok(ids.includes(id), id);
  assert.equal(S.quests["s-autosave"], undefined, "no savings amount is guessed");
  const weekly = Object.values(S.quests).filter(q => q.week === "2026-12-13");
  assert.equal(weekly.length, 2);
  assert.notEqual(weekly[0].cid, weekly[1].cid);
});

test("no daily log: nothing in the engine needs one", () => {
  const S = player();
  advance(S, D(2026, 12, 15));
  assert.equal(S.log.length, 0);
  assert.ok(dueCheckIn(S, D(2026, 12, 15)), "a new player can check in last month straight away");
});

test("check-in asks only for the habits the player picked", () => {
  assert.deepEqual(tracked(player().profile).map(t => t.key), ["card", "online"]);
  assert.deepEqual(tracked(player({ card: false, habits: ["delivery"] }).profile).map(t => t.key), ["delivery"]);
});

test("first check-in: within the limit wins the dragon and ticks the tutorial", () => {
  const S = player();
  advance(S, D(2026, 12, 15));
  const k = dueCheckIn(S, D(2026, 12, 15));
  assert.equal(k, "2026-11");
  const r = checkIn(S, k, { card: 2800, online: 420, dipped: false, newPL: false });
  assert.equal(r.win, true);
  assert.equal(S.wins, 1);
  advance(S, D(2026, 12, 15));
  assert.equal(S.quests["t-check"].done, true);
  assert.equal(dueCheckIn(S, D(2026, 12, 15)), null);
});

test("no limit: the first check-in is a scouting run, then beat last month", () => {
  const S = player({ limit: 0 });
  advance(S, D(2026, 12, 15));
  assert.equal(checkIn(S, "2026-11", { card: 3200, online: 600, dipped: false }).win, null);
  advance(S, D(2026, 12, 15));
  assert.match(S.quests["m-2026-12-card"].text, /RM3,200/);
  advance(S, D(2026, 12, 20));
  const r = checkIn(S, "2026-12", { card: 2900, online: 450, dipped: false });
  assert.equal(r.win, true);
  assert.equal(S.quests["m-2026-12-card"].result, "won");
  assert.equal(S.quests["m-2026-12-cap-online"].result, "won");
});

test("monthly quests wait for the check-in, then get judged", () => {
  const S = player();
  advance(S, D(2026, 12, 1));
  advance(S, D(2026, 12, 20));
  const vis = visibleQuests(S, D(2026, 12, 20)).map(q => q.id);
  assert.ok(vis.includes("m-2026-12-save"), "December's quests stay until December's check-in");
  const r = checkIn(S, "2026-12", { card: 3500, online: 700, dipped: true, newPL: false });
  assert.equal(r.win, false);
  assert.equal(S.quests["m-2026-12-save"].result, "lost");
  assert.equal(S.quests["m-2026-12-cap-online"].result, "lost");
  advance(S, D(2026, 12, 20));
  assert.ok(S.quests["m-2027-01-back-online"], "comeback for going over the cap");
  assert.ok(S.quests["m-2027-01-back-raid"], "comeback for losing to the dragon");
  assert.equal(S.quests["m-2027-01-ladder"], undefined, "no ladder after dipping into savings");
});

test("a skipped check-in closes that month's quests as missed", () => {
  const S = player();
  advance(S, D(2026, 12, 1));
  advance(S, D(2027, 1, 25));
  assert.equal(S.quests["m-2026-12-save"].result, "missed");
  assert.equal(dueCheckIn(S, D(2027, 1, 25)), "2027-01");
});

test("doing well offers a lower cap and a savings ladder", () => {
  const S = player({ income: 6000, commitments: [{ id: "a", n: "Bills", a: 4000 }] });
  advance(S, D(2026, 12, 15));
  checkIn(S, "2026-11", { card: 2000, online: 200, dipped: false, newPL: false });
  advance(S, D(2026, 12, 15));
  assert.equal(S.quests["m-2026-12-tight-online"].effect.cap.v, 250);
  assert.equal(S.quests["m-2026-12-ladder"].effect.autosave, 1600);
});

test("no cap yet: a 10% trim challenge from last month's total", () => {
  const S = player({ caps: {} });
  advance(S, D(2026, 12, 15));
  checkIn(S, "2026-11", { card: 2000, online: 640, dipped: false });
  advance(S, D(2026, 12, 15));
  assert.equal(S.quests["m-2026-12-trim-online"].judge.max, 580);
});

test("weekly challenges: tick during the week, missed when it ends, fresh ones next week", () => {
  const S = player();
  advance(S, D(2026, 12, 15));
  const [a, b] = Object.values(S.quests).filter(q => q.week === "2026-12-13");
  a.done = true;
  advance(S, D(2026, 12, 21));
  assert.equal(S.quests[a.id].result, "won");
  assert.equal(S.quests[b.id].result, "missed");
  const next = Object.values(S.quests).filter(q => q.week === "2026-12-20");
  assert.equal(next.length, 2);
  assert.ok(!next.some(q => q.cid === a.cid || q.cid === b.cid), "no repeats from last week");
});

test("PayLater long run clears after 3 check-ins with no new plans", () => {
  const S = player();
  S.months = { "2026-10": { newPL: false }, "2026-11": { newPL: false } };
  advance(S, D(2026, 12, 15));
  assert.equal(S.quests["l-paylater"].done, false);
  S.months["2026-12"] = { newPL: false };
  advance(S, D(2026, 12, 20));
  assert.equal(S.quests["l-paylater"].done, true);
});

test("save options are small percentages of pay, flagged when over what's left", () => {
  const p = { ...defaultProfile(), income: 6000, commitments: [{ id: "a", n: "Bills", a: 4000 }] };
  assert.deepEqual(saveOptions(p).map(x => x.v), [300, 600, 900, 1200]);
  p.commitments[0].a = 5500;
  assert.ok(saveOptions(p)[2].warn);
  assert.deepEqual(saveOptions(defaultProfile()).map(x => x.v), [100, 300, 500, 1000]);
});

test("limit suggestions come from the last check-in", () => {
  const S = player();
  assert.deepEqual(limitOptions(S, "online").map(o => o.v), [200, 300, 500, 800]);
  S.months["2026-11"] = { card: 3200, online: 640 };
  assert.deepEqual(limitOptions(S, "online").map(o => o.v), [640, 580, 510]);
  assert.equal(limitOptions(S, "card")[0].label, "Same as last month");
});

test("v2 save migrates", () => {
  const v2 = { done: { s1: true, j1: true, l2: true }, sav: 1174, streak: 1, week: "2026-12-13", wish: [{ id: "y", n: "Lamp", p: 89, u: 1797900000000 }], banished: 2, wins: 1, judged: { "2026-11-19": true }, limit: 3000, cap: 500 };
  const S = normalize(v2);
  assert.equal(S.version, 4);
  assert.equal(S.profile.card, true);
  assert.deepEqual(S.profile.caps, { online: 500 });
  assert.equal(S.judged["2026-12"], true);
  assert.equal(xp(S), 50 + 100 + 150 + 2 * 20 + 100);
  advance(S, D(2026, 12, 15));
  assert.equal(S.quests["s-autosave"].done, true);
});

test("v3 save migrates caps and card", () => {
  const S = normalize({ version: 3, profile: { habits: ["card", "online"], limit: 3000, caps: { "Online shopping": 500, "Food delivery": 200, Food: 900 } }, sav: 10 });
  assert.equal(S.profile.card, true);
  assert.deepEqual(S.profile.caps, { online: 500, delivery: 200 });
  assert.deepEqual(S.months, {});
});

test("import rejects junk, future versions, and cleans bad values", () => {
  assert.throws(() => normalize(null));
  assert.throws(() => normalize({ hello: 1 }));
  assert.throws(() => normalize({ version: 99 }));
  const S = normalize({ version: 4, profile: { payday: 40, habits: ["online", "hack"] }, sav: -5, months: { "2026-11": { card: "abc", online: 50, dipped: "yes" }, bad: {} } });
  assert.equal(S.profile.payday, 28);
  assert.deepEqual(S.profile.habits, ["online"]);
  assert.equal(S.sav, 0);
  assert.deepEqual(S.months, { "2026-11": { at: 0, online: 50 } });
});

test("savings badges follow the goal", () => {
  const S = player({ goal: { name: "Emergency fund", target: 10000 } });
  S.sav = 3000;
  const b = Object.fromEntries(badges(S).map(x => [x.id, x]));
  assert.equal(b.g30.on, true);
  assert.equal(b.g50.on, false);
  assert.equal(level(S), 1);
});
