(() => {
  "use strict";

  const gameConfig = {
    width: 800,
    height: 600,
    skyTop: "#17243d",
    skyHorizon: "#d89182",
    oceanDeep: "#173d59",
    textColor: "#eef2ff"
  };

  const gameState = {
    isRunning: false,
    elapsedTime: 0,
    frameCount: 0,
    lastFrameTime: 0,
    hoveredTidepool: -1,
    interactionRipples: []
  };

  const astralUnits = [
    { x: 350, y: 371, phase: 0.4, color: "#b8ecde" },
    { x: 458, y: 382, phase: 2.1, color: "#f4d7a8" }
  ];

  const tidepools = [
    { x: 405, y: 478, radiusX: 150, radiusY: 76, shape: 0, phase: 0.15, base: true },
    { x: 130, y: 404, radiusX: 43, radiusY: 18, shape: 1, phase: 0.7 },
    { x: 214, y: 461, radiusX: 31, radiusY: 13, shape: 2, phase: 1.6 },
    { x: 670, y: 401, radiusX: 44, radiusY: 19, shape: 2, phase: 2.1 },
    { x: 586, y: 453, radiusX: 32, radiusY: 14, shape: 1, phase: 0.4 }
  ];

  const interactiveObjects = [
    { x: 214, y: 461, phase: 0.2 },
    { x: 586, y: 453, phase: 1.7 }
  ];

  const playerIndicator = { x: 402, y: 544 };

  const stars = Array.from({ length: 48 }, (_, index) => ({
    x: (index * 173 + 47) % gameConfig.width,
    y: 18 + ((index * 79) % 178),
    radius: 0.7 + ((index * 13) % 10) / 10,
    phase: index * 0.83
  }));

  const canvas = document.getElementById("game-canvas");
  const status = document.getElementById("game-status");
  const context = canvas.getContext("2d");
  const sceneCanvas = document.createElement("canvas");
  const sceneContext = sceneCanvas.getContext("2d");
  const foregroundCanvas = document.createElement("canvas");
  const foregroundContext = foregroundCanvas.getContext("2d");

  if (!context || !sceneContext || !foregroundContext) {
    status.textContent = "Unable to initialize the game canvas.";
    return;
  }

  canvas.width = gameConfig.width;
  canvas.height = gameConfig.height;
  sceneCanvas.width = gameConfig.width;
  sceneCanvas.height = gameConfig.height;
  foregroundCanvas.width = gameConfig.width;
  foregroundCanvas.height = gameConfig.height;
  context.imageSmoothingEnabled = true;

  function update(deltaTime) {
    gameState.elapsedTime += deltaTime;
    gameState.frameCount += 1;
    gameState.interactionRipples = gameState.interactionRipples.filter(
      (ripple) => gameState.elapsedTime - ripple.startedAt < 1.2
    );
  }

  function drawSky() {
    const sky = context.createLinearGradient(0, 0, 0, 330);
    sky.addColorStop(0, gameConfig.skyTop);
    sky.addColorStop(0.55, "#575572");
    sky.addColorStop(1, gameConfig.skyHorizon);
    context.fillStyle = sky;
    context.fillRect(0, 0, gameConfig.width, 330);

    const afterglow = context.createRadialGradient(420, 286, 8, 420, 286, 310);
    afterglow.addColorStop(0, "rgba(255, 202, 158, 0.4)");
    afterglow.addColorStop(1, "rgba(255, 202, 158, 0)");
    context.fillStyle = afterglow;
    context.fillRect(0, 0, gameConfig.width, 330);

    const moonGlow = context.createRadialGradient(620, 104, 8, 620, 104, 90);
    moonGlow.addColorStop(0, "rgba(255, 229, 187, 0.25)");
    moonGlow.addColorStop(1, "rgba(255, 229, 187, 0)");
    context.fillStyle = moonGlow;
    context.fillRect(520, 4, 200, 200);

    context.fillStyle = "#f7e7c2";
    context.beginPath();
    context.arc(620, 104, 25, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#77728a";
    context.beginPath();
    context.arc(632, 95, 23, 0, Math.PI * 2);
    context.fill();
  }

  function drawDistantCoast() {
    context.fillStyle = "#41455f";
    context.beginPath();
    context.moveTo(0, 285);
    context.lineTo(72, 254);
    context.lineTo(125, 267);
    context.lineTo(198, 237);
    context.lineTo(254, 262);
    context.lineTo(315, 248);
    context.lineTo(375, 276);
    context.lineTo(375, 310);
    context.lineTo(0, 310);
    context.closePath();
    context.fill();

    context.fillStyle = "#343e59";
    context.beginPath();
    context.moveTo(462, 286);
    context.lineTo(516, 259);
    context.lineTo(566, 270);
    context.lineTo(628, 238);
    context.lineTo(682, 263);
    context.lineTo(733, 249);
    context.lineTo(800, 276);
    context.lineTo(800, 311);
    context.lineTo(462, 311);
    context.closePath();
    context.fill();

    context.fillStyle = "#283c55";
    context.beginPath();
    context.moveTo(0, 294);
    context.quadraticCurveTo(120, 283, 245, 296);
    context.quadraticCurveTo(400, 309, 550, 293);
    context.quadraticCurveTo(683, 279, 800, 294);
    context.lineTo(800, 330);
    context.lineTo(0, 330);
    context.closePath();
    context.fill();
  }

  function drawOcean() {
    const water = context.createLinearGradient(0, 290, 0, 560);
    water.addColorStop(0, "#52647a");
    water.addColorStop(0.22, "#31546b");
    water.addColorStop(1, gameConfig.oceanDeep);
    context.fillStyle = water;
    context.fillRect(0, 290, gameConfig.width, 310);
  }

  function drawStars() {
    stars.forEach((star) => {
      const shimmer = 0.38 + Math.sin(gameState.elapsedTime * 1.4 + star.phase) * 0.3;
      context.globalAlpha = shimmer;
      context.fillStyle = "#fff2d6";
      context.beginPath();
      context.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      context.fill();
    });
    context.globalAlpha = 1;
  }

  function drawWaterMotion() {
    for (let row = 0; row < 9; row += 1) {
      const y = 316 + row * 22;
      const drift = gameState.elapsedTime * (5 + row * 0.35);
      context.beginPath();
      for (let x = 0; x <= gameConfig.width; x += 32) {
        const waveY = y + Math.sin((x + drift + row * 21) / 52) * (1.5 + row * 0.18);
        if (x === 0) {
          context.moveTo(x, waveY);
        } else {
          context.lineTo(x, waveY);
        }
      }
      context.strokeStyle = `rgba(205, 218, 214, ${0.12 - row * 0.008})`;
      context.lineWidth = row < 3 ? 1.5 : 1;
      context.stroke();
    }

    for (let ripple = 0; ripple < 7; ripple += 1) {
      const y = 326 + ripple * 17;
      const x = 605 + Math.sin(gameState.elapsedTime * 0.35 + ripple) * 10;
      const width = 8 + ripple * 2;
      context.beginPath();
      context.moveTo(x - width, y);
      context.quadraticCurveTo(x, y - 2, x + width, y);
      context.strokeStyle = `rgba(255, 225, 184, ${0.3 - ripple * 0.03})`;
      context.lineWidth = 1.4;
      context.stroke();
    }
  }

  function traceTidepoolShape(shape) {
    context.beginPath();
    if (shape === 1) {
      context.moveTo(-1, -0.05);
      context.bezierCurveTo(-0.88, -0.55, -0.38, -0.92, 0.06, -0.72);
      context.bezierCurveTo(0.42, -0.82, 0.96, -0.5, 1, -0.08);
      context.bezierCurveTo(1.02, 0.42, 0.44, 0.85, -0.05, 0.7);
      context.bezierCurveTo(-0.52, 0.88, -1.02, 0.5, -1, -0.05);
    } else if (shape === 2) {
      context.moveTo(-1, 0.12);
      context.bezierCurveTo(-0.96, -0.5, -0.54, -0.72, -0.12, -0.56);
      context.bezierCurveTo(0.2, -0.88, 0.82, -0.56, 1, -0.08);
      context.bezierCurveTo(0.9, 0.5, 0.42, 0.66, 0.06, 0.55);
      context.bezierCurveTo(-0.42, 0.88, -0.98, 0.57, -1, 0.12);
    } else {
      context.moveTo(-1, -0.08);
      context.bezierCurveTo(-0.82, -0.58, -0.42, -0.97, 0.02, -0.75);
      context.bezierCurveTo(0.48, -1, 0.96, -0.62, 1, -0.15);
      context.bezierCurveTo(1.1, 0.35, 0.55, 0.78, 0.1, 0.67);
      context.bezierCurveTo(-0.38, 0.92, -0.94, 0.52, -1, -0.08);
    }
    context.closePath();
  }

  function drawTidepoolBase(pool) {
    context.save();
    context.translate(pool.x, pool.y);
    context.rotate(pool.rotation || 0);
    context.scale(pool.radiusX, pool.radiusY);
    traceTidepoolShape(pool.shape);

    const fill = context.createRadialGradient(-0.2, -0.38, 0.03, 0.05, 0.05, 1.45);
    fill.addColorStop(0, pool.base ? "#84b8ac" : "#79aba5");
    fill.addColorStop(0.52, pool.base ? "#43818a" : "#397985");
    fill.addColorStop(1, "#244e65");
    context.fillStyle = fill;
    context.fill();
    context.strokeStyle = pool.base
      ? "rgba(180, 218, 199, 0.55)"
      : "rgba(188, 220, 202, 0.72)";
    context.lineWidth = pool.base ? 1.4 / pool.radiusY : 1.6 / pool.radiusY;
    context.stroke();
    context.restore();
  }

  function drawTidepool() {
    drawTidepoolBase(tidepools[0]);
  }

  function findTidepoolAt(x, y) {
    for (let index = tidepools.length - 1; index >= 0; index -= 1) {
      const pool = tidepools[index];
      const dx = x - pool.x;
      const dy = y - pool.y;
      const rotation = pool.rotation || 0;
      const localX = (dx * Math.cos(rotation) + dy * Math.sin(rotation)) / pool.radiusX;
      const localY = (-dx * Math.sin(rotation) + dy * Math.cos(rotation)) / pool.radiusY;
      if (localX * localX + localY * localY <= 1) {
        return { index, localX, localY };
      }
    }
    return null;
  }

  function drawTidepoolSurfaces() {
    tidepools.forEach((pool, poolIndex) => {
      if (!pool.base) {
        drawTidepoolBase(pool);
      }

      context.save();
      context.translate(pool.x, pool.y);
      context.rotate(pool.rotation || 0);
      context.scale(pool.radiusX, pool.radiusY);
      traceTidepoolShape(pool.shape);
      context.clip();

      const shimmer = 0.5 + Math.sin(gameState.elapsedTime * 1.1 + pool.phase) * 0.16;
      const reflection = context.createLinearGradient(-1, -0.3, 1, 0.45);
      reflection.addColorStop(0, "rgba(232, 241, 211, 0)");
      reflection.addColorStop(0.5, `rgba(232, 241, 211, ${shimmer * 0.3})`);
      reflection.addColorStop(1, "rgba(232, 241, 211, 0)");
      context.fillStyle = reflection;
      context.fillRect(-1, -1, 2, 2);

      for (let line = 0; line < 2; line += 1) {
        const y = -0.22 + line * 0.34
          + Math.sin(gameState.elapsedTime * 0.8 + pool.phase + line) * 0.035;
        context.beginPath();
        context.moveTo(-0.56 + line * 0.12, y);
        context.quadraticCurveTo(-0.05, y - 0.09, 0.55 - line * 0.1, y + 0.01);
        context.strokeStyle = `rgba(225, 238, 210, ${0.38 - line * 0.1})`;
        context.lineWidth = 0.014;
        context.stroke();
      }

      const rippleProgress = ((gameState.elapsedTime + pool.phase) % 3.2) / 3.2;
      const rippleX = Math.sin(gameState.elapsedTime * 0.55 + pool.phase) * 0.18;
      context.beginPath();
      context.ellipse(
        rippleX,
        0.08,
        0.12 + rippleProgress * 0.62,
        0.12 + rippleProgress * 0.58,
        0,
        0,
        Math.PI * 2
      );
      context.strokeStyle = `rgba(221, 239, 216, ${(1 - rippleProgress) * 0.38})`;
      context.lineWidth = 0.012;
      context.stroke();

      if (gameState.hoveredTidepool === poolIndex) {
        traceTidepoolShape(pool.shape);
        context.strokeStyle = "rgba(224, 246, 220, 0.72)";
        context.lineWidth = 0.022;
        context.stroke();
      }

      gameState.interactionRipples.forEach((ripple) => {
        if (ripple.poolIndex !== poolIndex) {
          return;
        }
        const progress = (gameState.elapsedTime - ripple.startedAt) / 1.2;
        context.beginPath();
        context.ellipse(
          ripple.x,
          ripple.y,
          0.06 + progress * 0.78,
          0.06 + progress * 0.7,
          0,
          0,
          Math.PI * 2
        );
        context.strokeStyle = `rgba(238, 247, 224, ${(1 - progress) * 0.8})`;
        context.lineWidth = 0.025;
        context.stroke();
      });
      context.restore();
    });
  }

  function drawShoreRocks() {
    const rock = context.createLinearGradient(0, 320, 350, 600);
    rock.addColorStop(0, "#77717b");
    rock.addColorStop(0.42, "#4a5061");
    rock.addColorStop(1, "#292f43");
    context.fillStyle = rock;

    context.beginPath();
    context.moveTo(0, 304);
    context.quadraticCurveTo(80, 315, 142, 354);
    context.quadraticCurveTo(224, 391, 270, 441);
    context.quadraticCurveTo(306, 474, 292, 501);
    context.quadraticCurveTo(274, 526, 227, 519);
    context.quadraticCurveTo(182, 504, 142, 469);
    context.quadraticCurveTo(87, 428, 0, 423);
    context.closePath();
    context.fill();

    context.beginPath();
    context.moveTo(800, 296);
    context.quadraticCurveTo(722, 312, 663, 350);
    context.quadraticCurveTo(583, 385, 538, 435);
    context.quadraticCurveTo(504, 470, 520, 497);
    context.quadraticCurveTo(539, 522, 582, 512);
    context.quadraticCurveTo(631, 495, 671, 461);
    context.quadraticCurveTo(726, 420, 800, 414);
    context.closePath();
    context.fill();

    const foreground = context.createLinearGradient(0, 520, 0, 600);
    foreground.addColorStop(0, "#596071");
    foreground.addColorStop(1, "#262d40");
    context.fillStyle = foreground;
    context.beginPath();
    context.moveTo(0, 515);
    context.quadraticCurveTo(80, 535, 142, 551);
    context.quadraticCurveTo(210, 568, 280, 553);
    context.quadraticCurveTo(334, 541, 389, 561);
    context.quadraticCurveTo(448, 580, 510, 555);
    context.quadraticCurveTo(577, 532, 648, 548);
    context.quadraticCurveTo(726, 564, 800, 523);
    context.lineTo(800, 600);
    context.lineTo(0, 600);
    context.closePath();
    context.fill();

    context.strokeStyle = "rgba(188, 176, 166, 0.28)";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(0, 515);
    context.quadraticCurveTo(80, 535, 142, 551);
    context.quadraticCurveTo(210, 568, 280, 553);
    context.quadraticCurveTo(334, 541, 389, 561);
    context.quadraticCurveTo(448, 580, 510, 555);
    context.quadraticCurveTo(577, 532, 648, 548);
    context.quadraticCurveTo(726, 564, 800, 523);
    context.stroke();

    const stones = [
      [48, 448, 25, 12], [102, 475, 18, 9], [177, 506, 22, 10],
      [245, 488, 15, 8], [558, 486, 17, 9], [627, 464, 22, 11],
      [710, 437, 25, 12], [319, 572, 28, 8], [487, 577, 31, 9],
      [685, 568, 26, 10]
    ];
    stones.forEach(([x, y, radiusX, radiusY], index) => {
      context.beginPath();
      context.ellipse(x, y, radiusX, radiusY, index % 2 ? -0.2 : 0.15, 0, Math.PI * 2);
      context.fillStyle = index % 2 ? "#626778" : "#454c5d";
      context.fill();
      context.beginPath();
      context.ellipse(x - 3, y - 3, radiusX * 0.55, 1.5, 0, 0, Math.PI * 2);
      context.fillStyle = "rgba(218, 205, 190, 0.28)";
      context.fill();
    });
  }

  function drawAstralUnits() {
    astralUnits.forEach((unit) => {
      const y = unit.y + Math.sin(gameState.elapsedTime * 1.5 + unit.phase) * 3;
      const glow = context.createRadialGradient(unit.x, y, 1, unit.x, y, 24);
      glow.addColorStop(0, `${unit.color}88`);
      glow.addColorStop(1, `${unit.color}00`);
      context.fillStyle = glow;
      context.beginPath();
      context.arc(unit.x, y, 24, 0, Math.PI * 2);
      context.fill();

      context.globalAlpha = 0.72 + Math.sin(gameState.elapsedTime * 2 + unit.phase) * 0.16;
      context.fillStyle = unit.color;
      context.beginPath();
      context.moveTo(unit.x, y - 6);
      context.lineTo(unit.x + 4, y);
      context.lineTo(unit.x, y + 6);
      context.lineTo(unit.x - 4, y);
      context.closePath();
      context.fill();
      context.globalAlpha = 1;
    });
  }

  function drawInteractiveObjects() {
    interactiveObjects.forEach((object) => {
      const pulse = 0.55 + (Math.sin(gameState.elapsedTime * 2.2 + object.phase) + 1) * 0.18;
      context.globalAlpha = pulse;
      context.strokeStyle = "#f4d9a8";
      context.lineWidth = 1.5;
      context.beginPath();
      context.arc(object.x, object.y, 13 + pulse * 3, 0, Math.PI * 2);
      context.stroke();
      context.globalAlpha = 1;

      context.fillStyle = "#eed7b2";
      context.beginPath();
      context.ellipse(object.x, object.y, 8, 5, -0.15, Math.PI, Math.PI * 2);
      context.quadraticCurveTo(object.x, object.y + 8, object.x - 8, object.y);
      context.fill();
      context.strokeStyle = "rgba(255, 242, 214, 0.8)";
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(object.x, object.y - 4);
      context.lineTo(object.x, object.y + 2);
      context.stroke();
    });
  }

  function drawPlayerIndicators() {
    const pulse = 0.65 + Math.sin(gameState.elapsedTime * 2.4) * 0.2;
    context.globalAlpha = pulse;
    context.strokeStyle = "#d9f1e4";
    context.lineWidth = 1.5;
    context.beginPath();
    context.arc(playerIndicator.x, playerIndicator.y - 13, 12, 0, Math.PI * 2);
    context.stroke();

    context.fillStyle = "#f2dfc6";
    context.beginPath();
    context.moveTo(playerIndicator.x, playerIndicator.y);
    context.lineTo(playerIndicator.x - 5, playerIndicator.y - 8);
    context.lineTo(playerIndicator.x + 5, playerIndicator.y - 8);
    context.closePath();
    context.fill();
    context.globalAlpha = 1;

    context.fillStyle = "#f2dfc6";
    context.font = "600 9px system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "bottom";
    context.fillText("YOU", playerIndicator.x, playerIndicator.y - 30);
  }

  function drawEnvironment() {
    drawSky();
    drawDistantCoast();
    drawOcean();
    drawTidepool();
  }

  function render() {
    context.clearRect(0, 0, gameConfig.width, gameConfig.height);
    context.drawImage(sceneCanvas, 0, 0);
    drawStars();
    drawWaterMotion();
    drawAstralUnits();
    context.drawImage(foregroundCanvas, 0, 0);
    drawTidepoolSurfaces();
    drawInteractiveObjects();
    drawPlayerIndicators();
  }

  function getCanvasPosition(event) {
    const bounds = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - bounds.left) * gameConfig.width / bounds.width,
      y: (event.clientY - bounds.top) * gameConfig.height / bounds.height
    };
  }

  canvas.addEventListener("pointermove", (event) => {
    const position = getCanvasPosition(event);
    const pool = findTidepoolAt(position.x, position.y);
    gameState.hoveredTidepool = pool ? pool.index : -1;
    canvas.style.cursor = pool ? "pointer" : "default";
  });

  canvas.addEventListener("pointerleave", () => {
    gameState.hoveredTidepool = -1;
    canvas.style.cursor = "default";
  });

  canvas.addEventListener("pointerdown", (event) => {
    const position = getCanvasPosition(event);
    const pool = findTidepoolAt(position.x, position.y);
    if (!pool) {
      return;
    }

    gameState.interactionRipples.push({
      poolIndex: pool.index,
      x: pool.localX,
      y: pool.localY,
      startedAt: gameState.elapsedTime
    });
    if (gameState.interactionRipples.length > 12) {
      gameState.interactionRipples.shift();
    }
  });

  function gameLoop(timestamp) {
    if (!gameState.isRunning) {
      return;
    }

    const deltaTime = gameState.lastFrameTime === 0
      ? 0
      : Math.min((timestamp - gameState.lastFrameTime) / 1000, 0.05);

    gameState.lastFrameTime = timestamp;
    update(deltaTime);
    render();
    window.requestAnimationFrame(gameLoop);
  }

  drawEnvironment();
  sceneContext.drawImage(canvas, 0, 0);
  context.clearRect(0, 0, gameConfig.width, gameConfig.height);
  drawShoreRocks();
  foregroundContext.drawImage(canvas, 0, 0);
  context.clearRect(0, 0, gameConfig.width, gameConfig.height);

  gameState.isRunning = true;
  status.textContent = "Twilight skies, quiet tidepools, and a sheltered shore.";
  window.requestAnimationFrame(gameLoop);
})();