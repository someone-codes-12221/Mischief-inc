# MISCHIEF INC.

A mobile-first, 2D isometric comedy sandbox built with HTML, CSS, vanilla JavaScript ES modules, and Canvas 2D. The project is designed for static hosting on GitHub Pages.

## Run locally

No build step or package installation is required. Because the game uses JavaScript modules, serve the repository through a local static HTTP server rather than opening `index.html` with a `file://` URL.

For example, with Python installed:

```bash
python -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000).

## GitHub Pages deployment

1. Push the project to the repository's `main` branch.
2. Open **Settings → Pages** in the GitHub repository.
3. Under **Build and deployment**, select **Deploy from a branch**.
4. Select `main` and the `/ (root)` folder, then save.
5. Open the published Pages URL after deployment completes.

All project references are relative (for example, `./src/main.js`), so the site works from a repository subdirectory URL such as `https://OWNER.github.io/REPOSITORY/`.

## Project layout

```
index.html
manifest.json
README.md
.nojekyll
src/
  main.js
  core/
    AssetLoader.js
    Config.js
    Game.js
    GameLoop.js
  rendering/
    Camera.js
    Isometric.js
    Renderer.js
  world/
    World.js
  ui/
    UIManager.js
styles/
  main.css
assets/
  sprites/
  audio/
  fonts/
```

## Architecture notes

- **Game** coordinates initialization, resize handling, and lifecycle.
- **GameLoop** owns the single animation-frame loop and provides bounded delta-time updates.
- **Renderer** maps a fixed logical canvas to the available display area, accounting for device pixel ratio.
- **Camera** provides the viewport-to-world transform boundary for future camera work.
- **Isometric** contains reusable grid/world projection helpers.
- **World** supplies the initial test-scene data.
- **UIManager** owns loading, status, and error presentation.
- **AssetLoader** provides a small reusable asset-loading boundary.

Matter.js is intentionally not bundled in Phase 1. It will be introduced when the physics task begins; there is no physics simulation or gameplay in this foundation.

## Controls and accessibility

The game viewport prevents touch scrolling and browser gestures only while interacting with the gameplay surface. The page does not globally disable browser zoom or accessibility gestures. The canvas resizes for portrait and landscape layouts while keeping its logical coordinate system independent of physical pixels.

## Phase 1 scope

This foundation renders a warm test scene, title, isometric floor grid, and status indicator. It does not include player movement, NPCs, missions, physics interactions, or gameplay systems.
