import Isometric from "./Isometric.js";

/**
 * Isometric camera. Position and following targets use tile-space world units.
 * Zoom is uniform, and all screen conversions include camera shake.
 */
export default class Camera {
  constructor({
    x = 0,
    y = 0,
    zoom = 1,
    minZoom = 0.55,
    maxZoom = 1.8,
    smoothing = 14,
    zoomSmoothing = 16,
    shakeFrequency = 24,
    bounds = null
  } = {}) {
    this.x = x;
    this.y = y;
    this.targetX = x;
    this.targetY = y;

    this.minZoom = Math.max(0.05, minZoom);
    this.maxZoom = Math.max(this.minZoom, maxZoom);
    this.zoom = this.clampZoom(zoom);
    this.targetZoom = this.zoom;
    this.smoothing = Math.max(0.1, smoothing);
    this.zoomSmoothing = Math.max(0.1, zoomSmoothing);

    this.bounds = null;
    this.viewport = null;
    this.tileWidth = 64;
    this.tileHeight = 32;
    this.effectiveMinZoom = this.minZoom;

    this.followTarget = null;
    this.followOffsetX = 0;
    this.followOffsetY = 0;

    this.zoomAnchorActive = false;
    this.zoomAnchorWorldX = 0;
    this.zoomAnchorWorldY = 0;
    this.zoomAnchorScreenX = 0;
    this.zoomAnchorScreenY = 0;

    this.shakeDuration = 0;
    this.shakeElapsed = 0;
    this.shakeMagnitude = 0;
    this.shakeFrequency = Math.max(1, shakeFrequency);
    this.shakeOffsetX = 0;
    this.shakeOffsetY = 0;

    this.positionScratch = { x: 0, y: 0 };
    this.projectionScratch = { x: 0, y: 0 };
    this.cornerA = { x: 0, y: 0 };
    this.cornerB = { x: 0, y: 0 };
    this.cornerC = { x: 0, y: 0 };
    this.cornerD = { x: 0, y: 0 };

    this.setBounds(bounds);
    this.setPosition(x, y);
  }

  clampZoom(value) {
    return Math.max(this.effectiveMinZoom || this.minZoom, Math.min(this.maxZoom, value));
  }

  setViewport(viewport, tileWidth = this.tileWidth, tileHeight = this.tileHeight) {
    this.viewport = viewport;
    this.tileWidth = tileWidth;
    this.tileHeight = tileHeight;
    this.recalculateEffectiveMinZoom();
    this.clampTarget();
    this.clampCurrent();
  }

  setPosition(x, y, { immediate = true } = {}) {
    this.zoomAnchorActive = false;
    this.followTarget = null;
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

  moveTo(x, y, options = {}) {
    this.setPosition(x, y, options);
  }

  setZoom(zoom) {
    if (!Number.isFinite(zoom)) return;
    this.zoomAnchorActive = false;
    this.zoom = this.clampZoom(zoom);
    this.targetZoom = this.zoom;
    this.clampTarget();
    this.clampCurrent();
  }

  setZoomTarget(zoom) {
    if (!Number.isFinite(zoom)) return;
    this.zoomAnchorActive = false;
    this.targetZoom = this.clampZoom(zoom);
    this.clampTarget();
  }

  zoomBy(amount) {
    if (!Number.isFinite(amount)) return;
    this.setZoomTarget(this.targetZoom + amount);
  }

  zoomAt(screenX, screenY, zoom) {
    if (!this.viewport || !Number.isFinite(zoom)) return;
    const anchor = this.screenToWorld(
      screenX, screenY, this.viewport, this.tileWidth, this.tileHeight,
      this.positionScratch
    );
    this.zoomToAtWorld(anchor.x, anchor.y, screenX, screenY, zoom);
  }

  zoomTowardsWorld(worldX, worldY, zoom) {
    if (!this.viewport) return;
    this.zoomToAtWorld(
      worldX, worldY,
      this.viewport.width / 2, this.viewport.height / 2,
      zoom
    );
  }

  zoomToAtWorld(worldX, worldY, screenX, screenY, zoom) {
    if (![worldX, worldY, screenX, screenY, zoom].every(Number.isFinite)) return;
    this.followTarget = null;
    this.zoomAnchorWorldX = worldX;
    this.zoomAnchorWorldY = worldY;
    this.zoomAnchorScreenX = screenX;
    this.zoomAnchorScreenY = screenY;
    this.targetZoom = this.clampZoom(zoom);
    this.zoomAnchorActive = true;
  }

  releaseZoomAnchor() {
    // The current zoom interpolation finishes at the last chosen anchor.
    if (Math.abs(this.targetZoom - this.zoom) < 0.0001) {
      this.zoomAnchorActive = false;
    }
  }

  setBounds(bounds) {
    if (!bounds) {
      this.bounds = null;
      this.effectiveMinZoom = this.minZoom;
      return;
    }

    const { minX, minY, maxX, maxY } = bounds;
    if (![minX, minY, maxX, maxY].every(Number.isFinite)
      || minX > maxX || minY > maxY) {
      throw new TypeError("Camera bounds must contain valid min/max world coordinates.");
    }
    this.bounds = { minX, minY, maxX, maxY };
    this.recalculateEffectiveMinZoom();
    this.clampTarget();
    this.clampCurrent();
  }

  recalculateEffectiveMinZoom() {
    this.effectiveMinZoom = this.minZoom;
    if (!this.bounds || !this.viewport) return;

    const widthRequirement = (
      this.viewport.width / this.tileWidth
      + this.viewport.height / this.tileHeight
    ) / Math.max(0.001, this.bounds.maxX - this.bounds.minX);
    const heightRequirement = (
      this.viewport.width / this.tileWidth
      + this.viewport.height / this.tileHeight
    ) / Math.max(0.001, this.bounds.maxY - this.bounds.minY);
    const requiredZoom = Math.max(widthRequirement, heightRequirement);

    // If a map is smaller than the viewport even at max zoom, max zoom is the
    // least disruptive limit; the camera then remains centered within bounds.
    this.effectiveMinZoom = Math.min(this.maxZoom, Math.max(this.minZoom, requiredZoom));
    this.zoom = Math.max(this.zoom, this.effectiveMinZoom);
    this.targetZoom = Math.max(this.targetZoom, this.effectiveMinZoom);
  }

  getAxisLimits(zoom) {
    if (!this.bounds || !this.viewport) {
      Camera._limitsScratch.minX = this.bounds?.minX ?? -Infinity;
      Camera._limitsScratch.maxX = this.bounds?.maxX ?? Infinity;
      Camera._limitsScratch.minY = this.bounds?.minY ?? -Infinity;
      Camera._limitsScratch.maxY = this.bounds?.maxY ?? Infinity;
      return Camera._limitsScratch;
    }

    // Inverse projection of a viewport corner gives the same half-extent for
    // world X and Y: viewportWidth/(2*zoom*W) + viewportHeight/(2*zoom*H).
    const halfExtent = (
      this.viewport.width / this.tileWidth
      + this.viewport.height / this.tileHeight
    ) / (2 * zoom);

    let minX = this.bounds.minX + halfExtent;
    let maxX = this.bounds.maxX - halfExtent;
    let minY = this.bounds.minY + halfExtent;
    let maxY = this.bounds.maxY - halfExtent;

    if (minX > maxX) minX = maxX = (this.bounds.minX + this.bounds.maxX) / 2;
    if (minY > maxY) minY = maxY = (this.bounds.minY + this.bounds.maxY) / 2;

    Camera._limitsScratch.minX = minX;
    Camera._limitsScratch.maxX = maxX;
    Camera._limitsScratch.minY = minY;
    Camera._limitsScratch.maxY = maxY;
    return Camera._limitsScratch;
  }

  clampTarget() {
    const limits = this.getAxisLimits(this.targetZoom);
    this.targetX = Math.max(limits.minX, Math.min(limits.maxX, this.targetX));
    this.targetY = Math.max(limits.minY, Math.min(limits.maxY, this.targetY));
  }

  clampCurrent() {
    const limits = this.getAxisLimits(this.zoom);
    this.x = Math.max(limits.minX, Math.min(limits.maxX, this.x));
    this.y = Math.max(limits.minY, Math.min(limits.maxY, this.y));
  }

  follow(target, { offsetX = 0, offsetY = 0 } = {}) {
    this.zoomAnchorActive = false;
    this.followTarget = target || null;
    this.followOffsetX = offsetX;
    this.followOffsetY = offsetY;
  }

  stopFollowing() {
    this.followTarget = null;
    this.targetX = this.x;
    this.targetY = this.y;
  }

  moveAnchorToScreen(worldX, worldY, screenX, screenY) {
    if (!this.viewport) return;
    const projected = Isometric.worldToScreen(
      worldX, worldY, this.tileWidth, this.tileHeight, this.projectionScratch
    );
    const cameraProjectedX = projected.x
      - (screenX - this.viewport.width / 2 - this.shakeOffsetX) / this.zoom;
    const cameraProjectedY = projected.y
      - (screenY - this.viewport.height / 2 - this.shakeOffsetY) / this.zoom;
    Isometric.screenToWorld(
      cameraProjectedX, cameraProjectedY,
      this.tileWidth, this.tileHeight, this.positionScratch
    );
    this.setTarget(this.positionScratch.x, this.positionScratch.y);
  }

  update(deltaTime) {
    const safeDelta = Math.max(0, Math.min(deltaTime || 0, 0.1));

    if (this.zoomAnchorActive) {
      const zoomBlend = 1 - Math.exp(-this.zoomSmoothing * safeDelta);
      this.zoom += (this.targetZoom - this.zoom) * zoomBlend;
      if (Math.abs(this.targetZoom - this.zoom) < 0.0001) this.zoom = this.targetZoom;
      this.positionFromZoomAnchor();
      if (this.zoom === this.targetZoom) this.zoomAnchorActive = false;
    } else {
      const target = this.followTarget;
      if (target && Number.isFinite(target.x) && Number.isFinite(target.y)) {
        this.targetX = target.x + this.followOffsetX;
        this.targetY = target.y + this.followOffsetY;
      }
      this.clampTarget();

      const movementBlend = 1 - Math.exp(-this.smoothing * safeDelta);
      this.x += (this.targetX - this.x) * movementBlend;
      this.y += (this.targetY - this.y) * movementBlend;

      if (Math.abs(this.targetX - this.x) < 0.0001) this.x = this.targetX;
      if (Math.abs(this.targetY - this.y) < 0.0001) this.y = this.targetY;
      this.clampCurrent();

      if (Math.abs(this.targetZoom - this.zoom) > 0.0001) {
        const zoomBlend = 1 - Math.exp(-this.zoomSmoothing * safeDelta);
        this.zoom += (this.targetZoom - this.zoom) * zoomBlend;
        if (Math.abs(this.targetZoom - this.zoom) < 0.0001) this.zoom = this.targetZoom;
        this.clampCurrent();
      }
    }

    this.updateShake(safeDelta);
  }

  positionFromZoomAnchor() {
    if (!this.viewport || this.zoom <= 0) return;
    const anchor = Isometric.worldToScreen(
      this.zoomAnchorWorldX, this.zoomAnchorWorldY,
      this.tileWidth, this.tileHeight, this.projectionScratch
    );
    const cameraProjectedX = anchor.x
      - (this.zoomAnchorScreenX - this.viewport.width / 2 - this.shakeOffsetX) / this.zoom;
    const cameraProjectedY = anchor.y
      - (this.zoomAnchorScreenY - this.viewport.height / 2 - this.shakeOffsetY) / this.zoom;
    Isometric.screenToWorld(
      cameraProjectedX, cameraProjectedY,
      this.tileWidth, this.tileHeight, this.positionScratch
    );
    this.targetX = this.positionScratch.x;
    this.targetY = this.positionScratch.y;
    this.clampTarget();
    // This direct correction is coupled to smooth zoom interpolation, keeping
    // the chosen world point under the pinch midpoint without visible lag.
    this.x = this.targetX;
    this.y = this.targetY;
  }

  shake(magnitude = 5, duration = 0.25, frequency = this.shakeFrequency) {
    this.shakeMagnitude = Math.max(0, magnitude);
    this.shakeDuration = Math.max(0, duration);
    this.shakeElapsed = 0;
    this.shakeFrequency = Math.max(1, frequency);
  }

  stopShake() {
    this.shakeDuration = 0;
    this.shakeElapsed = 0;
    this.shakeOffsetX = 0;
    this.shakeOffsetY = 0;
  }

  updateShake(deltaTime) {
    if (this.shakeDuration <= 0 || this.shakeElapsed >= this.shakeDuration) {
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
      return;
    }

    this.shakeElapsed = Math.min(this.shakeDuration, this.shakeElapsed + deltaTime);
    const progress = this.shakeElapsed / this.shakeDuration;
    const strength = this.shakeMagnitude * (1 - progress);
    const phase = this.shakeElapsed * this.shakeFrequency * Math.PI * 2;
    this.shakeOffsetX = Math.sin(phase) * strength;
    this.shakeOffsetY = Math.sin(phase * 1.37 + 1.2) * strength * 0.72;
  }

  getProjectedCenter(tileWidth = this.tileWidth, tileHeight = this.tileHeight, out = {}) {
    return Isometric.worldToScreen(this.x, this.y, tileWidth, tileHeight, out);
  }

  apply(context, viewport = this.viewport, tileWidth = this.tileWidth, tileHeight = this.tileHeight) {
    const center = this.getProjectedCenter(tileWidth, tileHeight, Camera._centerScratch);
    context.translate(
      viewport.width / 2 + this.shakeOffsetX,
      viewport.height / 2 + this.shakeOffsetY
    );
    context.scale(this.zoom, this.zoom);
    context.translate(-center.x, -center.y);
  }

  worldToScreen(worldX, worldY, viewport = this.viewport, tileWidth = this.tileWidth, tileHeight = this.tileHeight, out = {}) {
    const point = Isometric.worldToScreen(
      worldX, worldY, tileWidth, tileHeight, Camera._pointScratch
    );
    const center = this.getProjectedCenter(tileWidth, tileHeight, Camera._centerScratch);
    out.x = viewport.width / 2 + this.shakeOffsetX + (point.x - center.x) * this.zoom;
    out.y = viewport.height / 2 + this.shakeOffsetY + (point.y - center.y) * this.zoom;
    return out;
  }

  screenToWorld(screenX, screenY, viewport = this.viewport, tileWidth = this.tileWidth, tileHeight = this.tileHeight, out = {}) {
    const center = this.getProjectedCenter(tileWidth, tileHeight, Camera._centerScratch);
    const projectedX = center.x
      + (screenX - viewport.width / 2 - this.shakeOffsetX) / this.zoom;
    const projectedY = center.y
      + (screenY - viewport.height / 2 - this.shakeOffsetY) / this.zoom;
    return Isometric.screenToWorld(projectedX, projectedY, tileWidth, tileHeight, out);
  }

  getVisibleWorldBounds(out = {}) {
    if (!this.viewport) return out;
    this.screenToWorld(0, 0, this.viewport, this.tileWidth, this.tileHeight, this.cornerA);
    this.screenToWorld(this.viewport.width, 0, this.viewport, this.tileWidth, this.tileHeight, this.cornerB);
    this.screenToWorld(this.viewport.width, this.viewport.height, this.viewport, this.tileWidth, this.tileHeight, this.cornerC);
    this.screenToWorld(0, this.viewport.height, this.viewport, this.tileWidth, this.tileHeight, this.cornerD);
    out.minX = Math.min(this.cornerA.x, this.cornerB.x, this.cornerC.x, this.cornerD.x);
    out.maxX = Math.max(this.cornerA.x, this.cornerB.x, this.cornerC.x, this.cornerD.x);
    out.minY = Math.min(this.cornerA.y, this.cornerB.y, this.cornerC.y, this.cornerD.y);
    out.maxY = Math.max(this.cornerA.y, this.cornerB.y, this.cornerC.y, this.cornerD.y);
    return out;
  }
}

Camera._limitsScratch = { minX: -Infinity, maxX: Infinity, minY: -Infinity, maxY: Infinity };
Camera._centerScratch = { x: 0, y: 0 };
Camera._pointScratch = { x: 0, y: 0 };
