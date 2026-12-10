# M2 BLOCKS — Publish-Ready PWA

An offline-capable number merge puzzle game on a 7×5 grid with three game modes, keyboard & touch controls, sound effects, haptic feedback, and full Progressive Web App (PWA) installability.

## Game Modes

- **Classic**: Original block pool (`2, 4, 8`) with up to **10 Undo** moves.
- **Hard**: Higher-value incoming blocks (`2, 4, 8, 16, 32`) with up to **3 Undo** moves.
- **Expert Survival**: **No Undo**; incoming block difficulty increases every 6 moves across 6 tiers.

Each mode stores its own board state, move count, and best score locally in `localStorage`.

## Controls

- **Touch / Mouse**: Tap or click any column to drop the next block.
- **Keyboard**: Press `1`–`5` to drop directly into a column, or `ArrowLeft` / `ArrowRight` to select a column and `ArrowDown`, `Enter`, or `Space` to drop.

## Local Testing & Verification

Run the automated test suite and PWA readiness checks:

```bash
node tools/test_game.mjs
python3 tools/check_pwa.py
```

Serve locally over HTTP to test Service Worker & PWA installation:

```bash
python3 -m http.server 8080
```

Then open `http://127.0.0.1:8080` in your browser.

## Deploying to GitHub Pages

1. Push all files in this folder to a GitHub repository (the included `.nojekyll` file ensures static assets load as-is).
2. In your repository, go to **Settings → Pages**.
3. Under **Build and deployment**, select **Deploy from a branch**, choose your `main` branch and `/ (root)` folder, then save.
4. Once published, open the `https://<username>.github.io/<repo>/` URL in Chrome/Edge/Safari and install it as an app.
