// Browser smoke test. Serves the folder, plays through onboarding and the main actions,
// then checks that progress survives a reload, backup codes round-trip, and the app opens offline.
// Run: npm run e2e   (needs Playwright and Chromium). SHOTS=dir saves screenshots.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import { spawn } from "node:child_process";

const PORT = 8766, URL = `http://localhost:${PORT}/`;
const shots = process.env.SHOTS || "";
const server = spawn("python3", ["-m", "http.server", String(PORT)], { stdio: "ignore" });
await new Promise(r => setTimeout(r, 800));
const fail = m => { console.error("FAIL:", m); process.exitCode = 1; };
const ok = m => console.log("ok -", m);
const check = (cond, m) => (cond ? ok(m) : fail(m));
const snap = async (page, n) => shots && page.screenshot({ path: `${shots}/${n}.png`, fullPage: true });

const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 400, height: 860 } });
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: URL });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => m.type() === "error" && errors.push(m.text()));
  page.on("dialog", d => d.accept());
  await page.goto(URL);
  const ob = page.locator("#onboard");
  const popOk = async () => { await page.waitForSelector("#pop:not([hidden])"); await page.click("#pok"); };

  await page.waitForSelector("#onboard:not([hidden])");
  ok("onboarding shows on first run");
  await ob.getByRole("radio", { name: /New home/ }).click();
  await page.fill("#ob-sav", "1174");
  await snap(page, "1-step1");
  await page.click("#ob-next");
  await page.fill("#ob-payday", "22");
  await page.check("#ob-card");
  await page.fill("#ob-cutoff", "18");
  await snap(page, "1-step2");
  await page.click("#ob-next");
  for (const n of [/free money/, /Online shopping/, /PayLater/]) await ob.getByRole("checkbox", { name: n }).click();
  await page.fill("#ob-hero", "Kit");
  await snap(page, "1-step3");
  await page.click("#ob-next");
  await popOk();
  check(await ob.isHidden(), "onboarding closes");
  check(await page.locator("#tab-today").isVisible(), "lands on Today");
  check(await page.locator("#today-checkin").isVisible(), "Today offers the first check-in");
  check(await page.locator("#today-camp").isVisible(), "Today offers weekly camp");
  check((await page.locator("#tab-today .q").count()) === 3, "Today shows 3 next quests");
  await snap(page, "2-today");

  // Weekly camp: update savings, tick a challenge
  await page.click("#today-camp");
  await page.fill("#camp-sav", "1300");
  const boxes = page.locator("#modal input[type=checkbox]");
  check((await boxes.count()) === 2, "camp shows 2 weekly challenges");
  await boxes.first().check();
  await snap(page, "3-camp");
  await page.click("#camp-go");
  await page.waitForTimeout(400);
  check((await page.locator("#tab-today").textContent()).includes("Camp done"), "camp marked done");

  // Monthly check-in → dragon battle
  await page.click("#today-checkin");
  const inputs = page.locator("#modal input[data-key]");
  check((await inputs.count()) === 2, "check-in asks for card + online totals");
  await inputs.nth(0).fill("2800");
  await inputs.nth(1).fill("420");
  for (const g of await page.locator("#modal .yn").all()) await g.getByRole("radio", { name: "No" }).click();
  await snap(page, "4-checkin");
  await page.click("#checkin-go");
  await page.waitForSelector("#battle-ok:not([disabled])", { timeout: 8000 });
  await snap(page, "5-battle");
  await page.click("#battle-ok");
  await page.locator("#pop:not([hidden]) #pok").click({ timeout: 1500 }).catch(() => {});
  check(!(await page.locator("#today-checkin").count()), "check-in done for the month");

  // Quest board: pick a savings amount
  await page.click("#nav-quests");
  await snap(page, "6-quests");
  const pickBtn = page.getByRole("button", { name: /Choose: Choose how much to save/ });
  await pickBtn.waitFor({ timeout: 4000 }).catch(() => {});
  if (await pickBtn.count()) {
    await pickBtn.click();
    await page.locator("#modal .pick").first().click();
    await page.waitForTimeout(300);
    ok("picked a savings amount");
  } else fail("no savings picker quest");

  // Dragon tab
  await page.click("#nav-dragon");
  await snap(page, "7-dragon");
  check((await page.locator("#tab-dragon").textContent()).includes("2,800"), "dragon tab shows the battle history");

  // Chest: wishlist
  await page.click("#nav-chest");
  await page.fill("#wname", "Rattan lamp");
  await page.fill("#wprice", "89");
  await page.click("#addwish");
  await page.waitForTimeout(300);
  check((await page.locator("#wish li").count()) === 1, "wish sealed");
  await snap(page, "8-chest");

  // Me + backup code
  await page.click("#nav-me");
  await snap(page, "9-me");
  await page.click("#make-backup");
  const code = await page.inputValue("#backup-code");
  check(/^GQ[01]-/.test(code), "backup code made");
  await page.click("#copy-code");
  check((await page.evaluate(() => navigator.clipboard.readText())) === code, "backup code copied");
  await snap(page, "10-backup");
  await page.keyboard.press("Escape");

  // Reload keeps progress
  await page.reload();
  await page.waitForSelector("#hero:not([hidden])");
  check((await page.locator("#hero").textContent()).includes("Kit"), "progress survives reload");

  // Offline
  await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 5000 }).catch(() => {});
  await ctx.setOffline(true);
  await page.reload();
  check(await page.locator("#tab-me").isVisible(), "opens offline");
  await ctx.setOffline(false);

  // New device: restore from the code
  const ctx2 = await browser.newContext({ viewport: { width: 400, height: 860 } });
  const p2 = await ctx2.newPage();
  p2.on("pageerror", e => errors.push(e.message));
  p2.on("dialog", d => d.accept());
  await p2.goto(URL);
  await p2.click("#ob-restore");
  await p2.fill("#restore-code", code);
  await p2.click("#restore-go");
  await p2.waitForSelector("#pop:not([hidden])");
  await p2.click("#pok");
  check((await p2.locator("#hero").textContent()).includes("Kit"), "restore on a new device");
  await p2.click("#nav-chest");
  check((await p2.locator("#wish li").count()) === 1, "restored wishlist");

  // Old v2 save pasted as raw JSON
  await p2.click("#nav-me");
  await p2.click("#open-restore");
  await p2.fill("#restore-code", JSON.stringify({ done: { s1: false }, sav: 1174, streak: 1, week: "2026-12-13" }));
  await p2.click("#restore-go");
  await p2.waitForSelector("#pop:not([hidden])");
  await p2.click("#pok");
  await p2.click("#nav-chest");
  check((await p2.locator("#savtxt").textContent()).includes("1,174"), "v2 save restores");

  // Bad code is rejected kindly
  await p2.click("#nav-me");
  await p2.click("#open-restore");
  await p2.fill("#restore-code", "hello");
  await p2.click("#restore-go");
  check((await p2.locator("#modal .err").textContent()).length > 5, "bad code shows a message");
  await ctx2.close();

  errors.length ? fail("page errors: " + errors.join(" | ")) : ok("no page errors");
} catch (e) {
  fail(e.stack || e.message);
} finally {
  await browser.close();
  server.kill();
}
