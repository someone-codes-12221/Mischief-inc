/**
 * Owns one requestAnimationFrame loop. Update and render receive seconds.
 */
export default class GameLoop {
  constructor({ update, render, targetFrameRate = 60, maxDeltaTime = 0.05 }) {
    if (typeof update !== "function" || typeof render !== "function") {
      throw new TypeError("GameLoop requires update and render functions.");
    }
    this.update = update;
    this.render = render;
    this.frameInterval = 1 / Math.max(1, targetFrameRate);
    this.maxDeltaTime = Math.max(0.001, maxDeltaTime);
    this.animationFrameId = null;
    this.lastFrameTime = null;
    this.accumulatedTime = 0;
    this.running = false;
    this.paused = false;
    this.boundFrame = this.frame.bind(this);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.paused = false;
    this.lastFrameTime = null;
    this.accumulatedTime = 0;
    this.animationFrameId = requestAnimationFrame(this.boundFrame);
  }

  stop() {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
    }
    this.animationFrameId = null;
    this.lastFrameTime = null;
    this.running = false;
    this.paused = false;
  }

  pause() {
    if (!this.running || this.paused) return;
    this.paused = true;
    this.lastFrameTime = null;
    if (this.animationFrameId !== null) cancelAnimationFrame(this.animationFrameId);
    this.animationFrameId = null;
  }

  resume() {
    if (!this.running || !this.paused) return;
    this.paused = false;
    this.lastFrameTime = null;
    this.animationFrameId = requestAnimationFrame(this.boundFrame);
  }

  frame(timestamp) {
    if (!this.running || this.paused) return;
    if (this.lastFrameTime === null) this.lastFrameTime = timestamp;

    const elapsed = Math.max(0, (timestamp - this.lastFrameTime) / 1000);
    this.lastFrameTime = timestamp;
    this.accumulatedTime += Math.min(elapsed, this.maxDeltaTime * 2);

    // Keep updates stable and bounded while rendering at the display refresh rate.
    let steps = 0;
    while (this.accumulatedTime >= this.frameInterval && steps < 5) {
      this.update(Math.min(this.frameInterval, this.maxDeltaTime));
      this.accumulatedTime -= this.frameInterval;
      steps += 1;
    }

    this.render(this.accumulatedTime / this.frameInterval);
    this.animationFrameId = requestAnimationFrame(this.boundFrame);
  }
}
