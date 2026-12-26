# Chalk Cricket

A phone-first chalkboard scorekeeper for Cricket darts, played on a real board. No accounts, no backend; works offline and installs to the Home Screen.

## Local development

Requires Node 22+.

```bash
npm install
npm run dev                # http://localhost:5173
npm test                   # scoring engine and persistence unit tests
npx playwright install webkit chromium   # once
npm run test:e2e           # production build + browser tests
npm run screenshots        # writes screenshots/
npm run build && npm run preview         # production build at :4173
```

`npm run dev -- --host` lets a phone on the same Wi-Fi open it. Over plain HTTP the service worker and screen wake lock are unavailable; test those on an HTTPS deployment.

## Deploying to Vercel

`vercel.json` already sets the build command, output folder and cache headers.

- **CLI:** `npx vercel` for a preview, `npx vercel --prod` for production.
- **Dashboard:** push to a Git repository, import it at vercel.com/new, and accept the detected Vite settings.

On iPhone, open the site in Safari, then Share → **Add to Home Screen**. The installed app keeps its own storage, separate from the Safari tab, so install before starting a game you care about. A new deployment takes effect after the app has been fully closed and reopened.

## Layout

```
src/engine/   pure rules (engine.ts) and the operation log: undo, redo, winner (game.ts)
src/store/    settings, records, persistence (localStorage)
src/ui/       React components
e2e/          Playwright tests and screenshot script
```

## Rule decisions

- A game is a log of darts; the board is always recomputed from it, so undo and removing an earlier entry are exact.
- A ×2/×3 entry is one dart and one undo step. There is no treble bull.
- A tap that would change nothing is not recorded.
- A player who has closed everything wins as soon as their score is best or tied best, even if another player's dart caused that (possible in Cutthroat). If two qualify at the same instant with equal scores, the next in throwing order from the thrower wins.
- "Play again" rotates the throwing order by one, which also rotates the columns.
- The win tally groups games by the same set of player names.
