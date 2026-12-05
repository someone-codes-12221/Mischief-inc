/** Logical-world camera transform boundary for later scrolling/zoom. */
export default class Camera {
  constructor() {
    this.x = 0;
    this.y = 0;
    this.zoom = 1;
  }

  apply(context) {
    context.translate(-this.x, -this.y);
    context.scale(this.zoom, this.zoom);
  }

  setPosition(x, y) {
    this.x = Number.isFinite(x) ? x : this.x;
    this.y = Number.isFinite(y) ? y : this.y;
  }

  setZoom(zoom) {
    if (Number.isFinite(zoom) && zoom > 0) this.zoom = zoom;
  }
}
