import Config from "../core/Config.js";
import Isometric from "./Isometric.js";
import Camera from "./Camera.js";
import DepthSorter from "./DepthSorter.js";
import ViewportManager from "./ViewportManager.js";

/**
 * Canvas renderer for the isometric world.
 *
 * Canvas drawing coordinates are CSS-pixel logical units. The backing store
 * alone is multiplied by devicePixelRatio, so world coordinates never depend
 * on phone resolution.
 */
export default class Renderer {
  constructor(canvas, { debug = Config.debug } = {}) {
    if (!(canvas instanceof HTMLCanvasElement)) {
      throw new TypeError("Renderer requires a canvas element.");
    }
    this.canvas = canvas;
    this.context = canvas.getContext("2d", { alpha: false });
    if (!this.context) throw new Error("Canvas 2D context is unavailable.");

    const queryDebug = typeof window !== "undefined"
      && new URLSearchParams(window.location.search).get("debug") === "1";
    this.debug = Boolean(debug || queryDebug);
    this.tileWidth = Config.rendering.tileWidth;
    this.tileHeight = Config.rendering.tileHeight;
    this.pixelRatio = 1;
    this.viewport = null;
    this.viewportManager = new ViewportManager(canvas, {
      pixelRatioCap: Config.mobile.pixelRatioCap
    });
    this.viewport = this.viewportManager.viewport;
    this.camera = new Camera({
      zoom: Config.rendering.initialZoom,
      minZoom: Config.rendering.minZoom,
      maxZoom: Config.rendering.maxZoom
    });
    this.depthSorter = new DepthSorter();
    this.visibleTileCount = 0;
    this.world = null;

    // Separate scratch values prevent a camera conversion from overwriting a
    // tile center that is still being used to draw the current diamond.
    this.tilePointScratch = { x: 0, y: 0 };
    this.screenPointScratch = { x: 0, y: 0 };
    this.worldPointScratch = { x: 0, y: 0 };
    this.cameraCenterScratch = { x: 0, y: 0 };
    this.viewCornerA = { x: 0, y: 0 };
    this.viewCornerB = { x: 0, y: 0 };
    this.viewCornerC = { x: 0, y: 0 };
    this.viewCornerD = { x: 0, y: 0 };
    this.visibleTileBounds = { startX: 0, endX: -1, startY: 0, endY: -1 };
    this.projectedViewBounds = { left: 0, right: 0, top: 0, bottom: 0 };
    this.visibleWorldBounds = { minX: 0, maxX: 0, minY: 0, maxY: 0 };
    this.inputController = null;
    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleViewportResize = this.handleViewportResize.bind(this);

    this.camera.setViewport(this.viewport, this.tileWidth, this.tileHeight);
    window.addEventListener("keydown", this.handleKeyDown);
    this.viewportManager.start(this.handleViewportResize);
    this.pixelRatio = this.viewport.pixelRatio;
  }

  setWorld(world) {
    if (!world || !world.grid) throw new TypeError("Renderer.setWorld requires a world with a grid.");
    this.world = world;
    this.tileWidth = world.grid.tileWidth || Config.rendering.tileWidth;
    this.tileHeight = world.grid.tileHeight || Config.rendering.tileHeight;
    this.camera.setBounds({
      minX: 0,
      minY: 0,
      maxX: world.grid.columns,
      maxY: world.grid.rows
    });
    this.camera.setPosition(world.grid.columns / 2, world.grid.rows / 2);
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const width = Math.max(1, rect.width || window.innerWidth);
    const height = Math.max(1, rect.height || window.innerHeight);
    const coarsePointer = window.matchMedia
      ? window.matchMedia(Config.mobile.touchDetectionMediaQuery).matches
      : false;
    const ratioLimit = coarsePointer ? Config.mobile.pixelRatioCap : 3;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, ratioLimit);
    this.viewport.width = width;
    this.viewport.height = height;

    const backingWidth = Math.max(1, Math.round(width * this.pixelRatio));
    const backingHeight = Math.max(1, Math.round(height * this.pixelRatio));
    if (this.canvas.width !== backingWidth || this.canvas.height !== backingHeight) {
      this.canvas.width = backingWidth;
      this.canvas.height = backingHeight;
    }
    // Resize changes only the backing store. Camera and world state are kept.
    this.context.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
  }

  render(world = this.world) {
    if (!world) return;
    if (world !== this.world) this.setWorld(world);

    this.beginFrame();
    const ctx = this.context;
    ctx.save();
    this.camera.apply(ctx, this.viewport, this.tileWidth, this.tileHeight);
    this.drawFloor(world);
    this.drawEntities(world.entities || []);
    if (this.debug) this.drawCameraCenter();
    ctx.restore();
    this.drawHud();
  }

  /**
   * Runs a callback in the current camera's projected world-space transform.
   * Useful for future world renderers that need to draw custom geometry.
   */
  drawWorld(drawCallback) {
    if (typeof drawCallback !== "function") {
      throw new TypeError("drawWorld requires a drawing callback.");
    }
    const ctx = this.context;
    ctx.save();
    this.camera.apply(ctx, this.viewport, this.tileWidth, this.tileHeight);
    drawCallback(ctx, this);
    ctx.restore();
  }

  beginFrame() {
    const ctx = this.context;
    ctx.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
    ctx.fillStyle = Config.rendering.background;
    ctx.fillRect(0, 0, this.viewport.width, this.viewport.height);
  }

  calculateVisibleTileBounds(columns, rows) {
    const { width, height } = this.viewport;
    this.camera.screenToWorld(0, 0, this.viewport, this.tileWidth, this.tileHeight, this.viewCornerA);
    this.camera.screenToWorld(width, 0, this.viewport, this.tileWidth, this.tileHeight, this.viewCornerB);
    this.camera.screenToWorld(width, height, this.viewport, this.tileWidth, this.tileHeight, this.viewCornerC);
    this.camera.screenToWorld(0, height, this.viewport, this.tileWidth, this.tileHeight, this.viewCornerD);

    const minX = Math.min(this.viewCornerA.x, this.viewCornerB.x, this.viewCornerC.x, this.viewCornerD.x);
    const maxX = Math.max(this.viewCornerA.x, this.viewCornerB.x, this.viewCornerC.x, this.viewCornerD.x);
    const minY = Math.min(this.viewCornerA.y, this.viewCornerB.y, this.viewCornerC.y, this.viewCornerD.y);
    const maxY = Math.max(this.viewCornerA.y, this.viewCornerB.y, this.viewCornerC.y, this.viewCornerD.y);

    this.visibleWorldBounds.minX = minX;
    this.visibleWorldBounds.maxX = maxX;
    this.visibleWorldBounds.minY = minY;
    this.visibleWorldBounds.maxY = maxY;

    const bounds = this.visibleTileBounds;
    bounds.startX = Math.max(0, Math.floor(minX) - 1);
    bounds.endX = Math.min(columns - 1, Math.ceil(maxX) + 1);
    bounds.startY = Math.max(0, Math.floor(minY) - 1);
    bounds.endY = Math.min(rows - 1, Math.ceil(maxY) + 1);
    return bounds;
  }

  updateProjectedViewBounds() {
    const center = this.camera.getProjectedCenter(
      this.tileWidth, this.tileHeight, this.cameraCenterScratch
    );
    const halfWidth = this.viewport.width / (2 * this.camera.zoom);
    const halfHeight = this.viewport.height / (2 * this.camera.zoom);
    this.projectedViewBounds.left = center.x - halfWidth - 1;
    this.projectedViewBounds.right = center.x + halfWidth + 1;
    this.projectedViewBounds.top = center.y - halfHeight - 1;
    this.projectedViewBounds.bottom = center.y + halfHeight + 1;
  }

  drawFloor(world) {
    const ctx = this.context;
    const { columns, rows } = world.grid;
    const bounds = this.calculateVisibleTileBounds(columns, rows);
    this.updateProjectedViewBounds();
    const center = this.tilePointScratch;
    const palette = world.floorPalette;
    let previousType = -1;
    this.visibleTileCount = 0;
    ctx.lineWidth = 0.8;

    // Inverse-project the viewport and visit only tiles near the visible area.
    const view = this.projectedViewBounds;
    for (let y = bounds.startY; y <= bounds.endY; y += 1) {
      // Intersect horizontal and vertical projected limits for this row.
      // This narrows the candidate span on both tall portrait and wide screens.
      const rowStartX = Math.max(
        bounds.startX,
        Math.ceil(y + (2 * view.left / this.tileWidth) - 1),
        Math.ceil((2 * view.top / this.tileHeight) - y - 2)
      );
      const rowEndX = Math.min(
        bounds.endX,
        Math.floor(y + (2 * view.right / this.tileWidth) + 1),
        Math.floor((2 * view.bottom / this.tileHeight) - y)
      );
      for (let x = rowStartX; x <= rowEndX; x += 1) {
        const type = world.getTileType(x, y);
        if (type < 0) continue;

        Isometric.tileToScreen(
          x + 0.5, y + 0.5, this.tileWidth, this.tileHeight, center
        );
        if (!this.isTileVisible(center.x, center.y)) continue;

        this.visibleTileCount += 1;
        const tileStyle = palette[type] || palette[0];
        if (type !== previousType) {
          ctx.fillStyle = tileStyle.fill;
          ctx.strokeStyle = tileStyle.stroke;
          previousType = type;
        }

        const halfWidth = this.tileWidth / 2;
        const halfHeight = this.tileHeight / 2;
        ctx.beginPath();
        ctx.moveTo(center.x, center.y - halfHeight);
        ctx.lineTo(center.x + halfWidth, center.y);
        ctx.lineTo(center.x, center.y + halfHeight);
        ctx.lineTo(center.x - halfWidth, center.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        if (this.debug) {
          ctx.save();
          ctx.fillStyle = "rgba(85, 59, 39, 0.58)";
          ctx.font = "9px ui-monospace, SFMono-Regular, monospace";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(`${x},${y}`, center.x, center.y);
          ctx.restore();
        }
      }
    }
  }

  isTileVisible(projectedCenterX, projectedCenterY) {
    const bounds = this.projectedViewBounds;
    const tileLeft = projectedCenterX - this.tileWidth / 2;
    const tileRight = projectedCenterX + this.tileWidth / 2;
    const tileTop = projectedCenterY - this.tileHeight / 2;
    const tileBottom = projectedCenterY + this.tileHeight / 2;
    return !(
      tileRight < bounds.left || tileLeft > bounds.right
      || tileBottom < bounds.top || tileTop > bounds.bottom
    );
  }

  drawEntities(entities) {
    const ordered = this.depthSorter.sort(entities);
    for (let index = 0; index < ordered.length; index += 1) {
      const entity = ordered[index];
      const worldX = entity.groundX ?? entity.groundPosition?.x ?? entity.x;
      const worldY = entity.groundY ?? entity.groundPosition?.y ?? entity.y;
      if (!Number.isFinite(worldX) || !Number.isFinite(worldY)) continue;
      const screenPoint = this.camera.worldToScreen(
        worldX, worldY, this.viewport, this.tileWidth, this.tileHeight,
        this.screenPointScratch
      );
      const padding = entity.cullPadding ?? Config.rendering.cullPadding;
      if (
        screenPoint.x < -padding || screenPoint.x > this.viewport.width + padding
        || screenPoint.y < -padding || screenPoint.y > this.viewport.height + padding
      ) continue;

      const projected = Isometric.worldToScreen(
        worldX, worldY, this.tileWidth, this.tileHeight, this.tilePointScratch
      );
      if (entity.image) this.drawSprite(entity, projected.x, projected.y);
      else this.drawPrimitive(entity, projected.x, projected.y);
    }
  }

  drawSprite(entity, groundX, groundY) {
    const image = entity.image;
    if (!image || !image.complete) return;
    const width = entity.spriteWidth || image.naturalWidth || image.width;
    const height = entity.spriteHeight || image.naturalHeight || image.height;
    if (!width || !height) return;
    const ctx = this.context;
    ctx.drawImage(
      image,
      groundX - width / 2 + (entity.offsetX || 0),
      groundY - height + (entity.offsetY || 0),
      width,
      height
    );
  }

  drawPrimitive(entity, groundX, groundY) {
    const ctx = this.context;
    ctx.save();
    ctx.translate(groundX, groundY);
    ctx.fillStyle = "rgba(91, 63, 41, 0.16)";
    ctx.beginPath();
    ctx.ellipse(0, -1, 19, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    if (entity.type === "crate") this.drawCrate(ctx);
    else if (entity.type === "plant") this.drawPlant(ctx);
    else if (entity.type === "barrel") this.drawBarrel(ctx);
    else if (entity.type === "bench") this.drawBench(ctx);
    ctx.restore();
  }

  drawCrate(ctx) {
    ctx.fillStyle = "#ad7048";
    ctx.beginPath();
    ctx.moveTo(-16, -25);
    ctx.lineTo(0, -17);
    ctx.lineTo(0, 1);
    ctx.lineTo(-16, -7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#8f5839";
    ctx.beginPath();
    ctx.moveTo(0, -17);
    ctx.lineTo(16, -25);
    ctx.lineTo(16, -7);
    ctx.lineTo(0, 1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#d49a65";
    ctx.beginPath();
    ctx.moveTo(0, -35);
    ctx.lineTo(16, -27);
    ctx.lineTo(0, -19);
    ctx.lineTo(-16, -27);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(91, 55, 33, 0.38)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-9, -29);
    ctx.lineTo(7, -21);
    ctx.moveTo(9, -30);
    ctx.lineTo(-7, -22);
    ctx.stroke();
  }

  drawPlant(ctx) {
    ctx.fillStyle = "#b86f4b";
    ctx.beginPath();
    ctx.moveTo(-10, -18);
    ctx.lineTo(10, -18);
    ctx.lineTo(7, -2);
    ctx.lineTo(-7, -2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#d9956b";
    ctx.fillRect(-11, -20, 22, 4);
    ctx.fillStyle = "#527c52";
    ctx.beginPath();
    ctx.arc(-7, -30, 10, 0, Math.PI * 2);
    ctx.arc(5, -34, 12, 0, Math.PI * 2);
    ctx.arc(0, -44, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#78a36b";
    ctx.beginPath();
    ctx.arc(-4, -39, 5, 0, Math.PI * 2);
    ctx.arc(8, -32, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  drawBarrel(ctx) {
    ctx.fillStyle = "#9e6748";
    ctx.beginPath();
    ctx.moveTo(-12, -29);
    ctx.lineTo(12, -29);
    ctx.lineTo(10, -3);
    ctx.lineTo(-10, -3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#c38b5d";
    ctx.beginPath();
    ctx.ellipse(0, -29, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#704a36";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-11, -21);
    ctx.lineTo(11, -21);
    ctx.moveTo(-10, -9);
    ctx.lineTo(10, -9);
    ctx.stroke();
  }

  drawBench(ctx) {
    ctx.fillStyle = "#79533a";
    ctx.fillRect(-14, -20, 4, 20);
    ctx.fillRect(10, -20, 4, 20);
    ctx.fillStyle = "#b97b4e";
    ctx.beginPath();
    ctx.moveTo(-19, -25);
    ctx.lineTo(0, -34);
    ctx.lineTo(19, -25);
    ctx.lineTo(0, -16);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(89, 55, 35, 0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-10, -26);
    ctx.lineTo(9, -17);
    ctx.moveTo(0, -31);
    ctx.lineTo(15, -24);
    ctx.stroke();
  }

  drawCameraCenter() {
    const center = this.camera.getProjectedCenter(
      this.tileWidth, this.tileHeight, this.cameraCenterScratch
    );
    const ctx = this.context;
    ctx.save();
    ctx.strokeStyle = "rgba(139, 65, 43, 0.9)";
    ctx.lineWidth = 1 / this.camera.zoom;
    ctx.beginPath();
    ctx.arc(center.x, center.y, 7 / this.camera.zoom, 0, Math.PI * 2);
    ctx.moveTo(center.x - 14 / this.camera.zoom, center.y);
    ctx.lineTo(center.x + 14 / this.camera.zoom, center.y);
    ctx.moveTo(center.x, center.y - 14 / this.camera.zoom);
    ctx.lineTo(center.x, center.y + 14 / this.camera.zoom);
    ctx.stroke();
    ctx.restore();
  }

  drawHud() {
    const ctx = this.context;
    ctx.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(87, 62, 43, 0.82)";
    ctx.font = "800 12px system-ui, sans-serif";
    ctx.fillText("MISCHIEF INC.", this.viewport.width / 2, 25);
    ctx.fillStyle = "rgba(112, 83, 57, 0.72)";
    ctx.font = "10px system-ui, sans-serif";
    ctx.fillText("ISOMETRIC TEST FLOOR", this.viewport.width / 2, 41);

    if (!this.debug) return;
    const centerWorld = this.camera.screenToWorld(
      this.viewport.width / 2,
      this.viewport.height / 2,
      this.viewport,
      this.tileWidth,
      this.tileHeight,
      this.worldPointScratch
    );
    const input = this.inputController;
    const visible = this.visibleWorldBounds;
    const lines = [
      `DEBUG · visible tiles: ${this.visibleTileCount}`,
      `camera: (${this.camera.x.toFixed(2)}, ${this.camera.y.toFixed(2)})`,
      `zoom: ${this.camera.zoom.toFixed(2)}× / target ${this.camera.targetZoom.toFixed(2)}×`,
      `viewport: ${Math.round(this.viewport.width)}×${Math.round(this.viewport.height)} @ ${this.pixelRatio.toFixed(2)} DPR`,
      `world X: ${visible.minX.toFixed(1)} to ${visible.maxX.toFixed(1)}`,
      `world Y: ${visible.minY.toFixed(1)} to ${visible.maxY.toFixed(1)}`,
      `pointers: ${input?.activePointerCount ?? 0} · mode: ${input?.interactionMode ?? "idle"}`
    ];
    const panelWidth = Math.min(270, this.viewport.width - 24);
    const panelHeight = lines.length * 15 + 16;
    const panelX = 12;
    const panelY = 56;
    ctx.fillStyle = "rgba(255, 248, 232, 0.88)";
    ctx.beginPath();
    if (typeof ctx.roundRect === "function") {
      ctx.roundRect(panelX, panelY, panelWidth, panelHeight, 9);
    } else {
      ctx.rect(panelX, panelY, panelWidth, panelHeight);
    }
    ctx.fill();
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = "#624a37";
    ctx.font = "10px ui-monospace, SFMono-Regular, monospace";
    for (let index = 0; index < lines.length; index += 1) {
      ctx.fillText(lines[index], panelX + 10, panelY + 8 + index * 15);
    }
  }

  handleKeyDown(event) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    const target = event.target;
    if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;

    if (event.key.toLowerCase() === "d") this.debug = !this.debug;
    else if (event.key === "+" || event.key === "=") this.camera.zoomBy(0.1);
    else if (event.key === "-" || event.key === "_") this.camera.zoomBy(-0.1);
  }

  destroy() {
    window.removeEventListener("keydown", this.handleKeyDown);
    this.viewportManager.destroy();
  }
}
