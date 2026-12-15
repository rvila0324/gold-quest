# Gold Quest

A pixel-art RPG that turns saving money into quests.

Setup takes three taps: what you're saving for, when you get paid, and which money monsters you fight (online shopping, PayLater, food delivery, the "card bill is next month's problem" feeling). It builds quests from your answers. The rest (pay, bills, limits) is learned as you play: scouting quests ask for it when it's useful, and suggest amounts from your own spending. Log each spend to fight the monthly dragon, seal impulse buys until payday, and level up your hero as your habits change.

**Your data stays on your device.** No account, no server, no tracking. Progress is saved in the browser (IndexedDB) and moves between devices only when you export and import it.

## Play

- **On your phone:** open the site, then *Add to Home Screen* (iPhone: Share menu; Android: browser menu → Install app). It works offline after the first visit.
- **On a computer:** open the site in any modern browser. Chrome and Edge offer an install button in the address bar.

## How it works

| | |
|---|---|
| **Today** | Home screen: what matters now (payday, cut-off, unsealed wishes, Sunday camp), your next 3 quests, and a quick spend log. |
| **Hero** | Earns XP and levels (Rookie → Mythic Saver) and gets gear as it grows: sword, shield, helmet, cape, crown, gold armour. |
| **Quest board** | Monsters made from your habits. Tick a quest to attack. |
| **Monthly raid** | The dragon attacks on your statement cut-off day. Your HP is your monthly spend limit, and every logged spend is a hit. Survive the month for +100 XP. |
| **Shields** | Optional caps per spend type, such as online shopping or food delivery. |
| **Treasure chest** | Your savings against your goal, plus a weekly "Sunday camp" check-in streak. |
| **Cursed wishlist** | Seal a want until the next payday. Then buy it (it's logged) or banish it for +20 XP. |
| **Achievements** | Badges for setup, streaks, PayLater-free, savings milestones, dragon slaying and more. |

### Quests that adapt to you

Quests are generated on the device by simple rules (`js/quests.js`). No AI and no network.

- **Tutorial and scouting quests** teach the game and fill in your profile. They tick themselves when done, for example logging spends on 7 different days.
- **No guessed numbers.** Savings amounts, limits and caps are chosen from suggestions: a small % of pay for savings, and your own 30-day spending pace for caps once you've logged a week.
- **Savings ladder:** keep your savings untouched for a month and a quest offers a small raise (+RM50 or +RM100), never past what's left after bills.
- **Start quests** come from the habits you pick, such as "Turn off PayLater" or "No online orders between cut-off and payday".
- **Monthly quests** arrive every statement month: savings untouched, card bill lower than last month, and each cap you set.
- **Automatic quests** (dashed boxes) are judged from your battle log when the month closes, so you can't fudge them.
- **Adaptive quests** use last month's log:
  - **Went over a cap?** A *Comeback* bonus quest.
  - **Spent well under a cap?** A quest to lower it.
  - **Biggest spend type with no cap?** A 10% trim challenge.
  - **Lost to the dragon?** A comeback raid.
- **A month with nothing logged** is skipped, not counted as a win.

## Moving your progress

*Me → Your data → Export progress* saves a `.json` file. On the other device, choose *Import progress*, or *I have a save file* on first run. Saves from the original single-file v2 game import too.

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
js/quests.js          quest generator, month judging
js/state.js           save format, levels, badges, v2 migration, import checks
js/dates.js           statement month / payday / week rules
js/store.js           IndexedDB storage
js/art.js             12×12 pixel sprites and gear
js/sound.js           Web Audio sound effects
sw.js                 offline cache
```

### Deploy on GitHub Pages

Settings → Pages → *Deploy from a branch* → `main` / root. The app uses relative paths, so it works under `https://<user>.github.io/<repo>/`.

## Roadmap

- Goal story packs: chapters that unlock rooms on a pixel map (first pack: moving into a new home)
- Monthly report: spend by type, month against month
- Reminders for cut-off day, payday and Sunday camp
- Side-quest income log
- Light theme and bigger text option

## Fonts

[Pixelify Sans](https://fonts.google.com/specimen/Pixelify+Sans) and [Atkinson Hyperlegible](https://fonts.google.com/specimen/Atkinson+Hyperlegible) are under the SIL Open Font License. They are bundled in `fonts/`, so the app makes no third-party requests.

## License

MIT
