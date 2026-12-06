(() => {
  "use strict";

  const gameConfig = {
    width: 800,
    height: 600,
    backgroundColor: "#182238",
    textColor: "#eef2ff",
    subtitleColor: "#aab6d3"
  };

  const gameState = {
    isRunning: false,
    elapsedTime: 0,
    frameCount: 0,
    lastFrameTime: 0
  };

  const canvas = document.getElementById("game-canvas");
  const status = document.getElementById("game-status");
  const context = canvas.getContext("2d");

  if (!context) {
    status.textContent = "Unable to initialize the game canvas.";
    return;
  }

  canvas.width = gameConfig.width;
  canvas.height = gameConfig.height;

  function update(deltaTime) {
    gameState.elapsedTime += deltaTime;
    gameState.frameCount += 1;
  }

  function render() {
    context.fillStyle = gameConfig.backgroundColor;
    context.fillRect(0, 0, gameConfig.width, gameConfig.height);

    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillStyle = gameConfig.textColor;
    context.font = "600 32px system-ui, sans-serif";
    context.fillText("Game Ready", gameConfig.width / 2, gameConfig.height / 2 - 18);

    context.fillStyle = gameConfig.subtitleColor;
    context.font = "16px system-ui, sans-serif";
    context.fillText("Canvas initialized — game loop running", gameConfig.width / 2, gameConfig.height / 2 + 22);
  }

  function gameLoop(timestamp) {
    if (!gameState.isRunning) {
      return;
    }

    const deltaTime = gameState.lastFrameTime === 0
      ? 0
      : (timestamp - gameState.lastFrameTime) / 1000;

    gameState.lastFrameTime = timestamp;
    update(deltaTime);
    render();
    window.requestAnimationFrame(gameLoop);
  }

  gameState.isRunning = true;
  status.textContent = "Game initialized.";
  window.requestAnimationFrame(gameLoop);
})();