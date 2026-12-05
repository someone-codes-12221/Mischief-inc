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
  input/
    CameraInput.js
  rendering/
    Camera.js
    DepthSorter.js
    Isometric.js
    Renderer.js
    ViewportManager.js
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

## Rendering and viewport architecture

- **Isometric** owns continuous tile-space to projected screen-space conversion. Its conversion helpers are independent of device resolution and camera state.
- **Camera** is the only camera instance. Position/follow targets use tile-space coordinates; movement and zoom interpolate independently. It supports map bounds, view-aware minimum zoom, focal-point zoom, follow targets, and screen-space shake.
- **ViewportManager** is the single owner of CSS-pixel viewport measurements, DPR-capped canvas backing dimensions, and resize notifications. It listens to `ResizeObserver`, window/orientation changes, and `visualViewport` events. Resizing updates the viewport without recreating the world or camera.
- **Renderer** draws with CSS-pixel logical dimensions, applies the camera transform once per world pass, culls floor tiles, and exposes the viewport object to input. DPR is applied only to the canvas backing store.
- **CameraInput** owns touch/pointer gestures. One-finger camera dragging is opt-in, while two-finger pinch zoom is available by default. Pointer counts and interaction state are available to the debug overlay.
- **DepthSorter** performs stable entity ordering by render layer and projected ground depth.
- **World** contains the demonstration tile map, palette, and static decorative props.
- **Game** connects the renderer, single camera, camera input, and game loop.

World coordinates are fractional tile-space values. The diamond projection is:

```
screenX = (worldX - worldY) * tileWidth / 2
screenY = (worldX + worldY) * tileHeight / 2
```

The camera zoom is uniform, so the diamond geometry is never stretched to match a phone's aspect ratio. Portrait screens show a taller slice of the map; landscape screens show a wider slice.

## Mobile camera controls

### Pinch zoom

Use two fingers anywhere on the game canvas. The world point beneath the pinch midpoint is held in place while zoom eases toward the new scale. When a finger is added or removed, the gesture baseline is recalculated to avoid a sudden jump.

### One-finger camera navigation

Tap **MOVE CAMERA** in the top-right corner to enter camera-navigation mode. While enabled, one-finger dragging pans the camera. Tap **CAMERA: ON** to leave that mode.

Camera dragging is deliberately opt-in so it will not take over future one-finger player movement controls. Pinch zoom remains available in either mode.

The button respects device safe areas. Touch-action restrictions are limited to the game canvas, so browser and accessibility gestures elsewhere on the page are not globally disabled.

### Camera API

Future gameplay code can use the existing camera at `game.renderer.camera`:

```js
const camera = game.renderer.camera;

// Smoothly move the view to a world-space position.
camera.moveTo(18, 12, { immediate: false });

// Follow a player or other entity with tile-space x/y.
camera.follow(player, { offsetX: 0, offsetY: -1 });

// Smoothly zoom around a screen coordinate.
camera.zoomAt(touchX, touchY, 1.25);

// Keep a world position centered while zooming toward it.
camera.zoomTowardsWorld(player.x, player.y, 1.3);

// Trigger future camera feedback.
camera.shake(5, 0.25);
```

The camera clamps zoom to configured bounds and raises its effective minimum when required to keep a bounded world usefully framed. Camera shake is applied in screen pixels and is included in screen/world conversions.

## Debug controls

Debug mode is **off by default**.

- Press **D** on a keyboard to toggle the debug overlay.
- Open the game with `?debug=1` to start with debug enabled; this also works on touch-only devices.
- The overlay shows camera world position, current and target zoom, viewport CSS dimensions, DPR, visible world bounds, visible tile count, active pointer count, and current interaction mode.
- Press **+** or **=** to zoom in and **-** to zoom out.

## Rendering and camera checks

Open `tests/rendering-tests.html` through the local server or the deployed GitHub Pages URL. The browser-side suite checks fractional projection round trips, tile alignment, camera movement and bounds, smooth focal-point zoom, shake-aware coordinate conversion, pointer gesture state transitions, viewport culling, and resize state preservation.

For a manual responsive check:

1. Open the game on an Android browser at a narrow phone width (around 360 CSS pixels).
2. Use two fingers to pinch in and out. The scene point beneath the pinch midpoint should remain nearly stationary.
3. Tap **MOVE CAMERA** and drag with one finger. Tap **CAMERA: ON** to disable one-finger navigation again.
4. Add a second finger while dragging, then lift one finger. The controller should switch between pinch and drag without a large camera jump.
5. Rotate between portrait and landscape, and allow the browser toolbar to expand/collapse. The canvas should resize while the world and camera positions remain intact.
6. Open `?debug=1` to inspect viewport dimensions, DPR, camera position, visible bounds, pointer count, and gesture mode.

The automated page provides reproducible browser-side checks; physical Android testing still needs to be performed on a real device.

## Dependencies

No rendering engine or build system is used. Matter.js is not included yet; it will be introduced when physics integration begins.

## Phase 1 scope

The current scene is an isometric rendering test floor with Canvas-drawn decorative props and mobile camera navigation. It does not include player movement, NPCs, physics interactions, missions, inventory, progression, or the kitchen environment.
