import Config from "./Config.js";
import GameLoop from "./GameLoop.js";
import Renderer from "../rendering/Renderer.js";
import CameraInput from "../input/CameraInput.js";
import World from "../world/World.js";
import UIManager from "../ui/UIManager.js";

export default class Game {
  constructor({ canvas, uiRoot = document }) {
    this.canvas = canvas;
    this.uiRoot = uiRoot;
    this.ui = new UIManager(uiRoot);
    this.renderer = null;
    this.cameraInput = null;
    this.world = null;
    this.loop = null;
    this.handleVisibilityChange = this.handleVisibilityChange.bind(this);
  }

  async initialize() {
    this.ui.showLoading();
    this.ui.hideError();
    try {
      this.world = new World();
      this.renderer = new Renderer(this.canvas, { debug: Config.debug });
      this.renderer.setWorld(this.world);

      this.cameraInput = new CameraInput({
        canvas: this.canvas,
        camera: this.renderer.camera,
        viewport: this.renderer.viewport,
        tileWidth: this.renderer.tileWidth,
        tileHeight: this.renderer.tileHeight,
        toggleButton: this.uiRoot.getElementById("camera-mode-toggle")
      });
      this.renderer.setInputController(this.cameraInput);

      this.loop = new GameLoop({
        update: (deltaTime) => this.update(deltaTime),
        render: () => this.render(),
        targetFrameRate: Config.targetFrameRate
      });

      document.addEventListener("visibilitychange", this.handleVisibilityChange);
      this.loop.start();
      this.ui.setStatus(`Isometric test scene · v${Config.version}`);
      this.ui.hideLoading();
    } catch (error) {
      this.loop?.stop();
      this.cameraInput?.destroy();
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

  handleVisibilityChange() {
    if (!this.loop) return;
    if (document.hidden) this.loop.pause();
    else this.loop.resume();
  }

  destroy() {
    this.loop?.stop();
    this.cameraInput?.destroy();
    this.renderer?.destroy();
    document.removeEventListener("visibilitychange", this.handleVisibilityChange);
  }
}
