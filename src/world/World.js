/** Static data for the Phase 1 technical test scene. */
export default class World {
  constructor() {
    this.grid = Object.freeze({ columns: 16, rows: 12, tileWidth: 58, tileHeight: 29 });
  }

  update(_deltaTime) {
    // The Phase 1 world is intentionally static.
  }
}
