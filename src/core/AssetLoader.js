/**
 * Small asset boundary for future image/audio loading. No assets are needed
 * by the Phase 1 procedural Canvas test scene.
 */
export default class AssetLoader {
  async loadImage(source) {
    if (!source) throw new TypeError("An image source is required.");
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error(`Unable to load image: ${source}`));
      image.src = source;
    });
  }

  async loadImages(sources = {}) {
    const entries = Object.entries(sources);
    const loaded = await Promise.all(entries.map(async ([key, source]) => [
      key, await this.loadImage(source)
    ]));
    return Object.fromEntries(loaded);
  }
}
