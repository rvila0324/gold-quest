// Takes the README screenshots with a made-up demo player (no real data).
// Run: node tools/screenshots.mjs   → docs/screenshots/*.png
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";

const PORT = 8767, URL = `http://localhost:${PORT}/`, OUT = "docs/screenshots";
mkdirSync(OUT, { recursive: true });
const server = spawn("python3", ["-m", "http.server", String(PORT)], { stdio: "ignore" });
await new Promise(r => setTimeout(r, 800));

// Statement months are relative to today, so the demo always has a check-in due.
const now = new Date(), key = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
const ago = n => key(new Date(now.getFullYear(), now.getMonth() - n, 1));
const demo = {
  version: 4,
  profile: {
    hero: "Ash", currency: "RM", payday: 25, cutoff: 10, income: 5000, autosave: 500, card: true, limit: 2500,
    caps: { online: 400 }, goal: { name: "New home", target: 30000 },
    habits: ["card", "online", "paylater", "delivery"],
    commitments: [{ id: "a", n: "Rent", a: 1500 }, { id: "b", n: "Car loan", a: 900 }],
  },
  sav: 8400, streak: 6, wins: 2, banished: 3,
  months: {
    [ago(3)]: { card: 3100, online: 620, dipped: false, newPL: false, at: 1 },
    [ago(2)]: { card: 2700, online: 450, dipped: false, newPL: false, at: 1 },
  },
  wish: [{ id: "w1", n: "Mechanical keyboard", p: 420, u: Date.now() + 9 * 864e5 }],
  created: Date.now() - 90 * 864e5,
};

const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on("dialog", d => d.accept());
  await page.goto(URL);
  await page.click("#ob-restore");
  await page.fill("#restore-code", JSON.stringify(demo));
  await page.click("#restore-go");
  await page.waitForSelector("#pop:not([hidden])");
  await page.click("#pok");
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(800);
  const shot = async n => { await page.waitForTimeout(500); await page.screenshot({ path: `${OUT}/${n}.png` }); };

  await shot("today");
  await page.click("#nav-quests");
  await page.evaluate(() => scrollTo(0, 300));
  await shot("quests");
  await page.click("#nav-today");
  await page.click("#today-checkin");
  const inputs = page.locator("#modal input[data-key]");
  const vals = ["2300", "350", "120"];
  for (let i = 0; i < await inputs.count(); i++) await inputs.nth(i).fill(vals[i] || "0");
  for (const g of await page.locator("#modal .yn").all()) await g.getByRole("radio", { name: "No" }).click();
  await shot("checkin");
  await page.click("#checkin-go");
  await page.waitForSelector("#battle-ok:not([disabled])", { timeout: 8000 });
  await shot("battle");
  await page.click("#battle-ok");
  // Close any level-up or badge popups.
  for (let i = 0; i < 5; i++) await page.locator("#pop:not([hidden]) #pok").click({ timeout: 1500 }).catch(() => {});
  await page.click("#nav-chest");
  await page.evaluate(() => scrollTo(0, 0));
  await shot("chest");
  console.log("saved to", OUT);
} finally {
  await browser.close();
  server.kill();
}
