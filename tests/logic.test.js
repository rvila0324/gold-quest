import test from "node:test";
import assert from "node:assert/strict";
import { cycleStart, cycleKey, cycleLastDay, nextPayday, weekKey } from "../js/dates.js";
import { blankState, normalize, xp, level, badges, defaultProfile } from "../js/state.js";
import { advance, visibleQuests, autoProgress } from "../js/quests.js";

const D = (y, m, d, hh = 12) => new Date(y, m - 1, d, hh);
const player = (over = {}) => {
  const S = blankState();
  S.profile = { ...defaultProfile(), payday: 22, cutoff: 18, limit: 3000, caps: { "Online shopping": 500 }, habits: ["card", "online", "paylater", "instalments"], autosave: 1500, ...over };
  return S;
};
const spend = (S, a, c, t) => { S.log.push({ id: String(Math.random()), a, c, t: t.getTime() }); if (!S.first) S.first = t.getTime(); };

test("statement month runs from the 19th to the 18th", () => {
  assert.deepEqual(cycleStart(D(2026, 12, 15), 18), D(2026, 11, 19, 0));
  assert.deepEqual(cycleStart(D(2026, 12, 19), 18), D(2026, 12, 19, 0));
  assert.equal(cycleKey(D(2026, 12, 19, 0)), "2027-01");
  assert.deepEqual(cycleLastDay(D(2026, 12, 19, 0)), D(2027, 1, 18, 0));
});

test("payday unseals on the next 22nd", () => {
  assert.deepEqual(nextPayday(D(2026, 12, 15).getTime(), 22), D(2026, 12, 22, 0));
  assert.deepEqual(nextPayday(D(2026, 12, 22).getTime(), 22), D(2027, 1, 22, 0));
});

test("week key starts on Sunday", () => {
  assert.equal(weekKey(D(2026, 12, 15)), "2026-12-13");
  assert.equal(weekKey(D(2026, 12, 15), 1), "2026-12-6");
});

test("first run makes setup and monthly quests from habits", () => {
  const S = player();
  advance(S, D(2026, 12, 15));
  const ids = Object.keys(S.quests);
  for (const id of ["s-autosave", "s-paylater", "s-cooloff", "s-cap", "s-card", "l-paylater", "l-instal", "m-2026-12-save", "m-2026-12-card", "m-2026-12-cap-online-shopping"]) assert.ok(ids.includes(id), id);
  assert.match(S.quests["s-autosave"].text, /RM1,500/);
  assert.match(S.quests["s-cooloff"].text, /19th to the 22nd/);
  assert.equal(S.quests["s-delivery"], undefined);
});

test("no habits means only savings quests", () => {
  const S = player({ habits: [], caps: {} });
  advance(S, D(2026, 12, 15));
  assert.deepEqual(Object.keys(S.quests).sort(), ["m-2026-12-save", "s-autosave"]);
});

test("a won month gives +100 XP and judges auto quests once", () => {
  const S = player();
  advance(S, D(2026, 12, 1));
  spend(S, 200, "Online shopping", D(2026, 12, 2));
  spend(S, 1000, "Food", D(2026, 12, 10));
  const ev = advance(S, D(2026, 12, 20));
  assert.equal(S.wins, 1);
  assert.equal(S.quests["m-2026-12-cap-online-shopping"].done, true);
  assert.equal(ev[0].win, true);
  assert.equal(xp(S), 200);
  advance(S, D(2026, 12, 21));
  assert.equal(S.wins, 1, "judged only once");
});

test("going over the cap fails the quest and adds a comeback quest", () => {
  const S = player();
  advance(S, D(2026, 12, 1));
  spend(S, 800, "Online shopping", D(2026, 12, 2));
  advance(S, D(2026, 12, 20));
  assert.equal(S.quests["m-2026-12-cap-online-shopping"].result, "lost");
  assert.ok(S.quests["m-2027-01-back-online-shopping"], "comeback quest");
});

test("spending well under the cap offers to lower it, and the biggest uncapped type gets a trim quest", () => {
  const S = player();
  advance(S, D(2026, 12, 1));
  spend(S, 100, "Online shopping", D(2026, 12, 2));
  spend(S, 900, "Food", D(2026, 12, 3));
  spend(S, 300, "Transport", D(2026, 12, 3));
  advance(S, D(2026, 12, 20));
  const tight = S.quests["m-2027-01-tight-online-shopping"];
  assert.ok(tight);
  assert.equal(tight.effect.cap.v, 250);
  const trim = S.quests["m-2027-01-trim-food"];
  assert.ok(trim);
  assert.equal(trim.auto.max, 810);
});

test("a month with nothing logged is skipped, not won", () => {
  const S = player();
  spend(S, 10, "Food", D(2026, 10, 25));
  advance(S, D(2027, 1, 5));
  assert.equal(S.judged["2026-11"], true);
  assert.equal(S.judged["2026-12"], null);
  assert.equal(S.wins, 1);
});

test("visible quests: this month plus last month's manual ones", () => {
  const S = player();
  advance(S, D(2026, 12, 1));
  advance(S, D(2026, 12, 20));
  const vis = visibleQuests(S, D(2026, 12, 20)).map(q => q.id);
  assert.ok(vis.includes("m-2026-12-card"), "last month's card quest can still be ticked");
  assert.ok(!vis.includes("m-2026-12-cap-online-shopping"), "last month's auto quest is gone");
  assert.ok(vis.includes("m-2027-01-save"));
});

test("live progress on an auto quest", () => {
  const S = player();
  advance(S, D(2026, 12, 1));
  spend(S, 120, "Online shopping", D(2026, 12, 2));
  const p = autoProgress(S, S.quests["m-2026-12-cap-online-shopping"], D(2026, 12, 3));
  assert.deepEqual(p, { used: 120, max: 500, ok: true });
});

test("turning a habit off drops its unfinished setup quests but keeps finished ones", () => {
  const S = player();
  advance(S, D(2026, 12, 15));
  S.quests["s-paylater"].done = true;
  S.profile.habits = ["card"];
  advance(S, D(2026, 12, 15));
  assert.ok(S.quests["s-paylater"], "done quest stays");
  assert.equal(S.quests["s-cooloff"], undefined);
});

test("v2 save migrates with progress, rules and XP", () => {
  const v2 = { done: { s1: true, s2: false, j1: true, l2: true }, sav: 1174, streak: 1, week: "2026-12-13", log: [{ id: "x", a: 25.5, c: "Online shopping", t: 1797300000000 }], wish: [{ id: "y", n: "Lamp", p: 89, u: 1797900000000 }], banished: 2, wins: 1, judged: { "2026-11-19": true }, limit: 3000, cap: 500, first: 1797300000000 };
  const S = normalize(v2);
  assert.equal(S.version, 3);
  assert.equal(S.profile.payday, 22);
  assert.equal(S.profile.cutoff, 18);
  assert.equal(S.profile.caps["Online shopping"], 500);
  assert.equal(S.sav, 1174);
  assert.equal(S.wish[0].c, "Online shopping");
  assert.equal(S.judged["2026-12"], true);
  assert.equal(xp(S), 50 + 100 + 150 + 2 * 20 + 100);
  advance(S, D(2026, 12, 15));
  assert.equal(S.quests["s-autosave"].done, true, "keeps done after generator runs");
  assert.match(S.quests["s-autosave"].text, /RM1,500/);
});

test("the user's real v2 save imports", () => {
  const S = normalize({ done: { s1: false }, sav: 1174, streak: 1, week: "2026-12-13" });
  advance(S, D(2026, 12, 15));
  assert.equal(S.sav, 1174);
  assert.equal(S.streak, 1);
  assert.equal(level(S), 1);
});

test("import rejects junk and future versions", () => {
  assert.throws(() => normalize(null));
  assert.throws(() => normalize([1, 2]));
  assert.throws(() => normalize({ hello: 1 }));
  assert.throws(() => normalize({ version: 99 }));
});

test("normalize cleans bad values", () => {
  const S = normalize({ version: 3, profile: { payday: 40, cutoff: -2, habits: ["online", "hack"], caps: { "Online shopping": "abc", Nope: 4 } }, sav: -5, log: [{ a: -1, t: 1 }, { a: 5, t: 2, c: "<img>" }] });
  assert.equal(S.profile.payday, 28);
  assert.equal(S.profile.cutoff, 24, "bad value falls back to the default");
  assert.deepEqual(S.profile.habits, ["online"]);
  assert.deepEqual(S.profile.caps, { "Online shopping": 0 });
  assert.equal(S.sav, 0);
  assert.equal(S.log.length, 1);
  assert.equal(S.log[0].c, "Other");
});

test("savings badges follow the goal", () => {
  const S = player({ goal: { name: "Emergency fund", target: 10000 } });
  S.sav = 3000;
  const b = Object.fromEntries(badges(S).map(x => [x.id, x]));
  assert.equal(b.g30.on, true);
  assert.equal(b.g30.name, "First RM3,000");
  assert.equal(b.g50.on, false);
});
