(() => {
  "use strict";

  const gameConfig = {
    width: 800,
    height: 600,
    dawnDurationSeconds: 180,
    skyTop: "#17243d",
    skyHorizon: "#d89182",
    oceanDeep: "#173d59",
    textColor: "#eef2ff"
  };

  const levelConfig = {
    moonTideEddiesEnabled: false
  };

  const batteryConfig = {
    capacity: 100,
    travelDrainPerPixel: 0.018,
    astrolabeDrainPerRadian: 6,
    rechargeDelay: 0.75,
    travelRechargePerSecond: 4,
    astrolabeRechargePerSecond: 6,
    dashBatteryCost: 12,
    dashDistance: 150,
    dashDuration: 0.18,
    dashCooldown: 0.65,
    moveSpeed: 180
  };
  const audioConfig = { enabled: true };
  let audioContext = null;
  let lastRingToneAt = Number.NEGATIVE_INFINITY;

  const gameState = {
    isRunning: false,
    isStarted: false,
    currentLevel: 1,
    elapsedTime: 0,
    frameCount: 0,
    lastFrameTime: 0,
    hoveredTidepool: -1,
    interactionRipples: [],
    draggingRig: null,
    selectedRigIndex: 0,
    selectedRingIndex: 0,
    playerKeys: new Set(),
    dashRemaining: 0,
    dashCooldownUntil: 0,
    dashDirectionX: 0,
    dashDirectionY: 0,
    carefulPace: false,
    lastObstacleNotice: Number.NEGATIVE_INFINITY,
    nearbyStationIndex: -1,
    activeEddyIndex: -1,
    dawnRemaining: gameConfig.dawnDurationSeconds,
    objectiveComplete: false,
    campaignComplete: false,
    timeExpired: false,
    levelObjectives: {
      alignedRingCount: 0,
      ringsAligned: false,
      starTriangulated: false,
      complete: false,
      level2Unlocked: false
    },
    batteries: {
      travel: batteryConfig.capacity,
      astrolabe: batteryConfig.capacity
    },
    batteryLastUsed: { travel: 0, astrolabe: 0 },
    batteryWarnings: { astrolabe: false }
  };

  let astrolabeRigs = [
    {
      id: "west",
      label: "WEST RIG",
      x: 150,
      y: 354,
      rotation: 0.25,
      targetAngle: -1.8,
      alignment: 0,
      radius: 34,
      rings: [
        { radius: 34, flattening: 0.5, rotationOffset: 0, rotation: 0.25, alignment: 0 },
        { radius: 27, flattening: 0.78, rotationOffset: 0.72, rotation: 0.97, alignment: 0 },
        { radius: 19, flattening: 0.62, rotationOffset: -0.88, rotation: -0.63, alignment: 0 }
      ]
    },
    {
      id: "east",
      label: "EAST RIG",
      x: 650,
      y: 354,
      rotation: -1.8,
      targetAngle: -1.2,
      alignment: 0,
      radius: 34,
      rings: [
        { radius: 34, flattening: 0.5, rotationOffset: 0, rotation: -1.8, alignment: 0 },
        { radius: 27, flattening: 0.78, rotationOffset: 0.82, rotation: -0.98, alignment: 0 },
        { radius: 19, flattening: 0.62, rotationOffset: -0.7, rotation: -2.5, alignment: 0 }
      ]
    }
  ];
  let initialRigStates = astrolabeRigs.map((rig) => ({
    x: rig.x,
    y: rig.y,
    ringRotations: rig.rings.map((ring) => ring.rotation)
  }));

  let targetStar = {
    id: "cove-guide",
    name: "Cove Guide",
    x: 400,
    y: 150,
    radius: 2.8,
    brightness: 1,
    twinkle: 0.08,
    phase: 0,
    color: "#fff2cf",
    isTarget: true
  };

  const bearingSystem = {
    targetStar,
    intersection: null,
    bearingDegrees: null,
    targetError: null,
    alignmentProgress: 0,
    positionProgress: 0,
    progress: 0,
    targetAcquired: false,
    locked: false
  };

  let astralUnits = [
    { x: 350, y: 371, phase: 0.4, color: "#b8ecde" },
    { x: 458, y: 382, phase: 2.1, color: "#f4d7a8" }
  ];

  let tidepools = [
    { x: 405, y: 478, radiusX: 150, radiusY: 76, shape: 0, phase: 0.15, base: true },
    { x: 130, y: 404, radiusX: 43, radiusY: 18, shape: 1, phase: 0.7 },
    { x: 214, y: 461, radiusX: 31, radiusY: 13, shape: 2, phase: 1.6 },
    { x: 670, y: 401, radiusX: 44, radiusY: 19, shape: 2, phase: 2.1 },
    { x: 586, y: 453, radiusX: 32, radiusY: 14, shape: 1, phase: 0.4 }
  ];

  const moonTideConfig = {
    maxPoolRetreat: 0.42,
    eddyRecedeDistance: 54
  };
  const moonTideState = {
    recession: 0,
    eddyPhase: 0,
    eddyActivity: levelConfig.moonTideEddiesEnabled ? 1 : 0
  };
  let moonTideEddies = [
    { label: "WESTERN EDDY", x: 330, y: 432, phase: 0.3, radius: 21, driftX: 18, driftY: 6 },
    { label: "EASTERN EDDY", x: 467, y: 472, phase: 2.2, radius: 27, driftX: 15, driftY: 8 },
    { label: "NORTH EDDY", x: 548, y: 416, phase: 4.4, radius: 19, driftX: 22, driftY: 5 }
  ];

  let interactiveObjects = [
    { x: 214, y: 461, phase: 0.2 },
    { x: 586, y: 453, phase: 1.7 }
  ];
  const levelOneData = {
    astrolabeRigs,
    initialRigStates,
    targetStar,
    astralUnits,
    tidepools,
    moonTideEddies,
    interactiveObjects,
    moonTideEddiesEnabled: false
  };
  const levelTwoTargetStar = {
    id: "tidal-lantern",
    name: "Tidal Lantern",
    x: 400,
    y: 128,
    radius: 3.2,
    brightness: 1,
    twinkle: 0.1,
    phase: 1.2,
    color: "#d9efff",
    isTarget: true
  };
  const levelTwoRigs = [
    {
      id: "northwest",
      label: "NORTHWEST RIG",
      x: 126,
      y: 366,
      rotation: 0.8,
      targetAngle: 0,
      alignment: 0,
      radius: 34,
      rings: [
        { radius: 34, flattening: 0.5, rotationOffset: 0, rotation: 0.8, alignment: 0 },
        { radius: 27, flattening: 0.78, rotationOffset: 0.72, rotation: 1.52, alignment: 0 },
        { radius: 19, flattening: 0.62, rotationOffset: -0.88, rotation: -0.08, alignment: 0 }
      ]
    },
    {
      id: "northeast",
      label: "NORTHEAST RIG",
      x: 674,
      y: 366,
      rotation: -1.5,
      targetAngle: 0,
      alignment: 0,
      radius: 34,
      rings: [
        { radius: 34, flattening: 0.5, rotationOffset: 0, rotation: -1.5, alignment: 0 },
        { radius: 27, flattening: 0.78, rotationOffset: 0.72, rotation: -0.78, alignment: 0 },
        { radius: 19, flattening: 0.62, rotationOffset: -0.88, rotation: -2.38, alignment: 0 }
      ]
    },
    {
      id: "southwest",
      label: "SOUTHWEST RIG",
      x: 244,
      y: 505,
      rotation: 1.2,
      targetAngle: 0,
      alignment: 0,
      radius: 34,
      rings: [
        { radius: 34, flattening: 0.5, rotationOffset: 0, rotation: 1.2, alignment: 0 },
        { radius: 27, flattening: 0.78, rotationOffset: 0.72, rotation: 1.92, alignment: 0 },
        { radius: 19, flattening: 0.62, rotationOffset: -0.88, rotation: 0.32, alignment: 0 }
      ]
    },
    {
      id: "southeast",
      label: "SOUTHEAST RIG",
      x: 556,
      y: 505,
      rotation: -1.7,
      targetAngle: 0,
      alignment: 0,
      radius: 34,
      rings: [
        { radius: 34, flattening: 0.5, rotationOffset: 0, rotation: -1.7, alignment: 0 },
        { radius: 27, flattening: 0.78, rotationOffset: 0.72, rotation: -0.98, alignment: 0 },
        { radius: 19, flattening: 0.62, rotationOffset: -0.88, rotation: -2.58, alignment: 0 }
      ]
    }
  ];
  const levelTwoData = {
    astrolabeRigs: levelTwoRigs,
    initialRigStates: levelTwoRigs.map((rig) => ({
      x: rig.x,
      y: rig.y,
      ringRotations: rig.rings.map((ring) => ring.rotation)
    })),
    targetStar: levelTwoTargetStar,
    astralUnits: [
      { x: 275, y: 372, phase: 0.8, color: "#b8ecde" },
      { x: 400, y: 428, phase: 2.4, color: "#d9efff" },
      { x: 526, y: 372, phase: 4.1, color: "#f4d7a8" }
    ],
    tidepools: [
      { x: 400, y: 478, radiusX: 150, radiusY: 76, shape: 0, phase: 0.15, base: true },
      { x: 165, y: 411, radiusX: 43, radiusY: 19, shape: 1, phase: 0.4, clearsAt: 0.42 },
      { x: 275, y: 426, radiusX: 37, radiusY: 16, shape: 2, phase: 1.1, clearsAt: 0.5 },
      { x: 400, y: 397, radiusX: 47, radiusY: 20, shape: 1, phase: 2.1, clearsAt: 0.58 },
      { x: 525, y: 426, radiusX: 38, radiusY: 17, shape: 2, phase: 2.8, clearsAt: 0.66 },
      { x: 637, y: 411, radiusX: 45, radiusY: 19, shape: 1, phase: 3.4, clearsAt: 0.74 },
      { x: 215, y: 477, radiusX: 34, radiusY: 15, shape: 2, phase: 4.2, clearsAt: 0.82 },
      { x: 400, y: 465, radiusX: 45, radiusY: 18, shape: 1, phase: 4.8, clearsAt: 0.9 },
      { x: 585, y: 477, radiusX: 36, radiusY: 16, shape: 2, phase: 5.4, clearsAt: 0.98 },
      { x: 325, y: 526, radiusX: 32, radiusY: 14, shape: 1, phase: 5.9, clearsAt: 1.08 },
      { x: 475, y: 526, radiusX: 32, radiusY: 14, shape: 2, phase: 6.4, clearsAt: 1.08 }
    ],
    moonTideEddies: [
      { label: "WESTERN EDDY", x: 250, y: 438, phase: 0.2, radius: 19, driftX: 18, driftY: 6 },
      { label: "CENTRAL EDDY", x: 400, y: 438, phase: 1.5, radius: 25, driftX: 15, driftY: 8 },
      { label: "EASTERN EDDY", x: 550, y: 438, phase: 3.2, radius: 20, driftX: 20, driftY: 7 },
      { label: "SOUTHERN EDDY", x: 400, y: 520, phase: 4.7, radius: 16, driftX: 12, driftY: 5 }
    ],
    interactiveObjects: [
      { x: 195, y: 448, phase: 0.2 },
      { x: 400, y: 350, phase: 1.7 },
      { x: 605, y: 448, phase: 2.9 }
    ],
    moonTideEddiesEnabled: true
  };

  const playerIndicator = {
    x: 402,
    y: 544,
    velocityX: 0,
    velocityY: 0,
    facingAngle: -Math.PI / 2
  };
  const playerCollision = {
    radius: 12,
    centerOffsetY: 13,
    minX: 12,
    maxX: gameConfig.width - 12,
    minY: 345,
    maxY: gameConfig.height - 30,
    stepSize: 4
  };
  const stationInteractionRange = 58;
  let poolObstacles = tidepools
    .filter((pool) => !pool.base)
    .map((pool, index) => ({
      pool,
      active: true,
      clearsAt: pool.clearsAt === undefined ? 0.62 + index * 0.1 : pool.clearsAt
    }));

  const backgroundStars = Array.from({ length: 64 }, (_, index) => ({
    id: `star-${index + 1}`,
    x: (index * 173 + 47) % gameConfig.width,
    y: 18 + ((index * 79) % 178),
    radius: 0.55 + ((index * 19) % 16) / 10,
    brightness: 0.28 + ((index * 37) % 64) / 100,
    twinkle: 0.04 + ((index * 11) % 12) / 100,
    phase: index * 0.83,
    color: index % 9 === 0 ? "#dce8ff" : index % 7 === 0 ? "#ffd9bd" : "#fff2d6",
    isTarget: false
  }));
  let stars = [...backgroundStars, targetStar];

  const canvas = document.getElementById("game-canvas");
  const gameContent = document.getElementById("game-content");
  const gameScreen = document.getElementById("game-screen");
  const gameScreenKicker = document.getElementById("screen-kicker");
  const gameScreenTitle = document.getElementById("screen-title");
  const gameScreenDescription = document.getElementById("screen-description");
  const gameScreenInstructions = document.getElementById("screen-instructions");
  const gameScreenVictoryNote = document.getElementById("screen-victory-note");
  const gameScreenFooter = document.getElementById("screen-footer");
  const gameScreenActionButton = document.getElementById("screen-action-button");
  const status = document.getElementById("game-status");
  const restartButton = document.getElementById("restart-button");
  const nextLevelButton = document.getElementById("next-level-button");
  const levelOneButton = document.getElementById("level-one-button");
  const dashButton = document.getElementById("dash-button");
  const soundButton = document.getElementById("sound-button");
  const paceButton = document.getElementById("pace-button");
  const energyFeedback = document.getElementById("energy-feedback");
  const eddyFeedback = document.getElementById("eddy-feedback");
  const levelLabel = document.getElementById("level-label");
  const levelObjective = document.getElementById("level-objective");
  const levelIntro = document.getElementById("level-intro");
  const dawnPanel = document.getElementById("dawn-panel");
  const dawnHeadingLabel = document.getElementById("dawn-heading-label");
  const dawnCountdown = document.getElementById("dawn-countdown");
  const dawnProgress = document.getElementById("dawn-progress");
  const objectiveHudSection = document.getElementById("objective-hud");
  const objectiveHeading = document.getElementById("objective-heading");
  const bearingObjectiveName = document.getElementById("bearing-objective-name");
  const objectiveHud = {
    rings: {
      row: document.getElementById("ring-objective-row"),
      check: document.getElementById("ring-objective-check"),
      detail: document.getElementById("ring-objective-detail"),
      status: document.getElementById("ring-objective-status"),
      progress: document.getElementById("ring-progress")
    },
    bearing: {
      row: document.getElementById("bearing-objective-row"),
      check: document.getElementById("bearing-objective-check"),
      detail: document.getElementById("bearing-objective-detail"),
      status: document.getElementById("bearing-objective-status"),
      progress: document.getElementById("bearing-progress")
    }
  };
  const batteryHud = [
    {
      key: "travel",
      meter: document.getElementById("travel-battery"),
      value: document.getElementById("travel-battery-value")
    },
    {
      key: "astrolabe",
      meter: document.getElementById("tuning-battery"),
      value: document.getElementById("tuning-battery-value")
    }
  ];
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
    if (!gameState.isStarted) {
      return;
    }

    gameState.elapsedTime += deltaTime;
    gameState.frameCount += 1;
    for (let index = gameState.interactionRipples.length - 1; index >= 0; index -= 1) {
      if (gameState.elapsedTime - gameState.interactionRipples[index].startedAt >= 1.2) {
        gameState.interactionRipples.splice(index, 1);
      }
    }
    updateRingAnimations(deltaTime);
    updateDawnCountdown(deltaTime);
    updateDawnHud();
    updateMoonTide(deltaTime);
    if (!isGameFinished()) {
      updatePlayer(deltaTime);
      updateBatteryRecharge(deltaTime);
    }
    updateBatteryHud();
  }

  function isGameFinished() {
    return gameState.objectiveComplete || gameState.timeExpired;
  }

  function updateDawnCountdown(deltaTime) {
    if (isGameFinished()) {
      return;
    }
    if (gameState.levelObjectives.complete) {
      gameState.objectiveComplete = true;
      playSoundEffect("complete");
      playerKeysClear();
      gameState.draggingRig = null;
      restartButton.hidden = false;
      if (gameState.currentLevel === 1) {
        gameState.levelObjectives.level2Unlocked = true;
        restartButton.textContent = "Replay Level 1";
        nextLevelButton.hidden = false;
        status.textContent = "Level 1 complete · both objectives achieved. Level 2 is unlocked.";
      } else {
        gameState.campaignComplete = true;
        restartButton.hidden = true;
        nextLevelButton.hidden = true;
        levelOneButton.hidden = true;
        showCampaignVictory();
        status.textContent = "Level 2 complete · all four stations aligned and the Tidal Lantern triangulated.";
      }
      return;
    }

    gameState.dawnRemaining = Math.max(0, gameState.dawnRemaining - deltaTime);
    if (gameState.dawnRemaining === 0) {
      gameState.timeExpired = true;
      playerKeysClear();
      gameState.draggingRig = null;
      canvas.style.cursor = "default";
      restartButton.hidden = false;
      restartButton.textContent = gameState.currentLevel === 2
        ? "Restart Level 2"
        : "Restart";
      nextLevelButton.hidden = true;
      status.textContent = `Dawn has arrived before the ${targetStar.name} was found.`;
    }
  }

  function updateDawnHud() {
    const totalSeconds = Math.ceil(gameState.dawnRemaining);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    const countdown = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
    if (dawnCountdown.textContent !== countdown) {
      dawnCountdown.textContent = countdown;
      dawnCountdown.dateTime = `PT${totalSeconds}S`;
      const minuteLabel = minutes === 1 ? "minute" : "minutes";
      const secondLabel = seconds === 1 ? "second" : "seconds";
      const spokenTime = minutes > 0
        ? `${minutes} ${minuteLabel} and ${seconds} ${secondLabel}`
        : `${seconds} ${secondLabel}`;
      dawnCountdown.setAttribute("aria-label", `${spokenTime} until dawn`);
    }

    if (dawnProgress.value !== totalSeconds) {
      dawnProgress.value = totalSeconds;
    }
    const warning = totalSeconds <= 30;
    dawnPanel.classList.toggle("is-warning", warning);
    const heading = warning ? "DAWN APPROACHING" : "TIME TO DAWN";
    if (dawnHeadingLabel.textContent !== heading) {
      dawnHeadingLabel.textContent = heading;
    }
  }

  function configureSoundControl() {
    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextConstructor) {
      audioConfig.enabled = false;
      soundButton.disabled = true;
      soundButton.textContent = "Sound unavailable";
      soundButton.setAttribute("aria-label", "Sound effects unavailable");
      soundButton.setAttribute("aria-pressed", "false");
      return;
    }
    updateSoundButton();
  }

  function updateSoundButton() {
    soundButton.textContent = `Sound: ${audioConfig.enabled ? "On" : "Off"}`;
    soundButton.setAttribute("aria-label", audioConfig.enabled
      ? "Mute sound effects"
      : "Enable sound effects");
    soundButton.setAttribute("aria-pressed", String(audioConfig.enabled));
  }

  function toggleSound() {
    if (soundButton.disabled) {
      return;
    }
    audioConfig.enabled = !audioConfig.enabled;
    updateSoundButton();
    status.textContent = audioConfig.enabled
      ? "Sound effects enabled."
      : "Sound effects muted.";
    if (audioConfig.enabled) {
      playSoundEffect("interact");
    }
  }

  function getAudioContext() {
    if (!audioConfig.enabled) {
      return null;
    }
    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextConstructor) {
      return null;
    }
    if (!audioContext) {
      audioContext = new AudioContextConstructor();
    }
    if (audioContext.state === "suspended") {
      audioContext.resume().catch((error) => {
        if (!audioConfig.enabled) {
          return;
        }
        audioConfig.enabled = false;
        updateSoundButton();
        status.textContent = `Sound effects could not start: ${error.message}`;
      });
    }
    return audioContext;
  }

  function scheduleTone(context, frequency, endFrequency, offset, duration, volume, waveform) {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    const startTime = context.currentTime + offset;
    oscillator.type = waveform;
    oscillator.frequency.setValueAtTime(frequency, startTime);
    if (frequency !== endFrequency) {
      oscillator.frequency.exponentialRampToValueAtTime(endFrequency, startTime + duration);
    }
    envelope.gain.setValueAtTime(0.0001, startTime);
    envelope.gain.exponentialRampToValueAtTime(volume, startTime + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    oscillator.connect(envelope);
    envelope.connect(context.destination);
    oscillator.start(startTime);
    oscillator.stop(startTime + duration + 0.02);
  }

  function playSoundEffect(effect) {
    const context = getAudioContext();
    if (!context) {
      return;
    }

    const now = context.currentTime;
    if (effect === "ring-turn") {
      if (now - lastRingToneAt < 0.09) {
        return;
      }
      lastRingToneAt = now;
      scheduleTone(context, 510, 440, 0, 0.075, 0.012, "triangle");
      return;
    }

    if (effect === "interact") {
      scheduleTone(context, 660, 660, 0, 0.16, 0.022, "sine");
      scheduleTone(context, 990, 990, 0.055, 0.2, 0.016, "sine");
    } else if (effect === "water") {
      scheduleTone(context, 410, 250, 0, 0.22, 0.025, "sine");
      scheduleTone(context, 720, 420, 0.025, 0.14, 0.009, "sine");
    } else if (effect === "alignment") {
      scheduleTone(context, 523, 523, 0, 0.24, 0.035, "sine");
      scheduleTone(context, 659, 659, 0.09, 0.26, 0.03, "sine");
      scheduleTone(context, 784, 784, 0.18, 0.34, 0.03, "sine");
    } else if (effect === "dash") {
      scheduleTone(context, 160, 560, 0, 0.17, 0.04, "triangle");
      scheduleTone(context, 760, 360, 0.015, 0.12, 0.014, "sine");
    } else if (effect === "complete") {
      scheduleTone(context, 523, 523, 0, 0.34, 0.035, "sine");
      scheduleTone(context, 659, 659, 0.1, 0.36, 0.03, "sine");
      scheduleTone(context, 784, 784, 0.2, 0.38, 0.03, "sine");
      scheduleTone(context, 1047, 1047, 0.32, 0.52, 0.028, "sine");
    }
  }

  function updateMoonTide(deltaTime) {
    moonTideState.recession = Math.max(
      0,
      Math.min(1, 1 - gameState.dawnRemaining / gameConfig.dawnDurationSeconds)
    );
    if (levelConfig.moonTideEddiesEnabled) {
      moonTideState.eddyActivity = 1 - moonTideState.recession * 0.45;
      moonTideState.eddyPhase += deltaTime * (0.7 + moonTideState.recession * 0.35);
    } else {
      moonTideState.eddyActivity = 0;
    }
    poolObstacles.forEach((obstacle) => {
      obstacle.active = moonTideState.recession < obstacle.clearsAt;
    });
  }

  function getMoonTideEddyPosition(eddy) {
    const phase = moonTideState.eddyPhase + eddy.phase;
    return {
      x: eddy.x + Math.sin(phase * 0.72) * eddy.driftX,
      y: eddy.y
        - moonTideState.recession * moonTideConfig.eddyRecedeDistance
        + Math.cos(phase * 0.58) * eddy.driftY,
      radius: eddy.radius * (0.9 + Math.sin(phase * 1.4) * 0.1),
      phase
    };
  }

  function getMoonTideCurrentAt(x, y) {
    const current = { x: 0, y: 0, strength: 0, eddyIndex: -1 };
    if (!levelConfig.moonTideEddiesEnabled || moonTideState.eddyActivity <= 0) {
      return current;
    }

    let strongestEddy = 0;
    moonTideEddies.forEach((eddy, index) => {
      const position = getMoonTideEddyPosition(eddy);
      const dx = x - position.x;
      const dy = y - position.y;
      const distance = Math.hypot(dx, dy);
      const influenceRadius = position.radius * 2.2;
      if (distance >= influenceRadius) {
        return;
      }

      const falloff = 1 - distance / influenceRadius;
      const strength = 60 * moonTideState.eddyActivity * falloff * falloff;
      const safeDistance = Math.max(1, distance);
      const swirlDirection = Math.sin(position.phase * 0.35) >= 0 ? 1 : -1;
      const tangentX = (-dy / safeDistance) * swirlDirection;
      const tangentY = (dx / safeDistance) * swirlDirection;
      const inwardX = -dx / safeDistance;
      const inwardY = -dy / safeDistance;

      current.x += (tangentX * 0.78 + inwardX * 0.22) * strength;
      current.y += (tangentY * 0.78 + inwardY * 0.22) * strength;
      if (strength > strongestEddy) {
        strongestEddy = strength;
        current.eddyIndex = index;
      }
    });

    current.strength = Math.hypot(current.x, current.y);
    if (current.strength > 70) {
      const scale = 70 / current.strength;
      current.x *= scale;
      current.y *= scale;
      current.strength = 70;
    }
    return current;
  }

  function updateEddyFeedback(current) {
    const eddyIndex = current.strength > 8 ? current.eddyIndex : -1;
    if (eddyIndex === gameState.activeEddyIndex) {
      return;
    }

    gameState.activeEddyIndex = eddyIndex;
    if (eddyIndex >= 0) {
      eddyFeedback.textContent = `${moonTideEddies[eddyIndex].label} nearby · its shifting current tugs as you steer. Careful Pace steadies your course; dash to break through.`;
      eddyFeedback.classList.add("is-active");
    } else {
      eddyFeedback.textContent = levelConfig.moonTideEddiesEnabled
        ? "Clear water · currents only tug while you steer through an eddy."
        : "Moon-tide currents are dormant in Level 1.";
      eddyFeedback.classList.remove("is-active");
    }
  }

  function playerKeysClear() {
    gameState.playerKeys.clear();
    gameState.dashRemaining = 0;
  }

  function getBatteryProfile() {
    const levelTwo = gameState.currentLevel === 2;
    const carefulPaceMultiplier = levelTwo && gameState.carefulPace ? 0.65 : 1;
    return {
      travelDrainPerPixel: batteryConfig.travelDrainPerPixel
        * (levelTwo ? 1.4 : 1)
        * carefulPaceMultiplier,
      dashTravelDrainPerPixel: batteryConfig.travelDrainPerPixel * (levelTwo ? 1.4 : 1),
      astrolabeDrainPerRadian: batteryConfig.astrolabeDrainPerRadian * (levelTwo ? 1.2 : 1),
      travelRechargePerSecond: batteryConfig.travelRechargePerSecond * (levelTwo ? 0.75 : 1),
      astrolabeRechargePerSecond: batteryConfig.astrolabeRechargePerSecond * (levelTwo ? 0.9 : 1),
      dashBatteryCost: levelTwo ? 18 : batteryConfig.dashBatteryCost,
      dashDistance: levelTwo ? 165 : batteryConfig.dashDistance
    };
  }

  function getMinimumDashCharge(profile) {
    return gameState.currentLevel === 2
      ? profile.dashBatteryCost + profile.dashDistance * profile.dashTravelDrainPerPixel
      : profile.dashBatteryCost;
  }

  function startPlayerDash() {
    if (isGameFinished()) {
      return;
    }

    if (gameState.elapsedTime < gameState.dashCooldownUntil) {
      status.textContent = "Dash recovering.";
      return;
    }

    const profile = getBatteryProfile();
    const minimumCharge = getMinimumDashCharge(profile);
    if (gameState.currentLevel === 2
      ? gameState.batteries.travel < minimumCharge
      : gameState.batteries.travel <= profile.dashBatteryCost) {
      status.textContent = gameState.currentLevel === 2
        ? `A full dash needs ${Math.ceil(minimumCharge)}% Travel battery · pause to recharge.`
        : "Travel battery too low to dash · rest to recharge.";
      return;
    }

    const horizontal = Number(gameState.playerKeys.has("d"))
      - Number(gameState.playerKeys.has("a"));
    const vertical = Number(gameState.playerKeys.has("s"))
      - Number(gameState.playerKeys.has("w"));
    const inputLength = Math.hypot(horizontal, vertical);
    gameState.dashDirectionX = inputLength
      ? horizontal / inputLength
      : Math.cos(playerIndicator.facingAngle);
    gameState.dashDirectionY = inputLength
      ? vertical / inputLength
      : Math.sin(playerIndicator.facingAngle);
    gameState.dashRemaining = batteryConfig.dashDuration;
    gameState.dashCooldownUntil = gameState.elapsedTime + batteryConfig.dashCooldown;
    gameState.batteries.travel -= profile.dashBatteryCost;
    gameState.batteryLastUsed.travel = gameState.elapsedTime;
    playerIndicator.velocityX = 0;
    playerIndicator.velocityY = 0;
    status.textContent = "Dash! Travel battery used.";
    playSoundEffect("dash");
  }

  function approach(value, target, amount) {
    if (value < target) {
      return Math.min(value + amount, target);
    }
    return Math.max(value - amount, target);
  }

  function updatePlayer(deltaTime) {
    const profile = getBatteryProfile();
    if (gameState.batteries.travel <= 0) {
      gameState.dashRemaining = 0;
    }
    const dashing = gameState.dashRemaining > 0;
    const horizontal = gameState.batteries.travel > 0
      ? Number(gameState.playerKeys.has("d")) - Number(gameState.playerKeys.has("a"))
      : 0;
    const vertical = gameState.batteries.travel > 0
      ? Number(gameState.playerKeys.has("s")) - Number(gameState.playerKeys.has("w"))
      : 0;
    const inputLength = Math.hypot(horizontal, vertical);
    const inputX = inputLength ? horizontal / inputLength : 0;
    const inputY = inputLength ? vertical / inputLength : 0;
    const travelRatio = gameState.batteries.travel / batteryConfig.capacity;
    const speedScale = gameState.currentLevel === 2
      ? travelRatio < 0.2
        ? 0.55
        : travelRatio < 0.5
          ? 0.8
          : 1
      : 1;
    const paceSpeedScale = gameState.currentLevel === 2 && gameState.carefulPace ? 0.65 : 1;
    const speed = batteryConfig.moveSpeed * speedScale * paceSpeedScale;
    const acceleration = inputLength ? 900 : 1100;

    if (gameState.batteries.travel > 0) {
      playerIndicator.velocityX = approach(
        playerIndicator.velocityX,
        inputX * speed,
        acceleration * deltaTime
      );
      playerIndicator.velocityY = approach(
        playerIndicator.velocityY,
        inputY * speed,
        acceleration * deltaTime
      );
    } else {
      playerIndicator.velocityX = 0;
      playerIndicator.velocityY = 0;
    }

    const movementTime = dashing
      ? Math.min(deltaTime, gameState.dashRemaining)
      : deltaTime;
    const dashSpeed = profile.dashDistance / batteryConfig.dashDuration;
    const eddyCurrent = getMoonTideCurrentAt(
      playerIndicator.x,
      playerIndicator.y - playerCollision.centerOffsetY
    );
    updateEddyFeedback(eddyCurrent);
    const currentControlScale = gameState.carefulPace ? 0.55 : 1;
    const currentMovementScale = dashing ? 0.2 : 1;
    const applyCurrent = inputLength > 0 || dashing;
    const currentX = applyCurrent
      ? eddyCurrent.x * currentControlScale * currentMovementScale
      : 0;
    const currentY = applyCurrent
      ? eddyCurrent.y * currentControlScale * currentMovementScale
      : 0;
    const requestedX = dashing
      ? gameState.dashDirectionX * dashSpeed * movementTime + currentX * movementTime
      : playerIndicator.velocityX * deltaTime + currentX * deltaTime;
    const requestedY = dashing
      ? gameState.dashDirectionY * dashSpeed * movementTime + currentY * movementTime
      : playerIndicator.velocityY * deltaTime + currentY * deltaTime;
    const requestedDistance = Math.hypot(requestedX, requestedY);
    const drainPerPixel = dashing
      ? profile.dashTravelDrainPerPixel
      : profile.travelDrainPerPixel;
    const maxAffordableDistance = gameState.batteries.travel
      / drainPerPixel;
    const movementScale = requestedDistance > maxAffordableDistance && requestedDistance > 0
      ? maxAffordableDistance / requestedDistance
      : 1;
    const intendedDistance = requestedDistance * movementScale;
    const startX = playerIndicator.x;
    const startY = playerIndicator.y;
    movePlayerAxis("x", requestedX * movementScale);
    movePlayerAxis("y", requestedY * movementScale);
    const distanceMoved = Math.hypot(
      playerIndicator.x - startX,
      playerIndicator.y - startY
    );
    if (distanceMoved > 0) {
      const previousBattery = gameState.batteries.travel;
      gameState.batteries.travel = Math.max(
        0,
        previousBattery - distanceMoved * drainPerPixel
      );
      gameState.batteryLastUsed.travel = gameState.elapsedTime;
      if (previousBattery > 0 && gameState.batteries.travel === 0) {
        status.textContent = "Travel battery depleted · release movement controls to recharge.";
      }
    }

    if (dashing) {
      gameState.dashRemaining = Math.max(0, gameState.dashRemaining - movementTime);
      if (distanceMoved + playerCollision.stepSize < intendedDistance
        || gameState.batteries.travel === 0) {
        gameState.dashRemaining = 0;
      }
    }

    if (inputLength) {
      const desiredAngle = Math.atan2(inputY, inputX);
      const turn = normalizeAngle(desiredAngle - playerIndicator.facingAngle);
      playerIndicator.facingAngle = normalizeAngle(
        playerIndicator.facingAngle + turn * Math.min(1, deltaTime * 10)
      );
    }

    const nearbyStation = astrolabeRigs.reduce((closest, rig, index) => {
      const distance = Math.hypot(
        playerIndicator.x - rig.x,
        playerIndicator.y - playerCollision.centerOffsetY - rig.y
      );
      return distance <= stationInteractionRange && (!closest || distance < closest.distance)
        ? { index, distance }
        : closest;
    }, null);
    const nearbyStationIndex = nearbyStation ? nearbyStation.index : -1;
    if (nearbyStationIndex !== gameState.nearbyStationIndex) {
      gameState.nearbyStationIndex = nearbyStationIndex;
      status.textContent = nearbyStation
        ? `Near ${astrolabeRigs[nearbyStationIndex].label} · press E or Interact to attune.`
        : "Explore with WASD or the pad; move close to a rig and interact.";
    }
  }

  function updateBatteryRecharge(deltaTime) {
    const profile = getBatteryProfile();
    const moving = ["w", "a", "s", "d"].some((key) => gameState.playerKeys.has(key));
    if (!moving
      && gameState.elapsedTime - gameState.batteryLastUsed.travel >= batteryConfig.rechargeDelay) {
      gameState.batteries.travel = Math.min(
        batteryConfig.capacity,
        gameState.batteries.travel + deltaTime * profile.travelRechargePerSecond
      );
    }
    if (gameState.elapsedTime - gameState.batteryLastUsed.astrolabe
      >= batteryConfig.rechargeDelay) {
      const previousTuningBattery = gameState.batteries.astrolabe;
      gameState.batteries.astrolabe = Math.min(
        batteryConfig.capacity,
        gameState.batteries.astrolabe
          + deltaTime * profile.astrolabeRechargePerSecond
      );
      if (gameState.batteries.astrolabe > previousTuningBattery) {
        gameState.batteryWarnings.astrolabe = false;
      }
    }
  }

  function updateBatteryHud() {
    const profile = getBatteryProfile();
    const minimumDashCharge = getMinimumDashCharge(profile);
    batteryHud.forEach((gauge) => {
      const level = Math.round(gameState.batteries[gauge.key]);
      if (gauge.meter.value !== level) {
        gauge.meter.value = level;
      }
      const label = `${level}%`;
      if (gauge.value.textContent !== label) {
        gauge.value.textContent = label;
      }
      const lowThreshold = gauge.key === "travel" && gameState.currentLevel === 2
        ? minimumDashCharge
        : batteryConfig.capacity * 0.2;
      const isLow = gameState.batteries[gauge.key] <= lowThreshold;
      if (gauge.meter.classList.contains("low") !== isLow) {
        gauge.meter.classList.toggle("low", isLow);
      }
    });

    const travel = gameState.batteries.travel;
    const tuning = gameState.batteries.astrolabe;
    const dashHasCharge = gameState.currentLevel === 2
      ? travel >= minimumDashCharge
      : travel > profile.dashBatteryCost;
    const dashDisabled = isGameFinished()
      || gameState.elapsedTime < gameState.dashCooldownUntil
      || !dashHasCharge;
    if (dashButton.disabled !== dashDisabled) {
      dashButton.disabled = dashDisabled;
    }
    const paceDisabled = isGameFinished() || gameState.currentLevel !== 2;
    if (paceButton.disabled !== paceDisabled) {
      paceButton.disabled = paceDisabled;
    }
    const dashLabel = gameState.currentLevel === 2
      ? `Dash costs ${profile.dashBatteryCost} Travel battery plus energy for distance`
      : `Dash, costs ${profile.dashBatteryCost} Travel battery`;
    if (dashButton.getAttribute("aria-label") !== dashLabel) {
      dashButton.setAttribute("aria-label", dashLabel);
    }

    const warnings = [];
    if (gameState.currentLevel === 2 && travel <= 0) {
      warnings.push("Travel depleted: movement is paused until you rest.");
    } else if (gameState.currentLevel === 2 && travel / batteryConfig.capacity < 0.2) {
      warnings.push("Travel critical: movement is slower and dash is unavailable below 23%.");
    } else if (gameState.currentLevel === 2 && !dashHasCharge) {
      warnings.push(`Dash unavailable: it needs ${Math.ceil(minimumDashCharge)}% Travel.`);
    } else if (gameState.currentLevel === 2 && travel / batteryConfig.capacity < 0.5) {
      warnings.push("Travel under 50%: movement slows; pause to rebuild your reserve.");
    } else if (!dashHasCharge) {
      warnings.push(`Dash unavailable: it needs ${Math.ceil(minimumDashCharge)}% Travel.`);
    }
    if (tuning <= batteryConfig.capacity * 0.2) {
      warnings.push("Tuning low: pause ring adjustments to recharge.");
    }

    const energyGuide = gameState.currentLevel === 2
      ? `${gameState.carefulPace
        ? "Careful pace is slower and saves Travel."
        : "Quick pace is faster; careful pace saves Travel."} Movement slows further below 50% Travel. A dash costs ${profile.dashBatteryCost}% plus distance. Tuning powers ring turns; both recharge more slowly while idle.`
      : "Travel powers movement and dashes; Tuning powers ring alignment. Release controls to recharge.";
    const feedback = warnings.length
      ? `${warnings.join(" ")} ${energyGuide}`
      : energyGuide;
    if (energyFeedback.textContent.trim() !== feedback) {
      energyFeedback.textContent = feedback;
    }
    const hasWarning = warnings.length > 0;
    if (energyFeedback.classList.contains("is-warning") !== hasWarning) {
      energyFeedback.classList.toggle("is-warning", hasWarning);
    }
  }

  function consumeAstrolabeBattery(amount) {
    if (amount <= 0) {
      return true;
    }
    if (gameState.batteries.astrolabe < amount) {
      gameState.batteryLastUsed.astrolabe = gameState.elapsedTime;
      if (!gameState.batteryWarnings.astrolabe) {
        status.textContent = "Tuning battery depleted · pause ring adjustments to recharge.";
        gameState.batteryWarnings.astrolabe = true;
      }
      return false;
    }

    gameState.batteries.astrolabe = Math.max(0, gameState.batteries.astrolabe - amount);
    gameState.batteryLastUsed.astrolabe = gameState.elapsedTime;
    return true;
  }

  function getTidepoolScale(pool) {
    return pool.base
      ? 1
      : 1 - moonTideState.recession * moonTideConfig.maxPoolRetreat;
  }

  function getPoolObstacle(pool) {
    return poolObstacles.find((obstacle) => obstacle.pool === pool) || null;
  }

  function findTidepoolObstacleAt(x, y) {
    const centerY = y - playerCollision.centerOffsetY;
    return poolObstacles.find((obstacle) => {
      if (!obstacle.active) {
        return false;
      }

      const pool = obstacle.pool;
      const rotation = pool.rotation || 0;
      const cosine = Math.cos(rotation);
      const sine = Math.sin(rotation);
      const dx = x - pool.x;
      const dy = centerY - pool.y;
      const localX = dx * cosine + dy * sine;
      const localY = -dx * sine + dy * cosine;
      const poolScale = getTidepoolScale(pool);
      const radiusX = pool.radiusX * poolScale + playerCollision.radius;
      const radiusY = pool.radiusY * poolScale + playerCollision.radius;
      return (localX / radiusX) ** 2 + (localY / radiusY) ** 2 < 1;
    }) || null;
  }

  function playerCollidesAt(x, y, blockingPool) {
    const centerY = y - playerCollision.centerOffsetY;
    const overlapsCircle = (objectX, objectY, objectRadius) => (
      Math.hypot(x - objectX, centerY - objectY)
      < playerCollision.radius + objectRadius
    );

    if (astrolabeRigs.some((rig) => overlapsCircle(rig.x, rig.y, rig.radius))) {
      return true;
    }

    if (interactiveObjects.some((object) => overlapsCircle(object.x, object.y, 10))) {
      return true;
    }

    return Boolean(blockingPool);
  }

  function movePlayerAxis(axis, distance) {
    if (!distance) {
      return;
    }

    const steps = Math.ceil(Math.abs(distance) / playerCollision.stepSize);
    const step = distance / steps;
    for (let index = 0; index < steps; index += 1) {
      const nextX = axis === "x" ? playerIndicator.x + step : playerIndicator.x;
      const nextY = axis === "y" ? playerIndicator.y + step : playerIndicator.y;
      const outsideBounds = nextX < playerCollision.minX
        || nextX > playerCollision.maxX
        || nextY < playerCollision.minY
        || nextY > playerCollision.maxY;
      const blockingPool = findTidepoolObstacleAt(nextX, nextY);
      if (outsideBounds || playerCollidesAt(nextX, nextY, blockingPool)) {
        if (blockingPool
          && gameState.elapsedTime - gameState.lastObstacleNotice >= 1.2) {
          gameState.lastObstacleNotice = gameState.elapsedTime;
          status.textContent = "Blocked by a deep tidepool · follow the amber rim to find a clear route.";
        }
        if (axis === "x") {
          playerIndicator.velocityX = 0;
        } else {
          playerIndicator.velocityY = 0;
        }
        break;
      }

      playerIndicator.x = nextX;
      playerIndicator.y = nextY;
    }
  }

  function interactWithNearbyStation() {
    if (isGameFinished()) {
      return;
    }
    if (gameState.nearbyStationIndex < 0) {
      status.textContent = "Move close to an astrolabe rig to interact.";
      return;
    }

    gameState.selectedRigIndex = gameState.nearbyStationIndex;
    gameState.selectedRingIndex = 0;
    status.textContent = `Attuned to ${astrolabeRigs[gameState.selectedRigIndex].label} · select a ring and align it with the guide star.`;
    playSoundEffect("interact");
  }

  function activateLevel(level) {
    const data = level === 2 ? levelTwoData : levelOneData;
    gameState.currentLevel = level;
    astrolabeRigs = data.astrolabeRigs;
    initialRigStates = data.initialRigStates;
    targetStar = data.targetStar;
    bearingSystem.targetStar = targetStar;
    astralUnits = data.astralUnits;
    tidepools = data.tidepools;
    moonTideEddies = data.moonTideEddies;
    interactiveObjects = data.interactiveObjects;
    levelConfig.moonTideEddiesEnabled = data.moonTideEddiesEnabled;
    stars = [...backgroundStars, targetStar];
    poolObstacles = tidepools
      .filter((pool) => !pool.base)
      .map((pool, index) => ({
        pool,
        active: true,
        clearsAt: pool.clearsAt === undefined ? 0.62 + index * 0.1 : pool.clearsAt
      }));

    const isLevelTwo = level === 2;
    levelLabel.textContent = isLevelTwo
      ? "LEVEL 2 · EDDY REACH"
      : "LEVEL 1 · SHELTERED COVE";
    levelObjective.textContent = isLevelTwo
      ? "Navigate four astrolabe stations around shifting tidepools, align all twelve altitude rings, and triangulate the Tidal Lantern. Eddies bend your steering while you move nearby; their currents shift over time. Careful Pace reduces the pull, while a dash resists it. Several deep pools remain blocked. Press Q or use Careful Pace to trade movement speed for lower Travel drain."
      : "Visit both astrolabe nodes, align their altitude rings, and triangulate the Cove Guide before dawn. Move with WASD or the pad; use E to attune, 1–3 to select a ring, and the arrow keys to align. Moon-tide eddies are dormant in this tutorial.";
    objectiveHeading.textContent = `LEVEL ${level} OBJECTIVES`;
    levelIntro.setAttribute("aria-label", `Level ${level} objective`);
    objectiveHudSection.setAttribute("aria-label", `Level ${level} objectives`);
    bearingObjectiveName.textContent = `Triangulate the ${targetStar.name}`;
    canvas.setAttribute(
      "aria-label",
      isLevelTwo
        ? "Level 2: an expanded moonlit tidepool cove with four astrolabe stations, twelve altitude rings, active moon-tide eddies, and blocked deep pools. Navigate the shoreline, align all rings, and triangulate the Tidal Lantern before dawn. Eddies bend steering while moving nearby; Careful Pace reduces their pull and dashes resist it. Travel powers movement and dashes; Tuning powers ring rotation. Press Q or use Careful Pace to move slower and spend less Travel. Move with W A S D or the on-screen pad, dash with Shift, and interact near stations with E. Use keys 1 to 3 and the left and right arrows to rotate rings; use up and down arrows to select a station."
        : "Level 1: a sheltered cove with two astrolabe nodes and a marked Cove Guide target star. Visit both nodes, align their altitude rings, and triangulate the star within three minutes before dawn. Moon-tide eddies are dormant for this tutorial. The moon tide recedes during the countdown, shrinking small tidepools and exposing more shoreline for navigation. Deep pools with amber rims block movement; shallow pools with mint rims are accessible. The Travel battery drains during movement and dashes; the Tuning battery drains when rotating rings. Both recharge while idle. Focus the scene, then use W A S D to move, or use the on-screen pad. Press Shift or the Dash button to dash, consuming 12 Travel battery. Move near an astrolabe rig and press E or Interact to attune. Use keys 1 to 3 and the left and right arrows to rotate its rings; use up and down arrows to select a rig."
    );
    nextLevelButton.hidden = true;
    levelOneButton.hidden = !isLevelTwo;
    paceButton.hidden = !isLevelTwo;
    updatePaceButton();
  }

  function updatePaceButton() {
    paceButton.textContent = `Careful pace: ${gameState.carefulPace ? "On" : "Off"}`;
    paceButton.setAttribute("aria-pressed", String(gameState.carefulPace));
    paceButton.classList.toggle("is-active", gameState.carefulPace);
  }

  function toggleCarefulPace() {
    if (gameState.currentLevel !== 2 || isGameFinished()) {
      return;
    }

    gameState.carefulPace = !gameState.carefulPace;
    updatePaceButton();
    updateBatteryHud();
    status.textContent = gameState.carefulPace
      ? "Careful pace active · slower movement saves Travel battery."
      : "Quick pace active · faster movement uses more Travel battery.";
    canvas.focus();
  }

  function resetGameRun() {
    initialRigStates.forEach((initialRig, rigIndex) => {
      const rig = astrolabeRigs[rigIndex];
      rig.x = initialRig.x;
      rig.y = initialRig.y;
      rig.rings.forEach((ring, ringIndex) => {
        ring.rotation = initialRig.ringRotations[ringIndex];
        ring.visualRotation = ring.rotation;
      });
    });
    playerIndicator.x = 402;
    playerIndicator.y = 544;
    playerIndicator.velocityX = 0;
    playerIndicator.velocityY = 0;
    playerIndicator.facingAngle = -Math.PI / 2;
    gameState.elapsedTime = 0;
    gameState.frameCount = 0;
    gameState.lastFrameTime = 0;
    gameState.dashRemaining = 0;
    gameState.dashCooldownUntil = 0;
    gameState.dashDirectionX = 0;
    gameState.dashDirectionY = 0;
    gameState.carefulPace = false;
    moonTideState.recession = 0;
    moonTideState.eddyPhase = 0;
    moonTideState.eddyActivity = levelConfig.moonTideEddiesEnabled ? 1 : 0;
    gameState.activeEddyIndex = -1;
    eddyFeedback.textContent = levelConfig.moonTideEddiesEnabled
      ? "Eddies shift with the tide and tug while you steer nearby."
      : "Moon-tide currents are dormant in Level 1.";
    eddyFeedback.classList.remove("is-active");
    gameState.lastObstacleNotice = Number.NEGATIVE_INFINITY;
    poolObstacles.forEach((obstacle) => {
      obstacle.active = true;
    });
    gameState.hoveredTidepool = -1;
    gameState.interactionRipples = [];
    gameState.draggingRig = null;
    gameState.selectedRigIndex = 0;
    gameState.selectedRingIndex = 0;
    gameState.nearbyStationIndex = -1;
    gameState.dawnRemaining = gameConfig.dawnDurationSeconds;
    gameState.objectiveComplete = false;
    gameState.timeExpired = false;
    gameState.levelObjectives.alignedRingCount = 0;
    gameState.levelObjectives.ringsAligned = false;
    gameState.levelObjectives.starTriangulated = false;
    gameState.levelObjectives.complete = false;
    gameState.campaignComplete = false;
    gameState.batteries.travel = batteryConfig.capacity;
    gameState.batteries.astrolabe = batteryConfig.capacity;
    gameState.batteryLastUsed.travel = 0;
    gameState.batteryLastUsed.astrolabe = 0;
    gameState.batteryWarnings.astrolabe = false;
    playerKeysClear();
    updatePaceButton();
    restartButton.hidden = true;
    restartButton.textContent = gameState.currentLevel === 2
      ? "Restart Level 2"
      : "Restart";
    nextLevelButton.hidden = true;
    levelOneButton.hidden = gameState.currentLevel === 1;
    canvas.style.cursor = "default";
    updateBearingSystem();
    updateDawnHud();
    updateBatteryHud();
    status.textContent = gameState.currentLevel === 2
      ? "Four stations · twelve rings · active eddies. Find a clear shoreline route and conserve battery."
      : "WASD/pad moves · Shift or Dash spends 12 Travel · ring turns use Tuning · rest to recharge.";
    canvas.focus();
  }

  function restartGame() {
    gameState.levelObjectives.level2Unlocked = gameState.currentLevel === 2;
    resetGameRun();
  }

  function showCampaignVictory() {
    gameScreenKicker.textContent = "VOYAGE COMPLETE";
    gameScreenTitle.textContent = "The Tidal Lantern Awakes";
    gameScreenDescription.textContent = "You aligned every astrolabe and found both guide stars. The cove is charted, the tide is at peace, and your voyage is complete.";
    gameScreenInstructions.hidden = true;
    gameScreenVictoryNote.hidden = false;
    gameScreenFooter.hidden = true;
    gameScreenActionButton.textContent = "Play Again";
    gameScreen.hidden = false;
    gameContent.inert = true;
    gameContent.setAttribute("aria-hidden", "true");
    gameScreenActionButton.focus();
  }

  function startGame() {
    if (gameState.campaignComplete) {
      activateLevel(1);
      gameState.levelObjectives.level2Unlocked = false;
      resetGameRun();
    }

    gameState.isStarted = true;
    gameScreen.hidden = true;
    gameContent.inert = false;
    gameContent.removeAttribute("aria-hidden");
    canvas.focus();
    if (audioConfig.enabled) {
      playSoundEffect("interact");
    }
  }

  function transitionToLevel2() {
    if (!gameState.levelObjectives.level2Unlocked || gameState.currentLevel !== 1) {
      return;
    }

    activateLevel(2);
    gameState.levelObjectives.level2Unlocked = true;
    resetGameRun();
  }

  function transitionToLevel1() {
    if (gameState.currentLevel !== 2) {
      return;
    }

    activateLevel(1);
    gameState.levelObjectives.level2Unlocked = false;
    resetGameRun();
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
      if (star.isTarget) {
        return;
      }

      const shimmer = star.brightness
        + Math.sin(gameState.elapsedTime * 1.4 + star.phase) * star.twinkle;
      context.globalAlpha = Math.max(0.16, Math.min(1, shimmer));
      context.fillStyle = star.color;
      context.shadowColor = star.color;
      context.shadowBlur = star.radius > 1.7 ? 3 : 0;
      context.beginPath();
      context.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      context.fill();

      if (star.radius > 1.7) {
        context.beginPath();
        context.moveTo(star.x - star.radius * 1.8, star.y);
        context.lineTo(star.x + star.radius * 1.8, star.y);
        context.moveTo(star.x, star.y - star.radius * 1.8);
        context.lineTo(star.x, star.y + star.radius * 1.8);
        context.strokeStyle = star.color;
        context.lineWidth = 0.6;
        context.stroke();
      }
      context.shadowBlur = 0;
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

    for (let ripple = 0; ripple < 5; ripple += 1) {
      const progress = (gameState.elapsedTime * 0.2 + ripple * 0.23) % 1;
      const x = 92 + ripple * 152 + Math.sin(gameState.elapsedTime * 0.28 + ripple) * 7;
      const y = 337 + (ripple % 2) * 15;
      context.beginPath();
      context.ellipse(
        x,
        y,
        3 + progress * 17,
        1.2 + progress * 3.2,
        -0.04,
        0,
        Math.PI * 2
      );
      context.strokeStyle = `rgba(208, 235, 227, ${(1 - progress) * 0.2})`;
      context.lineWidth = 0.9;
      context.stroke();
    }
  }

  function drawMoonTideEddies() {
    if (!levelConfig.moonTideEddiesEnabled || moonTideState.eddyActivity <= 0) {
      return;
    }

    moonTideEddies.forEach((eddy) => {
      const { x, y, radius, phase } = getMoonTideEddyPosition(eddy);
      const alpha = moonTideState.eddyActivity
        * (0.62 + (Math.sin(phase * 1.8) + 1) * 0.12);

      context.save();
      context.translate(x, y);
      context.rotate(phase * 0.28);
      context.globalAlpha = alpha;
      context.lineWidth = 2;
      context.lineCap = "round";
      context.shadowColor = "#b8ecde";
      context.shadowBlur = 7;
      for (let ring = 0; ring < 3; ring += 1) {
        const ringScale = 0.55 + ring * 0.27;
        const start = -0.5 + phase * 0.12 + ring * 0.24;
        context.beginPath();
        context.ellipse(
          0,
          0,
          radius * ringScale,
          radius * (0.28 + ring * 0.1),
          ring * 0.12,
          start,
          start + Math.PI * 1.65
        );
        context.strokeStyle = ring === 2 ? "#e7c995" : "#b8ecde";
        context.stroke();
      }
      context.beginPath();
      for (let step = 0; step <= 28; step += 1) {
        const progress = step / 28;
        const spiralRadius = radius * (0.06 + progress * 0.62);
        const angle = phase + step * 0.3;
        const spiralX = Math.cos(angle) * spiralRadius;
        const spiralY = Math.sin(angle) * spiralRadius * 0.68;
        if (step === 0) {
          context.moveTo(spiralX, spiralY);
        } else {
          context.lineTo(spiralX, spiralY);
        }
      }
      context.strokeStyle = "#f4e7ce";
      context.lineWidth = 1.6;
      context.stroke();
      context.shadowBlur = 0;
      context.beginPath();
      context.arc(0, 0, 1.6, 0, Math.PI * 2);
      context.fillStyle = "#f4e7ce";
      context.fill();
      context.restore();
    });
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
    const poolScale = getTidepoolScale(pool);
    const radiusX = pool.radiusX * poolScale;
    const radiusY = pool.radiusY * poolScale;
    const obstacle = getPoolObstacle(pool);
    const blocked = obstacle && obstacle.active;
    context.save();
    context.translate(pool.x, pool.y);
    context.rotate(pool.rotation || 0);
    context.scale(radiusX, radiusY);
    traceTidepoolShape(pool.shape);

    const fill = context.createRadialGradient(-0.2, -0.38, 0.03, 0.05, 0.05, 1.45);
    fill.addColorStop(0, pool.base ? "#84b8ac" : "#79aba5");
    fill.addColorStop(0.52, pool.base ? "#43818a" : "#397985");
    fill.addColorStop(1, "#244e65");
    context.fillStyle = fill;
    context.fill();
    context.strokeStyle = pool.base
      ? "rgba(180, 218, 199, 0.55)"
      : blocked
        ? "rgba(244, 179, 132, 0.96)"
        : "rgba(184, 236, 222, 0.9)";
    context.shadowColor = blocked ? "#f4b384" : "#b8ecde";
    context.shadowBlur = blocked ? 7 : 3;
    context.lineWidth = pool.base ? 1.4 / radiusY : 1.6 / radiusY;
    context.stroke();
    context.shadowBlur = 0;
    context.restore();
  }

  function findTidepoolAt(x, y) {
    for (let index = tidepools.length - 1; index >= 0; index -= 1) {
      const pool = tidepools[index];
      const dx = x - pool.x;
      const dy = y - pool.y;
      const rotation = pool.rotation || 0;
      const poolScale = getTidepoolScale(pool);
      const localX = (dx * Math.cos(rotation) + dy * Math.sin(rotation))
        / (pool.radiusX * poolScale);
      const localY = (-dx * Math.sin(rotation) + dy * Math.cos(rotation))
        / (pool.radiusY * poolScale);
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

      const poolScale = getTidepoolScale(pool);
      context.save();
      context.translate(pool.x, pool.y);
      context.rotate(pool.rotation || 0);
      context.scale(pool.radiusX * poolScale, pool.radiusY * poolScale);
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
        const obstacle = getPoolObstacle(pool);
        context.strokeStyle = obstacle && obstacle.active
          ? "rgba(244, 179, 132, 0.96)"
          : "rgba(184, 236, 222, 0.96)";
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

  function normalizeAngle(angle) {
    return Math.atan2(Math.sin(angle), Math.cos(angle));
  }

  function updateRigAlignment(rig) {
    rig.rotation = rig.rings[0].rotation;
    rig.targetAngle = Math.atan2(
      bearingSystem.targetStar.y - rig.y,
      bearingSystem.targetStar.x - rig.x
    );
    rig.rings.forEach((ring) => {
      ring.targetRotation = rig.targetAngle + ring.rotationOffset;
      const difference = Math.abs(normalizeAngle(ring.rotation - ring.targetRotation));
      ring.alignment = 1 - difference / Math.PI;
    });
    rig.alignment = rig.rings.reduce((total, ring) => total + ring.alignment, 0) / rig.rings.length;
  }

  function updateRingAnimations(deltaTime) {
    const easing = 1 - Math.exp(-deltaTime * 16);
    astrolabeRigs.forEach((rig) => {
      rig.rings.forEach((ring) => {
        if (typeof ring.visualRotation !== "number") {
          ring.visualRotation = ring.rotation;
        }
        const difference = normalizeAngle(ring.rotation - ring.visualRotation);
        ring.visualRotation = normalizeAngle(ring.visualRotation + difference * easing);
      });
    });
  }

  function crossProduct(ax, ay, bx, by) {
    return ax * by - ay * bx;
  }

  function calculatePairBearingIntersection(firstRig, secondRig) {
    const firstDirection = { x: Math.cos(firstRig.rotation), y: Math.sin(firstRig.rotation) };
    const secondDirection = { x: Math.cos(secondRig.rotation), y: Math.sin(secondRig.rotation) };
    const determinant = crossProduct(
      firstDirection.x,
      firstDirection.y,
      secondDirection.x,
      secondDirection.y
    );
    if (Math.abs(determinant) < 0.0001) {
      return null;
    }

    const baselineX = secondRig.x - firstRig.x;
    const baselineY = secondRig.y - firstRig.y;
    const firstDistance = crossProduct(baselineX, baselineY, secondDirection.x, secondDirection.y)
      / determinant;
    const secondDistance = crossProduct(baselineX, baselineY, firstDirection.x, firstDirection.y)
      / determinant;
    if (firstDistance <= 0 || secondDistance <= 0) {
      return null;
    }

    const x = firstRig.x + firstDirection.x * firstDistance;
    const y = firstRig.y + firstDirection.y * firstDistance;
    return { x, y };
  }

  function calculateBearingIntersection(rigs) {
    const intersections = [];
    for (let firstIndex = 0; firstIndex < rigs.length; firstIndex += 1) {
      for (let secondIndex = firstIndex + 1; secondIndex < rigs.length; secondIndex += 1) {
        const intersection = calculatePairBearingIntersection(
          rigs[firstIndex],
          rigs[secondIndex]
        );
        if (intersection) {
          intersections.push(intersection);
        }
      }
    }
    if (!intersections.length) {
      return null;
    }

    const x = intersections.reduce((total, point) => total + point.x, 0) / intersections.length;
    const y = intersections.reduce((total, point) => total + point.y, 0) / intersections.length;
    const allBearingsForward = rigs.every((rig) => {
      const directionX = Math.cos(rig.rotation);
      const directionY = Math.sin(rig.rotation);
      return (x - rig.x) * directionX + (y - rig.y) * directionY > 0;
    });
    if (!allBearingsForward) {
      return null;
    }

    const centerY = rigs.reduce((total, rig) => total + rig.y, 0) / rigs.length;
    const averageX = rigs.reduce((total, rig) => total + rig.x, 0) / rigs.length;
    const targetError = Math.max(
      Math.hypot(x - bearingSystem.targetStar.x, y - bearingSystem.targetStar.y),
      ...rigs.map((rig) => Math.abs(crossProduct(
        Math.cos(rig.rotation),
        Math.sin(rig.rotation),
        bearingSystem.targetStar.x - rig.x,
        bearingSystem.targetStar.y - rig.y
      )))
    );
    return {
      x,
      y,
      bearingDegrees: (Math.atan2(x - averageX, centerY - y) * 180 / Math.PI + 360) % 360,
      targetError
    };
  }

  function updateBearingSystem() {
    astrolabeRigs.forEach(updateRigAlignment);
    bearingSystem.intersection = calculateBearingIntersection(astrolabeRigs);
    bearingSystem.bearingDegrees = bearingSystem.intersection
      ? bearingSystem.intersection.bearingDegrees
      : null;
    bearingSystem.targetError = bearingSystem.intersection
      ? bearingSystem.intersection.targetError
      : null;
    const rings = [];
    astrolabeRigs.forEach((rig) => rings.push(...rig.rings));
    bearingSystem.alignmentProgress = rings.reduce(
      (total, ring) => total + Math.max(0, Math.min(1, (ring.alignment - 0.5) * 2)),
      0
    ) / rings.length;

    const baselineCenterX = astrolabeRigs.reduce((total, rig) => total + rig.x, 0)
      / astrolabeRigs.length;
    const baselineCenterY = astrolabeRigs.reduce((total, rig) => total + rig.y, 0)
      / astrolabeRigs.length;
    const targetDistance = Math.max(1, Math.hypot(
      bearingSystem.targetStar.x - baselineCenterX,
      bearingSystem.targetStar.y - baselineCenterY
    ));
    bearingSystem.positionProgress = bearingSystem.intersection
      ? Math.max(0, Math.min(1, 1 - bearingSystem.targetError / targetDistance))
      : 0;

    const alignedRingCount = rings.filter((ring) => ring.alignment >= 0.985).length;
    const ringsAligned = alignedRingCount === rings.length;
    const starTriangulated = Boolean(
      bearingSystem.intersection && bearingSystem.targetError <= 12
    );
    gameState.levelObjectives.alignedRingCount = alignedRingCount;
    gameState.levelObjectives.ringsAligned = ringsAligned;
    gameState.levelObjectives.starTriangulated = starTriangulated;
    gameState.levelObjectives.complete = ringsAligned && starTriangulated;
    bearingSystem.targetAcquired = gameState.levelObjectives.complete;
    bearingSystem.locked = bearingSystem.targetAcquired;
    bearingSystem.progress = bearingSystem.targetAcquired
      ? 100
      : Math.round(
        (bearingSystem.alignmentProgress * 0.7 + bearingSystem.positionProgress * 0.3) * 100
      );
    updateLevelObjectiveHud();
  }

  function updateLevelObjectiveHud() {
    const objectives = gameState.levelObjectives;
    const ringCount = astrolabeRigs.reduce((total, rig) => total + rig.rings.length, 0);
    const bearingDetail = objectives.starTriangulated
      ? `${targetStar.name} locked within 12 px`
      : bearingSystem.intersection
        ? `${Math.round(bearingSystem.targetError)} px from ${targetStar.name} · 12 px needed`
        : "Waiting for both forward bearings";
    updateObjectiveRow(
      objectiveHud.rings,
      objectives.ringsAligned,
      `${objectives.alignedRingCount} of ${ringCount} aligned`
    );
    updateObjectiveRow(
      objectiveHud.bearing,
      objectives.starTriangulated,
      bearingDetail
    );
    const ringProgress = ringCount
      ? Math.round(objectives.alignedRingCount / ringCount * 100)
      : 0;
    const bearingProgress = objectives.starTriangulated
      ? 100
      : Math.round(bearingSystem.positionProgress * 100);
    if (objectiveHud.rings.progress.value !== ringProgress) {
      objectiveHud.rings.progress.value = ringProgress;
    }
    if (objectiveHud.bearing.progress.value !== bearingProgress) {
      objectiveHud.bearing.progress.value = bearingProgress;
    }
  }

  function updateObjectiveRow(objective, complete, detail) {
    const check = complete ? "✓" : "○";
    const state = complete ? "Complete" : "In progress";
    objective.row.classList.toggle("is-complete", complete);
    if (objective.check.textContent !== check) {
      objective.check.textContent = check;
    }
    if (objective.status.textContent !== state) {
      objective.status.textContent = state;
    }
    if (objective.detail.textContent !== detail) {
      objective.detail.textContent = detail;
    }
  }

  function drawBearingSystem() {
    const intersection = bearingSystem.intersection;
    astrolabeRigs.forEach((rig, index) => {
      const endX = intersection
        ? intersection.x
        : rig.x + Math.cos(rig.rotation) * 260;
      const endY = intersection
        ? intersection.y
        : rig.y + Math.sin(rig.rotation) * 260;
      context.beginPath();
      context.moveTo(rig.x, rig.y);
      context.lineTo(endX, endY);
      context.setLineDash([5, 6]);
      context.strokeStyle = bearingSystem.locked
        ? "rgba(197, 242, 211, 0.75)"
        : index === 0
          ? "rgba(235, 213, 176, 0.36)"
          : "rgba(184, 218, 210, 0.36)";
      context.lineWidth = bearingSystem.locked ? 1.8 : 1.2;
      context.stroke();
    });
    context.setLineDash([]);

    const target = bearingSystem.targetStar;
    const targetColor = bearingSystem.locked ? "#d9ffe5" : target.color;
    const targetPulse = 0.82 + Math.sin(gameState.elapsedTime * 2.6) * 0.12;
    const targetGlow = context.createRadialGradient(target.x, target.y, 1, target.x, target.y, 20);
    targetGlow.addColorStop(0, `rgba(255, 242, 203, ${targetPulse * 0.75})`);
    targetGlow.addColorStop(1, "rgba(255, 242, 203, 0)");
    context.fillStyle = targetGlow;
    context.beginPath();
    context.arc(target.x, target.y, 20, 0, Math.PI * 2);
    context.fill();
    context.globalAlpha = targetPulse;
    context.fillStyle = targetColor;
    context.beginPath();
    context.moveTo(target.x, target.y - 5);
    context.lineTo(target.x + 2, target.y - 2);
    context.lineTo(target.x + 5, target.y);
    context.lineTo(target.x + 2, target.y + 2);
    context.lineTo(target.x, target.y + 5);
    context.lineTo(target.x - 2, target.y + 2);
    context.lineTo(target.x - 5, target.y);
    context.lineTo(target.x - 2, target.y - 2);
    context.closePath();
    context.fill();
    context.globalAlpha = 1;
    context.beginPath();
    context.arc(target.x, target.y, 9, 0, Math.PI * 2);
    context.strokeStyle = bearingSystem.locked
      ? "rgba(210, 255, 224, 0.9)"
      : "rgba(255, 238, 198, 0.72)";
    context.lineWidth = 1;
    context.stroke();
    context.save();
    context.translate(target.x, target.y);
    context.rotate(gameState.elapsedTime * 0.32);
    context.globalAlpha = 0.62 + Math.sin(gameState.elapsedTime * 2) * 0.16;
    context.setLineDash([2, 4]);
    context.beginPath();
    context.ellipse(0, 0, 14, 7, 0, 0, Math.PI * 2);
    context.strokeStyle = targetColor;
    context.lineWidth = 0.8;
    context.stroke();
    context.setLineDash([]);
    for (let orbit = 0; orbit < 2; orbit += 1) {
      const angle = gameState.elapsedTime * 0.9 + orbit * Math.PI;
      context.beginPath();
      context.arc(Math.cos(angle) * 14, Math.sin(angle) * 7, 1.2, 0, Math.PI * 2);
      context.fillStyle = targetColor;
      context.fill();
    }
    context.restore();
    context.font = "600 10px system-ui, sans-serif";
    context.textAlign = "left";
    context.textBaseline = "middle";
    context.fillStyle = "#f4e7ce";
    context.fillText(target.name.toUpperCase(), target.x + 13, target.y - 10);

    if (intersection
      && intersection.x >= 0
      && intersection.x <= gameConfig.width
      && intersection.y >= 0
      && intersection.y <= gameConfig.height) {
      context.beginPath();
      context.arc(intersection.x, intersection.y, bearingSystem.locked ? 8 : 5, 0, Math.PI * 2);
      context.strokeStyle = bearingSystem.locked ? "#d6ffe2" : "#c2e7dc";
      context.lineWidth = 1.5;
      context.stroke();
      context.beginPath();
      context.moveTo(intersection.x - 10, intersection.y);
      context.lineTo(intersection.x + 10, intersection.y);
      context.moveTo(intersection.x, intersection.y - 10);
      context.lineTo(intersection.x, intersection.y + 10);
      context.stroke();
    }

    const bearingText = bearingSystem.bearingDegrees === null
      ? "NO FORWARD FIX"
      : `BEARING ${String(Math.round(bearingSystem.bearingDegrees) % 360).padStart(3, "0")}° · OFFSET ${Math.round(bearingSystem.targetError)} PX`;
    context.fillStyle = "rgba(20, 31, 49, 0.82)";
    context.fillRect(278, 10, 244, 44);
    context.font = "600 10px system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "alphabetic";
    context.fillStyle = bearingSystem.targetAcquired ? "#d9ffe5" : "#e4d7bf";
    context.fillText(
      bearingSystem.targetAcquired
        ? `${target.name.toUpperCase()} ACQUIRED`
        : `TRIANGULATION ${bearingSystem.progress}%`,
      gameConfig.width / 2,
      25
    );
    context.font = "500 9px system-ui, sans-serif";
    context.fillStyle = bearingSystem.targetAcquired ? "#c8f1d8" : "#c5c6c6";
    context.fillText(bearingText, gameConfig.width / 2, 38);
    context.fillStyle = "rgba(217, 226, 218, 0.2)";
    context.fillRect(310, 45, 180, 3);
    context.fillStyle = bearingSystem.targetAcquired ? "#baf3ce" : "#e7c995";
    context.fillRect(310, 45, 180 * bearingSystem.progress / 100, 3);
  }

  function drawAstrolabeRigs() {
    astrolabeRigs.forEach((rig, rigIndex) => {
      context.save();
      context.translate(rig.x, rig.y);

      rig.rings.forEach((ring, index) => {
        const selected = rigIndex === gameState.selectedRigIndex
          && index === gameState.selectedRingIndex;
        const aligned = ring.alignment >= 0.985;
        const visualRotation = typeof ring.visualRotation === "number"
          ? ring.visualRotation
          : ring.rotation;
        const alignmentPulse = aligned
          ? 0.78 + Math.sin(gameState.elapsedTime * 4) * 0.18
          : 1;
        context.save();
        context.rotate(visualRotation);
        context.beginPath();
        context.ellipse(0, 0, ring.radius, ring.radius * ring.flattening, 0, 0, Math.PI * 2);
        context.shadowColor = aligned ? "#baf3ce" : selected ? "#f1d6a5" : "transparent";
        context.shadowBlur = aligned ? 6 + alignmentPulse * 3 : selected ? 4 : 0;
        context.strokeStyle = aligned
          ? `rgba(174, 241, 199, ${alignmentPulse})`
          : index === 0
            ? "rgba(228, 198, 148, 0.9)"
            : "rgba(196, 205, 194, 0.72)";
        context.lineWidth = selected ? 2.2 : index === 0 ? 1.8 : 1.2;
        context.stroke();
        context.restore();

        context.beginPath();
        context.arc(0, 0, ring.radius + 3, -Math.PI / 2, -Math.PI / 2 + ring.alignment * Math.PI * 2);
        context.strokeStyle = aligned ? "#baf3ce" : "rgba(208, 221, 202, 0.55)";
        context.lineWidth = selected ? 1.8 : 1;
        context.stroke();

        const markerX = Math.sin(visualRotation) * ring.radius * ring.flattening;
        const markerY = -Math.cos(visualRotation) * ring.radius * ring.flattening;
        context.beginPath();
        context.arc(markerX, markerY, selected ? 2.8 : 2.2, 0, Math.PI * 2);
        context.fillStyle = aligned ? "#c8f7d8" : "#f1d6a5";
        context.fill();

        const targetX = Math.sin(ring.targetRotation) * ring.radius * ring.flattening;
        const targetY = -Math.cos(ring.targetRotation) * ring.radius * ring.flattening;
        context.save();
        context.translate(targetX, targetY);
        context.rotate(Math.PI / 4);
        context.fillStyle = "rgba(255, 242, 207, 0.9)";
        context.fillRect(-1.6, -1.6, 3.2, 3.2);
        context.restore();
      });

      context.save();
      context.rotate(rig.rotation);
      context.strokeStyle = "rgba(240, 218, 176, 0.7)";
      context.lineWidth = 1;
      for (let tick = 0; tick < 16; tick += 1) {
        const angle = (tick / 16) * Math.PI * 2;
        const outerX = Math.cos(angle) * rig.radius;
        const outerY = Math.sin(angle) * rig.radius * 0.5;
        const innerX = Math.cos(angle) * (rig.radius - (tick % 4 === 0 ? 5 : 2.5));
        const innerY = Math.sin(angle) * (rig.radius * 0.5 - (tick % 4 === 0 ? 3.5 : 1.5));
        context.beginPath();
        context.moveTo(innerX, innerY);
        context.lineTo(outerX, outerY);
        context.stroke();
      }
      context.restore();

      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(
        Math.cos(rig.targetAngle) * (rig.radius + 3),
        Math.sin(rig.targetAngle) * (rig.radius + 3)
      );
      context.setLineDash([2, 3]);
      context.strokeStyle = "rgba(255, 227, 178, 0.72)";
      context.lineWidth = 1;
      context.stroke();
      context.setLineDash([]);

      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(Math.cos(rig.rotation) * (rig.radius - 6), Math.sin(rig.rotation) * (rig.radius - 6));
      context.strokeStyle = rig.alignment > 0.92 ? "#c8f1d8" : "#f1d6a5";
      context.lineWidth = 2;
      context.stroke();

      const starX = Math.cos(rig.targetAngle) * (rig.radius + 8);
      const starY = Math.sin(rig.targetAngle) * (rig.radius + 8);
      context.save();
      context.translate(starX, starY);
      context.rotate(Math.PI / 4);
      context.shadowColor = rig.alignment > 0.92 ? "#b9f4d0" : "#f4d6a6";
      context.shadowBlur = rig.alignment > 0.92 ? 12 : 5;
      context.fillStyle = rig.alignment > 0.92 ? "#d9ffe5" : "#f4d6a6";
      context.fillRect(-3, -3, 6, 6);
      context.restore();
      context.shadowBlur = 0;

      context.beginPath();
      context.arc(0, 0, 5, 0, Math.PI * 2);
      context.fillStyle = "#344252";
      context.fill();
      context.strokeStyle = "#e2c99e";
      context.lineWidth = 1.4;
      context.stroke();

      const label = `${rig.label} · ${Math.round(rig.alignment * 100)}%`;
      context.font = "600 10px system-ui, sans-serif";
      context.textAlign = "center";
      context.textBaseline = "bottom";
      const labelWidth = context.measureText(label).width + 8;
      context.fillStyle = "rgba(25, 35, 54, 0.82)";
      context.fillRect(-labelWidth / 2, -rig.radius - 19, labelWidth, 14);
      context.fillStyle = "#f4dfbb";
      context.fillText(label, 0, -rig.radius - 7);
      context.restore();
    });
  }

  function findAstrolabeAt(x, y) {
    for (let index = astrolabeRigs.length - 1; index >= 0; index -= 1) {
      const rig = astrolabeRigs[index];
      const distance = Math.hypot(x - rig.x, y - rig.y);
      if (distance <= rig.radius + 9) {
        return { rig, distance };
      }
    }
    return null;
  }

  function findAstrolabeRingAt(rig, x, y) {
    const dx = x - rig.x;
    const dy = y - rig.y;
    let bestMatch = null;

    rig.rings.forEach((ring, index) => {
      const visualRotation = typeof ring.visualRotation === "number"
        ? ring.visualRotation
        : ring.rotation;
      const cosine = Math.cos(visualRotation);
      const sine = Math.sin(visualRotation);
      const localX = dx * cosine + dy * sine;
      const localY = -dx * sine + dy * cosine;
      const normalizedRadius = Math.sqrt(
        (localX / ring.radius) ** 2
        + (localY / (ring.radius * ring.flattening)) ** 2
      );
      const distance = Math.abs(normalizedRadius - 1) * ring.radius * ring.flattening;
      if (!bestMatch || distance < bestMatch.distance) {
        bestMatch = { index, distance };
      }
    });

    return bestMatch && bestMatch.distance <= 8 ? bestMatch : null;
  }

  function updateRingFeedback(rig, ring, ringIndex) {
    const bearing = bearingSystem.bearingDegrees === null
      ? "no forward fix"
      : `${String(Math.round(bearingSystem.bearingDegrees) % 360).padStart(3, "0")}° bearing`;
    const ringFeedback = ring.alignment >= 0.985
      ? `${rig.label} ring ${ringIndex + 1} aligned`
      : `${rig.label} ring ${ringIndex + 1}: ${Math.round(ring.alignment * 100)}% aligned`;
    status.textContent = bearingSystem.targetAcquired
      ? `${targetStar.name} acquired · ${bearing}.`
      : `${ringFeedback} · triangulation ${bearingSystem.progress}% · ${bearing}.`;
  }

  function rotateAltitudeRing(rigIndex, ringIndex, amount) {
    const rig = astrolabeRigs[rigIndex];
    const ring = rig.rings[ringIndex];
    const wasAligned = ring.alignment >= 0.985;
    const tuningDrain = Math.abs(amount) * getBatteryProfile().astrolabeDrainPerRadian;
    if (!consumeAstrolabeBattery(tuningDrain)) {
      return;
    }
    ring.rotation = normalizeAngle(ring.rotation + amount);
    if (ringIndex === 0) {
      rig.rotation = ring.rotation;
    }
    updateBearingSystem();
    updateRingFeedback(rig, ring, ringIndex);
    if (!gameState.levelObjectives.complete) {
      playSoundEffect(!wasAligned && ring.alignment >= 0.985 ? "alignment" : "ring-turn");
    }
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
    if (gameState.dashRemaining > 0) {
      const directionX = gameState.dashDirectionX;
      const directionY = gameState.dashDirectionY;
      const centerY = playerIndicator.y - playerCollision.centerOffsetY;
      const alpha = Math.min(0.75, gameState.dashRemaining / batteryConfig.dashDuration);
      context.save();
      context.globalAlpha = alpha;
      context.strokeStyle = "#baf3ce";
      context.lineCap = "round";
      context.shadowColor = "#baf3ce";
      context.shadowBlur = 12;
      [-5, 0, 5].forEach((offset) => {
        const perpendicularX = -directionY * offset;
        const perpendicularY = directionX * offset;
        context.lineWidth = offset === 0 ? 4 : 2;
        context.beginPath();
        context.moveTo(
          playerIndicator.x - directionX * 48 + perpendicularX,
          centerY - directionY * 48 + perpendicularY
        );
        context.lineTo(
          playerIndicator.x - directionX * 14 + perpendicularX,
          centerY - directionY * 14 + perpendicularY
        );
        context.stroke();
      });
      for (let spark = 0; spark < 4; spark += 1) {
        const distance = 18 + spark * 9;
        const sway = Math.sin(gameState.elapsedTime * 28 + spark * 1.7) * 3;
        const sparkX = playerIndicator.x
          - directionX * distance
          - directionY * sway;
        const sparkY = centerY
          - directionY * distance
          + directionX * sway;
        context.globalAlpha = alpha * (0.72 - spark * 0.12);
        context.fillStyle = "#e3ffea";
        context.beginPath();
        context.arc(sparkX, sparkY, 1.2 - spark * 0.12, 0, Math.PI * 2);
        context.fill();
      }
      context.restore();
    }

    context.globalAlpha = pulse;
    context.strokeStyle = gameState.dashRemaining > 0 ? "#baf3ce" : "#d9f1e4";
    context.lineWidth = gameState.dashRemaining > 0 ? 2.5 : 1.5;
    context.beginPath();
    context.arc(playerIndicator.x, playerIndicator.y - 13, 12, 0, Math.PI * 2);
    context.stroke();

    context.save();
    context.translate(playerIndicator.x, playerIndicator.y - 13);
    context.rotate(playerIndicator.facingAngle + Math.PI / 2);
    context.fillStyle = "#f2dfc6";
    context.beginPath();
    context.moveTo(0, -8);
    context.lineTo(-5, 3);
    context.lineTo(5, 3);
    context.closePath();
    context.fill();
    context.restore();
    context.globalAlpha = 1;

    context.fillStyle = "#f2dfc6";
    context.font = "600 9px system-ui, sans-serif";
    context.textAlign = "center";
    context.textBaseline = "bottom";
    context.fillText("YOU", playerIndicator.x, playerIndicator.y - 30);

    if (gameState.nearbyStationIndex >= 0) {
      const station = astrolabeRigs[gameState.nearbyStationIndex];
      context.fillStyle = "rgba(20, 31, 49, 0.82)";
      context.fillRect(station.x - 44, station.y - 55, 88, 16);
      context.fillStyle = "#f4e7ce";
      context.font = "600 9px system-ui, sans-serif";
      context.textBaseline = "middle";
      context.fillText("E · INTERACT", station.x, station.y - 47);
    }
  }

  function drawMoonTideIndicator() {
    const recessionPercent = Math.round(moonTideState.recession * 100);
    context.fillStyle = "rgba(20, 31, 49, 0.82)";
    context.fillRect(12, 10, 142, 44);
    context.textAlign = "center";
    context.textBaseline = "alphabetic";
    context.font = "600 8px system-ui, sans-serif";
    context.fillStyle = "#c5dcd2";
    context.fillText("MOON TIDE · RECEDING", 83, 23);
    context.font = "600 11px system-ui, sans-serif";
    context.fillStyle = "#f4e7ce";
    context.fillText(`${recessionPercent}% SHORE EXPOSED`, 83, 40);
    context.fillStyle = "rgba(217, 226, 218, 0.2)";
    context.fillRect(22, 46, 122, 3);
    context.fillStyle = "#b8ecde";
    context.fillRect(22, 46, 122 * moonTideState.recession, 3);
  }

  function drawGameOutcomeOverlay() {
    if (!isGameFinished()) {
      return;
    }

    context.fillStyle = "rgba(11, 18, 30, 0.72)";
    context.fillRect(0, 0, gameConfig.width, gameConfig.height);
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillStyle = gameState.objectiveComplete ? "#d9ffe5" : "#ffd0b6";
    context.font = "600 24px system-ui, sans-serif";
    context.fillText(
      gameState.objectiveComplete
        ? gameState.campaignComplete
          ? "VOYAGE COMPLETE"
          : `LEVEL ${gameState.currentLevel} COMPLETE`
        : "DAWN HAS ARRIVED",
      gameConfig.width / 2,
      276
    );
    context.fillStyle = "#e4d7bf";
    context.font = "500 13px system-ui, sans-serif";
    context.fillText(
      gameState.objectiveComplete
        ? gameState.campaignComplete
          ? "Both guide stars secured · the cove is charted."
          : gameState.currentLevel === 1
            ? "Both objectives complete · Level 2 unlocked."
            : "All four stations aligned · the Tidal Lantern is secured."
        : "The star bearing was not secured in time.",
      gameConfig.width / 2,
      306
    );
  }

  function drawEnvironment() {
    drawSky();
    drawDistantCoast();
    drawOcean();
  }

  function render() {
    context.clearRect(0, 0, gameConfig.width, gameConfig.height);
    context.drawImage(sceneCanvas, 0, 0);
    drawStars();
    drawWaterMotion();
    drawAstralUnits();
    context.drawImage(foregroundCanvas, 0, 0);
    drawTidepoolSurfaces();
    drawMoonTideEddies();
    drawBearingSystem();
    drawAstrolabeRigs();
    drawInteractiveObjects();
    drawPlayerIndicators();
    drawMoonTideIndicator();
    drawGameOutcomeOverlay();
  }

  function getCanvasPosition(event) {
    const bounds = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - bounds.left) * gameConfig.width / bounds.width,
      y: (event.clientY - bounds.top) * gameConfig.height / bounds.height
    };
  }

  canvas.addEventListener("pointermove", (event) => {
    if (isGameFinished()) {
      return;
    }
    const position = getCanvasPosition(event);
    if (gameState.draggingRig) {
      const drag = gameState.draggingRig;
      if (drag.mode === "move") {
        const nextX = Math.max(48, Math.min(gameConfig.width - 48, position.x + drag.offsetX));
        const nextY = Math.max(315, Math.min(gameConfig.height - 48, position.y + drag.offsetY));
        const overlapsPlayer = Math.hypot(
          nextX - playerIndicator.x,
          nextY - (playerIndicator.y - playerCollision.centerOffsetY)
        ) < drag.rig.radius + playerCollision.radius;
        drag.blocked = overlapsPlayer;
        if (!overlapsPlayer) {
          drag.rig.x = nextX;
          drag.rig.y = nextY;
        }
        updateBearingSystem();
        status.textContent = `Moving ${drag.rig.label}.`;
      } else {
        const pointerAngle = Math.atan2(position.y - drag.rig.y, position.x - drag.rig.x);
        const ring = drag.rig.rings[drag.ringIndex];
        const nextRotation = normalizeAngle(
          drag.startRotation + normalizeAngle(pointerAngle - drag.startPointerAngle)
        );
        const rotationDelta = normalizeAngle(nextRotation - ring.rotation);
        const tuningDrain = Math.abs(rotationDelta)
          * getBatteryProfile().astrolabeDrainPerRadian;
        if (!consumeAstrolabeBattery(tuningDrain)) {
          return;
        }
        const wasAligned = ring.alignment >= 0.985;
        ring.rotation = nextRotation;
        if (drag.ringIndex === 0) {
          drag.rig.rotation = ring.rotation;
        }
        updateBearingSystem();
        updateRingFeedback(drag.rig, ring, drag.ringIndex);
        if (Math.abs(rotationDelta) > 0.002 && !gameState.levelObjectives.complete) {
          playSoundEffect(!wasAligned && ring.alignment >= 0.985
            ? "alignment"
            : "ring-turn");
        }
      }
      return;
    }

    const astrolabe = findAstrolabeAt(position.x, position.y);
    if (astrolabe) {
      gameState.selectedRigIndex = astrolabeRigs.indexOf(astrolabe.rig);
      gameState.hoveredTidepool = -1;
      canvas.style.cursor = "grab";
      return;
    }

    const pool = findTidepoolAt(position.x, position.y);
    gameState.hoveredTidepool = pool ? pool.index : -1;
    canvas.style.cursor = pool ? "pointer" : "default";
  });

  canvas.addEventListener("pointerleave", () => {
    if (gameState.draggingRig) {
      return;
    }
    gameState.hoveredTidepool = -1;
    canvas.style.cursor = "default";
  });

  canvas.addEventListener("pointerdown", (event) => {
    if (isGameFinished()) {
      return;
    }
    const position = getCanvasPosition(event);
    canvas.focus();
    const astrolabe = findAstrolabeAt(position.x, position.y);
    if (astrolabe) {
      const rigIndex = astrolabeRigs.indexOf(astrolabe.rig);
      gameState.selectedRigIndex = rigIndex;
      const ringHit = findAstrolabeRingAt(astrolabe.rig, position.x, position.y);
      const mode = astrolabe.distance <= 11 ? "move" : "ring";
      const ringIndex = ringHit ? ringHit.index : 0;
      gameState.selectedRingIndex = ringIndex;
      gameState.draggingRig = {
        rig: astrolabe.rig,
        mode,
        ringIndex,
        startPointerAngle: Math.atan2(position.y - astrolabe.rig.y, position.x - astrolabe.rig.x),
        startRotation: astrolabe.rig.rings[ringIndex].rotation,
        offsetX: astrolabe.rig.x - position.x,
        offsetY: astrolabe.rig.y - position.y
      };
      canvas.style.cursor = mode === "move" ? "move" : "grabbing";
      canvas.focus();
      canvas.setPointerCapture(event.pointerId);
      playSoundEffect("interact");
      status.textContent = mode === "move"
        ? "Moving astrolabe rig."
        : `Adjusting ${astrolabe.rig.label} ring ${ringIndex + 1}.`;
      return;
    }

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
    playSoundEffect("water");
  });

  function finishRigDrag(event) {
    if (!gameState.draggingRig) {
      return;
    }

    const drag = gameState.draggingRig;
    const rig = drag.rig;
    const ring = rig.rings[drag.ringIndex];
    gameState.draggingRig = null;
    updateBearingSystem();
    canvas.style.cursor = "default";
    if (drag.mode === "ring") {
      updateRingFeedback(rig, ring, drag.ringIndex);
    } else if (drag.blocked) {
      status.textContent = "The astrolabe must remain clear of the player.";
    } else {
      status.textContent = bearingSystem.locked
        ? `${targetStar.name} acquired · ${String(Math.round(bearingSystem.bearingDegrees) % 360).padStart(3, "0")}° bearing.`
        : `Rig moved · triangulation ${bearingSystem.progress}%. Align its altitude rings with the guide star.`;
    }
    if (canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }
  }

  canvas.addEventListener("pointerup", finishRigDrag);
  canvas.addEventListener("pointercancel", finishRigDrag);

  canvas.addEventListener("keydown", (event) => {
    if (isGameFinished()) {
      return;
    }
    const key = event.key.toLowerCase();
    if (["w", "a", "s", "d"].includes(key)) {
      event.preventDefault();
      gameState.playerKeys.add(key);
      return;
    }

    if (event.key === "Shift") {
      event.preventDefault();
      if (!event.repeat) {
        startPlayerDash();
      }
      return;
    }

    if (key === "e") {
      event.preventDefault();
      if (!event.repeat) {
        interactWithNearbyStation();
      }
      return;
    }

    if (key === "q" && gameState.currentLevel === 2) {
      event.preventDefault();
      if (!event.repeat) {
        toggleCarefulPace();
      }
      return;
    }

    if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      const direction = event.key === "ArrowDown" ? 1 : -1;
      gameState.selectedRigIndex = (
        gameState.selectedRigIndex + direction + astrolabeRigs.length
      ) % astrolabeRigs.length;
      const selectedRig = astrolabeRigs[gameState.selectedRigIndex];
      status.textContent = `Selected ${selectedRig.label}. Choose an altitude ring with 1–3.`;
      return;
    }

    if (event.key === "1" || event.key === "2" || event.key === "3") {
      gameState.selectedRingIndex = Number(event.key) - 1;
      const selectedRig = astrolabeRigs[gameState.selectedRigIndex];
      const selectedRing = selectedRig.rings[gameState.selectedRingIndex];
      status.textContent = `${selectedRig.label} ring ${gameState.selectedRingIndex + 1}: ${Math.round(selectedRing.alignment * 100)}% aligned.`;
      return;
    }

    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      const direction = event.key === "ArrowRight" ? 1 : -1;
      rotateAltitudeRing(gameState.selectedRigIndex, gameState.selectedRingIndex, direction * 0.04);
    }
  });

  canvas.addEventListener("keyup", (event) => {
    gameState.playerKeys.delete(event.key.toLowerCase());
  });
  canvas.addEventListener("blur", () => gameState.playerKeys.clear());
  window.addEventListener("blur", () => gameState.playerKeys.clear());

  document.querySelectorAll("[data-move]").forEach((button) => {
    const key = button.dataset.move;
    const releaseMovement = () => gameState.playerKeys.delete(key);
    button.addEventListener("pointerdown", (event) => {
      if (isGameFinished()) {
        return;
      }
      event.preventDefault();
      gameState.playerKeys.add(key);
      button.setPointerCapture(event.pointerId);
    });
    button.addEventListener("pointerup", releaseMovement);
    button.addEventListener("pointercancel", releaseMovement);
    button.addEventListener("lostpointercapture", releaseMovement);
    button.addEventListener("keydown", (event) => {
      if (isGameFinished()) {
        return;
      }
      if (event.key === " " || event.key === "Enter") {
        event.preventDefault();
        gameState.playerKeys.add(key);
      }
    });
    button.addEventListener("keyup", releaseMovement);
    button.addEventListener("blur", releaseMovement);
  });
  document.getElementById("interact-button").addEventListener(
    "click",
    interactWithNearbyStation
  );
  document.getElementById("dash-button").addEventListener("click", startPlayerDash);
  paceButton.addEventListener("click", toggleCarefulPace);
  nextLevelButton.addEventListener("click", transitionToLevel2);
  levelOneButton.addEventListener("click", transitionToLevel1);
  restartButton.addEventListener("click", restartGame);
  gameScreenActionButton.addEventListener("click", startGame);
  configureSoundControl();
  soundButton.addEventListener("click", toggleSound);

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
  updateBearingSystem();
  updateDawnHud();
  updateBatteryHud();
  status.textContent = "WASD/pad moves · Shift or Dash spends 12 Travel · ring turns use Tuning · rest to recharge.";
  window.requestAnimationFrame(gameLoop);
})();