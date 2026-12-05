/**
 * Diamond isometric projection helpers.
 *
 * World/tile coordinates are continuous grid coordinates. They are not
 * affected by canvas size, devicePixelRatio, or camera position.
 */
const DEFAULT_TILE_WIDTH = 64;
const DEFAULT_TILE_HEIGHT = 32;

function validateTileSize(tileWidth, tileHeight) {
  if (!(tileWidth > 0) || !(tileHeight > 0)) {
    throw new RangeError("Isometric tile width and height must be positive.");
  }
}

function worldToScreen(worldX, worldY, tileWidth, tileHeight, out) {
  validateTileSize(tileWidth, tileHeight);
  out.x = (worldX - worldY) * tileWidth / 2;
  out.y = (worldX + worldY) * tileHeight / 2;
  return out;
}

function screenToWorld(screenX, screenY, tileWidth, tileHeight, out) {
  validateTileSize(tileWidth, tileHeight);
  const normalizedX = screenX / (tileWidth / 2);
  const normalizedY = screenY / (tileHeight / 2);
  out.x = (normalizedX + normalizedY) / 2;
  out.y = (normalizedY - normalizedX) / 2;
  return out;
}

const Isometric = Object.freeze({
  worldToScreen(worldX, worldY, tileWidth = DEFAULT_TILE_WIDTH, tileHeight = DEFAULT_TILE_HEIGHT, out = {}) {
    return worldToScreen(worldX, worldY, tileWidth, tileHeight, out);
  },

  screenToWorld(screenX, screenY, tileWidth = DEFAULT_TILE_WIDTH, tileHeight = DEFAULT_TILE_HEIGHT, out = {}) {
    return screenToWorld(screenX, screenY, tileWidth, tileHeight, out);
  },

  tileToScreen(tileX, tileY, tileWidth = DEFAULT_TILE_WIDTH, tileHeight = DEFAULT_TILE_HEIGHT, out = {}) {
    return worldToScreen(tileX, tileY, tileWidth, tileHeight, out);
  },

  screenToTile(screenX, screenY, tileWidth = DEFAULT_TILE_WIDTH, tileHeight = DEFAULT_TILE_HEIGHT, out = {}) {
    return screenToWorld(screenX, screenY, tileWidth, tileHeight, out);
  },

  // Backwards-compatible aliases from the Phase 1 foundation.
  toScreen(worldX, worldY, tileWidth = DEFAULT_TILE_WIDTH, tileHeight = DEFAULT_TILE_HEIGHT, out = {}) {
    return worldToScreen(worldX, worldY, tileWidth, tileHeight, out);
  },

  toWorld(screenX, screenY, tileWidth = DEFAULT_TILE_WIDTH, tileHeight = DEFAULT_TILE_HEIGHT, out = {}) {
    return screenToWorld(screenX, screenY, tileWidth, tileHeight, out);
  }
});

export default Isometric;
