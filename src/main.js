import Game from "./core/Game.js";

const canvas = document.getElementById("game-canvas");
const errorDisplay = document.getElementById("error-display");

async function startGame() {
  if (!canvas) {
    const message = "The game canvas is missing from index.html.";
    const output = document.getElementById("error-message");
    if (output) output.textContent = message;
    if (errorDisplay) errorDisplay.hidden = false;
    console.error(message);
    return;
  }

  try {
    const game = new Game({ canvas });
    await game.initialize();
    window.mischiefGame = game;
  } catch (error) {
    console.error("MISCHIEF INC. initialization failed:", error);
  }
}

document.getElementById("retry-button")?.addEventListener("click", () => {
  const previousGame = window.mischiefGame;
  previousGame?.destroy();
  startGame();
});

startGame();
