
/* =========================================================
   G0425 - PENDULUM RESCUE
   Complete JavaScript
   Keep your existing HTML and CSS.
   ========================================================= */

(() => {
  "use strict";

  // -------------------------------------------------------
  // 1. CANVAS SETUP
  // -------------------------------------------------------

  const canvas = document.getElementById("gameCanvas");

  if (!canvas) {
    console.error(
      'Pendulum Rescue: Canvas not found. Check that your HTML has id="gameCanvas".'
    );
    return;
  }

  const ctx = canvas.getContext("2d");

  if (!ctx) {
    console.error("Pendulum Rescue: Could not create canvas context.");
    return;
  }

  const WORLD_WIDTH = 1100;
  const WORLD_HEIGHT = 520;

  let canvasWidth = WORLD_WIDTH;
  let canvasHeight = WORLD_HEIGHT;

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.max(1, window.devicePixelRatio || 1);

    canvasWidth = rect.width || WORLD_WIDTH;
    canvasHeight = rect.height || WORLD_HEIGHT;

    canvas.width = Math.round(canvasWidth * dpr);
    canvas.height = Math.round(canvasHeight * dpr);

    ctx.setTransform(
      canvas.width / WORLD_WIDTH,
      0,
      0,
      canvas.height / WORLD_HEIGHT,
      0,
      0
    );
  }

  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);

  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(resizeCanvas).observe(canvas);
  }

  // -------------------------------------------------------
  // 2. GAME SETTINGS
  // -------------------------------------------------------

  const PIVOT = {
    x: 550,
    y: 85
  };

  const PENDULUM = {
    length: 230,
    angle: 0.35,
    velocity: 0,
    gravity: 1.15,
    damping: 0.997,
    controlForce: 2.5,
    platformWidth: 112,
    platformHeight: 18
  };

  const keys = {
    left: false,
    right: false
  };

  let gameStarted = false;
  let paused = false;
  let gameOver = false;
  let currentLevel = 1;
  let currentStage = 0;
  let score = 0;
  let lives = 3;
  let rescued = 0;
  let rescueAnimation = 0;
  let message = "Press START to begin your rescue mission.";
  let messageTimer = 0;
  let lastTime = 0;
  let accumulator = 0;

  const FIXED_STEP = 1 / 120;

  // -------------------------------------------------------
  // 3. RESCUE OBJECTIVES
  // -------------------------------------------------------

  const level1Stages = [
    { angle: -0.48, name: "First Rescue" },
    { angle: 0.48, name: "Second Rescue" },
    { angle: -0.68, name: "Third Rescue" },
    { angle: 0.68, name: "Final Rescue" }
  ];

  const level2Stages = [
    { angle: -0.38, name: "Hazard Rescue 1" },
    { angle: 0.42, name: "Hazard Rescue 2" },
    { angle: -0.62, name: "Hazard Rescue 3" },
    { angle: 0.65, name: "Final Hazard Rescue" }
  ];

  let target = null;

  function getStages() {
    return currentLevel === 1 ? level1Stages : level2Stages;
  }

  function setTarget() {
    const stages = getStages();

    if (currentStage >= stages.length) {
      target = null;
      return;
    }

    const stage = stages[currentStage];

    target = {
      angle: stage.angle,
      name: stage.name,
      x: PIVOT.x + PENDULUM.length * Math.sin(stage.angle),
      y: PIVOT.y + PENDULUM.length * Math.cos(stage.angle)
    };
  }

  setTarget();

  // -------------------------------------------------------
  // 4. HAZARDS FOR LEVEL 2
  // -------------------------------------------------------

  const hazards = [
    {
      x: 550,
      y: 310,
      radius: 18,
      speed: 1.1,
      range: 150,
      phase: 0,
      type: "horizontal"
    },
    {
      x: 550,
      y: 310,
      radius: 15,
      speed: 0.9,
      range: 75,
      phase: 1.5,
      type: "vertical"
    },
    {
      x: 550,
      y: 310,
      radius: 17,
      speed: 0.8,
      range: 115,
      phase: 2.5,
      type: "diagonal"
    }
  ];

  let hazardClock = 0;
  let invulnerability = 0;

  function updateHazards(dt) {
    if (currentLevel !== 2) return;

    hazardClock += dt;

    hazards.forEach((hazard) => {
      const t = hazardClock * hazard.speed + hazard.phase;

      if (hazard.type === "horizontal") {
        hazard.x = 550 + Math.sin(t) * hazard.range;
        hazard.y = 315;
      } else if (hazard.type === "vertical") {
        hazard.x = 550;
        hazard.y = 315 + Math.sin(t) * hazard.range;
      } else {
        hazard.x = 550 + Math.sin(t) * hazard.range;
        hazard.y = 315 + Math.cos(t) * 45;
      }
    });

    if (invulnerability > 0) {
      invulnerability -= dt;
    }
  }

  // -------------------------------------------------------
  // 5. PENDULUM PHYSICS
  // -------------------------------------------------------

  function updatePhysics(dt) {
    if (!gameStarted || paused || gameOver) return;

    let force = 0;

    if (keys.left) force -= PENDULUM.controlForce;
    if (keys.right) force += PENDULUM.controlForce;

    const acceleration =
      (-PENDULUM.gravity / PENDULUM.length) *
      Math.sin(PENDULUM.angle);

    const inputAcceleration = force / PENDULUM.length;

    PENDULUM.velocity +=
      (acceleration + inputAcceleration) * dt;

    PENDULUM.velocity *= Math.pow(PENDULUM.damping, dt * 60);

    PENDULUM.angle += PENDULUM.velocity * dt;

    // Keep the movement within a sensible swinging range.
    const maxAngle = 1.05;

    if (PENDULUM.angle > maxAngle) {
      PENDULUM.angle = maxAngle;
      PENDULUM.velocity *= -0.35;
    }

    if (PENDULUM.angle < -maxAngle) {
      PENDULUM.angle = -maxAngle;
      PENDULUM.velocity *= -0.35;
    }

    updateHazards(dt);
    checkHazardCollision();
  }

  // -------------------------------------------------------
  // 6. PENDULUM POSITION
  // -------------------------------------------------------

  function getPlatformPosition() {
    return {
      x:
        PIVOT.x +
        PENDULUM.length * Math.sin(PENDULUM.angle),

      y:
        PIVOT.y +
        PENDULUM.length * Math.cos(PENDULUM.angle)
    };
  }

  // -------------------------------------------------------
  // 7. RESCUE SYSTEM
  // -------------------------------------------------------

  function attemptRescue() {
    if (!gameStarted || paused || gameOver || !target) return;

    const difference = Math.abs(
      PENDULUM.angle - target.angle
    );

    const speed = Math.abs(PENDULUM.velocity);

    if (difference < 0.12 && speed < 1.15) {
      const accuracyBonus = Math.round(
        (0.12 - difference) * 500
      );

      const stabilityBonus = Math.round(
        Math.max(0, 1.15 - speed) * 30
      );

      score += 100 + accuracyBonus + stabilityBonus;
      rescued++;
      rescueAnimation = 1;

      showMessage("RESCUE SUCCESSFUL! +100 POINTS");

      currentStage++;

      if (currentStage >= getStages().length) {
        setTimeout(() => {
          if (currentLevel === 1) {
            completeLevel1();
          } else {
            completeLevel2();
          }
        }, 1200);
      } else {
        setTimeout(() => {
          setTarget();
          updateInterface();
        }, 1100);
      }

      updateInterface();
    } else {
      showMessage("Not aligned yet! Adjust your swing.");
    }
  }

  function completeLevel1() {
    paused = true;
    showOverlay(
      "LEVEL 1 COMPLETE!",
      "Amazing work! You completed all rescue objectives. Level 2 introduces moving hazards.",
      "Start Level 2",
      startLevel2
    );
  }

  function completeLevel2() {
    paused = true;
    showOverlay(
      "LEVEL 2 COMPLETE!",
      "You completed the Hazard Rescue mission!",
      "Play Again",
      restartCurrentLevel
    );
  }

  // -------------------------------------------------------
  // 8. HAZARD COLLISION
  // -------------------------------------------------------

  function checkHazardCollision() {
    if (currentLevel !== 2 || invulnerability > 0) return;

    const platform = getPlatformPosition();

    for (const hazard of hazards) {
      const dx = platform.x - hazard.x;
      const dy = platform.y - hazard.y;

      const distance = Math.sqrt(dx * dx + dy * dy);

      if (
        distance <
        hazard.radius + PENDULUM.platformWidth * 0.35
      ) {
        lives--;
        score = Math.max(0, score - 25);
        invulnerability = 1.8;

        showMessage("HAZARD HIT! -25 POINTS");

        if (lives <= 0) {
          gameOver = true;
          paused = true;

          showOverlay(
            "MISSION FAILED",
            "You ran out of lives. Try the rescue mission again.",
            "Retry Level",
            restartCurrentLevel
          );
        }

        updateInterface();
        break;
      }
    }
  }

  // -------------------------------------------------------
  // 9. GAME CONTROLS
  // -------------------------------------------------------

  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();

    if (
      ["arrowleft", "arrowright", " "].includes(key)
    ) {
      event.preventDefault();
    }

    if (key === "arrowleft" || key === "a") {
      keys.left = true;
    }

    if (key === "arrowright" || key === "d") {
      keys.right = true;
    }

    if (key === " " && !event.repeat) {
      attemptRescue();
    }

    if (key === "p" && !event.repeat) {
      togglePause();
    }

    if (key === "r" && !event.repeat) {
      restartCurrentLevel();
    }
  });

  window.addEventListener("keyup", (event) => {
    const key = event.key.toLowerCase();

    if (key === "arrowleft" || key === "a") {
      keys.left = false;
    }

    if (key === "arrowright" || key === "d") {
      keys.right = false;
    }
  });

  window.addEventListener("blur", () => {
    keys.left = false;
    keys.right = false;
  });

  function connectHoldButton(id, direction) {
    const button = document.getElementById(id);
    if (!button) return;

    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      keys[direction] = true;
    });

    ["pointerup", "pointerleave", "pointercancel"].forEach(
      (name) => {
        button.addEventListener(name, () => {
          keys[direction] = false;
        });
      }
    );
  }

  connectHoldButton("leftButton", "left");
  connectHoldButton("rightButton", "right");

  // -------------------------------------------------------
  // 10. UI HELPERS
  // -------------------------------------------------------

  function showMessage(text) {
    message = text;
    messageTimer = 2.2;

    const element = document.getElementById("gameMessage");

    if (element) {
      element.textContent = text;
    }
  }

  function updateInterface() {
    const scoreElement = document.getElementById("scoreValue");
    const livesElement = document.getElementById("livesValue");
    const levelElement = document.getElementById("levelLabel");
    const stageElement = document.getElementById("stageLabel");
    const progressElement = document.getElementById("progressFill");

    if (scoreElement) scoreElement.textContent = score;
    if (livesElement) livesElement.textContent = lives;

    if (levelElement) {
      levelElement.textContent = `LEVEL ${currentLevel}`;
    }

    if (stageElement) {
      const stages = getStages();
      const current = Math.min(currentStage + 1, stages.length);

      stageElement.textContent =
        `Rescue ${current} / ${stages.length}`;
    }

    if (progressElement) {
      const percentage =
        (currentStage / getStages().length) * 100;

      progressElement.style.width = `${percentage}%`;
    }
  }

  function showOverlay(title, description, buttonText, callback) {
    const overlay = document.getElementById("gameOverlay");

    if (!overlay) {
      showMessage(title);
      return;
    }

    const titleElement = overlay.querySelector("h1, h2");
    const descriptionElement = overlay.querySelector("p");
    const button = overlay.querySelector("button");

    if (titleElement) titleElement.textContent = title;

    if (descriptionElement) {
      descriptionElement.textContent = description;
    }

    if (button) {
      button.textContent = buttonText;
      button.onclick = callback;
    }

    overlay.classList.remove("hidden");
    overlay.style.display = "flex";
  }

  function hideOverlay() {
    const overlay = document.getElementById("gameOverlay");

    if (overlay) {
      overlay.classList.add("hidden");
      overlay.style.display = "none";
    }
  }

  function startGame() {
    gameStarted = true;
    paused = false;
    gameOver = false;

    hideOverlay();
    showMessage("Use LEFT and RIGHT to swing. Press SPACE to rescue.");
  }

  function startLevel2() {
    currentLevel = 2;
    currentStage = 0;
    lives = 3;
    gameOver = false;
    paused = false;

    PENDULUM.angle = 0.35;
    PENDULUM.velocity = 0;

    setTarget();
    updateInterface();
    startGame();
  }

  function togglePause() {
    if (!gameStarted || gameOver) return;

    paused = !paused;

    if (paused) {
      showOverlay(
        "GAME PAUSED",
        "Press P to continue your rescue mission.",
        "Resume",
        () => {
          paused = false;
          hideOverlay();
        }
      );
    } else {
      hideOverlay();
    }
  }

  function restartCurrentLevel() {
    currentStage = 0;
    lives = 3;
    rescued = 0;
    gameOver = false;
    paused = false;
    gameStarted = true;

    PENDULUM.angle = 0.35;
    PENDULUM.velocity = 0;

    invulnerability = 0;
    rescueAnimation = 0;

    setTarget();
    updateInterface();
    hideOverlay();

    showMessage("Mission restarted. Good luck!");
  }

  // -------------------------------------------------------
  // 11. DRAW BACKGROUND
  // -------------------------------------------------------

  function drawBackground() {
    const gradient = ctx.createLinearGradient(
      0, 0, 0, WORLD_HEIGHT
    );

    if (currentLevel === 1) {
      gradient.addColorStop(0, "#142d4b");
      gradient.addColorStop(1, "#315b70");
    } else {
      gradient.addColorStop(0, "#171c37");
      gradient.addColorStop(1, "#49334f");
    }

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // Decorative distant lights.
    for (let i = 0; i < 30; i++) {
      const x = (i * 173) % WORLD_WIDTH;
      const y = 35 + ((i * 79) % 180);

      ctx.fillStyle =
        currentLevel === 1
          ? "rgba(255,255,255,0.35)"
          : "rgba(255,220,160,0.4)";

      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ground.
    ctx.fillStyle =
      currentLevel === 1 ? "#203d3c" : "#302b3b";

    ctx.fillRect(0, 455, WORLD_WIDTH, 65);

    ctx.fillStyle = "rgba(255,255,255,0.12)";
    ctx.fillRect(0, 455, WORLD_WIDTH, 4);

    // Decorative ground platforms.
    for (let i = 0; i < 11; i++) {
      const x = i * 110;

      ctx.fillStyle =
        currentLevel === 1 ? "#365d53" : "#5a4553";

      ctx.fillRect(x, 455, 65, 18);
    }
  }

  // -------------------------------------------------------
  // 12. DRAW RESCUE TARGET
  // -------------------------------------------------------

  function drawTarget() {
    if (!target) return;

    const pulse = 1 + Math.sin(performance.now() * 0.005) * 0.08;

    ctx.save();
    ctx.translate(target.x, target.y);

    // Target glow.
    ctx.shadowColor = "#ffd166";
    ctx.shadowBlur = 22;

    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 4;

    ctx.beginPath();
    ctx.arc(
      0,
      0,
      34 * pulse,
      0,
      Math.PI * 2
    );
    ctx.stroke();

    ctx.shadowBlur = 0;

    ctx.fillStyle = "rgba(255, 209, 102, 0.18)";
    ctx.beginPath();
    ctx.arc(0, 0, 25, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fff2c6";
    ctx.font = "bold 13px Arial";
    ctx.textAlign = "center";
    ctx.fillText("RESCUE", 0, 5);

    ctx.restore();
  }

  // -------------------------------------------------------
  // 13. DRAW HAZARDS
  // -------------------------------------------------------

  function drawHazards() {
    if (currentLevel !== 2) return;

    hazards.forEach((hazard) => {
      ctx.save();

      // Warning ring.
      ctx.strokeStyle = "rgba(255, 95, 95, 0.45)";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);

      ctx.beginPath();
      ctx.arc(
        hazard.x,
        hazard.y,
        hazard.radius + 12,
        0,
        Math.PI * 2
      );
      ctx.stroke();

      ctx.setLineDash([]);

      // Hazard body.
      ctx.shadowColor = "#ff4d5e";
      ctx.shadowBlur = 16;
      ctx.fillStyle = "#ff5c66";

      ctx.beginPath();
      ctx.arc(
        hazard.x,
        hazard.y,
        hazard.radius,
        0,
        Math.PI * 2
      );
      ctx.fill();

      ctx.shadowBlur = 0;

      ctx.strokeStyle = "#ffd6d6";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.restore();
    });
  }

  // -------------------------------------------------------
  // 14. DRAW THE PENDULUM
  // -------------------------------------------------------

  function drawPendulum() {
    const platform = getPlatformPosition();

    /*
      IMPORTANT:
      The rope is drawn directly from the fixed pivot
      to the platform position. This is the actual
      visible pendulum connection.
    */

    // Rope shadow.
    ctx.beginPath();
    ctx.moveTo(PIVOT.x + 3, PIVOT.y + 3);
    ctx.lineTo(platform.x + 3, platform.y + 3);
    ctx.strokeStyle = "rgba(0,0,0,0.25)";
    ctx.lineWidth = 9;
    ctx.lineCap = "round";
    ctx.stroke();

    // Main rope.
    ctx.beginPath();
    ctx.moveTo(PIVOT.x, PIVOT.y);
    ctx.lineTo(platform.x, platform.y);
    ctx.strokeStyle = "#f2d6a2";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.stroke();

    // Rope highlight.
    ctx.beginPath();
    ctx.moveTo(PIVOT.x - 1, PIVOT.y);
    ctx.lineTo(platform.x - 1, platform.y);
    ctx.strokeStyle = "rgba(255,255,255,0.45)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Platform.
    ctx.save();
    ctx.translate(platform.x, platform.y);
    ctx.rotate(PENDULUM.angle);

    // Platform shadow.
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.fillRect(
      -PENDULUM.platformWidth / 2 + 4,
      -PENDULUM.platformHeight / 2 + 5,
      PENDULUM.platformWidth,
      PENDULUM.platformHeight
    );

    // Platform body.
    const platformGradient = ctx.createLinearGradient(
      0,
      -10,
      0,
      12
    );

    platformGradient.addColorStop(0, "#ffe6a6");
    platformGradient.addColorStop(1, "#c58b3c");

    ctx.fillStyle = platformGradient;
    ctx.strokeStyle = "#fff0c2";
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.roundRect(
      -PENDULUM.platformWidth / 2,
      -PENDULUM.platformHeight / 2,
      PENDULUM.platformWidth,
      PENDULUM.platformHeight,
      5
    );
    ctx.fill();
    ctx.stroke();

    // Platform top line.
    ctx.strokeStyle = "rgba(255,255,255,0.65)";
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(-43, -5);
    ctx.lineTo(43, -5);
    ctx.stroke();

    ctx.restore();

    // Fixed pivot support.
    ctx.fillStyle = "#c5ccd8";
    ctx.fillRect(PIVOT.x - 5, 0, 10, PIVOT.y);

    ctx.fillStyle = "#8997aa";
    ctx.fillRect(PIVOT.x - 55, 0, 110, 12);

    // Pivot joint.
    ctx.beginPath();
    ctx.arc(PIVOT.x, PIVOT.y, 13, 0, Math.PI * 2);
    ctx.fillStyle = "#f7c873";
    ctx.fill();

    ctx.lineWidth = 4;
    ctx.strokeStyle = "#fff1cb";
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(PIVOT.x, PIVOT.y, 4, 0, Math.PI * 2);
    ctx.fillStyle = "#4c3a2b";
    ctx.fill();

    // Rescue animation sparkle.
    if (rescueAnimation > 0) {
      ctx.save();
      ctx.globalAlpha = rescueAnimation;

      for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * Math.PI * 2;
        const radius = 28 + (1 - rescueAnimation) * 45;

        const x = platform.x + Math.cos(angle) * radius;
        const y = platform.y + Math.sin(angle) * radius;

        ctx.fillStyle = "#ffe27a";
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
      rescueAnimation = Math.max(0, rescueAnimation - 0.025);
    }
  }

  // -------------------------------------------------------
  // 15. DRAW GAME INFORMATION
  // -------------------------------------------------------

  function drawGameText() {
    ctx.save();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 19px Arial";
    ctx.textAlign = "left";

    ctx.fillText(
      `LEVEL ${currentLevel}`,
      25,
      35
    );

    ctx.font = "14px Arial";
    ctx.fillStyle = "#e7eaf1";

    ctx.fillText(
      `Score: ${score}`,
      25,
      60
    );

    ctx.fillText(
      `Lives: ${lives}`,
      25,
      82
    );

    if (target) {
      ctx.textAlign = "right";
      ctx.fillStyle = "#ffe4a6";
      ctx.font = "bold 16px Arial";

      ctx.fillText(
        target.name,
        WORLD_WIDTH - 25,
        35
      );
    }

    if (messageTimer > 0) {
      ctx.textAlign = "center";
      ctx.font = "bold 17px Arial";
      ctx.fillStyle = "#ffffff";

      ctx.shadowColor = "#000000";
      ctx.shadowBlur = 5;

      ctx.fillText(
        message,
        WORLD_WIDTH / 2,
        495
      );
    }

    if (paused && gameStarted && !gameOver) {
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.font = "bold 34px Arial";
      ctx.fillText(
        "PAUSED",
        WORLD_WIDTH / 2,
        WORLD_HEIGHT / 2
      );
    }

    ctx.restore();
  }

  // -------------------------------------------------------
  // 16. MAIN DRAW FUNCTION
  // -------------------------------------------------------

  function draw() {
    ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    drawBackground();
    drawTarget();
    drawHazards();
    drawPendulum();
    drawGameText();
  }

  // -------------------------------------------------------
  // 17. GAME LOOP
  // -------------------------------------------------------

  function gameLoop(timestamp) {
    if (!lastTime) lastTime = timestamp;

    let frameTime = (timestamp - lastTime) / 1000;
    lastTime = timestamp;

    frameTime = Math.min(frameTime, 0.05);

    if (gameStarted && !paused && !gameOver) {
      accumulator += frameTime;

      while (accumulator >= FIXED_STEP) {
        updatePhysics(FIXED_STEP);
        accumulator -= FIXED_STEP;
      }

      if (messageTimer > 0) {
        messageTimer -= frameTime;
      }
    }

    draw();

    requestAnimationFrame(gameLoop);
  }

  // -------------------------------------------------------
  // 18. CONNECT EXISTING HTML BUTTONS
  // -------------------------------------------------------

  const startButton = document.getElementById("startButton");

  if (startButton) {
    startButton.addEventListener("click", () => {
      startGame();
    });
  }

  const restartButton = document.getElementById("restartButton");

  if (restartButton) {
    restartButton.addEventListener("click", () => {
      restartCurrentLevel();
    });
  }

  const pauseButton = document.getElementById("pauseButton");

  if (pauseButton) {
    pauseButton.addEventListener("click", () => {
      togglePause();
    });
  }

  // -------------------------------------------------------
  // 19. INITIALIZE
  // -------------------------------------------------------

  updateInterface();

  // Draw immediately, even before the player presses START.
  draw();

  requestAnimationFrame(gameLoop);

  console.log("Pendulum Rescue JavaScript initialized.");
})();
