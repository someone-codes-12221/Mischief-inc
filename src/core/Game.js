import Config from "./Config.js";
import GameLoop from "./GameLoop.js";
import Renderer from "../rendering/Renderer.js";
import World from "../world/World.js";
import UIManager from "../ui/UIManager.js";

export default class Game {
  constructor({ canvas, uiRoot = document }) {
    this.canvas = canvas;
    this.ui = new UIManager(uiRoot);
    this.renderer = null;
    this.world = null;
    this.loop = null;
    this.resizeObserver = null;
    this.usesWindowResizeFallback = false;
    this.handleWindowResize = this.handleWindowResize.bind(this);
    this.handleVisibilityChange = this.handleVisibilityChange.bind(this);
  }

  async initialize() {
    this.ui.showLoading();
    this.ui.hideError();
    try {
      this.world = new World();
      this.renderer = new Renderer(this.canvas, { debug: Config.debug });
      this.renderer.setWorld(this.world);
      this.loop = new GameLoop({
        update: (deltaTime) => this.update(deltaTime),
        render: () => this.render(),
        targetFrameRate: Config.targetFrameRate
      });
      this.setupResizeHandling();
      document.addEventListener("visibilitychange", this.handleVisibilityChange);
      this.loop.start();
      this.ui.setStatus(`Isometric test scene · v${Config.version}`);
      this.ui.hideLoading();
    } catch (error) {
      this.loop?.stop();
      this.renderer?.destroy();
      this.ui.showError(error);
      throw error;
    }
  }

  update(deltaTime) {
    this.world?.update(deltaTime);
    this.renderer?.camera.update(deltaTime);
  }

  render() {
    this.renderer?.render(this.world);
  }

  setupResizeHandling() {
    if ("ResizeObserver" in window) {
      this.resizeObserver = new ResizeObserver(this.handleWindowResize);
      this.resizeObserver.observe(this.canvas);
    } else {
      this.usesWindowResizeFallback = true;
      window.addEventListener("resize", this.handleWindowResize, { passive: true });
    }
    window.addEventListener("orientationchange", this.handleWindowResize, { passive: true });
    this.handleWindowResize();
  }

  handleWindowResize() {
    this.renderer?.resize();
    this.render();
  }

  handleVisibilityChange() {
    if (!this.loop) return;
    if (document.hidden) this.loop.pause();
    else this.loop.resume();
  }

  destroy() {
    this.loop?.stop();
    this.renderer?.destroy();
    this.resizeObserver?.disconnect();
    if (this.usesWindowResizeFallback) {
      window.removeEventListener("resize", this.handleWindowResize);
    }
    window.removeEventListener("orientationchange", this.handleWindowResize);
    document.removeEventListener("visibilitychange", this.handleVisibilityChange);
  }
}
