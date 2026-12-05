/**
 * Owns the CSS-pixel viewport and high-DPI canvas backing store.
 * Resize sources are coalesced into one animation-frame update.
 */
export default class ViewportManager {
  constructor(canvas, {
    pixelRatioCap = 2.5,
    coarsePointerQuery = "(pointer: coarse)"
  } = {}) {
    if (!(canvas instanceof HTMLCanvasElement)) {
      throw new TypeError("ViewportManager requires a canvas element.");
    }
    this.canvas = canvas;
    this.pixelRatioCap = pixelRatioCap;
    this.coarsePointerQuery = coarsePointerQuery;
    this.viewport = {
      left: 0,
      top: 0,
      width: 1,
      height: 1,
      pixelRatio: 1,
      backingWidth: 1,
      backingHeight: 1
    };
    this.onResize = null;
    this.resizeObserver = null;
    this.frameHandle = null;
    this.started = false;
    this.handleResizeSignal = this.handleResizeSignal.bind(this);
    this.flushResize = this.flushResize.bind(this);
  }

  start(onResize = null) {
    if (this.started) return;
    this.started = true;
    this.onResize = onResize;

    if ("ResizeObserver" in window) {
      this.resizeObserver = new ResizeObserver(this.handleResizeSignal);
      this.resizeObserver.observe(this.canvas);
    }
    window.addEventListener("resize", this.handleResizeSignal, { passive: true });
    window.addEventListener("orientationchange", this.handleResizeSignal, { passive: true });

    // visualViewport catches browser chrome expanding/collapsing on phones.
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", this.handleResizeSignal, { passive: true });
      window.visualViewport.addEventListener("scroll", this.handleResizeSignal, { passive: true });
    }
    this.refresh();
  }

  handleResizeSignal() {
    if (!this.started || this.frameHandle !== null) return;
    this.frameHandle = requestAnimationFrame(this.flushResize);
  }

  flushResize() {
    this.frameHandle = null;
    this.refresh();
  }

  refresh() {
    const rect = this.canvas.getBoundingClientRect();
    const visualViewport = window.visualViewport;
    const width = Math.max(1, rect.width || visualViewport?.width || window.innerWidth || 1);
    const height = Math.max(1, rect.height || visualViewport?.height || window.innerHeight || 1);
    const coarsePointer = window.matchMedia
      ? window.matchMedia(this.coarsePointerQuery).matches
      : false;
    const ratioLimit = coarsePointer ? this.pixelRatioCap : 3;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, ratioLimit);
    const backingWidth = Math.max(1, Math.round(width * pixelRatio));
    const backingHeight = Math.max(1, Math.round(height * pixelRatio));

    const changed = (
      this.viewport.left !== rect.left
      || this.viewport.top !== rect.top
      || this.viewport.width !== width
      || this.viewport.height !== height
      || this.viewport.pixelRatio !== pixelRatio
      || this.viewport.backingWidth !== backingWidth
      || this.viewport.backingHeight !== backingHeight
    );

    this.viewport.left = rect.left;
    this.viewport.top = rect.top;
    this.viewport.width = width;
    this.viewport.height = height;
    this.viewport.pixelRatio = pixelRatio;
    this.viewport.backingWidth = backingWidth;
    this.viewport.backingHeight = backingHeight;

    if (this.canvas.width !== backingWidth) this.canvas.width = backingWidth;
    if (this.canvas.height !== backingHeight) this.canvas.height = backingHeight;

    if (changed && typeof this.onResize === "function") {
      this.onResize(this.viewport);
    }
    return changed;
  }

  destroy() {
    if (!this.started) return;
    this.started = false;
    if (this.frameHandle !== null) cancelAnimationFrame(this.frameHandle);
    this.frameHandle = null;
    this.resizeObserver?.disconnect();
    window.removeEventListener("resize", this.handleResizeSignal);
    window.removeEventListener("orientationchange", this.handleResizeSignal);
    if (window.visualViewport) {
      window.visualViewport.removeEventListener("resize", this.handleResizeSignal);
      window.visualViewport.removeEventListener("scroll", this.handleResizeSignal);
    }
    this.onResize = null;
  }
}
