# Shelf Sort

A drag-and-drop shelf sorting puzzle for phones. Drag shop items between shelves; three of a kind on a shelf clear, and items waiting at the back slide forward when a shelf empties. 40 levels with locked shelves and mystery boxes. Installable and playable offline.

Play: https://sayoufhoussam9-collab.github.io/shelf-sort/

## Layout
- `src/game.html` game page template, `src/core.js` rules + solver, `src/icons/`
- `levels/levels.json` the 40 levels (each checked solvable within its move limit)
- `tools/build.js` builds `dist/` (page, manifest, service worker), `tools/check-levels.js` verifies levels, `tools/gen.js` generates new levels
- `.github/workflows/pages.yml` deploys `dist/` to GitHub Pages on every push to `main`

## Commands
    npm run build    # -> dist/
    npm run check    # every level solvable within its limit
