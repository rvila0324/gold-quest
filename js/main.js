import * as store from "./store.js";
import { blankState, normalize, defaultProfile, xp, level, LV, GEAR, gearFor, badges, HABITS, uid } from "./state.js";
import {
  advance, visibleQuests, money, BOSSES, saveOptions, limitOptions, leftover, tracked, asksPayLater, CAPS,
  dueCheckIn, checkIn, lastTotal,
} from "./quests.js";
import { cycleStart, cycleLastDay, cycleKey, cycleLabel, prevCycle, fmt, day, ord, weekKey, nextPayday, DAY_MS } from "./dates.js";
import { art } from "./art.js";
import { play, setSound } from "./sound.js";
import { encode, decode } from "./backup.js";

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
const days = n => `${n} day${n === 1 ? "" : "s"}`;

// ---------- changes and feedback ----------
/** Apply a change, re-run the rules, save, and celebrate. With defer, pop-ups wait until the returned function runs. */
function change(fn, el, text, sound, defer = false) {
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
  const show = () => {
    document.querySelectorAll(".badge").forEach(e => e.classList.toggle("new", fresh.some(b => b.id === e.dataset.id)));
    const nl = level(S);
    if (nl > lv) {
      const g = GEAR.find(x => x[0] === nl);
      popup("Level up!", `You are now Lv ${nl}, ${LV[nl - 1][1]}.` + (g ? ` New gear: ${g[2]}!` : ""), "level", art("hero", gearFor(nl), "bounce"));
    }
    if (fresh.length) popup("Achievement unlocked", fresh.map(b => b.icon + " " + b.name).join(", "), "badge");
    if (events.some(e => e.type === "newMonth")) note("A new month has begun: fresh quests are up.");
  };
  if (defer) return show;
  show();
}

function save() {
  store.save(S).then(() => note("Saved on this device")).catch(() => note("Couldn't save. Make a backup code to keep your progress safe."));
}

function burst(el, text) {
  const r = el.getBoundingClientRect();
  for (let i = 0; i < 12; i++) {
    const s = h("span", { class: "fx" + (i ? "" : " main"), text: i ? ["🪙", "✨", "⭐"][i % 3] : text });
    s.style.left = r.left + r.width / 2 + "px";
    s.style.top = r.top + r.height / 2 + "px";
    s.style.setProperty("--x", (i ? Math.cos(i) * 130 : 0) + "px");
    s.style.setProperty("--y", (i ? Math.sin(i) * 100 - 40 : -90) + "px");
    document.body.appendChild(s);
    setTimeout(() => s.remove(), 1100);
  }
}
function shake(el) {
  if (!el) return;
  el.classList.remove("hit"); void el.offsetWidth; el.classList.add("hit");
  setTimeout(() => el.classList.remove("hit"), 600);
}

const queue = [];
let lastFocus = null;
function popup(t, b, sound, pic) {
  queue.push([t, b, sound, pic]);
  if (queue.length === 1) showPop();
}
function showPop() {
  const [t, b, sound, pic] = queue[0];
  $("ptitle").textContent = t; $("pbody").textContent = b;
  $("ppic").replaceChildren(...(pic ? [pic] : []));
  lastFocus = document.activeElement;
  $("pop").hidden = false; $("pok").focus();
  if (sound) play(sound);
}
$("pok").onclick = () => {
  queue.shift();
  if (queue.length) return showPop();
  $("pop").hidden = true; lastFocus?.focus?.();
};

// ---------- modal sheet ----------
function openModal(title, ...body) {
  lastFocus = document.activeElement;
  $("modal").replaceChildren(h("div", { class: "card sheet-card" },
    h("button", { class: "close", type: "button", "aria-label": "Close", text: "✕", onclick: closeModal }),
    h("h2", { id: "modal-title", text: title }), ...body));
  $("modal").hidden = false;
  ($("modal").querySelector("input, .opt, .btn") || $("modal").querySelector(".close")).focus();
}
function closeModal() { $("modal").hidden = true; lastFocus?.focus?.(); }
document.addEventListener("keydown", e => {
  if (e.key !== "Escape") return;
  if (!$("pop").hidden) $("pok").click();
  else if (!$("modal").hidden) closeModal();
});

// ---------- render ----------
function render() {
  if (!S.profile) return;
  renderHero();
  renderToday();
  renderQuests();
  renderDragon();
  renderChest();
  renderMe();
  $("mute").textContent = S.settings.sound ? "🔊" : "🔇";
  $("mute").setAttribute("aria-label", S.settings.sound ? "Sound on" : "Sound off");
}

function renderHero() {
  const x = xp(S), l = level(S), cur = LV[l - 1], nx = LV[l], gear = gearFor(l), next = GEAR.find(g => g[0] > l);
  $("hero").replaceChildren(
    art("hero", gear, "bob"),
    h("div", { class: "hero-txt" },
      h("div", { class: "lv" }, h("span", { class: "lvbadge", text: `Lv ${l}` }), cur[1]),
      h("div", { class: "small", text: S.profile.hero }),
      bar(nx ? ((x - cur[0]) / (nx[0] - cur[0])) * 100 : 100, "xp"),
      h("div", { class: "small", text: nx ? `${x} XP · ${nx[0] - x} to Lv ${l + 1}` : `${x} XP · top level` }),
      h("div", { class: "chips" },
        S.streak && (S.week === weekKey(new Date()) || S.week === weekKey(new Date(), 1)) ? h("span", { class: "pill hot", text: `🔥 ${S.streak}-week streak` }) : null,
        next ? h("span", { class: "pill", text: `🎁 ${next[2]} at Lv ${next[0]}` }) : null)));
}

const STAGE_ORDER = { Tutorial: 0, Scout: 1, Weekly: 2, Start: 3, Ladder: 4, Comeback: 5, Monthly: 6, "Long run": 7 };

function questCard(q, onHit) {
  const sub = [];
  if (q.week && !q.result) sub.push("This week");
  if (q.judge && !q.result) sub.push(q.cycle === cycleKey(cycleStart(new Date(), S.profile.cutoff)) ? "Judged at your next check-in" : "Waiting for your check-in");
  if (q.result === "lost") sub.push("Missed this time. A comeback quest may be waiting.");
  const self = !!(q.check || q.judge);
  const mark = h("b", { class: "tick", "aria-hidden": "true", text: q.done ? "✓" : q.result === "lost" ? "✗" : "" });
  const body = h("span", { class: "qtxt" }, h("i", { class: "tag " + q.stage.replace(" ", ""), text: q.stage }), q.text, sub.length ? h("small", { text: sub.join(" · ") }) : null);
  const xpEl = h("em", { text: `+${q.xp}` });
  const cls = "q" + (self ? " self" : "") + (q.done ? " done" : "") + (q.result === "lost" ? " lost" : "");
  if (!self) {
    const btn = h("button", { class: cls, type: "button", "aria-pressed": String(!!q.done), disabled: !ready || !!q.result }, mark, body, xpEl);
    btn.onclick = () => toggle(q, btn, onHit);
    return btn;
  }
  const row = h("div", { class: cls }, mark, body, xpEl);
  if (!q.done && q.pick) row.append(h("button", { class: "mini go", type: "button", disabled: !ready, text: "Choose", "aria-label": "Choose: " + q.text, onclick: () => openPick(q.pick) }));
  else if (!q.done && q.go) row.append(h("button", { class: "mini go", type: "button", text: "Go", "aria-label": "Go: " + q.text, onclick: () => go(q.go) }));
  return row;
}

function toggle(q, btn, onHit) {
  const on = !q.done;
  change(() => {
    const live = S.quests[q.id];
    live.done = on; live.doneAt = on ? Date.now() : 0;
    const ef = live.effect;
    if (ef?.autosave) {
      if (on) { ef.was = S.profile.autosave; S.profile.autosave = ef.autosave; } else if (ef.was != null) S.profile.autosave = ef.was;
    }
    if (ef?.cap) {
      if (on) { ef.was = S.profile.caps[ef.cap.key]; S.profile.caps[ef.cap.key] = ef.cap.v; } else if (ef.was != null) S.profile.caps[ef.cap.key] = ef.was;
    }
  }, on ? btn : null, `+${q.xp} XP`, on ? "hit" : "undo");
  if (on) onHit?.();
}

// ---------- Today ----------
function renderToday() {
  const now = new Date(), p = S.profile, today = day(now), st = cycleStart(now, p.cutoff), last = cycleLastDay(st);
  const daysTo = d => Math.round((day(d) - today) / DAY_MS);
  const pd = new Date(now.getFullYear(), now.getMonth(), p.payday), toPay = daysTo(pd < today ? nextPayday(now.getTime(), p.payday) : pd);
  const toCut = daysTo(last), wk = weekKey(now), due = dueCheckIn(S, now);
  const out = [];

  out.push(h("section", { class: "card greet" },
    h("h2", { text: `Hi, ${p.hero}!` }),
    h("div", { class: "chips" },
      h("span", { class: "pill", text: `💰 Payday ${toPay === 0 ? "today" : "in " + days(toPay)}` }),
      p.card ? h("span", { class: "pill", text: `🐉 Cut-off ${toCut === 0 ? "today" : "in " + days(toCut)}` }) : null)));

  const big = [];
  if (due) big.push(h("button", { class: "action red", type: "button", id: "today-checkin", onclick: openCheckIn },
    art("dragon", [], "bob"), h("span", {}, h("strong", { text: `${cycleLabel(due)} check-in` }),
      h("small", { text: p.card ? "Statement in? Enter a few totals and fight the dragon." : "Enter a few totals to judge last month." })), h("i", { class: "go-arrow", text: "›" })));
  big.push(S.week === wk
    ? h("div", { class: "action done" }, art("hero", gearFor(level(S))), h("span", {}, h("strong", { text: "Camp done this week ✓" }), h("small", { text: "Next camp opens on Sunday." })))
    : h("button", { class: "action green", type: "button", id: "today-camp", onclick: openCamp }, art("hero", gearFor(level(S)), "bob"),
      h("span", {}, h("strong", { text: "Weekly camp" }), h("small", { text: "30 seconds: update your savings and tick this week's challenges." })), h("i", { class: "go-arrow", text: "›" })));
  out.push(h("section", { class: "stack" }, big));

  const alerts = [];
  const alert = (icon, text, btn) => alerts.push(h("li", {}, h("span", { class: "ic", "aria-hidden": "true", text: icon }), h("span", { text }), btn));
  if (toPay === 0) alert("💰", `It's payday! Move ${p.autosave ? m(p.autosave) : "your savings"} first, before you spend anything.`);
  else if (toPay === 1) alert("💰", `Payday tomorrow. Savings go out first${p.autosave ? ` (${m(p.autosave)})` : ""}, and sealed wishes unlock.`);
  const unsealed = S.wish.filter(w => Date.now() >= w.u).length;
  if (unsealed) alert("📜", `${unsealed} wishlist item${unsealed > 1 ? "s are" : " is"} unsealed. Still want ${unsealed > 1 ? "them" : "it"}?`, h("button", { class: "mini go", type: "button", text: "Open", onclick: () => go("chest") }));
  if (p.card && toCut <= 3 && toCut >= 0) alert("🐉", toCut === 0 ? "Cut-off day: the dragon's month ends tonight. Hold off on the card if you can." : `${days(toCut)} to cut-off. Anything you charge now lands on this statement.`);
  if (S.created && Date.now() - Math.max(S.lastBackup, S.created) > 30 * DAY_MS) alert("💾", "It's been a while since your last backup.", h("button", { class: "mini go", type: "button", text: "Back up", onclick: openBackup }));
  if (alerts.length) out.push(h("section", { class: "card" }, h("ul", { class: "alerts" }, alerts)));

  const open = visibleQuests(S, now).filter(q => !q.done && !q.result && !q.judge)
    .sort((a, b) => (STAGE_ORDER[a.stage] ?? 9) - (STAGE_ORDER[b.stage] ?? 9));
  out.push(h("section", { class: "card" }, h("h2", { text: "Next quests" }),
    open.length ? open.slice(0, 3).map(q => questCard(q)) : h("p", { class: "small", text: "Nothing to do right now. Your monthly quests are judged at check-in." }),
    h("p", { class: "small more" }, h("a", { href: "#quests", text: open.length > 3 ? `See all quests (${open.length - 3} more) ›` : "See the quest board ›" }))));
  $("tab-today").replaceChildren(...out);
}

// ---------- Quests ----------
function renderQuests() {
  const now = new Date(), qs = visibleQuests(S, now);
  const order = ["dummy", "moth", "mimic", "goblin", "imp", "slime", "wraith"];
  const out = [h("section", { class: "card" }, h("h2", { text: "Quest board" }),
    h("p", { class: "small", text: "Tick a quest when you've done it to hit its monster. Weekly challenges reset on Sunday. Monthly quests are judged at your check-in, so there's nothing to track day by day." }))];
  for (const b of order) {
    const list = qs.filter(q => q.boss === b).sort((x, y) => (STAGE_ORDER[x.stage] ?? 9) - (STAGE_ORDER[y.stage] ?? 9));
    if (!list.length) continue;
    const boss = BOSSES[b], left = list.filter(q => !q.done).length;
    const pic = art(boss.art, [], left ? "bob" : "dead");
    const head = h("div", { class: "boss" }, pic, h("div", {},
      h("h3", { text: boss.n }), h("div", { class: "small", text: boss.d }), bar((left / list.length) * 100, "hp"),
      h("div", { class: "small", text: left ? `HP ${left}/${list.length}` : "Defeated! 🎉" })));
    out.push(h("section", { class: "card", "aria-label": boss.n }, head, list.map(q => questCard(q, () => shake(pic)))));
  }
  $("tab-quests").replaceChildren(...out);
}

// ---------- Dragon ----------
function renderDragon() {
  const now = new Date(), p = S.profile, st = cycleStart(now, p.cutoff), last = cycleLastDay(st), due = dueCheckIn(S, now);
  const out = [];
  out.push(h("section", { class: "card center" }, art("dragon", [], "bob big"),
    h("h2", { text: p.card ? `Dragon of the ${ord(p.cutoff)}` : "The Monthly Dragon" }),
    h("p", { class: "small", text: p.card
      ? "Each statement month is a battle. Your HP is your card limit. When the statement arrives, check in: if the total is within your HP, you win +100 XP."
      : "Each month is a battle. Check in after the month ends to judge your quests." }),
    p.card ? h("div", { class: "row center" }, h("span", { class: "pill big", text: p.limit ? `❤️ HP ${m(p.limit)}` : "❤️ No limit set" }),
      h("button", { class: "mini go", type: "button", text: p.limit ? "Change" : "Set limit", onclick: () => openPick("card") })) : null,
    due ? h("button", { class: "btn red", type: "button", id: "dragon-checkin", text: `Check in for ${cycleLabel(due)}`, onclick: openCheckIn })
      : h("p", { class: "small", text: `This month's battle runs ${fmt(st)} to ${fmt(last)}. Check-in opens on ${fmt(new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1))}.` })));

  const shields = tracked(p).filter(t => CAPS[t.key]);
  if (shields.length) out.push(h("section", { class: "card" }, h("h2", { text: "Shields" }),
    h("p", { class: "small", text: "Monthly caps for your trickiest spends. Each one becomes a monthly quest." }),
    shields.map(t => {
      const cap = p.caps[t.key], was = lastTotal(S, t.key);
      return h("div", { class: "shield" }, h("span", { class: "ic", text: t.key === "online" ? "🛒" : "🛵" }),
        h("span", {}, h("strong", { text: CAPS[t.key] }), h("small", { text: (cap ? `Cap ${m(cap)}` : "No cap yet") + (was != null ? ` · last month ${m(was)}` : "") })),
        h("button", { class: "mini go", type: "button", text: cap ? "Change" : "Set", onclick: () => openPick(t.key) }));
    })));

  const keys = Object.keys(S.months).sort().reverse().slice(0, 6);
  out.push(h("section", { class: "card" }, h("h2", { text: "Battle history" }),
    keys.length ? h("ul", { class: "history" }, keys.map(k => {
      const r = S.months[k], w = S.judged[k];
      const parts = [r.card != null ? `card ${m(r.card)}` : null, r.online != null ? `online ${m(r.online)}` : null, r.delivery != null ? `delivery ${m(r.delivery)}` : null].filter(Boolean);
      return h("li", {}, h("strong", { text: cycleLabel(k) }), h("span", { class: "small", text: parts.join(" · ") || "checked in" }),
        h("span", { class: "res " + (w === true ? "won" : w === false ? "lost" : ""), text: w === true ? "Won 🏆" : w === false ? "Lost" : "Scouted" }));
    })) : h("p", { class: "small", text: "No battles yet. Your first check-in starts the history." })));
  $("tab-dragon").replaceChildren(...out);
}

// ---------- Chest ----------
function renderChest() {
  const p = S.profile, g = p.goal, pct = Math.min(100, (S.sav / g.target) * 100), camped = S.week === weekKey(new Date());
  const chest = h("section", { class: "card center" }, art("mimic", [], "bob big"),
    h("h2", { text: g.name }),
    h("div", { class: "money-big", id: "savtxt", text: m(S.sav) }),
    h("div", { class: "small", text: `of ${m(g.target)} · ${Math.floor(pct)}%` }),
    bar(pct, "gold big"),
    h("p", { class: "small", text: S.sav >= g.target ? "Goal reached! 🎉" : `${m(g.target - S.sav)} to go. Update your balance at weekly camp.` }),
    h("button", { class: "btn green", type: "button", id: "chest-camp", disabled: camped, text: camped ? "Camp done this week ✓" : "Go to weekly camp", onclick: openCamp }));

  const wname = h("input", { id: "wname", maxlength: "80", required: true, placeholder: "e.g. Rattan lamp" });
  const wprice = h("input", { id: "wprice", type: "number", inputmode: "decimal", min: "0", step: "0.01", placeholder: "Optional" });
  const add = h("button", { class: "btn purple full", id: "addwish", disabled: !ready, text: "🔒 Seal it" });
  const form = h("form", { class: "field", id: "wishform" }, h("label", { class: "full" }, "I want…", wname), h("label", {}, `Price (${p.currency})`, wprice), add);
  form.onsubmit = e => {
    e.preventDefault();
    const n = wname.value.trim(); if (!n) return;
    const price = Math.max(0, parseFloat(wprice.value) || 0);
    change(() => S.wish.push({ id: uid(), n, p: price, u: nextPayday(Date.now(), p.payday).getTime() }), add, "🔒 Sealed", "seal");
  };
  const list = h("ul", { class: "list", id: "wish" });
  if (!S.wish.length) list.append(h("li", {}, h("span", { text: "Nothing sealed. Add the next thing you're tempted to buy." })));
  S.wish.forEach(it => {
    const open = Date.now() >= it.u, price = it.p ? " · " + m(it.p) : "";
    const banish = h("button", { class: "mini go", type: "button", disabled: !ready, text: "Banish +20", "aria-label": "Banish " + it.n });
    banish.onclick = () => change(() => { S.wish = S.wish.filter(x => x.id !== it.id); S.banished++; }, banish, "+20 XP", "coin");
    const buy = h("button", { class: "mini", type: "button", disabled: !ready, text: "Bought it", "aria-label": `Bought ${it.n}` });
    buy.onclick = () => change(() => { S.wish = S.wish.filter(x => x.id !== it.id); }, null, null, "undo");
    list.append(h("li", {}, h("span", { text: open ? `📜 ${it.n}${price} · unsealed` : `🔒 ${it.n}${price} · until ${fmt(new Date(it.u))}` }), open ? buy : null, banish));
  });
  const wish = h("section", { class: "card" }, h("h2", { text: "Cursed wishlist" }),
    h("p", { class: "small", text: `Tempted? Seal it until the next payday (the ${ord(p.payday)}). If you still want it then, go ahead. Banish it any time for +20 XP.` }), form, list);
  $("tab-chest").replaceChildren(chest, wish);
}

// ---------- Me ----------
function renderMe() {
  const p = S.profile, bs = badges(S);
  const ach = h("section", { class: "card" }, h("h2", { text: "Achievements" }),
    h("div", { class: "badges", id: "badges" }, bs.map(b => h("div", { class: "badge" + (b.on ? " on" : ""), "data-id": b.id },
      h("i", { "aria-hidden": "true", text: b.icon }), b.name, h("small", { text: b.how })))));
  const form = profileForm(p);
  form.onsubmit = e => {
    e.preventDefault();
    const np = readProfile(form, p);
    change(() => { S.profile = np; }, form.querySelector(".btn"), "Saved", "coin");
  };
  const prof = h("section", { class: "card" }, h("h2", { text: "Profile" }),
    h("p", { class: "small", text: "Quests are made from these answers and your check-ins. Change them any time." }), form);
  const data = h("section", { class: "card", id: "backup" }, h("h2", { text: "Backup" }),
    h("div", { class: "privacy", text: "🔒 Everything stays on this device. No account, no server. A backup code lets you move to a new phone or recover if you clear your browser." }),
    h("div", { class: "row" },
      h("button", { class: "btn", type: "button", id: "make-backup", text: "Make a backup code", onclick: openBackup }),
      h("button", { class: "btn ghost", type: "button", id: "open-restore", text: "Restore", onclick: openRestore })),
    S.lastBackup ? h("p", { class: "small", text: `Last backup: ${fmt(new Date(S.lastBackup))}` }) : null,
    h("details", {}, h("summary", { class: "small", text: "Start over" }),
      h("p", { class: "small", text: "This wipes all progress on this device. Make a backup code first if you might want it back." }),
      h("button", { class: "btn danger", type: "button", text: "Wipe and start over", onclick: wipe })));
  $("tab-me").replaceChildren(ach, prof, data);
}

function profileForm(p) {
  const f = h("form", { class: "steps" });
  const inp = (name, label, attrs = {}, cls) => h("label", { class: cls }, label, h("input", { name, ...attrs }));
  const n = (name, label, v, cls, extra = {}) => inp(name, label, { type: "number", inputmode: "decimal", min: "0", step: "any", value: v ?? "", ...extra }, cls);
  f.append(
    h("fieldset", {}, h("legend", { text: "Pay and savings" }), h("div", { class: "field" },
      n("income", `Take-home pay a month (${p.currency})`, p.income || ""),
      n("autosave", `Saved each payday (${p.currency})`, p.autosave || ""),
      h("p", { class: "small full", "data-hint": "" }))),
    billsBox(p),
    h("fieldset", {}, h("legend", { text: "Your month" }), h("div", { class: "field" },
      n("payday", "Payday (day of month)", p.payday, "", { min: "1", max: "28", step: "1", required: true }),
      n("cutoff", "Statement closes on (day)", p.cutoff, "", { min: "1", max: "27", step: "1", required: true }),
      h("label", { class: "check full" }, h("input", { type: "checkbox", name: "card", checked: p.card }), "I use a credit card"))),
    h("fieldset", {}, h("legend", { text: "Your goal" }), h("div", { class: "field" },
      inp("goalName", "Saving for", { value: p.goal.name, maxlength: "40" }),
      n("goalTarget", `Target (${p.currency})`, p.goal.target, "", { required: true, min: "1" }))),
    h("fieldset", {}, h("legend", { text: "Your monsters" }),
      Object.entries(HABITS).map(([k, v]) => h("label", { class: "check" }, h("input", { type: "checkbox", name: "habit", value: k, checked: p.habits.includes(k) }), v.label))),
    h("fieldset", {}, h("legend", { text: "Your hero" }), h("div", { class: "field" },
      inp("hero", "Hero name", { value: p.hero, maxlength: "24" }),
      inp("currency", "Currency sign", { value: p.currency, maxlength: "4" }))),
    h("button", { class: "btn", type: "submit", text: "Save profile" }));
  const hint = f.querySelector("[data-hint]");
  const upd = () => {
    const t = readProfile(f, p), left = leftover(t), parts = [];
    if (t.income && t.autosave) parts.push(`That's ${Math.round((t.autosave / t.income) * 100)}% of your pay.`);
    if (left != null) parts.push(`After bills you have ${money(t.currency, left)} left each month.`);
    if (left != null && t.autosave > left) parts.push("That's more than what's left: check the numbers.");
    hint.textContent = parts.join(" ") || "Start small. Ladder quests help you raise it month by month.";
  };
  f.addEventListener("input", upd); upd();
  return f;
}

function billsBox(p) {
  const list = h("ul", { class: "list", "data-commit": "" });
  const row = c => h("li", { "data-id": c.id },
    h("input", { name: "cn", value: c.n, maxlength: "60", "aria-label": "Bill name", placeholder: "e.g. Rent" }),
    h("input", { name: "ca", type: "number", inputmode: "decimal", min: "0", step: "any", value: c.a || "", "aria-label": "Amount a month", class: "amt" }),
    h("button", { class: "mini", type: "button", text: "✕", "aria-label": "Remove " + (c.n || "bill"), onclick: e => { const f = e.currentTarget.form; e.currentTarget.closest("li").remove(); f?.dispatchEvent(new Event("input")); } }));
  p.commitments.forEach(c => list.append(row(c)));
  return h("fieldset", { id: "f-bills" }, h("legend", { text: "Fixed monthly bills" }),
    h("p", { class: "small", text: "Rent, loans, instalments, insurance, subscriptions: what leaves every month no matter what." }),
    list, h("button", { class: "mini go", type: "button", id: "addbill", text: "+ Add bill", onclick: () => { list.append(row({ id: uid(), n: "", a: 0 })); list.lastChild.querySelector("input").focus(); } }),
    h("p", { class: "small", "data-total": "" }));
}

function readProfile(f, old) {
  const v = name => f.elements[name]?.value ?? "";
  const num = (name, d = 0) => { const x = parseFloat(v(name)); return Number.isFinite(x) && x >= 0 ? x : d; };
  const commitments = [...f.querySelectorAll("[data-commit] li")].map(li => ({
    id: li.dataset.id, n: li.querySelector("[name=cn]").value.trim() || "Bill", a: parseFloat(li.querySelector("[name=ca]").value) || 0,
  })).filter(c => c.a > 0);
  const p = {
    ...old,
    hero: v("hero").trim() || "Hero", currency: v("currency").trim() || "RM",
    payday: Math.min(28, Math.max(1, Math.round(num("payday", old.payday)) || 1)),
    cutoff: Math.min(27, Math.max(1, Math.round(num("cutoff", old.cutoff)) || 1)),
    card: !!f.elements.card?.checked,
    income: num("income"), autosave: num("autosave"),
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

// ---------- weekly camp ----------
function openCamp() {
  const now = new Date(), wk = weekKey(now), done = S.week === wk;
  const challenges = Object.values(S.quests).filter(q => q.week === wk);
  const sav = h("input", { id: "camp-sav", type: "number", inputmode: "decimal", min: "0", step: "any", value: S.sav || "", class: "big" });
  const ticks = challenges.map(q => h("label", { class: "check challenge" }, h("input", { type: "checkbox", checked: q.done, "data-id": q.id }),
    h("span", {}, q.text, h("small", { text: ` +${q.xp} XP` }))));
  openModal("⛺ Weekly camp",
    h("p", { class: "small", text: "Rest, count your gold, and look back at the week." }),
    h("label", { class: "stack-label" }, `Savings balance now (${S.profile.currency})`, sav),
    h("h3", { text: "This week's challenges" }),
    h("p", { class: "small", text: "Tick the ones you've done. Not yet? Leave them: you have until Saturday." }),
    ...ticks,
    h("button", { class: "btn green full", type: "button", id: "camp-go", text: done ? "Update" : "Rest at camp 🔥", onclick: () => {
      const v = parseFloat(sav.value);
      const flush = change(() => {
        if (v >= 0 && v !== S.sav) { S.sav = v; S.savHist.push({ t: Date.now(), a: v }); S.savHist = S.savHist.slice(-200); }
        if (!done) { S.streak = S.week === weekKey(now, 1) ? S.streak + 1 : 1; S.week = wk; }
        ticks.forEach(l => { const b = l.querySelector("input"), q = S.quests[b.dataset.id]; if (q && !q.result) { q.done = b.checked; q.doneAt = b.checked ? Date.now() : 0; } });
      }, null, null, "coin", true);
      closeModal();
      burst($("hero"), done ? "Saved" : `🔥 ${S.streak}`);
      flush();
    } }));
}

// ---------- monthly check-in and the dragon battle ----------
function openCheckIn() {
  const k = dueCheckIn(S);
  if (!k) return popup("Not yet", "Your next check-in opens the day after cut-off, once your statement is ready.");
  const p = S.profile, st = prevCycle(cycleStart(new Date(), p.cutoff)), last = cycleLastDay(st);
  const fields = tracked(p).map(t => h("label", { class: "stack-label" }, `${t.label} (${p.currency})`,
    h("input", { type: "number", inputmode: "decimal", min: "0", step: "0.01", "data-key": t.key, class: "big" }), h("small", { text: t.hint })));
  const yn = (key, q) => {
    const wrap = h("div", { class: "yn", role: "radiogroup", "aria-label": q, "data-key": key });
    ["No", "Yes"].forEach(lbl => wrap.append(h("button", { type: "button", class: "opt", role: "radio", "aria-checked": "false", text: lbl, onclick: e => {
      wrap.querySelectorAll(".opt").forEach(b => b.setAttribute("aria-checked", String(b === e.currentTarget)));
    } })));
    return h("div", { class: "stack-label" }, q, wrap);
  };
  const qs = [yn("dipped", "Did you take any money out of your savings?"), asksPayLater(p) ? yn("newPL", "Any new PayLater or instalment plans?") : null].filter(Boolean);
  const err = h("p", { class: "err", role: "alert" });
  openModal(`${cycleLabel(k)} check-in`,
    h("p", { class: "small", text: `Statement month ${fmt(st)} to ${fmt(last)}. Look at your statement and apps, and fill in the totals.` }),
    ...fields, ...qs, err,
    h("button", { class: "btn red full", type: "button", id: "checkin-go", text: p.card ? "⚔️ Fight the dragon" : "Judge the month", onclick: () => {
      const data = {};
      for (const i of $("modal").querySelectorAll("input[data-key]")) {
        const v = parseFloat(i.value);
        if (!(v >= 0)) { err.textContent = "Fill in every total (0 is fine)."; i.focus(); return; }
        data[i.dataset.key] = Math.round(v * 100) / 100;
      }
      for (const g of $("modal").querySelectorAll(".yn")) {
        const sel = g.querySelector("[aria-checked=true]");
        if (!sel) { err.textContent = "Answer each question."; g.querySelector(".opt").focus(); return; }
        data[g.dataset.key] = sel.textContent === "Yes";
      }
      let res;
      const flush = change(() => { res = checkIn(S, k, data); }, null, null, null, true);
      battle(res, flush);
    } }));
}

function battle(res, flush) {
  const p = S.profile, hp = p.limit || res.prevCard || res.card || 1;
  const dragon = art("dragon", [], "bob big");
  const fill = h("i", { style: "width:100%" });
  const msg = h("p", { class: "battle-msg", text: "⚔️ …" });
  const reward = h("p", { class: "small" });
  const ok = h("button", { class: "btn full", type: "button", id: "battle-ok", text: "Collect rewards", disabled: true, onclick: () => { closeModal(); flush(); } });
  openModal(`${cycleLabel(res.key)} battle`, h("div", { class: "center" }, dragon, p.card ? h("div", { class: "bar hp big" }, fill) : null, msg, reward), ok);
  play("hit");
  setTimeout(() => {
    shake(dragon);
    if (p.card && res.card != null) fill.style.width = Math.max(0, 100 - (res.card / hp) * 100) + "%";
  }, 300);
  setTimeout(() => {
    if (res.win === true) { msg.textContent = `Victory! 🏆 Statement ${m(res.card)}${p.limit ? `, within your ${m(p.limit)} HP` : `, lower than ${m(res.prevCard)}`}. +100 XP`; dragon.classList.add("dead"); play("win"); }
    else if (res.win === false) { msg.textContent = `The dragon won this time. Statement ${m(res.card)}${p.limit ? `, ${m(res.card - p.limit)} over your HP` : ""}. Comeback quests are waiting.`; play("lose"); }
    else msg.textContent = p.card ? `Scouting run: the dragon's strength is ${m(res.card)}. Next month, beat it!` : "Month recorded.";
    reward.textContent = res.total ? `${res.cleared} of ${res.total} monthly quests cleared.` : "Next month's quests are ready on the board.";
    ok.disabled = false; ok.focus();
  }, 1300);
}

// ---------- picker: choose an amount from suggestions ----------
function openPick(kind) {
  const p = S.profile;
  let title, body, opts;
  if (kind === "autosave") {
    const left = leftover(p);
    title = "How much will you save each payday?";
    body = "Pick an amount you can keep every month, even a tight one. Ladder quests will help you raise it later. " +
      (left != null ? `After bills you have ${m(left)} left each month.` : "Add your pay and bills in Me for a better guide.");
    opts = saveOptions(p);
  } else {
    const fromData = lastTotal(S, kind) != null;
    title = kind === "card" ? "Set your card spending limit" : `Set your ${CAPS[kind].toLowerCase()} cap`;
    body = (kind === "card" ? "This is your HP against the dragon: the most you want on one card statement." : `The most you'll spend on ${CAPS[kind].toLowerCase()} in a statement month.`) + " " +
      (fromData ? "Suggestions are based on your last check-in." : "After your first check-in, suggestions will come from your real numbers.");
    opts = limitOptions(S, kind);
  }
  const apply = v => {
    closeModal();
    change(() => {
      if (kind === "autosave") S.profile.autosave = v;
      else if (kind === "card") S.profile.limit = v;
      else S.profile.caps[kind] = v;
    }, $("hero"), m(v), "coin");
  };
  const custom = h("input", { id: "pick-custom", type: "number", inputmode: "decimal", min: "1", step: "any", placeholder: "Other amount" });
  openModal(title, h("p", { class: "small", text: body }),
    h("div", { class: "picks" }, opts.map(o => h("button", { class: "opt pick", type: "button", onclick: () => apply(o.v) },
      h("strong", { text: m(o.v) }), o.label ? h("small", { text: o.label }) : null, o.warn ? h("small", { class: "warn", text: "⚠ " + o.warn }) : null))),
    h("form", { class: "row", onsubmit: e => { e.preventDefault(); const v = parseFloat(custom.value); if (v > 0) apply(v); } },
      custom, h("button", { class: "btn", type: "submit", text: "Set" })));
}

// ---------- backup ----------
async function openBackup() {
  const code = await encode({ ...S, app: "gold-quest" });
  const box = h("textarea", { id: "backup-code", readonly: true, rows: "5", text: code });
  const copied = h("p", { class: "small", role: "status" });
  const mark = () => change(() => { S.lastBackup = Date.now(); });
  openModal("💾 Your backup code",
    h("p", { class: "small", text: "Copy this code and keep it somewhere safe: send it to yourself on WhatsApp or email, or paste it into Notes. On a new phone, choose Restore and paste it in." }),
    box,
    h("div", { class: "row" },
      h("button", { class: "btn", type: "button", id: "copy-code", text: "Copy code", onclick: async () => {
        try { await navigator.clipboard.writeText(code); copied.textContent = "Copied! Now paste it somewhere safe."; }
        catch (e) { box.select(); copied.textContent = "Select all the text above and copy it."; }
        mark();
      } }),
      navigator.share ? h("button", { class: "btn ghost", type: "button", text: "Share…", onclick: () => navigator.share({ title: "Gold Quest backup", text: code }).then(mark).catch(() => {}) }) : null),
    copied,
    h("p", { class: "small", text: "The code holds your progress and money numbers. Only share it with yourself." }));
}

function openRestore() {
  const box = h("textarea", { id: "restore-code", rows: "5", placeholder: "Paste your backup code here (starts with GQ1-)" });
  const err = h("p", { class: "err", role: "alert" });
  openModal("Restore from a backup code",
    h("p", { class: "small", text: "Paste the code you saved. This replaces any progress on this device." }),
    box, err,
    h("button", { class: "btn full", type: "button", id: "restore-go", text: "Restore", onclick: async () => {
      try {
        const next = normalize(await decode(box.value));
        if (!next.profile) throw new Error("That backup has no hero yet.");
        if (S.profile && !confirm("Replace the progress on this device with this backup?")) return;
        S = next;
        closeModal();
        $("onboard").hidden = true;
        start();
        popup("Welcome back!", `${S.profile.hero} is ready to continue the quest.`, "level", art("hero", gearFor(level(S)), "bounce"));
      } catch (e) { err.textContent = e.message || "That code could not be read."; }
    } }));
}

async function wipe() {
  if (!confirm("Wipe all Gold Quest progress on this device?")) return;
  await store.wipe();
  S = blankState();
  showOnboarding();
}

// ---------- onboarding: three short steps ----------
const GOALS = [
  ["🛟", "Emergency fund", 10000], ["🏠", "New home", 30000], ["💍", "Wedding", 30000],
  ["✈️", "Travel", 8000], ["⛓️", "Debt-free", 10000], ["✨", "Something else", 5000],
];
const HABIT_ART = { card: "ghost", online: "goblin", paylater: "slime", instalments: "slime", delivery: "imp" };

function showOnboarding() {
  const ob = $("onboard");
  const d = { goal: GOALS[0], name: GOALS[0][1], target: GOALS[0][2], sav: 0, payday: 25, card: false, cutoff: 24, currency: "RM", habits: new Set(), hero: "" };
  let step = 0;
  const numIn = (id, label, val, extra = {}) => h("label", {}, label, h("input", { id, type: "number", inputmode: "decimal", min: "0", step: "any", value: val, ...extra }));
  const steps = [
    () => [art("hero", [], "bob hero-big"), h("h2", { id: "ob-title", text: "What are you saving for?" }),
      h("p", { class: "lead", text: "Gold Quest turns saving money into an adventure. Three quick questions and you're in." }),
      h("div", { class: "cards", role: "radiogroup", "aria-label": "Saving for" }, GOALS.map(g =>
        h("button", { type: "button", class: "opt goal", role: "radio", "aria-checked": String(d.goal === g), onclick: () => { d.goal = g; d.name = g[0] === "✨" ? "" : g[1]; d.target = g[2]; draw(); } },
          h("span", { class: "emoji", "aria-hidden": "true", text: g[0] }), g[1]))),
      h("div", { class: "field" },
        h("label", { class: "full" }, "Name your goal", h("input", { id: "ob-name", value: d.name, maxlength: "40", placeholder: "e.g. Japan trip", oninput: e => (d.name = e.target.value) })),
        numIn("ob-target", `Target (${d.currency})`, d.target, { oninput: e => (d.target = parseFloat(e.target.value) || 0) }),
        numIn("ob-sav", `Saved so far (${d.currency})`, d.sav || "", { oninput: e => (d.sav = parseFloat(e.target.value) || 0) }))],
    () => [h("h2", { id: "ob-title", text: "When do you get paid?" }),
      h("p", { class: "lead", text: "Your quests follow your money: a camp every week and a check-in every month." }),
      h("div", { class: "field" },
        numIn("ob-payday", "Payday (day of month)", d.payday, { min: "1", max: "28", step: "1", oninput: e => (d.payday = parseInt(e.target.value) || 1) }),
        h("label", {}, "Currency sign", h("input", { id: "ob-cur", value: d.currency, maxlength: "4", oninput: e => (d.currency = e.target.value.trim() || "RM") }))),
      h("label", { class: "check" }, h("input", { type: "checkbox", id: "ob-card", checked: d.card, onchange: e => { d.card = e.target.checked; draw(); } }), "I use a credit card"),
      d.card ? h("div", { class: "field" }, numIn("ob-cutoff", "Statement closes on (day)", d.cutoff, { min: "1", max: "27", step: "1", oninput: e => (d.cutoff = parseInt(e.target.value) || 1) }),
        h("p", { class: "small", text: "Each month you'll check in with your statement and fight the dragon." })) : null],
    () => [h("h2", { id: "ob-title", text: "Which monsters do you fight?" }),
      h("p", { class: "lead", text: "Tap the ones that sound like you. Each brings its own challenges." }),
      h("div", { class: "cards" }, Object.entries(HABITS).map(([k, v]) =>
        h("button", { type: "button", class: "opt monster", role: "checkbox", "aria-checked": String(d.habits.has(k)), onclick: () => { d.habits.has(k) ? d.habits.delete(k) : d.habits.add(k); draw(); } },
          art(HABIT_ART[k]), v.label))),
      h("div", { class: "field" }, h("label", { class: "full" }, "Name your hero (optional)", h("input", { id: "ob-hero", value: d.hero, maxlength: "24", placeholder: "Hero", oninput: e => (d.hero = e.target.value) })))],
  ];

  function finish() {
    const p = defaultProfile();
    p.hero = d.hero.trim() || "Hero";
    p.currency = d.currency;
    p.payday = Math.min(28, Math.max(1, d.payday));
    p.card = d.card;
    p.cutoff = d.card ? Math.min(27, Math.max(1, d.cutoff)) : Math.min(27, Math.max(1, p.payday - 1 || 27));
    p.goal = { name: d.name.trim() || d.goal[1], target: d.target > 0 ? d.target : d.goal[2] };
    p.habits = [...d.habits];
    S = blankState();
    S.profile = p;
    S.sav = d.sav > 0 ? d.sav : 0;
    if (S.sav) S.savHist.push({ t: Date.now(), a: S.sav });
    S.created = Date.now();
    ob.hidden = true;
    location.hash = "today";
    start();
    popup("Your quest begins!", "Meet the Training Dummy: three quick tutorial quests are waiting on the Today screen.", "level", art("dummy", [], "bounce"));
  }

  function draw() {
    const dots = h("div", { class: "dots", "aria-label": `Step ${step + 1} of 3` }, steps.map((_, i) => h("i", { class: i <= step ? "on" : "" })));
    const back = step ? h("button", { class: "btn ghost", type: "button", text: "Back", onclick: () => { step--; draw(); } }) : null;
    const next = h("button", { class: "btn green", type: "button", id: "ob-next", text: step === 2 ? "Begin the quest" : "Continue",
      onclick: () => { if (step === 2) finish(); else { step++; draw(); ob.querySelector("h2")?.focus(); } } });
    ob.replaceChildren(h("div", { class: "steps" }, dots, ...steps[step]().filter(Boolean), h("div", { class: "row end" }, back, next),
      step === 0 ? h("p", { class: "small center" }, "Moving from another phone? ", h("button", { class: "link", type: "button", id: "ob-restore", text: "Restore with a backup code", onclick: openRestore })) : null,
      step === 0 ? h("p", { class: "small center", text: "🔒 Everything stays on this device. No account, no server." }) : null));
    ob.querySelector("h2").tabIndex = -1;
  }
  draw();
  ob.hidden = false;
  ob.querySelector("h2")?.focus();
}

/** Jump somewhere: a tab, a tab field ("me:income", "me:bills"), or an action ("camp", "checkin"). */
function go(target) {
  if (target === "camp") return openCamp();
  if (target === "checkin") return openCheckIn();
  const [tab, field] = target.split(":");
  location.hash = tab;
  showTab();
  setTimeout(() => {
    if (field === "bills") { $("f-bills")?.scrollIntoView({ block: "center" }); $("addbill")?.click(); }
    else if (field) { const el = document.querySelector(`#tab-${tab} [name=${field}]`); el?.scrollIntoView({ block: "center" }); el?.focus(); }
    else if (tab === "chest" && !S.wish.length) $("wname")?.focus();
  }, 60);
}

// ---------- tabs ----------
const TABS = ["today", "quests", "dragon", "chest", "me"];
function showTab() {
  const t = TABS.includes(location.hash.slice(1)) ? location.hash.slice(1) : "today";
  TABS.forEach(x => {
    $("tab-" + x).hidden = x !== t;
    if (x === t) $("nav-" + x).setAttribute("aria-current", "page"); else $("nav-" + x).removeAttribute("aria-current");
  });
}
addEventListener("hashchange", () => { showTab(); scrollTo(0, 0); });
$("mute").onclick = () => { S.settings.sound = !S.settings.sound; setSound(S.settings.sound); render(); save(); play("coin"); };

// ---------- start ----------
function start() {
  setSound(S.settings.sound);
  advance(S);
  ready = true;
  render();
  showTab();
  save();
  store.persist();
}

async function boot() {
  showTab();
  const raw = await store.load();
  if (raw) { try { S = normalize(raw); } catch (e) { S = blankState(); } }
  note(S.profile ? "Welcome back!" : "Welcome, new hero.");
  if (S.profile) start(); else { ready = true; showOnboarding(); }
}

// A new day may start a new week or month while the app sits open in the background.
let lastDay = new Date().toDateString();
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible" || !S.profile) return;
  const today = new Date().toDateString();
  if (today !== lastDay) { lastDay = today; advance(S); render(); save(); }
});

if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});
boot();
