const Config = Object.freeze({
  title: "MISCHIEF INC.",
  version: "0.3.0",
  logicalResolution: Object.freeze({ width: 960, height: 540 }),
  targetFrameRate: 60,
  debug: false,
  mobile: Object.freeze({
    touchDetectionMediaQuery: "(pointer: coarse)",
    pixelRatioCap: 2.5
  }),
  camera: Object.freeze({
    initialZoom: 1.15,
    minZoom: 0.55,
    maxZoom: 1.8,
    movementSmoothing: 14,
    zoomSmoothing: 16,
    shakeFrequency: 24
  }),
  rendering: Object.freeze({
    background: "#f2dfbd",
    foreground: "#4c3a2d",
    grid: "rgba(139, 103, 72, 0.17)",
    gridAccent: "rgba(139, 103, 72, 0.27)",
    minScale: 0.35,
    maxScale: 1.6,
    tileWidth: 64,
    tileHeight: 32,
    cullPadding: 112
  })
});

export default Config;
