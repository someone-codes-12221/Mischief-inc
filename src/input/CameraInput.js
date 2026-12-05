/**
 * Camera-only gesture controller.
 *
 * One-finger panning is opt-in through the visible camera-navigation button.
 * Pinch zoom is always available when two pointers are active.
 */
export default class CameraInput {
  constructor({
    canvas,
    camera,
    viewport,
    tileWidth,
    tileHeight,
    toggleButton = null
  }) {
    if (!canvas || !camera || !viewport) {
      throw new TypeError("CameraInput requires canvas, camera, and viewport.");
    }
    this.canvas = canvas;
    this.camera = camera;
    this.viewport = viewport;
    this.tileWidth = tileWidth;
    this.tileHeight = tileHeight;
    this.toggleButton = toggleButton;
    this.pointers = new Map();
    this.pointScratch = { x: 0, y: 0 };
    this.navigationEnabled = false;
    this.interactionMode = "idle";
    this.dragPointerId = null;
    this.dragAnchorX = 0;
    this.dragAnchorY = 0;
    this.pinchActive = false;
    this.pinchStartDistance = 1;
    this.pinchStartZoom = camera.zoom;
    this.pinchAnchorX = 0;
    this.pinchAnchorY = 0;
    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.handlePointerUp = this.handlePointerUp.bind(this);
    this.handleTouchStart = this.handleTouchStart.bind(this);
    this.handleTouchMove = this.handleTouchMove.bind(this);
    this.handleTouchEnd = this.handleTouchEnd.bind(this);
    this.handleMouseDown = this.handleMouseDown.bind(this);
    this.handleMouseMove = this.handleMouseMove.bind(this);
    this.handleMouseUp = this.handleMouseUp.bind(this);
    this.handleModeButton = this.handleModeButton.bind(this);

    if ("PointerEvent" in window) {
      canvas.addEventListener("pointerdown", this.handlePointerDown);
      canvas.addEventListener("pointermove", this.handlePointerMove);
      canvas.addEventListener("pointerup", this.handlePointerUp);
      canvas.addEventListener("pointercancel", this.handlePointerUp);
      canvas.addEventListener("lostpointercapture", this.handlePointerUp);
    } else {
      canvas.addEventListener("touchstart", this.handleTouchStart, { passive: false });
      canvas.addEventListener("touchmove", this.handleTouchMove, { passive: false });
      canvas.addEventListener("touchend", this.handleTouchEnd, { passive: false });
      canvas.addEventListener("touchcancel", this.handleTouchEnd, { passive: false });
      canvas.addEventListener("mousedown", this.handleMouseDown);
      window.addEventListener("mousemove", this.handleMouseMove);
      window.addEventListener("mouseup", this.handleMouseUp);
    }

    this.toggleButton?.addEventListener("click", this.handleModeButton);
    this.updateModeButton();
  }

  get activePointerCount() {
    return this.pointers.size;
  }

  handleModeButton() {
    this.setNavigationMode(!this.navigationEnabled);
  }

  setNavigationMode(enabled) {
    this.navigationEnabled = Boolean(enabled);
    if (this.pointers.size === 1) {
      if (this.navigationEnabled) this.beginDragFromCurrentPointer();
      else {
        this.dragPointerId = null;
        this.interactionMode = "idle";
      }
    } else if (this.pointers.size === 0) {
      this.interactionMode = this.navigationEnabled ? "navigation-ready" : "idle";
    }
    this.updateModeButton();
  }

  updateModeButton() {
    if (!this.toggleButton) return;
    this.toggleButton.setAttribute("aria-pressed", String(this.navigationEnabled));
    this.toggleButton.textContent = this.navigationEnabled ? "CAMERA: ON" : "MOVE CAMERA";
    this.toggleButton.classList.toggle("is-active", this.navigationEnabled);
  }

  getLocalPoint(clientX, clientY, out = this.pointScratch) {
    // Pointer coordinates and the shared viewport are both CSS-pixel based.
    out.x = clientX - this.viewport.left;
    out.y = clientY - this.viewport.top;
    return out;
  }

  handlePointerDown(event) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    event.preventDefault();
    try {
      this.canvas.setPointerCapture?.(event.pointerId);
    } catch (_error) {
      // A cancelled or synthetic pointer may not be eligible for capture.
    }
    const point = this.getLocalPoint(event.clientX, event.clientY);
    this.pointers.set(event.pointerId, {
      x: point.x, y: point.y,
      clientX: event.clientX, clientY: event.clientY
    });
    this.syncGestureAfterPointerChange();
  }

  handlePointerMove(event) {
    const pointer = this.pointers.get(event.pointerId);
    if (!pointer) return;
    event.preventDefault();
    const point = this.getLocalPoint(event.clientX, event.clientY);
    pointer.x = point.x;
    pointer.y = point.y;
    pointer.clientX = event.clientX;
    pointer.clientY = event.clientY;
    this.updateGesture();
  }

  handlePointerUp(event) {
    if (!this.pointers.has(event.pointerId)) return;
    this.pointers.delete(event.pointerId);
    this.syncGestureAfterPointerChange();
  }

  handleTouchStart(event) {
    event.preventDefault();
    for (const touch of event.changedTouches) {
      const point = this.getLocalPoint(touch.clientX, touch.clientY);
      this.pointers.set(touch.identifier, {
        x: point.x, y: point.y,
        clientX: touch.clientX, clientY: touch.clientY
      });
    }
    this.syncGestureAfterPointerChange();
  }

  handleTouchMove(event) {
    event.preventDefault();
    for (const touch of event.changedTouches) {
      const pointer = this.pointers.get(touch.identifier);
      if (!pointer) continue;
      const point = this.getLocalPoint(touch.clientX, touch.clientY);
      pointer.x = point.x;
      pointer.y = point.y;
      pointer.clientX = touch.clientX;
      pointer.clientY = touch.clientY;
    }
    this.updateGesture();
  }

  handleTouchEnd(event) {
    event.preventDefault();
    for (const touch of event.changedTouches) this.pointers.delete(touch.identifier);
    this.syncGestureAfterPointerChange();
  }

  handleMouseDown(event) {
    if (event.button !== 0) return;
    const point = this.getLocalPoint(event.clientX, event.clientY);
    this.pointers.set("fallback-mouse", {
      x: point.x, y: point.y,
      clientX: event.clientX, clientY: event.clientY
    });
    this.syncGestureAfterPointerChange();
  }

  handleMouseMove(event) {
    const pointer = this.pointers.get("fallback-mouse");
    if (!pointer) return;
    const point = this.getLocalPoint(event.clientX, event.clientY);
    pointer.x = point.x;
    pointer.y = point.y;
    pointer.clientX = event.clientX;
    pointer.clientY = event.clientY;
    this.updateGesture();
  }

  handleMouseUp() {
    if (!this.pointers.has("fallback-mouse")) return;
    this.pointers.delete("fallback-mouse");
    this.syncGestureAfterPointerChange();
  }

  onViewportResize() {
    // Recompute local pointer positions against the new canvas rectangle and
    // restart the gesture baseline, preventing mixed-coordinate pinch jumps.
    for (const pointer of this.pointers.values()) {
      pointer.x = pointer.clientX - this.viewport.left;
      pointer.y = pointer.clientY - this.viewport.top;
    }
    this.syncGestureAfterPointerChange();
  }

  getFirstTwoPointers() {
    const iterator = this.pointers.values();
    const first = iterator.next().value;
    const second = iterator.next().value;
    return { first, second };
  }

  calculatePinch(out = {}) {
    const pair = this.getFirstTwoPointers();
    if (!pair.first || !pair.second) return null;
    const deltaX = pair.second.x - pair.first.x;
    const deltaY = pair.second.y - pair.first.y;
    out.centerX = (pair.first.x + pair.second.x) / 2;
    out.centerY = (pair.first.y + pair.second.y) / 2;
    out.distance = Math.max(1, Math.hypot(deltaX, deltaY));
    return out;
  }

  syncGestureAfterPointerChange() {
    this.pinchActive = false;
    this.dragPointerId = null;

    if (this.pointers.size >= 2) {
      this.beginPinch();
    } else if (this.pointers.size === 1 && this.navigationEnabled) {
      this.beginDragFromCurrentPointer();
    } else {
      this.interactionMode = this.navigationEnabled ? "navigation-ready" : "idle";
    }
  }

  beginPinch() {
    const pinch = this.calculatePinch(CameraInput._pinchScratch);
    if (!pinch) return;
    this.camera.stopFollowing();
    this.pinchStartDistance = pinch.distance;
    this.pinchStartZoom = this.camera.zoom;
    const anchor = this.camera.screenToWorld(
      pinch.centerX, pinch.centerY, this.viewport,
      this.tileWidth, this.tileHeight, CameraInput._worldScratch
    );
    this.pinchAnchorX = anchor.x;
    this.pinchAnchorY = anchor.y;
    this.camera.zoomToAtWorld(
      anchor.x, anchor.y,
      pinch.centerX, pinch.centerY,
      this.camera.targetZoom
    );
    this.pinchActive = true;
    this.interactionMode = "pinch-zoom";
  }

  beginDragFromCurrentPointer() {
    const pair = this.getFirstTwoPointers();
    const pointer = pair.first;
    if (!pointer) return;
    this.camera.stopFollowing();
    const anchor = this.camera.screenToWorld(
      pointer.x, pointer.y, this.viewport,
      this.tileWidth, this.tileHeight, CameraInput._worldScratch
    );
    this.dragAnchorX = anchor.x;
    this.dragAnchorY = anchor.y;
    this.dragPointerId = this.pointers.keys().next().value;
    this.interactionMode = "camera-drag";
  }

  updateGesture() {
    if (this.pointers.size >= 2 && this.pinchActive) {
      const pinch = this.calculatePinch(CameraInput._pinchScratch);
      if (!pinch) return;
      const requestedZoom = this.pinchStartZoom * (pinch.distance / this.pinchStartDistance);
      this.camera.zoomToAtWorld(
        this.pinchAnchorX,
        this.pinchAnchorY,
        pinch.centerX,
        pinch.centerY,
        requestedZoom
      );
      return;
    }

    if (this.pointers.size === 1 && this.navigationEnabled && this.dragPointerId !== null) {
      const pointer = this.pointers.get(this.dragPointerId);
      if (!pointer) return;
      this.camera.moveAnchorToScreen(
        this.dragAnchorX,
        this.dragAnchorY,
        pointer.x,
        pointer.y
      );
    }
  }

  destroy() {
    if ("PointerEvent" in window) {
      if (this.canvas.hasPointerCapture && this.canvas.releasePointerCapture) {
        for (const pointerId of this.pointers.keys()) {
          try {
            this.canvas.releasePointerCapture(pointerId);
          } catch (_error) {
            // Pointer may already have been released or cancelled by the browser.
          }
        }
      }
      this.canvas.removeEventListener("pointerdown", this.handlePointerDown);
      this.canvas.removeEventListener("pointermove", this.handlePointerMove);
      this.canvas.removeEventListener("pointerup", this.handlePointerUp);
      this.canvas.removeEventListener("pointercancel", this.handlePointerUp);
      this.canvas.removeEventListener("lostpointercapture", this.handlePointerUp);
    } else {
      this.canvas.removeEventListener("touchstart", this.handleTouchStart);
      this.canvas.removeEventListener("touchmove", this.handleTouchMove);
      this.canvas.removeEventListener("touchend", this.handleTouchEnd);
      this.canvas.removeEventListener("touchcancel", this.handleTouchEnd);
      this.canvas.removeEventListener("mousedown", this.handleMouseDown);
      window.removeEventListener("mousemove", this.handleMouseMove);
      window.removeEventListener("mouseup", this.handleMouseUp);
    }
    this.toggleButton?.removeEventListener("click", this.handleModeButton);
    this.pointers.clear();
    this.interactionMode = "idle";
    this.dragPointerId = null;
  }
}

CameraInput._pinchScratch = { centerX: 0, centerY: 0, distance: 1 };
CameraInput._worldScratch = { x: 0, y: 0 };
