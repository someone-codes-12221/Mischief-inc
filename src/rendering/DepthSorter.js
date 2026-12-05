/**
 * Stable entity ordering by explicit render layer, then projected ground depth.
 * For an isometric floor, projected ground Y is proportional to (worldX + worldY).
 */
export default class DepthSorter {
  constructor() {
    this.items = [];
    this.scratch = [];
  }

  sort(entities = []) {
    const count = entities.length;
    this.items.length = count;
    this.scratch.length = count;
    for (let index = 0; index < count; index += 1) this.items[index] = entities[index];

    // Bottom-up merge sort is stable and reuses both internal arrays.
    for (let width = 1; width < count; width *= 2) {
      for (let start = 0; start < count; start += width * 2) {
        const middle = Math.min(start + width, count);
        const end = Math.min(start + width * 2, count);
        let left = start;
        let right = middle;
        let target = start;

        while (left < middle && right < end) {
          if (DepthSorter.compare(this.items[left], this.items[right]) <= 0) {
            this.scratch[target++] = this.items[left++];
          } else {
            this.scratch[target++] = this.items[right++];
          }
        }
        while (left < middle) this.scratch[target++] = this.items[left++];
        while (right < end) this.scratch[target++] = this.items[right++];
      }
      const previousItems = this.items;
      this.items = this.scratch;
      this.scratch = previousItems;
    }
    return this.items;
  }

  static compare(first, second) {
    const firstLayer = first.renderLayer ?? first.layer ?? 0;
    const secondLayer = second.renderLayer ?? second.layer ?? 0;
    if (firstLayer !== secondLayer) return firstLayer - secondLayer;

    const firstX = first.groundX ?? first.groundPosition?.x ?? first.x ?? 0;
    const firstY = first.groundY ?? first.groundPosition?.y ?? first.y ?? 0;
    const secondX = second.groundX ?? second.groundPosition?.x ?? second.x ?? 0;
    const secondY = second.groundY ?? second.groundPosition?.y ?? second.y ?? 0;

    const firstDepth = firstX + firstY;
    const secondDepth = secondX + secondY;
    return firstDepth - secondDepth;
  }
}
