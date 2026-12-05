import Isometric from "./Isometric.js";

/**
 * Camera position and follow targets use continuous tile-space world units.
 * Projection happens only at the rendering/conversion boundary.
 */
export default class Camera {
  constructor({
    x = 0,
    y = 0,
    zoom = 1,
    minZoom = 0.55,
    maxZoom = 1.8,
    smoothing = 12,
    bounds = null
  } = {}) {
    this.x = x;
    this.y = y;
    this.targetX = x;
    this.targetY = y;
    this.zoom = 1;
    this.minZoom = minZoom;
    this.maxZoom = maxZoom;
    this.smoothing = Math.max(0.1, smoothing);
    this.bounds = null;
    this.followTarget = null;
    this.followOffsetX = 0;
    this.followOffsetY = 0;

    this.setBounds(bounds);
    this.setPosition(x, y);
    this.setZoom(zoom);
  }

  setPosition(x, y, { immediate = true } = {}) {
    if (Number.isFinite(x)) this.targetX = x;
    if (Number.isFinite(y)) this.targetY = y;
    this.clampTarget();

    if (immediate) {
      this.x = this.targetX;
      this.y = this.targetY;
    }
  }

  setTarget(x, y) {
    this.setPosition(x, y, { immediate: false });
  }

  setZoom(zoom) {
    if (!Number.isFinite(zoom)) return;
    this.zoom = Math.min(this.maxZoom, Math.max(this.minZoom, zoom));
  }

  zoomBy(amount) {
    this.setZoom(this.zoom + amount);
  }

  setBounds(bounds) {
    if (!bounds) {
      this.bounds = null;
      return;
    }
    const { minX, minY, maxX, maxY } = bounds;
    if (![minX, minY, maxX, maxY].every(Number.isFinite) || minX > maxX || minY > maxY) {
      throw new TypeError("Camera bounds must contain valid min/max world coordinates.");
    }
    this.bounds = { minX, minY, maxX, maxY };
    this.clampTarget();
    this.x = this.targetX;
    this.y = this.targetY;
  }

  follow(target, { offsetX = 0, offsetY = 0 } = {}) {
    this.followTarget = target || null;
    this.followOffsetX = offsetX;
    this.followOffsetY = offsetY;
  }

  stopFollowing() {
    this.followTarget = null;
    this.targetX = this.x;
    this.targetY = this.y;
  }

  update(deltaTime) {
    const target = this.followTarget;
    if (target && Number.isFinite(target.x) && Number.isFinite(target.y)) {
      this.targetX = target.x + this.followOffsetX;
      this.targetY = target.y + this.followOffsetY;
    }
    this.clampTarget();

    const safeDelta = Math.max(0, Math.min(deltaTime || 0, 0.1));
    const blend = 1 - Math.exp(-this.smoothing * safeDelta);
    this.x += (this.targetX - this.x) * blend;
    this.y += (this.targetY - this.y) * blend;

    if (Math.abs(this.targetX - this.x) < 0.0001) this.x = this.targetX;
    if (Math.abs(this.targetY - this.y) < 0.0001) this.y = this.targetY;
  }

  clampTarget() {
    if (!this.bounds) return;
    this.targetX = Math.min(this.bounds.maxX, Math.max(this.bounds.minX, this.targetX));
    this.targetY = Math.min(this.bounds.maxY, Math.max(this.bounds.minY, this.targetY));
  }

  getProjectedCenter(tileWidth, tileHeight, out = {}) {
    return Isometric.worldToScreen(this.x, this.y, tileWidth, tileHeight, out);
  }

  apply(context, viewport, tileWidth, tileHeight) {
    const center = this.getProjectedCenter(tileWidth, tileHeight, Camera._centerScratch);
    context.translate(viewport.width / 2, viewport.height / 2);
    context.scale(this.zoom, this.zoom);
    context.translate(-center.x, -center.y);
  }

  worldToScreen(worldX, worldY, viewport, tileWidth, tileHeight, out = {}) {
    const point = Isometric.worldToScreen(worldX, worldY, tileWidth, tileHeight, Camera._pointScratch);
    const center = this.getProjectedCenter(tileWidth, tileHeight, Camera._centerScratch);
    out.x = viewport.width / 2 + (point.x - center.x) * this.zoom;
    out.y = viewport.height / 2 + (point.y - center.y) * this.zoom;
    return out;
  }

  screenToWorld(screenX, screenY, viewport, tileWidth, tileHeight, out = {}) {
    const center = this.getProjectedCenter(tileWidth, tileHeight, Camera._centerScratch);
    const projectedX = center.x + (screenX - viewport.width / 2) / this.zoom;
    const projectedY = center.y + (screenY - viewport.height / 2) / this.zoom;
    return Isometric.screenToWorld(projectedX, projectedY, tileWidth, tileHeight, out);
  }
}

Camera._centerScratch = { x: 0, y: 0 };
Camera._pointScratch = { x: 0, y: 0 };
