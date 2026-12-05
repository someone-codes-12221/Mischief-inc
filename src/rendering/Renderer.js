import Config from "../core/Config.js";
import Isometric from "./Isometric.js";

/**
 * Draws in a fixed logical coordinate space while the backing canvas uses
 * device pixels. This keeps scene geometry independent of screen resolution.
 */
export default class Renderer {
  constructor(canvas) {
    if (!(canvas instanceof HTMLCanvasElement)) {
      throw new TypeError("Renderer requires a canvas element.");
    }
    this.canvas = canvas;
    this.context = canvas.getContext("2d", { alpha: false });
    if (!this.context) throw new Error("Canvas 2D context is unavailable.");

    this.logicalWidth = Config.logicalResolution.width;
    this.logicalHeight = Config.logicalResolution.height;
    this.viewport = { width: 1, height: 1, scale: 1, offsetX: 0, offsetY: 0 };
    this.pixelRatio = 1;
    this.resizeObserver = null;
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    const width = Math.max(1, rect.width || window.innerWidth);
    const height = Math.max(1, rect.height || window.innerHeight);
    const isCoarsePointer = window.matchMedia(Config.mobile.touchDetectionMediaQuery).matches;
    const ratioLimit = isCoarsePointer ? Config.mobile.pixelRatioCap : 3;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, ratioLimit);

    const scale = Math.min(width / this.logicalWidth, height / this.logicalHeight);
    this.viewport = {
      width, height, scale,
      offsetX: (width - this.logicalWidth * scale) / 2,
      offsetY: (height - this.logicalHeight * scale) / 2
    };

    const backingWidth = Math.max(1, Math.round(width * this.pixelRatio));
    const backingHeight = Math.max(1, Math.round(height * this.pixelRatio));
    if (this.canvas.width !== backingWidth || this.canvas.height !== backingHeight) {
      this.canvas.width = backingWidth;
      this.canvas.height = backingHeight;
    }
    // The transform maps logical units to device pixels and letterboxes the scene.
    this.context.setTransform(
      this.pixelRatio * scale, 0, 0, this.pixelRatio * scale,
      this.pixelRatio * this.viewport.offsetX,
      this.pixelRatio * this.viewport.offsetY
    );
  }

  beginFrame() {
    const ctx = this.context;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = Config.rendering.background;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    const { scale, offsetX, offsetY } = this.viewport;
    ctx.setTransform(
      this.pixelRatio * scale, 0, 0, this.pixelRatio * scale,
      this.pixelRatio * offsetX, this.pixelRatio * offsetY
    );
    ctx.fillStyle = Config.rendering.background;
    ctx.fillRect(0, 0, this.logicalWidth, this.logicalHeight);
  }

  render(world) {
    this.beginFrame();
    this.drawFloor(world);
    this.drawTitle();
  }

  drawFloor(world) {
    const ctx = this.context;
    const { columns, rows, tileWidth, tileHeight } = world.grid;
    const centerX = this.logicalWidth / 2;
    const centerY = this.logicalHeight / 2 + 42;
    const gridWidth = (columns + rows) * tileWidth / 2;
    const gridHeight = (columns + rows) * tileHeight / 2;
    const originX = centerX - gridWidth / 2;
    const originY = centerY - gridHeight / 2;

    ctx.save();
    ctx.translate(originX, originY);
    ctx.lineWidth = 1;
    for (let row = 0; row <= rows; row += 1) {
      for (let column = 0; column <= columns; column += 1) {
        const point = Isometric.toScreen(column, row, tileWidth, tileHeight);
        ctx.beginPath();
        ctx.moveTo(point.x, point.y);
        const nextX = Isometric.toScreen(column + 1, row, tileWidth, tileHeight);
        const nextY = Isometric.toScreen(column, row + 1, tileWidth, tileHeight);
        if (column < columns) {
          ctx.lineTo(nextX.x, nextX.y);
        } else {
          ctx.lineTo(point.x + tileWidth / 2, point.y + tileHeight / 2);
        }
        if (row < rows) ctx.lineTo(nextY.x, nextY.y);
        ctx.strokeStyle = Config.rendering.grid;
        ctx.stroke();
      }
    }

    // Draw the complete diamond perimeter as a subtle floor boundary.
    const corners = [
      Isometric.toScreen(0, 0, tileWidth, tileHeight),
      Isometric.toScreen(columns, 0, tileWidth, tileHeight),
      Isometric.toScreen(columns, rows, tileWidth, tileHeight),
      Isometric.toScreen(0, rows, tileWidth, tileHeight)
    ];
    ctx.beginPath();
    corners.forEach((corner, index) => {
      if (index === 0) ctx.moveTo(corner.x, corner.y);
      else ctx.lineTo(corner.x, corner.y);
    });
    ctx.closePath();
    ctx.strokeStyle = Config.rendering.gridAccent;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  drawTitle() {
    const ctx = this.context;
    const centerX = this.logicalWidth / 2;
    const centerY = this.logicalHeight * 0.31;
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#5a4433";
    ctx.font = "900 44px ui-rounded, system-ui, sans-serif";
    ctx.letterSpacing = "2px";
    ctx.fillText(Config.title, centerX, centerY);
    ctx.fillStyle = "#96785a";
    ctx.font = "600 12px system-ui, sans-serif";
    ctx.letterSpacing = "3px";
    ctx.fillText("A LITTLE ORDER. A LOT OF TROUBLE.", centerX, centerY + 35);
    ctx.restore();
  }
}
