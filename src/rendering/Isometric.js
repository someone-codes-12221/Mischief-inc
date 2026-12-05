/** Helpers for a 2:1 diamond isometric projection. */
const Isometric = Object.freeze({
  toScreen(x, y, tileWidth, tileHeight) {
    return {
      x: (x - y) * tileWidth / 2,
      y: (x + y) * tileHeight / 2
    };
  },

  toWorld(screenX, screenY, tileWidth, tileHeight) {
    const normalizedX = screenX / (tileWidth / 2);
    const normalizedY = screenY / (tileHeight / 2);
    return {
      x: (normalizedX + normalizedY) / 2,
      y: (normalizedY - normalizedX) / 2
    };
  }
});

export default Isometric;
