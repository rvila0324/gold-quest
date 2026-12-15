// Browser smoke test. Serves the folder, plays through onboarding and the main actions,
// then checks that progress survives a reload and the app opens offline.
// Run: npm run e2e   (needs Playwright and Chromium)
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

const PORT = 8766, URL = `http://localhost:${PORT}/`;
const shots = process.env.SHOTS || "";
const server = spawn("python3", ["-m", "http.server", String(PORT)], { stdio: "ignore" });
await new Promise(r => setTimeout(r, 800));
const fail = m => { console.error("FAIL:", m); process.exitCode = 1; };
const ok = m => console.log("ok -", m);

const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 400, height: 860 }, acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => m.type() === "error" && errors.push(m.text()));
  await page.goto(URL);

  await page.waitForSelector("#onboard:not([hidden])");
  ok("onboarding shows on first run");
  const ob = page.locator("#onboard");
  await ob.locator("[name=hero]").fill("Mun");
  await ob.locator("[name=payday]").fill("22");
  await ob.locator("[name=cutoff]").fill("18");
  await ob.locator("[name=income]").fill("6000");
  await ob.locator("[name=goalTarget]").fill("10000");
  await ob.locator("[name=sav]").fill("1174");
  for (const h of ["card", "online", "paylater"]) await ob.locator(`[name=habit][value=${h}]`).check();
  await ob.locator("[name=limit]").fill("3000");
  await ob.locator("[name=capOnline]").fill("500");
  await ob.getByRole("button", { name: "+ Add commitment" }).click();
  await ob.locator("[name=cn]").last().fill("Rent");
  await ob.locator("[name=ca]").last().fill("1300");
  if (shots) await page.screenshot({ path: `${shots}/1-onboarding.png`, fullPage: true });
  await ob.getByRole("button", { name: "Begin the quest" }).click();
  await page.locator("#pok").click();
  if (!(await page.locator("#onboard").isHidden())) fail("onboarding should close");

  const quests = await page.locator(".q").count();
  quests >= 8 ? ok(`${quests} quests generated`) : fail(`only ${quests} quests`);
  if (shots) await page.screenshot({ path: `${shots}/2-quests.png`, fullPage: true });

  // Tick the auto-transfer quest
  await page.locator(".q", { hasText: "auto-transfer" }).click();
  (await page.locator("#hero").textContent()).includes("50 XP") ? ok("ticking a quest gives XP") : fail("XP not shown");

  // Log a spend
  await page.click("#nav-raid");
  await page.fill("#amt", "45.90");
  await page.selectOption("#cat", "Online shopping");
  await page.click("#addspend");
  (await page.locator("#log").textContent()).includes("RM45.90") ? ok("spend logged") : fail("spend missing");
  (await page.locator("#tab-raid").textContent()).includes("RM454.10 of RM500 shield left") ? ok("online shield updated") : fail("shield text");
  await page.locator(".chip").first().click();
  (await page.locator("#log li").count()) === 2 ? ok("quick add works") : fail("quick add");
  if (shots) await page.screenshot({ path: `${shots}/3-raid.png`, fullPage: true });

  // Wishlist
  await page.click("#nav-chest");
  await page.fill("#wname", "Rattan lamp");
  await page.fill("#wprice", "89");
  await page.click("#addwish");
  (await page.locator("#wish").textContent()).includes("until 22 Dec") ? ok("wish sealed until payday") : fail("wish seal date");
  await page.getByRole("button", { name: "Banish Rattan lamp" }).click();
  (await page.locator("#hero").textContent()).includes("70 XP") ? ok("banish gives +20 XP") : fail("banish XP");
  await page.click("#camp");
  if (shots) await page.screenshot({ path: `${shots}/4-chest.png`, fullPage: true });

  // Reload keeps progress
  await page.waitForTimeout(300);
  await page.reload();
  await page.waitForSelector("#hero .lv");
  (await page.locator("#hero").textContent()).includes("70 XP") ? ok("progress survives reload (IndexedDB)") : fail("lost progress on reload");

  // Export
  await page.click("#nav-me");
  if (shots) await page.screenshot({ path: `${shots}/5-me.png`, fullPage: true });
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Export progress" }).click()]);
  const path = await dl.path();
  ok("export downloads " + dl.suggestedFilename());

  // Offline: service worker serves the app
  await page.waitForFunction(() => navigator.serviceWorker.controller || navigator.serviceWorker.ready.then(() => true));
  await page.reload();
  await ctx.setOffline(true);
  await page.reload();
  (await page.locator("h1").textContent()) === "Gold Quest" ? ok("opens offline") : fail("offline load");
  await ctx.setOffline(false);

  // Import into a fresh browser
  const ctx2 = await browser.newContext({ viewport: { width: 400, height: 860 } });
  const p2 = await ctx2.newPage();
  await p2.goto(URL);
  await p2.waitForSelector("#onboard:not([hidden])");
  const [chooser] = await Promise.all([p2.waitForEvent("filechooser"), p2.getByRole("button", { name: "I have a save file" }).click()]);
  await chooser.setFiles(path);
  await p2.locator("#pok").click();
  (await p2.locator("#hero").textContent()).includes("70 XP") ? ok("import on a new device restores progress") : fail("import");

  // v2 import
  const ctx3 = await browser.newContext({ viewport: { width: 400, height: 860 } });
  const p3 = await ctx3.newPage();
  await p3.goto(URL);
  await p3.waitForSelector("#onboard:not([hidden])");
  mkdirSync("/tmp/gq", { recursive: true });
  writeFileSync("/tmp/gq/v2.json", JSON.stringify({ done: { s1: false }, sav: 1174, streak: 1, week: "2026-12-13" }));
  const [ch3] = await Promise.all([p3.waitForEvent("filechooser"), p3.getByRole("button", { name: "I have a save file" }).click()]);
  await ch3.setFiles("/tmp/gq/v2.json");
  (await p3.locator("#pbody").textContent()).includes("v2") ? ok("v2 save imports") : fail("v2 import");
  await p3.locator("#pok").click();
  await p3.click("#nav-chest");
  (await p3.inputValue("#sav")) === "1174" ? ok("v2 savings carried over") : fail("v2 savings");

  errors.length ? fail("page errors: " + errors.join(" | ")) : ok("no console errors");
} finally {
  await browser.close();
  server.kill();
}
