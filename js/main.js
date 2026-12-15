import * as store from "./store.js";
import { blankState, normalize, defaultProfile, xp, level, LV, GEAR, gearFor, badges, CATEGORIES, HABITS, uid } from "./state.js";
import { advance, visibleQuests, autoProgress, spent, money, BOSSES, saveOptions, limitOptions, leftover, loggedDays } from "./quests.js";
import { cycleStart, cycleLastDay, cycleKey, cycleLabel, fmt, day, ord, weekKey, nextPayday, DAY_MS } from "./dates.js";
import { sprite, draw } from "./art.js";
import { play, setSound } from "./sound.js";

let S = blankState(), ready = false;
const $ = id => document.getElementById(id);
const m = n => money(S.profile?.currency || "RM", n);

/** Small DOM helper. Text always goes in as text, never as HTML. */
function h(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k === "text") e.textContent = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k in e && typeof v !== "string") e[k] = v;
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids.flat()) if (k != null && k !== false) e.append(k instanceof Node ? k : String(k));
  return e;
}
const bar = (pct, cls = "") => h("div", { class: "bar " + cls }, h("i", { style: `width:${Math.max(0, Math.min(100, pct))}%` }));
const note = t => ($("note").textContent = t);

// ---------- changes, feedback ----------
function change(fn, el, text, sound) {
  const lv = level(S), before = new Set(badges(S).filter(b => b.on).map(b => b.id));
  fn();
  const events = advance(S);
  render();
  save();
  if (sound) play(sound);
  if (el && text) burst(el, text);
  const fresh = badges(S).filter(b => b.on && !before.has(b.id) && !S.seen[b.id]);
  fresh.forEach(b => (S.seen[b.id] = Date.now()));
  if (fresh.length) save();
  document.querySelectorAll(".badge").forEach(e => e.classList.toggle("new", fresh.some(b => b.id === e.dataset.id)));
  const nl = level(S);
  if (nl > lv) {
    const g = GEAR.find(x => x[0] === nl);
    popup("Level up!", `You are now Lv ${nl}, ${LV[nl - 1][1]}.` + (g ? ` New gear: ${g[2]}!` : ""), "level");
  } else if (fresh.length) popup("Achievement unlocked", fresh.map(b => b.icon + " " + b.name).join(", "), "badge");
  announce(events);
}

function save() {
  store.save(S).then(where => note(where === "idb" ? "Saved on this device" : "Saved on this device (basic storage)"))
    .catch(() => note("Couldn't save. Export your progress to keep it safe."));
}

function burst(el, text) {
  const r = el.getBoundingClientRect();
  for (let i = 0; i < 12; i++) {
    const s = h("span", { class: "fx", text: i ? ["✦", "●", "★"][i % 3] : text });
    s.style.left = r.left + r.width / 2 + "px";
    s.style.top = r.top + "px";
    s.style.setProperty("--x", (i ? Math.cos(i) * 120 : 0) + "px");
    s.style.setProperty("--y", (i ? Math.sin(i) * 90 - 30 : -80) + "px");
    document.body.appendChild(s);
    setTimeout(() => s.remove(), 1000);
  }
}
function shake(box) {
  if (!box) return;
  box.classList.remove("hit"); void box.offsetWidth; box.classList.add("hit");
  setTimeout(() => box.classList.remove("hit"), 600);
}

const queue = [];
let lastFocus = null;
function popup(t, b, sound) {
  queue.push([t, b, sound]);
  if (queue.length === 1) showPop();
}
function showPop() {
  const [t, b, sound] = queue[0];
  $("ptitle").textContent = t; $("pbody").textContent = b;
  lastFocus = document.activeElement;
  $("pop").hidden = false; $("pok").focus();
  if (sound) play(sound);
}
$("pok").onclick = () => {
  queue.shift();
  if (queue.length) return showPop();
  $("pop").hidden = true; lastFocus?.focus?.();
};
document.addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  if (!$("pop").hidden) $("pok").click();
  else if (!$("pick").hidden) $("pick").hidden = true;
});

function announce(events) {
  for (const e of events) {
    if (e.type === "judged" && e.win === true) popup("Dragon slain! 🐉", `You stayed within your limit for the ${cycleLabel(e.key)} statement: ${m(e.total)} of ${m(S.profile.limit)}. +100 XP.` + autoLine(e), "win");
    else if (e.type === "judged" && e.win === false) popup("The dragon won this time", `The ${cycleLabel(e.key)} statement month went over your limit (${m(e.total)}). A new raid has started. Comeback quests are waiting.` + autoLine(e), "lose");
    else if (e.type === "judged" && e.autos) popup("Month judged", `${cycleLabel(e.key)}: ` + autoLine(e).trim(), "coin");
  }
  if (events.some(e => e.type === "newMonth")) note("New statement month: fresh quests are up.");
}
const autoLine = e => (e.autos ? ` ${e.cleared} of ${e.autos} automatic quests cleared.` : "");

// ---------- render ----------
function render() {
  if (!S.profile) return;
  renderHero();
  renderToday();
  renderQuests();
  renderRaid();
  renderChest();
  renderMe();
  $("mute").textContent = S.settings.sound ? "🔊" : "🔇";
  $("mute").setAttribute("aria-label", S.settings.sound ? "Sound on" : "Sound off");
  $("mute").setAttribute("aria-pressed", String(!S.settings.sound));
}

function renderHero() {
  const x = xp(S), l = level(S), cur = LV[l - 1], nx = LV[l], gear = gearFor(l);
  const live = S.week === weekKey(new Date()) || S.week === weekKey(new Date(), 1);
  const next = GEAR.find(g => g[0] > l);
  $("hero").replaceChildren(
    sprite("hero", gear),
    h("div", {},
      h("div", { class: "lv", text: `Lv ${l} ${cur[1]}` }),
      h("div", { class: "small", text: S.profile.hero }),
      bar(nx ? ((x - cur[0]) / (nx[0] - cur[0])) * 100 : 100),
      h("div", { class: "small", text: nx ? `${x} XP, ${nx[0] - x} to next level` : `${x} XP, top level` }),
      h("div", { class: "small", text: live && S.streak ? `🔥 ${S.streak}-week camp streak` : "No camp streak yet" }),
      h("div", { class: "gear" }, GEAR.filter(g => gear.includes(g[1])).map(g => h("span", { class: "on", text: g[2] })),
        next ? h("span", { text: `Next gear at Lv ${next[0]}` }) : null),
    ),
  );
}

function renderQuests() {
  const now = new Date(), p = S.profile, st = cycleStart(now, p.cutoff), k = cycleKey(st), last = cycleLastDay(st);
  const qs = visibleQuests(S, now);
  const order = ["dummy", "mimic", "goblin", "imp", "slime", "wraith", "moth"];
  const groups = order.map(b => [b, qs.filter(q => q.boss === b)]).filter(([, l]) => l.length);
  const nextStart = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1);
  const wrap = [h("div", { class: "box" },
    h("h2", { text: "Quest board" }),
    h("p", { class: "small", text: `Statement month ${fmt(st)} to ${fmt(last)} (${cycleLabel(k)}). Tick a quest to attack its monster. Quests with a dashed box tick themselves: from your battle log on the ${ord(p.cutoff)}, or as soon as you do the thing. New quests arrive on ${fmt(nextStart)}, shaped by how this month goes.` }))];
  for (const [b, list] of groups) {
    const boss = BOSSES[b], left = list.filter(q => !q.done).length;
    const box = h("div", { class: "boss" + (left ? "" : " dead") }, sprite(boss.art), h("div", {},
      h("h3", { text: boss.n }), h("div", { class: "small", text: boss.d }), bar((left / list.length) * 100, "hp"),
      h("div", { class: "small", text: left ? `HP ${left}/${list.length}` : "Defeated!" })));
    const sec = h("section", { class: "box", "aria-label": boss.n }, box);
    const sorted = list.sort((a, c) => (a.cycle || "") < (c.cycle || "") ? -1 : 1);
    for (const q of sorted) sec.append(questButton(q, box, k));
    wrap.push(sec);
  }
  $("tab-quests").replaceChildren(...wrap);
}

function questButton(q, box, k = cycleKey(cycleStart(new Date(), S.profile.cutoff))) {
  const prog = autoProgress(S, q);
  const lastMonth = q.cycle && q.cycle !== k, self = !!(q.auto || q.check);
  const sub = [];
  if (lastMonth) sub.push(`Last month (${cycleLabel(q.cycle)}): tick once the statement is in`);
  if (prog) sub.push(`${m(prog.used)} of ${m(prog.max)} so far${prog.ok ? "" : " – over!"}`);
  if (q.check === "log7" && !q.done) sub.push(`${loggedDays(S)} of 7 days`);
  if (q.result === "lost") sub.push("Missed. A comeback quest is waiting.");
  const kids = [
    h("b", { "aria-hidden": "true", text: q.done ? "✓" : q.result === "lost" ? "✗" : "" }),
    h("span", {}, h("i", { class: "tag " + q.stage, text: q.auto ? "Auto" : q.stage }), q.text, sub.length ? h("small", { text: sub.join(" · ") }) : null),
    h("em", { text: `+${q.xp} XP` }),
  ];
  const cls = "q" + (self ? " auto" : "") + (q.result === "lost" ? " lost" : "");
  if (!self) {
    const btn = h("button", { class: cls, type: "button", "aria-pressed": String(!!q.done), disabled: !ready }, ...kids);
    btn.onclick = () => toggle(q, btn, box);
    return btn;
  }
  const row = h("div", { class: cls, "data-done": String(!!q.done) }, ...kids);
  if (!q.done && q.pick) row.append(h("button", { class: "mini yes", type: "button", disabled: !ready, text: "Choose", "aria-label": "Choose: " + q.text, onclick: () => openPick(q.pick) }));
  else if (!q.done && q.go) row.append(h("button", { class: "mini yes", type: "button", text: "Go", "aria-label": "Go: " + q.text, onclick: () => go(q.go) }));
  return row;
}

function toggle(q, btn, box) {
  const on = !q.done;
  change(() => {
    const live = S.quests[q.id];
    live.done = on; live.doneAt = on ? Date.now() : 0;
    if (live.effect?.autosave) {
      if (on) { live.effect.was = S.profile.autosave; S.profile.autosave = live.effect.autosave; }
      else if (live.effect.was != null) S.profile.autosave = live.effect.was;
    }
    if (live.effect?.cap) {
      const { cat, v } = live.effect.cap;
      if (on) { live.effect.was = S.profile.caps[cat]; S.profile.caps[cat] = v; }
      else if (live.effect.was != null) S.profile.caps[cat] = live.effect.was;
    }
  }, on ? btn : null, `+${q.xp} XP`, on ? "hit" : "undo");
  if (on) shake(box);
}

function renderRaid() {
  const now = new Date(), p = S.profile, st = cycleStart(now, p.cutoff), last = cycleLastDay(st), sp = spent(S, st);
  const left = Math.max(0, Math.round((last - day(now)) / DAY_MS));
  const els = [];

  const dragon = h("div", { class: "boss", id: "dragonbox" }, sprite("dragon"), h("div", {},
    h("h3", { text: `Dragon of the ${ord(p.cutoff)}` }),
    h("div", { class: "small", text: `Raid ${fmt(st)} to ${fmt(last)}, ${left} day${left === 1 ? "" : "s"} left` }),
    p.limit ? bar(((p.limit - sp) / p.limit) * 100, "hp") : null,
    h("div", { class: "small", text: !p.limit ? `Spent ${m(sp)} so far. Set a monthly limit below to fight the dragon.` : sp <= p.limit ? `Your HP ${m(p.limit - sp)} of ${m(p.limit)}` : `Knocked out! ${m(sp - p.limit)} over your limit` })));
  const caps = Object.entries(p.caps).filter(([, v]) => v).map(([cat, cap]) => {
    const used = spent(S, st, cat);
    return h("div", {}, h("div", { class: "small", text: `${cat} shield` }), bar(((cap - used) / cap) * 100, used > cap ? "over" : ""),
      h("div", { class: "small", text: used <= cap ? `${m(cap - used)} of ${m(cap)} shield left` : `Shield broken, ${m(used - cap)} over your cap` }));
  });
  const limits = h("details", {}, h("summary", { class: "small", text: "Set your limits" }),
    h("div", { class: "field" },
      numField("Monthly spend limit", p.limit, v => change(() => (S.profile.limit = v)), "full"),
      ...CATEGORIES.slice(0, 7).map(cat => numField(`${cat} cap`, p.caps[cat] || "", v => change(() => { if (v) S.profile.caps[cat] = v; else delete S.profile.caps[cat]; })))),
    h("p", { class: "small", text: "A cap turns into a monthly quest that is judged automatically. Leave blank for no cap." }));
  els.push(h("section", { class: "box" }, h("h2", { text: "Monthly raid" }), dragon, ...caps, limits));

  // Battle log
  const form = spendForm("");
  const quick = [], seenQ = new Set();
  [...S.log].sort((a, b) => b.t - a.t).forEach(e => {
    const key = e.c + "|" + e.a;
    if (quick.length < 4 && !seenQ.has(key)) { seenQ.add(key); quick.push(e); }
  });
  const log = h("ul", { class: "list", id: "log" });
  const cur = S.log.filter(e => e.t >= st.getTime()).sort((a, b) => b.t - a.t);
  if (!cur.length) log.append(h("li", {}, h("span", { text: "No spends logged this raid yet." })));
  cur.slice(0, 20).forEach(e => log.append(h("li", {},
    h("span", { text: `${fmt(new Date(e.t))} · ${e.c}${e.n ? " · " + e.n : ""} · ${m(e.a)}` }),
    h("button", { class: "mini", type: "button", "aria-label": `Remove ${e.c} ${m(e.a)}`, disabled: !ready, text: "Undo",
      onclick: () => change(() => { S.log = S.log.filter(x => x.id !== e.id); }, null, null, "undo") }))));
  els.push(h("section", { class: "box" }, h("h2", { text: "Battle log" }),
    h("p", { class: "small", text: `Log each spend as you pay. Every ${p.currency} is a hit from the dragon.${p.limit ? " Survive to the " + ord(p.cutoff) + " to win +100 XP." : ""}` }),
    quick.length ? h("div", { class: "row", "aria-label": "Quick add" }, quick.map(e =>
      h("button", { class: "chip", type: "button", disabled: !ready, text: `+ ${e.c} ${m(e.a)}`, onclick: ev => logSpend(e.a, e.c, e.n || "", ev.currentTarget) }))) : null,
    form, log));
  $("tab-raid").replaceChildren(...els);
}

function spendForm(px) {
  const amt = h("input", { id: px + "amt", type: "number", inputmode: "decimal", min: "0", step: "0.01", required: true, class: "big" });
  const cat = h("select", { id: px + "cat" }, CATEGORIES.map(c => h("option", { text: c })));
  const memo = h("input", { id: px + "memo", maxlength: "60", placeholder: "Optional" });
  const addBtn = h("button", { class: "btn full", id: px + "addspend", disabled: !ready, text: "Log spend" });
  const form = h("form", { class: "field", id: px + "spendform" },
    h("label", {}, `Amount (${S.profile.currency})`, amt), h("label", {}, "Type", cat), h("label", { class: "full" }, "Note", memo), addBtn);
  form.onsubmit = e => {
    e.preventDefault();
    logSpend(Math.round(parseFloat(amt.value) * 100) / 100, cat.value, memo.value.trim(), addBtn, px);
  };
  return form;
}

function logSpend(a, c, n, el, px = "") {
  if (!ready || !(a > 0)) return;
  change(() => { S.log.push({ id: uid(), a, c, n, t: Date.now() }); if (!S.first) S.first = Date.now(); }, el, "-" + m(a), "hit");
  shake($("dragonbox"));
  $(px + "amt")?.focus();
}

function numField(label, value, onset, cls) {
  const i = h("input", { type: "number", inputmode: "decimal", min: "0", step: "any", value: value ?? "", disabled: !ready });
  i.onchange = () => { const v = i.value === "" ? 0 : parseFloat(i.value); if (v >= 0) onset(v); };
  return h("label", { class: cls }, label + ` (${S.profile.currency})`, i);
}

function renderChest() {
  const p = S.profile, g = p.goal;
  const sav = h("input", { id: "sav", type: "number", inputmode: "decimal", min: "0", step: "any", value: S.sav, disabled: !ready, class: "big" });
  sav.onchange = () => { const v = parseFloat(sav.value); if (v >= 0) change(() => { S.sav = v; S.savHist.push({ t: Date.now(), a: v }); S.savHist = S.savHist.slice(-200); }, sav, "Gold!", "coin"); };
  const thisWeek = S.week === weekKey(new Date());
  const camp = h("button", { class: "btn", id: "camp", type: "button", disabled: !ready || thisWeek, text: thisWeek ? "Camp done this week ✓" : "Sunday camp check-in" });
  camp.onclick = () => change(() => { S.streak = S.week === weekKey(new Date(), 1) ? S.streak + 1 : 1; S.week = weekKey(new Date()); }, camp, "🔥", "coin");
  const chest = h("section", { class: "box" }, h("h2", { text: "Treasure chest" }),
    h("label", { class: "small", for: "sav", text: `Savings now (${p.currency}). Type the real balance.` }), sav,
    bar((S.sav / g.target) * 100, "gold"),
    h("div", { class: "small", text: S.sav >= g.target ? `${g.name} reached!` : `${m(g.target - S.sav)} to go for ${g.name} (${m(g.target)})` }),
    h("div", { class: "row" }, camp),
    h("p", { class: "small", text: "Sunday camp: once a week, check your balance, update it here and look at the week's spends." }));

  const wname = h("input", { id: "wname", maxlength: "80", required: true });
  const wprice = h("input", { id: "wprice", type: "number", inputmode: "decimal", min: "0", step: "0.01" });
  const wcat = h("select", { id: "wcat" }, CATEGORIES.map(c => h("option", { text: c })));
  const add = h("button", { class: "btn full", id: "addwish", disabled: !ready, text: "Seal it" });
  const form = h("form", { class: "field", id: "wishform" },
    h("label", { class: "full" }, "Item", wname), h("label", {}, `Price (${p.currency})`, wprice), h("label", {}, "Type", wcat), add);
  form.onsubmit = e => {
    e.preventDefault();
    const n = wname.value.trim(); if (!n) return;
    const price = Math.max(0, parseFloat(wprice.value) || 0), c = wcat.value;
    change(() => S.wish.push({ id: uid(), n, p: price, c, u: nextPayday(Date.now(), p.payday).getTime() }), add, "🔒 Sealed", "seal");
  };
  const list = h("ul", { class: "list", id: "wish" });
  if (!S.wish.length) list.append(h("li", {}, h("span", { text: "Nothing sealed. Add the next thing you want to buy." })));
  S.wish.forEach(it => {
    const open = Date.now() >= it.u, price = it.p ? " · " + m(it.p) : "";
    const banish = h("button", { class: "mini yes", type: "button", disabled: !ready, text: "Banish", "aria-label": "Banish " + it.n });
    banish.onclick = () => change(() => { S.wish = S.wish.filter(x => x.id !== it.id); S.banished++; }, banish, "+20 XP", "coin");
    const buy = h("button", { class: "mini", type: "button", disabled: !ready, text: "Buy", "aria-label": `Buy ${it.n} and log it` });
    buy.onclick = () => change(() => {
      S.wish = S.wish.filter(x => x.id !== it.id);
      if (it.p) { S.log.push({ id: uid(), a: it.p, c: it.c, n: it.n, t: Date.now() }); if (!S.first) S.first = Date.now(); }
    }, buy, "Bought", "hit");
    list.append(h("li", {}, h("span", { text: open ? `📜 ${it.n}${price} · unsealed` : `🔒 ${it.n}${price} · until ${fmt(new Date(it.u))}` }), open ? buy : null, banish));
  });
  const wish = h("section", { class: "box" }, h("h2", { text: "Cursed wishlist" }),
    h("p", { class: "small", text: `Seal a want until the next payday (the ${ord(p.payday)}). Then buy it, or banish it any time for +20 XP.` }), form, list);
  $("tab-chest").replaceChildren(chest, wish);
}

function renderMe() {
  const p = S.profile;
  const bs = badges(S);
  const ach = h("section", { class: "box" }, h("h2", { text: "Achievements" }),
    h("div", { class: "badges", id: "badges" }, bs.map(b => h("div", { class: "badge" + (b.on ? " on" : ""), "data-id": b.id },
      h("i", { "aria-hidden": "true", text: b.icon }), b.name, h("small", { text: b.how })))));

  const form = profileForm(p);
  form.onsubmit = e => {
    e.preventDefault();
    const np = readProfile(form, p);
    change(() => { S.profile = np; }, form.querySelector(".btn"), "Saved", "coin");
  };
  const prof = h("section", { class: "box" }, h("h2", { text: "Hero profile" }),
    h("p", { class: "small", text: "Quests are made from these answers and your battle log. Change them any time." }), form);

  const data = h("section", { class: "box" }, h("h2", { text: "Your data" }),
    h("div", { class: "privacy", text: "Everything stays on this device. Gold Quest has no server and no account, and sends nothing anywhere. To move to another phone or laptop, export here and import there." }),
    h("div", { class: "row" },
      h("button", { class: "btn", type: "button", text: "Export progress", onclick: exportSave }),
      importButton("Import progress", "btn alt")),
    h("p", { class: "small", text: "Exports are plain JSON files. Import accepts Gold Quest v2 and v3 saves." }),
    h("details", {}, h("summary", { class: "small", text: "Start over" }),
      h("p", { class: "small", text: "This wipes all progress on this device. Export first if you might want it back." }),
      h("button", { class: "btn danger", type: "button", text: "Wipe and start over", onclick: wipe })));
  $("tab-me").replaceChildren(ach, prof, data);
}

// ---------- profile form (Me tab) ----------
function profileForm(p) {
  const f = h("form", { class: "steps" });
  const inp = (name, label, attrs = {}, cls) => h("label", { class: cls }, label, h("input", { name, ...attrs }));
  const n = (name, label, v, cls, extra = {}) => inp(name, label, { type: "number", inputmode: "decimal", min: "0", step: "any", value: v ?? "", ...extra }, cls);
  f.append(
    h("fieldset", {}, h("legend", { text: "Pay and savings" }), h("div", { class: "field" },
      n("income", `Take-home pay per month (${p.currency})`, p.income || "", ""),
      n("autosave", `Saved each payday (${p.currency})`, p.autosave || "", ""),
      h("p", { class: "small full", "data-hint": "" }))),
    commitmentsBox(p),
    h("fieldset", {}, h("legend", { text: "Your month" }), h("div", { class: "field" },
      n("payday", "Payday (day of month)", p.payday, "", { min: "1", max: "28", step: "1", required: true }),
      n("cutoff", "Card statement closes on (day)", p.cutoff, "", { min: "1", max: "27", step: "1", required: true }),
      h("p", { class: "small full", text: "No credit card? Use the day before payday. Your quest month resets the day after this." }))),
    h("fieldset", {}, h("legend", { text: "Your goal" }), h("div", { class: "field" },
      inp("goalName", "Saving for", { value: p.goal.name, maxlength: "40" }),
      n("goalTarget", `Target (${p.currency})`, p.goal.target, "", { required: true, min: "1" }))),
    h("fieldset", {}, h("legend", { text: "What trips you up?" }),
      Object.entries(HABITS).map(([k, v]) => h("label", { class: "check" }, h("input", { type: "checkbox", name: "habit", value: k, checked: p.habits.includes(k) }), v.label))),
    h("fieldset", {}, h("legend", { text: "Limits" }), h("div", { class: "field" },
      n("limit", `Monthly spend limit (${p.currency})`, p.limit || "", ""),
      n("capOnline", `Online shopping cap (${p.currency})`, p.caps["Online shopping"] || "", ""),
      n("capDelivery", `Food delivery cap (${p.currency})`, p.caps["Food delivery"] || "", ""))),
    h("fieldset", {}, h("legend", { text: "Your hero" }), h("div", { class: "field" },
      inp("hero", "Hero name", { value: p.hero, maxlength: "24" }),
      inp("currency", "Currency sign", { value: p.currency, maxlength: "4" }))),
    h("button", { class: "btn", type: "submit", text: "Save profile" }),
  );
  const hint = f.querySelector("[data-hint]");
  const upd = () => {
    const t = readProfile(f, p), left = leftover(t), parts = [];
    if (t.income && t.autosave) parts.push(`That's ${Math.round((t.autosave / t.income) * 100)}% of your pay.`);
    if (left != null) parts.push(`After bills you have ${money(t.currency, left)} left each month.`);
    if (left != null && t.autosave > left) parts.push("Your savings are more than what's left: check the numbers.");
    hint.textContent = parts.join(" ") || "Start small. Ladder quests will help you raise it month by month.";
  };
  f.addEventListener("input", upd); upd();
  return f;
}

function commitmentsBox(p) {
  const list = h("ul", { class: "list", "data-commit": "" });
  const row = c => h("li", { "data-id": c.id },
    h("input", { name: "cn", value: c.n, maxlength: "60", "aria-label": "Bill name", placeholder: "e.g. Rent" }),
    h("input", { name: "ca", type: "number", inputmode: "decimal", min: "0", step: "any", value: c.a || "", "aria-label": "Amount per month", style: "max-width:110px" }),
    h("button", { class: "mini", type: "button", text: "✕", "aria-label": "Remove " + c.n, onclick: e => { const f = e.currentTarget.form; e.currentTarget.closest("li").remove(); f?.dispatchEvent(new Event("input")); } }));
  p.commitments.forEach(c => list.append(row(c)));
  const total = h("p", { class: "small", "data-total": "" });
  return h("fieldset", { id: "f-bills" }, h("legend", { text: "Fixed monthly bills" }),
    h("p", { class: "small", text: "Rent, loans, instalments, insurance, subscriptions: what leaves every month no matter what." }),
    list,
    h("div", { class: "row" }, h("button", { class: "mini yes", type: "button", id: "addbill", text: "+ Add bill", onclick: () => { list.append(row({ id: uid(), n: "", a: 0 })); list.lastChild.querySelector("input").focus(); } })),
    total);
}

function readProfile(f, old) {
  const v = name => f.elements[name]?.value ?? "";
  const num = (name, d = 0) => { const x = parseFloat(v(name)); return Number.isFinite(x) && x >= 0 ? x : d; };
  const caps = { ...old.caps };
  const setCap = (cat, val) => { if (val) caps[cat] = val; else delete caps[cat]; };
  setCap("Online shopping", num("capOnline")); setCap("Food delivery", num("capDelivery"));
  const commitments = [...f.querySelectorAll("[data-commit] li")].map(li => ({
    id: li.dataset.id, n: li.querySelector("[name=cn]").value.trim() || "Bill", a: parseFloat(li.querySelector("[name=ca]").value) || 0,
  })).filter(c => c.a > 0);
  const p = {
    ...old,
    hero: v("hero").trim() || "Hero", currency: v("currency").trim() || "RM",
    payday: Math.min(28, Math.max(1, Math.round(num("payday", old.payday)) || 1)),
    cutoff: Math.min(27, Math.max(1, Math.round(num("cutoff", old.cutoff)) || 1)),
    income: num("income"), autosave: num("autosave"), limit: num("limit"), caps,
    goal: { name: v("goalName").trim() || "Savings goal", target: num("goalTarget", 10000) || 10000 },
    habits: [...f.querySelectorAll("[name=habit]:checked")].map(i => i.value),
    commitments,
  };
  const t = f.querySelector("[data-total]");
  if (t) {
    const sum = commitments.reduce((a, c) => a + c.a, 0);
    t.textContent = sum ? `Bills ${money(p.currency, sum)} a month` + (p.income ? `, leaving ${money(p.currency, p.income - sum)}.` : ".") : "";
  }
  return p;
}

// ---------- onboarding: three short steps ----------
const GOALS = [
  ["🛟", "Emergency fund", 10000], ["🏠", "New home", 30000], ["💍", "Wedding", 30000],
  ["✈️", "Travel", 8000], ["⛓️", "Debt-free", 10000], ["✨", "Something else", 5000],
];
const HABIT_ART = { card: "ghost", online: "goblin", paylater: "slime", instalments: "slime", delivery: "imp" };

function showOnboarding() {
  const ob = $("onboard"), d = { goal: GOALS[0], name: GOALS[0][1], target: GOALS[0][2], sav: 0, payday: 25, card: false, cutoff: 24, currency: "RM", habits: new Set(), hero: "" };
  let step = 0;
  const numIn = (id, label, val, extra = {}) => h("label", {}, label, h("input", { id, type: "number", inputmode: "decimal", min: "0", step: "any", value: val, ...extra }));

  const steps = [
    () => {
      const cards = h("div", { class: "cards", role: "radiogroup", "aria-label": "Saving for" }, GOALS.map(g =>
        h("button", { type: "button", class: "card", role: "radio", "aria-checked": String(d.goal === g), onclick: () => { d.goal = g; d.name = g[0] === "✨" ? "" : g[1]; d.target = g[2]; draw(); } },
          h("span", { class: "big-emoji", "aria-hidden": "true", text: g[0] }), g[1])));
      return [h("h2", { id: "ob-title", text: "What are you saving for?" }),
        h("p", { class: "lead", text: "Gold Quest turns saving into a pixel RPG. Three quick questions and your adventure starts." }),
        cards,
        h("div", { class: "field" },
          h("label", { class: "full" }, "Name your goal", h("input", { id: "ob-name", value: d.name, maxlength: "40", placeholder: "e.g. Japan trip", oninput: e => (d.name = e.target.value) })),
          numIn("ob-target", `Target (${d.currency})`, d.target, { oninput: e => (d.target = parseFloat(e.target.value) || 0) }),
          numIn("ob-sav", `Saved so far (${d.currency})`, d.sav || "", { oninput: e => (d.sav = parseFloat(e.target.value) || 0) }))];
    },
    () => [h("h2", { id: "ob-title", text: "When do you get paid?" }),
      h("p", { class: "lead", text: "Your quest month runs between paydays, so quests land when money does." }),
      h("div", { class: "field" },
        numIn("ob-payday", "Payday (day of month)", d.payday, { min: "1", max: "28", step: "1", oninput: e => (d.payday = parseInt(e.target.value) || 1) }),
        h("label", {}, "Currency sign", h("input", { id: "ob-cur", value: d.currency, maxlength: "4", oninput: e => (d.currency = e.target.value.trim() || "RM") }))),
      h("label", { class: "check" }, h("input", { type: "checkbox", id: "ob-card", checked: d.card, onchange: e => { d.card = e.target.checked; draw(); } }), "I use a credit card"),
      d.card ? h("div", { class: "field" }, numIn("ob-cutoff", "Statement closes on (day)", d.cutoff, { min: "1", max: "27", step: "1", oninput: e => (d.cutoff = parseInt(e.target.value) || 1) }),
        h("p", { class: "small", text: "Your monthly dragon raid runs from the day after this to this day next month." })) : null],
    () => [h("h2", { id: "ob-title", text: "Which monsters do you fight?" }),
      h("p", { class: "lead", text: "Tap the ones that sound like you. Each brings quests to beat it. Change them any time." }),
      h("div", { class: "cards" }, Object.entries(HABITS).map(([k, v]) =>
        h("button", { type: "button", class: "card", role: "checkbox", "aria-checked": String(d.habits.has(k)), onclick: () => { d.habits.has(k) ? d.habits.delete(k) : d.habits.add(k); draw(); } },
          sprite(HABIT_ART[k]), v.label))),
      h("div", { class: "field" }, h("label", { class: "full" }, "Name your hero (optional)", h("input", { id: "ob-hero", value: d.hero, maxlength: "24", placeholder: "Hero", oninput: e => (d.hero = e.target.value) })))],
  ];

  function finish() {
    const p = defaultProfile();
    p.hero = d.hero.trim() || "Hero";
    p.currency = d.currency;
    p.payday = Math.min(28, Math.max(1, d.payday));
    p.cutoff = d.card ? Math.min(27, Math.max(1, d.cutoff)) : Math.min(27, Math.max(1, p.payday - 1 || 27));
    p.goal = { name: d.name.trim() || d.goal[1], target: d.target > 0 ? d.target : d.goal[2] };
    p.habits = [...d.habits];
    S.profile = p;
    S.sav = d.sav > 0 ? d.sav : 0;
    if (S.sav) S.savHist.push({ t: Date.now(), a: S.sav });
    S.created = Date.now();
    ob.hidden = true;
    location.hash = "today";
    start();
    popup("Your quest begins", "The Training Dummy has 3 tutorial quests for you. Start by logging something you spent today.", "level");
  }

  function draw() {
    const dots = h("div", { class: "dots", "aria-label": `Step ${step + 1} of ${steps.length}` }, steps.map((_, i) => h("i", { class: i <= step ? "on" : "" })));
    const back = step ? h("button", { class: "btn alt", type: "button", text: "Back", onclick: () => { step--; draw(); } }) : null;
    const next = h("button", { class: "btn", type: "button", id: "ob-next", text: step === steps.length - 1 ? "Begin the quest" : "Next",
      onclick: () => { if (step === steps.length - 1) finish(); else { step++; draw(); ob.querySelector("h2")?.focus(); } } });
    ob.replaceChildren(h("div", { class: "steps" }, dots, ...steps[step]().filter(Boolean), h("div", { class: "row" }, back, next),
      step === 0 ? h("div", {}, h("div", { class: "privacy", text: "Everything stays on this device. No account, no server." }), h("div", { class: "row" }, importButton("I have a save file", "btn alt"))) : null));
    ob.querySelector("h2").tabIndex = -1;
  }
  draw();
  ob.hidden = false;
  ob.querySelector("h2")?.focus();
}

// ---------- Today ----------
function renderToday() {
  const now = new Date(), p = S.profile, st = cycleStart(now, p.cutoff), last = cycleLastDay(st), today = day(now);
  const daysTo = d => Math.round((day(d) - today) / DAY_MS);
  const pd = new Date(now.getFullYear(), now.getMonth(), p.payday), toPay = daysTo(pd < today ? nextPayday(now.getTime(), p.payday) : pd);
  const toCut = daysTo(last), sp = spent(S, st);
  const cards = [];
  const card = (icon, text, btn) => cards.push(h("li", { class: "alert" }, h("span", { class: "ic", "aria-hidden": "true", text: icon }), h("span", { text }), btn));
  const goBtn = (label, t) => h("button", { class: "mini yes", type: "button", text: label, onclick: () => go(t) });

  if (toPay === 0) card("💰", `It's payday! Move ${p.autosave ? m(p.autosave) : "your savings"} first, before you spend anything.`);
  else if (toPay === 1) card("💰", `Payday tomorrow. Savings go out first${p.autosave ? ` (${m(p.autosave)})` : ""}, and sealed wishes unlock.`);
  const unsealed = S.wish.filter(w => Date.now() >= w.u).length;
  if (unsealed) card("📜", `${unsealed} wishlist item${unsealed > 1 ? "s are" : " is"} unsealed. Still want ${unsealed > 1 ? "them" : "it"}? Buy or banish.`, goBtn("Open", "chest"));
  if (toCut <= 3) card("🐉", toCut === 0 ? `Cut-off day! The dragon strikes tonight.${p.limit ? ` HP left: ${m(Math.max(0, p.limit - sp))}.` : ""}` : `${toCut} day${toCut > 1 ? "s" : ""} to cut-off.${p.limit ? ` Dragon HP left: ${m(Math.max(0, p.limit - sp))}.` : ""}`);
  if (now.getDay() === 0 && S.week && S.week !== weekKey(now)) card("⛺", "Sunday camp is open: update your savings balance and keep your streak.", goBtn("Camp", "chest"));
  const loggedToday = S.log.some(e => day(new Date(e.t)).getTime() === today.getTime());

  const order = { Tutorial: 0, Scout: 1, Start: 2, Ladder: 3, Comeback: 4, Monthly: 5, "Long run": 6 };
  const open = visibleQuests(S, now).filter(q => !q.done && !q.result)
    .sort((a, b) => (a.auto ? 1 : 0) - (b.auto ? 1 : 0) || (order[a.stage] ?? 9) - (order[b.stage] ?? 9));
  const next3 = open.slice(0, 3);

  const head = h("section", { class: "box" },
    h("h2", { text: "Today" }),
    h("p", { class: "small", text: `${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][now.getDay()]} ${fmt(now)} · payday ${toPay === 0 ? "today" : `in ${toPay} day${toPay > 1 ? "s" : ""}`} · cut-off ${toCut === 0 ? "today" : `in ${toCut} day${toCut > 1 ? "s" : ""}`}` }),
    cards.length ? h("ul", { class: "list" }, cards) : h("p", { class: "small", text: "All quiet on the road. Log what you spend and keep going." }));
  const quests = h("section", { class: "box" }, h("h2", { text: "Your next quests" }),
    next3.length ? next3.map(q => questButton(q, null)) : h("p", { class: "small", text: "Every quest is done for now. New ones arrive next statement month." }),
    open.length > 3 ? h("p", { class: "small" }, `${open.length - 3} more on the `, h("a", { href: "#quests", text: "quest board" }), ".") : null);
  const log = h("section", { class: "box" }, h("h2", { text: loggedToday ? "Log another spend" : "Log today's spends" }),
    h("p", { class: "small", text: p.limit ? `Dragon HP ${m(Math.max(0, p.limit - sp))} of ${m(p.limit)} this month.` : `Spent ${m(sp)} this month so far.` }),
    spendForm("t-"));
  $("tab-today").replaceChildren(head, quests, log);
}

/** Jump to a tab, optionally to a field in it: "me:income", "me:bills". */
function go(target) {
  const [tab, field] = target.split(":");
  location.hash = tab;
  showTab();
  setTimeout(() => {
    if (field === "bills") { $("f-bills")?.scrollIntoView({ block: "center" }); $("addbill")?.click(); }
    else if (field) { const el = document.querySelector(`#tab-${tab} [name=${field}]`); el?.scrollIntoView({ block: "center" }); el?.focus(); }
    else if (tab === "raid") $("amt")?.focus();
    else if (tab === "chest" && !S.wish.length) $("wname")?.focus();
  }, 60);
}

// ---------- picker: choose an amount from suggestions ----------
function openPick(kind) {
  const p = S.profile, [what, cat] = kind.split(":");
  let title, body, opts;
  if (what === "autosave") {
    const left = leftover(p);
    title = "How much will you save each payday?";
    body = "Pick an amount you can keep every month, even a tight one. Ladder quests will help you raise it later. " +
      (left != null ? `After bills you have ${m(left)} left each month.` : "Add your pay and bills in the Me tab for a better guide.");
    opts = saveOptions(p);
  } else {
    const pace = limitOptions(S, cat)[0]?.label === "Your pace now";
    title = cat ? `Set your ${cat.toLowerCase()} cap` : "Set your monthly spend limit";
    body = (cat ? `The most you'll spend on ${cat.toLowerCase()} in a statement month. Going over breaks your shield.`
      : "Your HP against the dragon: the everyday spends you log, like food, transport and shopping. Not your fixed bills.") + " " +
      (pace ? "These are based on your last 30 days of logs." : "Log spends for a week and this will suggest amounts from your real spending.");
    opts = limitOptions(S, cat);
  }
  const apply = v => {
    $("pick").hidden = true;
    change(() => {
      if (what === "autosave") S.profile.autosave = v;
      else if (cat) S.profile.caps[cat] = v;
      else S.profile.limit = v;
    }, $("hero"), m(v), "coin");
  };
  const custom = h("input", { id: "pick-custom", type: "number", inputmode: "decimal", min: "1", step: "any", placeholder: "Other amount" });
  $("pick").replaceChildren(h("div", { class: "box" },
    h("h2", { id: "pick-title", text: title }), h("p", { class: "small", text: body }),
    h("div", { class: "picks" }, opts.map(o => h("button", { class: "chip pick", type: "button", onclick: () => apply(o.v) },
      h("strong", { text: m(o.v) }), o.label ? h("small", { text: o.label }) : null, o.warn ? h("small", { class: "warn", text: "⚠ " + o.warn }) : null))),
    h("form", { class: "row", onsubmit: e => { e.preventDefault(); const v = parseFloat(custom.value); if (v > 0) apply(v); } },
      custom, h("button", { class: "btn", type: "submit", text: "Set" })),
    h("div", { class: "row" }, h("button", { class: "btn alt", type: "button", text: "Not now", onclick: () => ($("pick").hidden = true) }))));
  $("pick").hidden = false;
  $("pick").querySelector(".pick")?.focus();
}

// ---------- export / import ----------
function exportSave() {
  const blob = new Blob([JSON.stringify({ ...S, exportedAt: new Date().toISOString(), app: "gold-quest" }, null, 2)], { type: "application/json" });
  const d = new Date(), name = `gold-quest-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}.json`;
  const file = new File([blob], name, { type: "application/json" });
  if (navigator.canShare?.({ files: [file] }) && matchMedia("(pointer:coarse)").matches) {
    navigator.share({ files: [file], title: "Gold Quest save" }).catch(() => {});
    return;
  }
  const a = h("a", { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  note("Progress exported as " + name);
}

function importButton(label, cls) {
  const file = h("input", { type: "file", accept: "application/json,.json", hidden: true });
  file.onchange = async () => {
    const f = file.files[0]; file.value = "";
    if (!f) return;
    try {
      const next = normalize(JSON.parse(await f.text()));
      if (!next.profile) throw new Error("That save has no hero profile yet.");
      if (S.profile && !confirm("Replace the progress on this device with this file?")) return;
      S = next;
      $("onboard").hidden = true;
      start();
      popup("Save loaded", next.migratedFrom === 2 ? "Your v2 progress is in. Check your profile in the Me tab: payday, cut-off and limits came from v2." : "Welcome back, " + S.profile.hero + ".", "coin");
    } catch (e) {
      popup("Couldn't import", e.message || "That file could not be read.");
    }
  };
  return h("span", {}, h("button", { class: cls, type: "button", text: label, onclick: () => file.click() }), file);
}

async function wipe() {
  if (!confirm("Wipe all Gold Quest progress on this device?")) return;
  await store.wipe();
  S = blankState();
  render();
  showOnboarding();
}

// ---------- tabs ----------
const TABS = ["today", "quests", "raid", "chest", "me"];
function showTab() {
  const t = TABS.includes(location.hash.slice(1)) ? location.hash.slice(1) : "today";
  TABS.forEach(x => {
    $("tab-" + x).hidden = x !== t;
    $("nav-" + x).toggleAttribute("aria-current", x === t);
    if (x === t) $("nav-" + x).setAttribute("aria-current", "page");
  });
}
addEventListener("hashchange", () => { showTab(); scrollTo(0, 0); });

$("mute").onclick = () => { S.settings.sound = !S.settings.sound; setSound(S.settings.sound); render(); save(); play("coin"); };

// ---------- start ----------
function start() {
  setSound(S.settings.sound);
  const events = advance(S);
  ready = true;
  render();
  showTab();
  save();
  store.persist();
  announce(events);
}

async function boot() {
  showTab();
  const raw = await store.load();
  if (raw) {
    try { S = normalize(raw); } catch (e) { S = blankState(); }
  }
  note(S.profile ? "Tick a quest to attack its monster." : "Welcome, new hero.");
  if (S.profile) start(); else { ready = true; showOnboarding(); }
}

// A new day may start a new statement month while the app sits open in the background.
let lastDay = new Date().toDateString();
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible" || !S.profile) return;
  const today = new Date().toDateString();
  if (today !== lastDay) { lastDay = today; const ev = advance(S); render(); save(); announce(ev); }
});

if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
boot();
