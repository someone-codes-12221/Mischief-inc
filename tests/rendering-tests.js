import Isometric from "../src/rendering/Isometric.js";
import Camera from "../src/rendering/Camera.js";
import DepthSorter from "../src/rendering/DepthSorter.js";
import Renderer from "../src/rendering/Renderer.js";
import World from "../src/world/World.js";

const results = document.getElementById("results");
results.replaceChildren();

function report(name, callback) {
  const item = document.createElement("li");
  try {
    callback();
    item.className = "pass";
    item.textContent = `PASS — ${name}`;
  } catch (error) {
    item.className = "fail";
    item.textContent = `FAIL — ${name}: ${error.message}`;
  }
  results.append(item);
}

function assertNear(actual, expected, epsilon = 1e-9) {
  if (Math.abs(actual - expected) > epsilon) {
    throw new Error(`expected ${expected}, received ${actual}`);
  }
}

report("fractional world ↔ projected coordinate round trips", () => {
  for (let xIndex = -20; xIndex <= 20; xIndex += 1) {
    for (let yIndex = -20; yIndex <= 20; yIndex += 1) {
      const x = xIndex / 3 + 0.137;
      const y = yIndex / 5 - 0.219;
      const screen = Isometric.worldToScreen(x, y, 64, 32);
      const world = Isometric.screenToWorld(screen.x, screen.y, 64, 32);
      assertNear(world.x, x);
      assertNear(world.y, y);
    }
  }
});

report("tile helpers preserve fractional tile positions", () => {
  const screen = Isometric.tileToScreen(4.25, 7.75, 64, 32);
  const tile = Isometric.screenToTile(screen.x, screen.y, 64, 32);
  assertNear(tile.x, 4.25);
  assertNear(tile.y, 7.75);
});

report("adjacent tile corners share exact projected edges", () => {
  const origin = Isometric.tileToScreen(4, 7, 64, 32);
  const east = Isometric.tileToScreen(5, 7, 64, 32);
  const south = Isometric.tileToScreen(4, 8, 64, 32);
  assertNear(east.x - origin.x, 32);
  assertNear(east.y - origin.y, 16);
  assertNear(south.x - origin.x, -32);
  assertNear(south.y - origin.y, 16);
});

report("camera screen ↔ world conversion on portrait and landscape viewports", () => {
  const camera = new Camera({ x: 14.25, y: 16.75, zoom: 1.15 });
  const viewports = [
    { width: 360, height: 800 },
    { width: 844, height: 390 },
    { width: 768, height: 1024 }
  ];
  for (const viewport of viewports) {
    const worldPoint = { x: 19.375, y: 11.625 };
    const screen = camera.worldToScreen(worldPoint.x, worldPoint.y, viewport, 64, 32);
    const world = camera.screenToWorld(screen.x, screen.y, viewport, 64, 32);
    assertNear(world.x, worldPoint.x);
    assertNear(world.y, worldPoint.y);
  }
});

report("camera interpolation and target following", () => {
  const camera = new Camera({ x: 2, y: 3, smoothing: 12 });
  const target = { x: 12, y: 13 };
  camera.follow(target);
  camera.update(1 / 60);
  if (!(camera.x > 2 && camera.x < 12 && camera.y > 3 && camera.y < 13)) {
    throw new Error("camera did not smoothly interpolate toward its target");
  }
  for (let step = 0; step < 120; step += 1) camera.update(1 / 60);
  assertNear(camera.x, 12, 1e-3);
  assertNear(camera.y, 13, 1e-3);
});

report("camera clamps world bounds and zoom limits", () => {
  const camera = new Camera({
    x: 5, y: 5, minZoom: 0.6, maxZoom: 1.4,
    bounds: { minX: 0, minY: 0, maxX: 20, maxY: 18 }
  });
  camera.setPosition(50, -10);
  assertNear(camera.x, 20);
  assertNear(camera.y, 0);
  camera.setZoom(3);
  assertNear(camera.zoom, 1.4);
  camera.setZoom(0.1);
  assertNear(camera.zoom, 0.6);
});

report("depth sorter honours layers and preserves equal-depth order", () => {
  const sorter = new DepthSorter();
  const background = { id: "background", x: 20, y: 20, renderLayer: -1 };
  const first = { id: "first", x: 4, y: 5, renderLayer: 0 };
  const second = { id: "second", x: 3, y: 6, renderLayer: 0 };
  const foreground = { id: "foreground", x: 0, y: 0, renderLayer: 1 };
  const sorted = sorter.sort([first, background, second, foreground]);
  const ids = sorted.map((entity) => entity.id).join(",");
  if (ids !== "background,first,second,foreground") {
    throw new Error(`unexpected stable order: ${ids}`);
  }
});

report("world map dimensions can be configured", () => {
  const smallWorld = new World({ columns: 8, rows: 12, tileWidth: 48, tileHeight: 24 });
  if (
    smallWorld.grid.columns !== 8 || smallWorld.grid.rows !== 12
    || smallWorld.grid.tileWidth !== 48 || smallWorld.grid.tileHeight !== 24
    || smallWorld.tiles.length !== 12 || smallWorld.tiles[0].length !== 8
  ) {
    throw new Error("configured map dimensions were not applied");
  }
});

report("renderer culls off-viewport tiles and preserves camera on resize", () => {
  const canvas = document.getElementById("renderer-probe");
  const renderer = new Renderer(canvas);
  try {
    const world = new World();
    renderer.setWorld(world);
    renderer.resize();
    renderer.render(world);
    const portraitVisible = renderer.visibleTileCount;
    if (!(portraitVisible > 0 && portraitVisible < world.grid.columns * world.grid.rows)) {
      throw new Error(`portrait culling count was not a visible subset: ${portraitVisible}`);
    }

    renderer.camera.setPosition(12.25, 13.75);
    const cameraBefore = { x: renderer.camera.x, y: renderer.camera.y };
    canvas.style.width = "844px";
    canvas.style.height = "390px";
    renderer.resize();
    renderer.render(world);
    if (renderer.camera.x !== cameraBefore.x || renderer.camera.y !== cameraBefore.y) {
      throw new Error("camera position changed during viewport resize");
    }
    const landscapeVisible = renderer.visibleTileCount;
    if (!(landscapeVisible > 0 && landscapeVisible < world.grid.columns * world.grid.rows)) {
      throw new Error(`landscape culling count was not a visible subset: ${landscapeVisible}`);
    }
  } finally {
    renderer.destroy();
  }
});

const failures = results.querySelectorAll(".fail").length;
const summary = document.createElement("p");
summary.textContent = failures === 0
  ? `All ${results.children.length} checks passed.`
  : `${failures} check(s) failed.`;
summary.className = failures === 0 ? "pass" : "fail";
document.body.append(summary);
