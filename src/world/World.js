/**
 * Static demonstration world. Tile values index into floorPalette:
 * 0 = warm limestone, 1 = pale inset tile, 2 = terracotta accent.
 */
export default class World {
  constructor({ columns = 30, rows = 30, tileWidth = 64, tileHeight = 32 } = {}) {
    if (!Number.isInteger(columns) || columns < 1 || !Number.isInteger(rows) || rows < 1) {
      throw new RangeError("World dimensions must be positive integers.");
    }
    if (!(tileWidth > 0) || !(tileHeight > 0)) {
      throw new RangeError("World tile dimensions must be positive.");
    }
    this.grid = Object.freeze({
      columns,
      rows,
      tileWidth,
      tileHeight
    });

    this.floorPalette = Object.freeze([
      Object.freeze({ fill: "#e8cda5", stroke: "rgba(130, 92, 59, 0.18)" }),
      Object.freeze({ fill: "#f1ddba", stroke: "rgba(130, 92, 59, 0.18)" }),
      Object.freeze({ fill: "#dcb18a", stroke: "rgba(130, 92, 59, 0.22)" })
    ]);

    this.tiles = Array.from({ length: rows }, (_, y) => {
      const row = new Uint8Array(columns);
      for (let x = 0; x < columns; x += 1) {
        if ((x * 7 + y * 11) % 29 === 0) row[x] = 2;
        else if ((x * 3 + y * 5) % 13 === 0) row[x] = 1;
        else row[x] = 0;
      }
      return row;
    });

    // Ground positions use tile-space coordinates; rendering uses the ground
    // anchor, not the visual center, for correct depth ordering.
    this.entities = [
      { id: "plant-a", type: "plant", x: columns * 0.38, y: rows * 0.40, renderLayer: 0 },
      { id: "crate-a", type: "crate", x: columns * 0.47, y: rows * 0.42, renderLayer: 0 },
      { id: "barrel-a", type: "barrel", x: columns * 0.58, y: rows * 0.49, renderLayer: 0 },
      { id: "plant-b", type: "plant", x: columns * 0.65, y: rows * 0.58, renderLayer: 0 },
      { id: "crate-b", type: "crate", x: columns * 0.40, y: rows * 0.65, renderLayer: 0 },
      { id: "bench-a", type: "bench", x: columns * 0.56, y: rows * 0.66, renderLayer: 0 }
    ];
  }

  getTileType(x, y) {
    if (x < 0 || y < 0 || x >= this.grid.columns || y >= this.grid.rows) return -1;
    return this.tiles[y][x];
  }

  update(_deltaTime) {
    // The Phase 1 demonstration world is static.
  }
}
