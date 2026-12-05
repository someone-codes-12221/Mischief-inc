import Game from "./core/Game.js";

const canvas = document.getElementById("game-canvas");
let activeGame = null;

async function startGame() {
  if (!canvas) {
    const message = "The game canvas is missing from index.html.";
    const output = document.getElementById("error-message");
    const errorDisplay = document.getElementById("error-display");
    if (output) output.textContent = message;
    if (errorDisplay) errorDisplay.hidden = false;
    console.error(message);
    return;
  }

  activeGame?.destroy();
  activeGame = null;

  try {
    const game = new Game({ canvas });
    await game.initialize();
    activeGame = game;
    window.mischiefGame = game;
  } catch (error) {
    console.error("MISCHIEF INC. initialization failed:", error);
  }
}

document.getElementById("retry-button")?.addEventListener("click", startGame);
startGame();
