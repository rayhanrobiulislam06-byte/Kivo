# M2 BLOCKS — Advanced Edition

## What changed

This update adds three selectable modes while retaining the original 7×5 grid, merge rules, sound toggle, help dialog, offline PWA setup, and voluntary donation page.

### Classic
- Original block distribution: 2, 2, 2, 4, 4, 8.
- Up to 10 Undo actions.
- Uses the existing Classic save and best-score keys, so an existing Classic game and best score are retained.

### Hard
- Incoming block distribution includes 2, 4, 8, 16, and 32, with higher values appearing more often than in Classic.
- Up to 3 Undo actions.
- Has its own saved game and best score.

### Expert Survival
- No Undo.
- The incoming block pool becomes tougher every 6 moves, through six difficulty tiers.
- Has its own saved game and best score.

## Persistence

- Classic continues using `m2blocks:state` and `m2blocks:best`.
- Hard uses `m2blocks:state:hard` and `m2blocks:best:hard`.
- Expert uses `m2blocks:state:expert` and `m2blocks:best:expert`.
- Sound preference remains shared across modes.
- Each mode restores its grid, score, next block, move count, and game-over state.

## Files changed

- `index.html` — mode selector and mode status elements.
- `js/game.js` — mode rules, block pools, undo limits, move progression.
- `js/storage.js` — separate persistence keys per mode, preserving Classic keys.
- `js/ui.js` — mode switching, per-mode HUD and Undo controls.
- `css/style.css` — mode selector and dialog styling.
- `sw.js` — cache version bumped to `m2-blocks-v4`.
- `tools/test_game.mjs` — added mode, persistence, and UI tests.
- `tools/check_pwa.py` — verifies required mode UI elements.
- `PROJECT_BRIEF.md` — updated feature summary.

## Verification

Run from the project directory:

```bash
node tools/test_game.mjs
python3 tools/check_pwa.py
```

Expected results for this build:
- Game tests: 12 passed, 0 failed.
- PWA validation: 5 passed, 0 failed.

These are automated local tests. A final real-device check is still required for Android Chrome, installed PWA update behavior, and offline launch.

## Update on Android / Termux

1. Keep a backup of the current project folder.
2. Extract the Advanced Edition ZIP into a separate folder first.
3. Run both test commands above.
4. Start a local server from the extracted folder:

```bash
python3 -m http.server 8080
```

5. Open `http://127.0.0.1:8080` in Chrome.
6. Switch between all three modes, play several moves in each, refresh, and confirm each mode restores its own board and score.
7. Turn off the internet and confirm the app still opens after the service worker has installed the updated `m2-blocks-v4` cache.

Do not delete the old project until the new build passes real-device checks.
