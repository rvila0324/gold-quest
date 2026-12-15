# Gold Quest

![Gold Quest: a pixel-art RPG that turns saving money into quests](docs/banner.png)

**A free pixel-art game that helps you spend less and save toward a goal.** Your money habits become monsters, and each month your card statement is a dragon to beat.

### ▶ [Play now: rvila0324.github.io/gold-quest](https://rvila0324.github.io/gold-quest/)

No sign-up and no download. It works on any phone or computer, and offline once installed.

## What is it?

Budget apps ask you to log every coffee. Most people stop after a week. Gold Quest asks for much less:

1. **Set up in three taps:** what you're saving for (a home, a trip, an emergency fund…), when you get paid, and which money monsters you fight: online shopping, PayLater, food delivery, or the "card bill is next month's problem" feeling.
2. **Weekly camp (30 seconds):** update your savings balance and tick this week's two challenges, like *"No online orders this week"*.
3. **Monthly check-in (2 minutes):** when your card statement closes, enter a few totals and fight the dragon. Stay within your limit to win.

Quests change based on how you did. Went over your shopping cap? You get a comeback quest. Doing well? It offers a lower cap, or a small raise to your monthly savings. Your hero levels up and unlocks gear along the way.

**Your data stays on your device.** There's no account, no server, no ads and no tracking. Progress is saved in your browser. It moves to another device only through a backup code you copy yourself.

## Screenshots

| Today | Quest board | Monthly check-in | Dragon battle | Treasure chest |
|:-:|:-:|:-:|:-:|:-:|
| ![Today screen](docs/screenshots/today.png) | ![Quest board](docs/screenshots/quests.png) | ![Monthly check-in](docs/screenshots/checkin.png) | ![Dragon battle](docs/screenshots/battle.png) | ![Treasure chest](docs/screenshots/chest.png) |
| What to do now | Quests grouped by monster | A few totals a month | Within your limit? You win | Savings goal and wishlist |

## Install it like an app

- **iPhone:** open the link in Safari → Share → *Add to Home Screen*.
- **Android:** open the link in Chrome → menu → *Install app*.
- **Computer:** open the link in any modern browser. Chrome and Edge offer an install button in the address bar.

It works offline after the first visit.

## How it works

| | |
|---|---|
| **Today** | Shows what to do now: the monthly check-in when it's due, weekly camp, payday and cut-off reminders, and your next 3 quests. |
| **Quests** | The board groups quests by monster, and each quest you finish hits that monster. |
| **Dragon** | Each statement month is a battle. Your HP is your card limit. At check-in, if the statement is within it, you win +100 XP. With no limit set, the first month is a scouting run and after that you only need to beat last month. |
| **Shields** | Optional monthly caps for online shopping and food delivery, checked at the check-in. |
| **Chest** | Your savings against your goal, a weekly camp streak, and the Cursed wishlist. You seal a want until the next payday, then buy it or banish it for +20 XP. |
| **Hero** | Earns XP and levels (Rookie → Mythic Saver), and gets gear as it grows: sword, shield, helmet, cape, crown, gold armour. |

### Quests that adapt to you

Quests are generated on the device by simple rules (`js/quests.js`). No AI and no network.

- **Tutorial and scouting quests** teach the game and fill in your profile as you go: pay, bills, limits.
- **No guessed numbers.** You choose savings amounts, limits and caps from suggestions: a small % of pay for savings, and last month's real totals for caps.
- **Weekly challenges:** two short, time-boxed goals each week, such as "No online orders this week" or "Unsubscribe from 3 shop newsletters". They're fresh every Sunday, with no repeats from last week.
- **Monthly quests:** keep savings untouched, get the card statement lower than last month, and stay under each cap. The check-in judges them, so there's nothing to track day by day.
- **Adaptive quests** use your last check-in:
  - **Went over a cap?** A *Comeback* quest.
  - **Well under a cap?** An offer to lower it.
  - **No cap yet?** A 10% trim challenge.
  - **Lost to the dragon?** A comeback raid.
  - **Savings untouched?** A savings ladder offers a small raise (+RM50 or +RM100), never past what's left after bills.
- **Skipped a check-in?** That month's quests close as missed, not lost, and you can pick up from the next one.

## Moving to another device

*Me → Backup → Make a backup code* gives you a short text code. Copy it and keep it somewhere safe (send it to yourself on WhatsApp or email, or paste it into Notes). On the new device, tap *Restore with a backup code* on the first screen and paste it in. Old v2 and v3 saves restore too.

## Develop

No build step and no dependencies. It's plain HTML, CSS and ES modules.

```sh
npm run serve        # http://localhost:8080
npm test             # logic tests (Node 20+)
npm run e2e          # browser test (needs Playwright + Chromium)
python3 tools/make-icons.py   # redraw the app icons
node tools/screenshots.mjs    # retake README screenshots (demo data)
```

When you change any app file, bump `VERSION` in `sw.js` so installed copies update.

```
index.html            page shell
css/app.css           styles
js/main.js            UI and events
js/quests.js          quest generator, weekly challenges, check-in judging
js/state.js           save format, levels, badges, v2/v3 migration, import checks
js/backup.js          backup codes (gzip + base64)
js/dates.js           statement month / payday / week rules
js/store.js           IndexedDB storage
js/art.js             12×12 pixel sprites and gear
js/sound.js           Web Audio sound effects
sw.js                 offline cache
```

### Deploy on GitHub Pages

Settings → Pages → *Deploy from a branch* → `main` / root. The app uses relative paths, so it works under `https://<user>.github.io/<repo>/`.

## Roadmap

- Goal story packs: chapters that unlock rooms on a map (first pack: moving into a new home)
- Monthly report: month against month
- Reminders for cut-off day, payday and weekly camp
- Statement import from bank CSV files
- Side-quest income log

## Fonts

[Pixelify Sans](https://fonts.google.com/specimen/Pixelify+Sans) and [Atkinson Hyperlegible](https://fonts.google.com/specimen/Atkinson+Hyperlegible) are under the SIL Open Font License. They're bundled in `fonts/`, so the app makes no third-party requests.

## License

MIT
