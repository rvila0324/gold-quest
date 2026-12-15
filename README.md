# Gold Quest

A pixel-art RPG that turns saving money into quests, with no daily spend log.

Setup takes three taps: what you're saving for, when you get paid, and which money monsters you fight (online shopping, PayLater, food delivery, the "card bill is next month's problem" feeling). Gold Quest builds quests from your answers. After that you only show up now and then:

- **Weekly camp (30 seconds):** update your savings balance and tick this week's two challenges.
- **Monthly check-in (2 minutes):** when your card statement closes, enter a few totals (the statement, plus what you spent on the habits you picked). Then fight the dragon.

**Your data stays on your device.** There's no account, no server and no tracking. Progress is saved in the browser (IndexedDB). It moves to another device only through a backup code you copy yourself.

## Play

- **On your phone:** open the site, then *Add to Home Screen* (iPhone: Share menu; Android: browser menu → Install app). It works offline after the first visit.
- **On a computer:** open the site in any modern browser. Chrome and Edge offer an install button in the address bar.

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
