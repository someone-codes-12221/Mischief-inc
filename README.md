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

All project references are relative, so the site works from a repository subdirectory URL such as `https://OWNER.github.io/REPOSITORY/`.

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
    DepthSorter.js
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
tests/
  rendering-tests.html
  rendering-tests.js
```

## Rendering architecture

- **Isometric** owns the diamond projection and inverse projection. World positions are continuous tile-space coordinates; helpers support fractional positions and are independent of the camera and display resolution.
- **Camera** owns world-space position, smooth target following, zoom limits, map bounds, and screen/world conversion. Its position and follow target are tile-space coordinates.
- **DepthSorter** performs stable ordering by explicit render layer and then by the projected ground position. Sprite visual centers do not affect depth.
- **Renderer** owns the Canvas 2D context, device-pixel-ratio backing store, viewport culling, floor tiles, sprites, primitive props, and optional debug overlays. Drawing dimensions are CSS-pixel logical units; DPR only scales the backing bitmap.
- **World** contains the demonstration tile map, palette, and static decorative props.
- **Game** updates the world and camera and preserves both when the viewport changes.

The isometric projection is:

```
screenX = (worldX - worldY) * tileWidth / 2
screenY = (worldX + worldY) * tileHeight / 2
```

The inverse projection is provided by `Isometric.screenToWorld()`. The older `toScreen()` and `toWorld()` names remain as compatibility aliases.

### Debug and camera controls

Debug mode is **off by default**.

- Press **D** on a keyboard to toggle debug overlays.
- Open the game with `?debug=1` to start in debug mode (also works on a touch-only device).
- Debug mode shows tile coordinates, camera position, the world coordinate at screen center, screen center, visible tile count, zoom, and a camera-center crosshair.
- Press **+` or `=`** to zoom in; press **-`** to zoom out. Zoom is clamped by the camera configuration.

Camera movement and following are exposed through `game.renderer.camera`. For example, future gameplay code can call `camera.follow(player)`; player positions must use the same tile-space world coordinates as the map.

## Rendering checks

Open `tests/rendering-tests.html` through the local server or the deployed GitHub Pages URL. The page runs round-trip checks for fractional isometric coordinates, camera conversions at phone/tablet viewports, and stable depth sorting.

For a manual responsive check, open the game on an Android browser, rotate between portrait and landscape, and resize the browser. The floor should keep its proportions, the canvas should remain sharp, and the camera/world state should remain unchanged. Try `?debug=1` to inspect culling and coordinate values.

## Dependencies

No rendering engine or build system is used. Matter.js is not included yet; it will be introduced when physics integration begins.

## Phase 1 scope

The current scene is an isometric rendering test floor with a small set of Canvas-drawn props. It does not include player movement, NPCs, physics interactions, missions, inventory, progression, or the kitchen environment.
