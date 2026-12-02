
/* =====================================================
   G0425 - PENDULUM RESCUE
   Complete game engine
   ===================================================== */

(() => {
  "use strict";

  // ---------------- CANVAS ----------------

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas ? canvas.getContext("2d") : null;

  if (!canvas || !ctx) {
    console.error("ERROR: gameCanvas was not found in index.html.");
    return;
  }

  const W = 1100;
  const H = 560;

  canvas.width = W;
  canvas.height = H;

  // ---------------- PENDULUM ----------------

  const pivot = { x: 550, y: 90 };

  const pendulum = {
    length: 230,
    angle: 0.25,
    velocity: 0,
    gravity: 1.8,
    damping: 0.997,
    control: 2.8,
    width: 115,
    height: 20
  };

  const keys = {
    left: false,
    right: false
  };

  // ---------------- GAME STATE ----------------

  let level = 1;
  let stage = 0;
  let score = 0;
  let lives = 3;
  let rescued = 0;

  let started = false;
  let paused = false;
  let gameOver = false;

  let message = "Press START GAME to begin.";
  let messageTime = 0;

  let rescueFlash = 0;
  let transitionTime = 0;
  let invulnerability = 0;
  let hazardClock = 0;

  const FIXED_STEP = 1 / 120;
  let previousTime = 0;
  let accumulator = 0;

  // ---------------- LEVEL OBJECTIVES ----------------

  const level1 = [
    { angle: -0.42, name: "Rescue Objective 1" },
    { angle: 0.42, name: "Rescue Objective 2" },
    { angle: -0.68, name: "Rescue Objective 3" }
  ];

  const level2 = [
    { angle: -0.35, name: "Hazard Rescue 1" },
    { angle: 0.48, name: "Hazard Rescue 2" },
    { angle: -0.62, name: "Hazard Rescue 3" },
    { angle: 0.68, name: "Final Hazard Rescue" }
  ];

  function objectives() {
    return level === 1 ? level1 : level2;
  }

  function getTarget() {
    const item = objectives()[stage];

    if (!item) return null;

    return {
      x: pivot.x + pendulum.length * Math.sin(item.angle),
      y: pivot.y + pendulum.length * Math.cos(item.angle),
      angle: item.angle,
      name: item.name
    };
  }

  // ---------------- HAZARDS ----------------

  const hazards = [
    {
      x: 400,
      y: 330,
      radius: 17,
      phase: 0,
      speed: 1.1,
      range: 135,
      type: "horizontal"
    },
    {
      x: 550,
      y: 330,
      radius: 16,
      phase: 1.3,
      speed: 0.85,
      range: 65,
      type: "vertical"
    },
    {
      x: 700,
      y: 330,
      radius: 18,
      phase: 2.2,
      speed: 0.9,
      range: 110,
      type: "diagonal"
    }
  ];

  function updateHazards(dt) {
    if (level !== 2) return;

    hazardClock += dt;

    for (const hazard of hazards) {
      const t = hazardClock * hazard.speed + hazard.phase;

      if (hazard.type === "horizontal") {
        hazard.x = 550 + Math.sin(t) * hazard.range;
        hazard.y = 330;
      } else if (hazard.type === "vertical") {
        hazard.x = 550;
        hazard.y = 330 + Math.sin(t) * hazard.range;
      } else {
        hazard.x = 550 + Math.sin(t) * hazard.range;
        hazard.y = 330 + Math.cos(t) * 40;
      }
    }
  }

  // ---------------- POSITION CALCULATION ----------------

  function platformPosition() {
    return {
      x: pivot.x + pendulum.length * Math.sin(pendulum.angle),
      y: pivot.y + pendulum.length * Math.cos(pendulum.angle)
    };
  }

  // ---------------- PHYSICS ----------------

  function updatePhysics(dt) {
    if (!started || paused || gameOver || transitionTime > 0) {
      return;
    }

    let input = 0;

    if (keys.left) input -= pendulum.control;
    if (keys.right) input += pendulum.control;

    const gravityAcceleration =
      -(pendulum.gravity / pendulum.length) *
      Math.sin(pendulum.angle);

    const controlAcceleration = input / pendulum.length;

    pendulum.velocity +=
      (gravityAcceleration + controlAcceleration) * dt;

    pendulum.velocity *= Math.pow(pendulum.damping, dt * 60);

    pendulum.angle += pendulum.velocity * dt;

    const limit = 1.05;

    if (pendulum.angle > limit) {
      pendulum.angle = limit;
      pendulum.velocity *= -0.3;
    }

    if (pendulum.angle < -limit) {
      pendulum.angle = -limit;
      pendulum.velocity *= -0.3;
    }

    updateHazards(dt);
    checkHazardCollision();

    if (rescueFlash > 0) {
      rescueFlash = Math.max(0, rescueFlash - dt * 1.5);
    }

    if (invulnerability > 0) {
      invulnerability -= dt;
    }
  }

  // ---------------- RESCUE ----------------

  function attemptRescue() {
    if (!started || paused || gameOver || transitionTime > 0) {
      return;
    }

    const target = getTarget();

    if (!target) return;

    const angleDifference = Math.abs(
      pendulum.angle - target.angle
    );

    const speed = Math.abs(pendulum.velocity);

    if (angleDifference <= 0.13 && speed <= 0.85) {
      const bonus = Math.max(
        0,
        Math.round((0.13 - angleDifference) * 300)
      );

      score += 100 + bonus;
      rescued++;

      rescueFlash = 1;
      transitionTime = 1.2;

      showMessage("RESCUE SUCCESSFUL! +100 POINTS");

      updateInterface();
    } else {
      showMessage("Adjust your swing and align with the target!");
    }
  }

  function finishRescueTransition(dt) {
    if (transitionTime <= 0) return;

    transitionTime -= dt;

    if (transitionTime <= 0) {
      stage++;

      if (stage >= objectives().length) {
        if (level === 1) {
          showOverlay(
            "LEVEL 1 COMPLETE!",
            "Excellent! You completed all beginner rescue objectives.",
            "START LEVEL 2",
            startLevel2
          );
        } else {
          showOverlay(
            "LEVEL 2 COMPLETE!",
            "You successfully completed the Hazard Rescue mission!",
            "PLAY AGAIN",
            restartLevel
          );
        }
      } else {
        updateInterface();
        showMessage("Next rescue objective is ready!");
      }
    }
  }

  // ---------------- HAZARD COLLISION ----------------

  function checkHazardCollision() {
    if (level !== 2 || invulnerability > 0) return;

    const platform = platformPosition();

    for (const hazard of hazards) {
      const dx = platform.x - hazard.x;
      const dy = platform.y - hazard.y;

      const distance = Math.hypot(dx, dy);

      if (distance < hazard.radius + 32) {
        lives--;
        score = Math.max(0, score - 25);
        invulnerability = 1.8;

        showMessage("HAZARD HIT! -25 POINTS");

        if (lives <= 0) {
          gameOver = true;

          showOverlay(
            "MISSION FAILED",
            "You ran out of lives. Try the mission again!",
            "RETRY LEVEL",
            restartLevel
          );
        }

        updateInterface();
        break;
      }
    }
  }

  // ---------------- KEYBOARD CONTROLS ----------------

  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();

    if (
      key === "arrowleft" ||
      key === "arrowright" ||
      key === " "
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
      restartLevel();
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

  // ---------------- MOBILE CONTROLS ----------------

  function holdButton(id, direction) {
    const button = document.getElementById(id);

    if (!button) return;

    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      keys[direction] = true;
    });

    ["pointerup", "pointerleave", "pointercancel"].forEach(type => {
      button.addEventListener(type, () => {
        keys[direction] = false;
      });
    });
  }

  holdButton("leftButton", "left");
  holdButton("rightButton", "right");

  document.getElementById("rescueButton")
    ?.addEventListener("click", attemptRescue);

  // ---------------- INTERFACE ----------------

  function updateInterface() {
    document.getElementById("scoreValue").textContent = score;
    document.getElementById("livesValue").textContent = lives;
    document.getElementById("rescueValue").textContent =
      `${stage} / ${objectives().length}`;

    document.getElementById("levelLabel").textContent =
      `LEVEL ${level}`;

    const target = getTarget();

    document.getElementById("stageLabel").textContent =
      target ? target.name : "Completed";

    document.getElementById("progressFill").style.width =
      `${(stage / objectives().length) * 100}%`;
  }

  function showMessage(text) {
    message = text;
    messageTime = 2.5;

    document.getElementById("gameMessage").textContent = text;
  }

  // ---------------- OVERLAY ----------------

  function showOverlay(title, description, buttonText, action) {
    paused = true;
    keys.left = false;
    keys.right = false;

    document.getElementById("overlayTitle").textContent = title;
    document.getElementById("overlayDescription").textContent =
      description;

    const button = document.getElementById("startButton");

    button.textContent = buttonText;
    button.onclick = action;

    document.getElementById("gameOverlay").classList.remove("hidden");
  }

  function hideOverlay() {
    document.getElementById("gameOverlay").classList.add("hidden");
  }

  function startGame() {
    started = true;
    paused = false;
    gameOver = false;

    hideOverlay();
    showMessage("Use LEFT and RIGHT to swing. Press SPACE to rescue.");
  }

  function startLevel2() {
    level = 2;
    stage = 0;
    lives = 3;

    hazardClock = 0;
    invulnerability = 0;

    pendulum.angle = 0.25;
    pendulum.velocity = 0;

    started = true;
    paused = false;
    gameOver = false;

    updateInterface();
    hideOverlay();

    showMessage("LEVEL 2: Watch out for moving hazards!");
  }

  function togglePause() {
    if (!started || gameOver) return;

    if (!paused) {
      showOverlay(
        "GAME PAUSED",
        "Take a break. Press RESUME when you are ready.",
        "RESUME",
        () => {
          paused = false;
          hideOverlay();
        }
      );
    } else {
      paused = false;
      hideOverlay();
    }
  }

  function restartLevel() {
    stage = 0;
    lives = 3;
    rescued = 0;

    pendulum.angle = 0.25;
    pendulum.velocity = 0;

    hazardClock = 0;
    invulnerability = 0;
    transitionTime = 0;
    rescueFlash = 0;

    started = true;
    paused = false;
    gameOver = false;

    updateInterface();
    hideOverlay();

    showMessage("Mission restarted!");
  }

  document.getElementById("startButton").onclick = startGame;

  document.getElementById("pauseButton")
    .addEventListener("click", togglePause);

  document.getElementById("restartButton")
    .addEventListener("click", restartLevel);

  // ---------------- BACKGROUND DRAWING ----------------

  function drawBackground() {
    const gradient = ctx.createLinearGradient(0, 0, 0, H);

    if (level === 1) {
      gradient.addColorStop(0, "#183957");
      gradient.addColorStop(1, "#426b77");
    } else {
      gradient.addColorStop(0, "#20233e");
      gradient.addColorStop(1, "#61445b");
    }

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);

    // Distant stars and lights.
    for (let i = 0; i < 45; i++) {
      const x = (i * 197 + 35) % W;
      const y = (i * 83 + 25) % 270;

      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant scenery.
    ctx.fillStyle = level === 1 ? "#294e5c" : "#39334e";

    ctx.beginPath();
    ctx.moveTo(0, 410);
    ctx.lineTo(180, 330);
    ctx.lineTo(310, 410);
    ctx.lineTo(470, 345);
    ctx.lineTo(650, 410);
    ctx.lineTo(840, 330);
    ctx.lineTo(1100, 415);
    ctx.lineTo(1100, 560);
    ctx.lineTo(0, 560);
    ctx.closePath();
    ctx.fill();

    // Ground.
    ctx.fillStyle = level === 1 ? "#243f3e" : "#302b40";
    ctx.fillRect(0, 490, W, 70);

    ctx.fillStyle = "rgba(255,255,255,0.15)";
    ctx.fillRect(0, 490, W, 4);
  }

  // ---------------- TARGET DRAWING ----------------

  function drawTarget() {
    const target = getTarget();

    if (!target) return;

    const pulse = 1 + Math.sin(performance.now() / 180) * 0.09;

    ctx.save();
    ctx.translate(target.x, target.y);

    ctx.shadowColor = "#ffd166";
    ctx.shadowBlur = 25;

    ctx.strokeStyle = "#ffdb85";
    ctx.lineWidth = 4;

    ctx.beginPath();
    ctx.arc(0, 0, 35 * pulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.shadowBlur = 0;

    ctx.fillStyle = "rgba(255,209,102,0.2)";
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fff4d5";
    ctx.font = "bold 12px Arial";
    ctx.textAlign = "center";
    ctx.fillText("RESCUE", 0, 4);

    ctx.restore();
  }

  // ---------------- HAZARD DRAWING ----------------

  function drawHazards() {
    if (level !== 2) return;

    for (const hazard of hazards) {
      ctx.save();

      ctx.strokeStyle = "rgba(255,100,100,0.55)";
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 6]);

      ctx.beginPath();
      ctx.arc(
        hazard.x,
        hazard.y,
        hazard.radius + 13,
        0,
        Math.PI * 2
      );
      ctx.stroke();

      ctx.setLineDash([]);

      ctx.shadowColor = "#ff4d5d";
      ctx.shadowBlur = 17;

      ctx.fillStyle = "#ff5966";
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

      ctx.strokeStyle = "#ffd8d8";
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.restore();
    }
  }

  // ---------------- PENDULUM DRAWING ----------------

  function drawPendulum() {
    const platform = platformPosition();

    // Draw the rope from the fixed pivot to the platform.
    ctx.save();

    ctx.lineCap = "round";

    // Rope shadow.
    ctx.beginPath();
    ctx.moveTo(pivot.x + 3, pivot.y + 4);
    ctx.lineTo(platform.x + 3, platform.y + 4);
    ctx.strokeStyle = "rgba(0,0,0,0.35)";
    ctx.lineWidth = 10;
    ctx.stroke();

    // Main rope.
    ctx.beginPath();
    ctx.moveTo(pivot.x, pivot.y);
    ctx.lineTo(platform.x, platform.y);
    ctx.strokeStyle = "#f4d7a0";
    ctx.lineWidth = 6;
    ctx.stroke();

    // Rope highlight.
    ctx.beginPath();
    ctx.moveTo(pivot.x - 1, pivot.y);
    ctx.lineTo(platform.x - 1, platform.y);
    ctx.strokeStyle = "#fff3d7";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();

    // Draw the platform rotated with the pendulum.
    ctx.save();

    ctx.translate(platform.x, platform.y);
    ctx.rotate(pendulum.angle);

    ctx.shadowColor = "rgba(0,0,0,0.4)";
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 5;

    const metal = ctx.createLinearGradient(
      0, -12, 0, 12
    );

    metal.addColorStop(0, "#ffe5a7");
    metal.addColorStop(0.5, "#d6a45c");
    metal.addColorStop(1, "#9c6936");

    ctx.fillStyle = metal;
    ctx.strokeStyle = "#fff0c5";
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.rect(
      -pendulum.width / 2,
      -pendulum.height / 2,
      pendulum.width,
      pendulum.height
    );
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;

    // Platform details.
    ctx.fillStyle = "#fff0c5";
    ctx.fillRect(-43, -4, 86, 3);

    ctx.fillStyle = "#76502e";

    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.arc(i * 20, 4, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    // Fixed overhead support.
    ctx.fillStyle = "#8797a9";
    ctx.fillRect(pivot.x - 5, 0, 10, pivot.y);

    ctx.fillStyle = "#c2ccd8";
    ctx.fillRect(pivot.x - 65, 0, 130, 13);

    // Pivot joint.
    ctx.beginPath();
    ctx.arc(pivot.x, pivot.y, 14, 0, Math.PI * 2);
    ctx.fillStyle = "#f5c36e";
    ctx.fill();

    ctx.lineWidth = 4;
    ctx.strokeStyle = "#fff0c5";
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(pivot.x, pivot.y, 5, 0, Math.PI * 2);
    ctx.fillStyle = "#674a2e";
    ctx.fill();

    // Rescue sparkle effect.
    if (rescueFlash > 0) {
      ctx.save();

      ctx.globalAlpha = rescueFlash;

      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const radius = 25 + (1 - rescueFlash) * 55;

        const x = platform.x + Math.cos(a) * radius;
        const y = platform.y + Math.sin(a) * radius;

        ctx.fillStyle = "#ffe27a";
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    // Brief blinking effect after a hazard collision.
    if (invulnerability > 0 && Math.floor(performance.now() / 100) % 2 === 0) {
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(
        platform.x - 65,
        platform.y - 16,
        130,
        32
      );
      ctx.restore();
    }
  }

  // ---------------- CANVAS TEXT ----------------

  function drawGameText() {
    ctx.save();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 18px Arial";
    ctx.textAlign = "left";
    ctx.fillText(`LEVEL ${level}`, 25, 35);

    ctx.font = "14px Arial";
    ctx.fillStyle = "#e4edf7";
    ctx.fillText(`Score: ${score}`, 25, 60);
    ctx.fillText(`Lives: ${lives}`, 25, 82);

    const target = getTarget();

    if (target) {
      ctx.textAlign = "right";
      ctx.fillStyle = "#ffe3a8";
      ctx.font = "bold 15px Arial";
      ctx.fillText(target.name, W - 25, 35);
    }

    if (messageTime > 0) {
      ctx.textAlign = "center";
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 16px Arial";
      ctx.shadowColor = "#000000";
      ctx.shadowBlur = 6;
      ctx.fillText(message, W / 2, 535);
    }

    ctx.restore();
  }

  // ---------------- MAIN DRAW ----------------

  function draw() {
    ctx.clearRect(0, 0, W, H);

    drawBackground();
    drawTarget();
    drawHazards();

    // The pendulum is always drawn, even before Start.
    drawPendulum();

    drawGameText();
  }

  // ---------------- GAME LOOP ----------------

  function gameLoop(timestamp) {
    if (!previousTime) previousTime = timestamp;

    let frameTime = (timestamp - previousTime) / 1000;
    previousTime = timestamp;

    frameTime = Math.min(frameTime, 0.05);

    if (started && !paused && !gameOver) {
      accumulator += frameTime;

      while (accumulator >= FIXED_STEP) {
        updatePhysics(FIXED_STEP);
        accumulator -= FIXED_STEP;
      }

      finishRescueTransition(frameTime);

      if (messageTime > 0) {
        messageTime = Math.max(0, messageTime - frameTime);
      }
    }

    draw();

    requestAnimationFrame(gameLoop);
  }

  // ---------------- STARTUP ----------------

  updateInterface();

  // Draw the pendulum immediately.
  draw();

  // Start the continuous animation.
  requestAnimationFrame(gameLoop);

  console.log("G0425 Pendulum Rescue loaded successfully.");

})();

"use strict";

// ============================================
// G0425 - PENDULUM RESCUE
// Level 1: The First Rescue
// Level 2: The Hazard Rescue
// ============================================

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const scoreDisplay = document.getElementById("score");
const rescuesDisplay = document.getElementById("rescues");
const diamondsDisplay = document.getElementById("diamonds");
const livesDisplay = document.getElementById("lives");
const instruction = document.getElementById("instruction");
const progressFill = document.getElementById("progressFill");
const stageProgress = document.getElementById("stageProgress");
const levelName = document.getElementById("levelName");
const stageName = document.getElementById("stageName");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlayTitle");
const overlayText = document.getElementById("overlayText");
const startButton = document.getElementById("startButton");
const toast = document.getElementById("toast");

// ============================================
// GAME CONSTANTS
// ============================================

const WIDTH = canvas.width;
const HEIGHT = canvas.height;

const pivot = { x: 550, y: 85 };

const pendulum = {
  length: 235,
  angle: 0.28,
  velocity: 0,
  acceleration: 0,
  gravity: 0.0019,
  damping: 0.997,
  controlForce: 0.000055,
  platformWidth: 105,
  platformHeight: 19
};

let score = 0;
let rescueCount = 0;
let diamondCount = 0;
let lives = 3;

let currentLevel = 1;
let currentStage = 0;

let started = false;
let paused = false;
let gameOver = false;
let levelComplete = false;

let leftPressed = false;
let rightPressed = false;

let frame = 0;
let toastTimer = null;
let tutorialStep = 0;
let invulnerableTimer = 0;
let rescueCooldown = 0;

let particles = [];
let diamonds = [];
let hazards = [];

// ============================================
// LEVEL CONFIGURATION
// ============================================

// Targets are angles along the pendulum arc.
// Negative = left side, positive = right side.

const levelOneStages = [
  {
    name: "Practice Swing",
    targetAngle: 0.68,
    tolerance: 0.23,
    maxSpeed: 0.055,
    diamonds: [-0.12, 0.37],
    guide: "Practice first! Use A / Left Arrow and D / Right Arrow to swing."
  },
  {
    name: "The First Rescue",
    targetAngle: -0.88,
    tolerance: 0.19,
    maxSpeed: 0.047,
    diamonds: [-0.43, 0.18],
    guide: "Your first rescue destination is on the LEFT. Position your platform and press Space."
  },
  {
    name: "The Final Rescue",
    targetAngle: 1.02,
    tolerance: 0.17,
    maxSpeed: 0.043,
    diamonds: [0.45, 0.78],
    guide: "The final beginner rescue is on the RIGHT. Control your swing carefully!"
  }
];

const levelTwoStages = [
  {
    name: "Moving Hazard",
    targetAngle: -0.95,
    tolerance: 0.15,
    maxSpeed: 0.039,
    diamonds: [-0.35, 0.25],
    guide: "Watch the moving hazard. Wait for a safe opening before attempting the rescue."
  },
  {
    name: "Competing Hazards",
    targetAngle: 0.93,
    tolerance: 0.14,
    maxSpeed: 0.036,
    diamonds: [0.35, -0.52],
    guide: "Two hazards are moving through the arena. Time your swing and find a safe path."
  },
  {
    name: "The Final Challenge",
    targetAngle: -1.12,
    tolerance: 0.12,
    maxSpeed: 0.032,
    diamonds: [-0.7, 0.58],
    guide: "Final challenge! Watch both hazards and reach the destination accurately."
  }
];

function getStages() {
  return currentLevel === 1 ? levelOneStages : levelTwoStages;
}

function getStage() {
  return getStages()[currentStage];
}

// ============================================
// PENDULUM POSITION
// ============================================

function getPlatformPosition() {
  return {
    x: pivot.x + Math.sin(pendulum.angle) * pendulum.length,
    y: pivot.y + Math.cos(pendulum.angle) * pendulum.length
  };
}

// ============================================
// INITIALIZE STAGE
// ============================================

function initializeStage() {
  const stage = getStage();

  pendulum.angle = 0.28;
  pendulum.velocity = 0;
  pendulum.acceleration = 0;

  rescueCooldown = 0;
  invulnerableTimer = 0;

  diamonds = stage.diamonds.map((angle, index) => ({
    angle,
    collected: false,
    phase: index * 2.5,
    radius: 12
  }));

  createHazards();

  instruction.textContent = stage.guide;
  updateInterface();
}

// ============================================
// HAZARDS
// ============================================

function createHazards() {
  hazards = [];

  if (currentLevel === 1) return;

  if (currentStage === 0) {
    hazards.push({
      x: 550,
      y: 340,
      baseX: 550,
      baseY: 340,
      rangeX: 170,
      rangeY: 0,
      speed: 0.018,
      phase: 0,
      radius: 23
    });
  }

  if (currentStage === 1) {
    hazards.push({
      x: 420,
      y: 330,
      baseX: 420,
      baseY: 330,
      rangeX: 125,
      rangeY: 0,
      speed: 0.023,
      phase: 0,
      radius: 22
    });

    hazards.push({
      x: 700,
      y: 390,
      baseX: 700,
      baseY: 390,
      rangeX: 0,
      rangeY: 85,
      speed: 0.021,
      phase: 2.2,
      radius: 25
    });
  }

  if (currentStage === 2) {
    hazards.push({
      x: 420,
      y: 335,
      baseX: 420,
      baseY: 335,
      rangeX: 135,
      rangeY: 0,
      speed: 0.025,
      phase: 1,
      radius: 23
    });

    hazards.push({
      x: 710,
      y: 340,
      baseX: 710,
      baseY: 340,
      rangeX: 0,
      rangeY: 95,
      speed: 0.025,
      phase: 3,
      radius: 24
    });
  }
}

function updateHazards() {
  hazards.forEach(hazard => {
    hazard.x = hazard.baseX +
      Math.sin(frame * hazard.speed + hazard.phase) * hazard.rangeX;

    hazard.y = hazard.baseY +
      Math.sin(frame * hazard.speed + hazard.phase) * hazard.rangeY;
  });
}

// ============================================
// PHYSICS
// ============================================

function updatePhysics() {
  let control = 0;

  if (leftPressed) control -= 1;
  if (rightPressed) control += 1;

  pendulum.acceleration =
    -pendulum.gravity * Math.sin(pendulum.angle) +
    control * pendulum.controlForce;

  pendulum.velocity += pendulum.acceleration;
  pendulum.velocity *= pendulum.damping;
  pendulum.angle += pendulum.velocity;

  // Keep the pendulum within reasonable swing limits.
  pendulum.angle = Math.max(
    -1.35,
    Math.min(1.35, pendulum.angle)
  );

  if (Math.abs(pendulum.angle) >= 1.35) {
    pendulum.velocity *= -0.35;
  }

  if (rescueCooldown > 0) rescueCooldown--;
  if (invulnerableTimer > 0) invulnerableTimer--;

  updateHazards();
  checkDiamondCollection();
  checkHazardCollisions();
}

// ============================================
// DIAMOND COLLECTION
// ============================================

function checkDiamondCollection() {
  const position = getPlatformPosition();

  diamonds.forEach(diamond => {
    if (diamond.collected) return;

    const diamondX =
      pivot.x + Math.sin(diamond.angle) * pendulum.length;

    const diamondY =
      pivot.y + Math.cos(diamond.angle) * pendulum.length;

    const distance = Math.hypot(
      position.x - diamondX,
      position.y - diamondY
    );

    if (distance < 27) {
      diamond.collected = true;
      diamondCount++;
      score += 50;

      createParticles(diamondX, diamondY, "#70f4ff", 16);
      showToast("+50 BONUS! DIAMOND COLLECTED");
      updateInterface();
    }
  });
}

// ============================================
// HAZARD COLLISION DETECTION
// ============================================

function checkHazardCollisions() {
  if (currentLevel !== 2) return;
  if (invulnerableTimer > 0) return;

  const position = getPlatformPosition();

  for (const hazard of hazards) {
    const distance = Math.hypot(
      position.x - hazard.x,
      position.y - hazard.y
    );

    const platformRadius = 34;

    if (distance < hazard.radius + platformRadius) {
      handleHazardCollision();
      break;
    }
  }
}

function handleHazardCollision() {
  lives--;
  invulnerableTimer = 100;

  // Fair penalty: reset position, but retain the stage.
  pendulum.angle = 0.28;
  pendulum.velocity = 0;

  leftPressed = false;
  rightPressed = false;

  score = Math.max(0, score - 25);

  createParticles(
    getPlatformPosition().x,
    getPlatformPosition().y,
    "#ff7777",
    18
  );

  showToast("HAZARD HIT! -25 POINTS");

  updateInterface();

  if (lives <= 0) {
    finishGameOver();
  }
}

// ============================================
// RESCUE SYSTEM
// ============================================

function attemptRescue() {
  if (!started || paused || gameOver || levelComplete) return;
  if (rescueCooldown > 0) return;

  rescueCooldown = 35;

  const stage = getStage();
  const difference = Math.abs(
    pendulum.angle - stage.targetAngle
  );

  const speed = Math.abs(pendulum.velocity);

  if (difference <= stage.tolerance && speed <= stage.maxSpeed) {
    completeRescue();
  } else if (difference <= stage.tolerance) {
    showToast("GOOD POSITION! SLOW DOWN TO RESCUE");
    instruction.textContent =
      "Your platform is near the destination. Let the swing slow down, then try again.";
  } else {
    showToast("NOT ALIGNED! ADJUST YOUR SWING");
    instruction.textContent =
      "Move closer to the glowing rescue destination before pressing Space.";
  }
}

function completeRescue() {
  score += 100;
  rescueCount++;

  const position = getPlatformPosition();

  createParticles(position.x, position.y, "#ffe58a", 35);
  createParticles(position.x, position.y, "#75e8d5", 20);

  showToast("RESCUE SUCCESSFUL! +100 POINTS");

  updateInterface();

  started = false;
  leftPressed = false;
  rightPressed = false;

  if (currentStage < getStages().length - 1) {
    currentStage++;

    overlayTitle.textContent = "Rescue Successful!";
    overlayText.textContent =
      "Wonderful work! Your next rescue destination is ready. Continue your mission.";
    startButton.textContent = "Next Rescue";
    overlay.classList.remove("hidden");

    instruction.textContent =
      "Rescue completed! Continue to unlock the next destination.";
  } else {
    completeLevel();
  }
}

// ============================================
// LEVEL COMPLETION
// ============================================

function completeLevel() {
  levelComplete = true;
  started = false;

  if (currentLevel === 1) {
    overlayTitle.textContent = "LEVEL 1 COMPLETE!";
    overlayText.textContent =
      "You completed The First Rescue! You are ready for the Hazard Rescue.";
    startButton.textContent = "Start Level 2";
    overlay.classList.remove("hidden");

    instruction.textContent =
      "All beginner rescue stages completed. Level 2 is unlocked!";
  } else {
    overlayTitle.textContent = "MISSION ACCOMPLISHED!";
    overlayText.textContent =
      "You completed both rescue levels! Excellent pendulum control.";
    startButton.textContent = "Play Again";
    overlay.classList.remove("hidden");

    instruction.textContent =
      "Both levels completed. You are a Pendulum Rescue champion!";
  }
}

// ============================================
// LEVEL SELECTION
// ============================================

function loadLevel(level) {
  currentLevel = level;
  currentStage = 0;

  started = false;
  paused = false;
  gameOver = false;
  levelComplete = false;

  leftPressed = false;
  rightPressed = false;

  lives = 3;
  rescueCount = 0;

  overlay.classList.add("hidden");

  initializeStage();

  overlayTitle.textContent =
    level === 1 ? "The First Rescue" : "The Hazard Rescue";

  overlayText.textContent =
    level === 1
      ? "Learn the pendulum controls and complete three beginner-friendly rescues."
      : "Watch the moving hazards, collect diamonds and complete three challenging rescues.";

  startButton.textContent = "Start Game";
  overlay.classList.remove("hidden");

  updateInterface();
}

function updateInterface() {
  scoreDisplay.textContent = score;
  rescuesDisplay.textContent =
    rescueCount + " / " + getStages().length;
  diamondsDisplay.textContent = diamondCount;
  livesDisplay.textContent = lives;

  levelName.textContent = "LEVEL " + currentLevel;
  stageName.textContent =
    currentLevel === 1 ? "THE FIRST RESCUE" : "THE HAZARD RESCUE";

  stageProgress.textContent =
    "Stage " + (currentStage + 1) + " of " + getStages().length;

  progressFill.style.width =
    (currentStage / getStages().length * 100) + "%";

  document.getElementById("levelOneButton")
    .classList.toggle("active", currentLevel === 1);

  document.getElementById("levelTwoButton")
    .classList.toggle("active", currentLevel === 2);
}

// ============================================
// START / PAUSE / RESTART
// ============================================

function startGame() {
  if (gameOver) {
    restartGame();
    return;
  }

  if (levelComplete) {
    if (currentLevel === 1) {
      score = 0;
      diamondCount = 0;
      loadLevel(2);
    } else {
      score = 0;
      diamondCount = 0;
      loadLevel(1);
    }
    return;
  }

  if (currentStage > 0) {
    initializeStage();
  }

  started = true;
  paused = false;

  overlay.classList.add("hidden");

  if (currentLevel === 1 && currentStage === 0) {
    instruction.textContent =
      "Practice your swinging! Move left and right. Try reaching the glowing practice destination.";
  } else {
    instruction.textContent = getStage().guide;
  }

  updateInterface();
}

function pauseGame() {
  if (!started || gameOver || levelComplete) return;

  paused = !paused;

  if (paused) {
    overlayTitle.textContent = "Game Paused";
    overlayText.textContent =
      "Take a moment. Your pendulum is safely paused.";
    startButton.textContent = "Resume Game";
    overlay.classList.remove("hidden");
    document.getElementById("pauseButton").textContent = "Resume";
  } else {
    overlay.classList.add("hidden");
    document.getElementById("pauseButton").textContent = "Pause";
  }
}

function restartGame() {
  score = 0;
  rescueCount = 0;
  diamondCount = 0;
  lives = 3;

  currentStage = 0;

  started = false;
  paused = false;
  gameOver = false;
  levelComplete = false;

  leftPressed = false;
  rightPressed = false;

  initializeStage();

  overlayTitle.textContent = "Pendulum Rescue";
  overlayText.textContent =
    "Your mission begins again. Swing carefully and complete your rescues.";
  startButton.textContent = "Start Game";
  overlay.classList.remove("hidden");

  document.getElementById("pauseButton").textContent = "Pause";

  updateInterface();
}

function finishGameOver() {
  started = false;
  paused = false;
  gameOver = true;

  leftPressed = false;
  rightPressed = false;

  overlayTitle.textContent = "MISSION FAILED";
  overlayText.textContent =
    "You ran out of lives. Try again and watch the hazard movement carefully.";
  startButton.textContent = "Retry Mission";
  overlay.classList.remove("hidden");

  instruction.textContent =
    "Mission ended. Press Retry Mission to try again.";
}

// ============================================
// PARTICLE CELEBRATIONS
// ============================================

function createParticles(x, y, color, amount) {
  for (let i = 0; i < amount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1 + Math.random() * 4;

    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 35 + Math.random() * 20,
      color,
      size: 2 + Math.random() * 4
    });
  }
}

function updateParticles() {
  particles.forEach(particle => {
    particle.x += particle.vx;
    particle.y += particle.vy;
    particle.vy += 0.07;
    particle.life--;
  });

  particles = particles.filter(p => p.life > 0);
}

function drawParticles() {
  particles.forEach(particle => {
    ctx.globalAlpha = Math.max(0, particle.life / 55);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(
      particle.x,
      particle.y,
      particle.size,
      0,
      Math.PI * 2
    );
    ctx.fill();
  });

  ctx.globalAlpha = 1;
}

// ============================================
// BACKGROUND
// ============================================

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, 0, HEIGHT);

  if (currentLevel === 1) {
    gradient.addColorStop(0, "#b8e9ef");
    gradient.addColorStop(1, "#e4f5d8");
  } else {
    gradient.addColorStop(0, "#263c58");
    gradient.addColorStop(1, "#111e32");
  }

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  if (currentLevel === 1) {
    drawLevelOneBackground();
  } else {
    drawLevelTwoBackground();
  }

  drawGround();
}

function drawLevelOneBackground() {
  // Soft clouds
  ctx.fillStyle = "rgba(255,255,255,0.65)";

  drawCloud(170, 100);
  drawCloud(870, 115);
  drawCloud(370, 185);

  // Hills
  ctx.fillStyle = "#91d2ad";
  ctx.beginPath();
  ctx.moveTo(0, 475);
  ctx.quadraticCurveTo(230, 350, 460, 475);
  ctx.quadraticCurveTo(750, 355, 1100, 475);
  ctx.lineTo(1100, 560);
  ctx.lineTo(0, 560);
  ctx.fill();
}

function drawLevelTwoBackground() {
  // Industrial scenery
  ctx.fillStyle = "#304660";

  for (let x = 30; x < WIDTH; x += 150) {
    ctx.fillRect(x, 160, 70, 280);

    ctx.fillStyle = "#47627d";
    ctx.fillRect(x + 12, 180, 45, 12);
    ctx.fillRect(x + 12, 220, 45, 12);
    ctx.fillStyle = "#304660";
  }

  ctx.fillStyle = "#e6a64d";
  ctx.fillRect(0, 470, WIDTH, 6);

  ctx.fillStyle = "#f3c16b";
  for (let x = 0; x < WIDTH; x += 60) {
    ctx.fillRect(x, 485, 28, 5);
  }
}

function drawCloud(x, y) {
  ctx.beginPath();
  ctx.arc(x, y, 22, 0, Math.PI * 2);
  ctx.arc(x + 25, y - 9, 27, 0, Math.PI * 2);
  ctx.arc(x + 52, y, 20, 0, Math.PI * 2);
  ctx.fill();
}

function drawGround() {
  ctx.fillStyle =
    currentLevel === 1 ? "#77b98e" : "#364a61";

  ctx.fillRect(0, 505, WIDTH, 55);

  ctx.fillStyle =
    currentLevel === 1 ? "#a6d8a5" : "#71879c";

  ctx.fillRect(0, 505, WIDTH, 5);
}

// ============================================
// PENDULUM DRAWING
// ============================================

function drawPendulum() {
  const position = getPlatformPosition();

  // Support beam
  ctx.fillStyle =
    currentLevel === 1 ? "#5b7081" : "#8994a4";

  ctx.fillRect(pivot.x - 95, 30, 190, 15);

  // Support tower
  ctx.fillStyle =
    currentLevel === 1 ? "#71899b" : "#596c82";

  ctx.fillRect(pivot.x - 12, 40, 24, 35);

  // Rope
  ctx.strokeStyle = "#344c5e";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(pivot.x, pivot.y);
  ctx.lineTo(position.x, position.y);
  ctx.stroke();

  // Rope highlight
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pivot.x - 1, pivot.y);
  ctx.lineTo(position.x - 1, position.y);
  ctx.stroke();

  // Platform
  ctx.save();
  ctx.translate(position.x, position.y);
  ctx.rotate(-pendulum.angle);

  ctx.fillStyle = "#344b63";
  ctx.fillRect(
    -pendulum.platformWidth / 2,
    -pendulum.platformHeight / 2,
    pendulum.platformWidth,
    pendulum.platformHeight
  );

  ctx.fillStyle = "#73dfca";
  ctx.fillRect(
    -pendulum.platformWidth / 2,
    -pendulum.platformHeight / 2,
    pendulum.platformWidth,
    5
  );

  // Platform support blocks
  ctx.fillStyle = "#f4d16e";
  ctx.fillRect(-35, 5, 12, 9);
  ctx.fillRect(23, 5, 12, 9);

  ctx.restore();

  // Pivot joint
  ctx.fillStyle = "#f6d16c";
  ctx.beginPath();
  ctx.arc(pivot.x, pivot.y, 11, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#344b63";
  ctx.lineWidth = 3;
  ctx.stroke();

  // Invulnerability indicator
  if (invulnerableTimer > 0 && frame % 10 < 5) {
    ctx.strokeStyle = "#ff7676";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(position.x, position.y, 47, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// ============================================
// RESCUE DESTINATION
// ============================================

function drawTarget() {
  const targetAngle = getStage().targetAngle;

  const targetX =
    pivot.x + Math.sin(targetAngle) * pendulum.length;

  const targetY =
    pivot.y + Math.cos(targetAngle) * pendulum.length;

  const pulse = 1 + Math.sin(frame * 0.07) * 0.08;

  ctx.save();
  ctx.translate(targetX, targetY);
  ctx.scale(pulse, pulse);

  ctx.strokeStyle = "#f4a742";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 42, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "rgba(255, 221, 135, 0.35)";
  ctx.beginPath();
  ctx.arc(0, 0, 32, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#f4a742";
  ctx.fillRect(-30, 15, 60, 15);

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 12px Arial";
  ctx.textAlign = "center";
  ctx.fillText("RESCUE", 0, -52);

  ctx.restore();
}

// ============================================
// DIAMOND DRAWING
// ============================================

function drawDiamonds() {
  diamonds.forEach(diamond => {
    if (diamond.collected) return;

    const bob = Math.sin(frame * 0.06 + diamond.phase) * 6;
    const rotation = frame * 0.035 + diamond.phase;

    const x =
      pivot.x + Math.sin(diamond.angle) * pendulum.length;

    const y =
      pivot.y + Math.cos(diamond.angle) * pendulum.length + bob;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);

    ctx.shadowColor = "#5cf5ff";
    ctx.shadowBlur = 16;

    ctx.fillStyle = "#54e8f4";
    ctx.beginPath();
    ctx.moveTo(0, -diamond.radius);
    ctx.lineTo(diamond.radius, 0);
    ctx.lineTo(0, diamond.radius);
    ctx.lineTo(-diamond.radius, 0);
    ctx.closePath();
    ctx.fill();

    ctx.shadowBlur = 0;

    ctx.strokeStyle = "#e8ffff";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(-3, -3, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  });
}

// ============================================
// HAZARD DRAWING
// ============================================

function drawHazards() {
  hazards.forEach(hazard => {
    ctx.save();

    ctx.shadowColor = "#ff5c58";
    ctx.shadowBlur = 15;

    ctx.fillStyle = "#ef6262";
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

    ctx.strokeStyle = "#ffd0b7";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(hazard.x - 7, hazard.y - 5, 4, 0, Math.PI * 2);
    ctx.arc(hazard.x + 7, hazard.y - 5, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  });
}

// ============================================
// HUD INSIDE GAME
// ============================================

function drawGameLabels() {
  ctx.fillStyle =
    currentLevel === 1 ? "#29475b" : "#ffffff";

  ctx.font = "bold 17px Arial";
  ctx.textAlign = "left";

  ctx.fillText(
    currentLevel === 1
      ? "THE FIRST RESCUE"
      : "THE HAZARD RESCUE",
    25,
    35
  );

  ctx.font = "13px Arial";

  ctx.fillText(
    getStage().name,
    25,
    58
  );

  if (currentLevel === 1 && currentStage === 0) {
    ctx.fillStyle = "#29475b";
    ctx.fillText("PRACTICE AREA", 25, 82);
  }

  if (currentLevel === 2) {
    ctx.fillStyle = "#ffd17b";
    ctx.fillText("WATCH THE MOVING HAZARDS!", 25, 82);
  }
}

// ============================================
// TUTORIAL GUIDANCE
// ============================================

function drawTutorial() {
  if (currentLevel !== 1 || currentStage !== 0) return;

  ctx.fillStyle = "rgba(24, 48, 66, 0.86)";
  ctx.fillRect(745, 25, 320, 77);

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 13px Arial";
  ctx.textAlign = "left";
  ctx.fillText("SWING PRACTICE", 765, 50);

  ctx.font = "12px Arial";
  ctx.fillText("A / ←  Swing left", 765, 72);
  ctx.fillText("D / →  Swing right", 765, 90);
}

// ============================================
// TOAST MESSAGE
// ============================================

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimer);

  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 1900);
}

// ============================================
// MAIN DRAW
// ============================================

function drawGame() {
  ctx.clearRect(0, 0, WIDTH, HEIGHT);

  drawBackground();
  drawTarget();
  drawDiamonds();
  drawHazards();
  drawPendulum();
  drawParticles();
  drawGameLabels();
  drawTutorial();
}

// ============================================
// GAME LOOP
// ============================================

function gameLoop() {
  frame++;

  if (started && !paused && !gameOver && !levelComplete) {
    updatePhysics();
  }

  updateParticles();
  drawGame();

  requestAnimationFrame(gameLoop);
}

// ============================================
// KEYBOARD CONTROLS
// ============================================

document.addEventListener("keydown", event => {
  if (
    ["ArrowLeft", "ArrowRight", "Space"].includes(event.code)
  ) {
    event.preventDefault();
  }

  if (event.repeat && event.code === "Space") return;

  if (event.code === "ArrowLeft" || event.code === "KeyA") {
    leftPressed = true;
  }

  if (event.code === "ArrowRight" || event.code === "KeyD") {
    rightPressed = true;
  }

  if (event.code === "Space") {
    attemptRescue();
  }

  if (event.code === "KeyP") {
    pauseGame();
  }

  if (event.code === "KeyR") {
    restartGame();
  }
});

document.addEventListener("keyup", event => {
  if (event.code === "ArrowLeft" || event.code === "KeyA") {
    leftPressed = false;
  }

  if (event.code === "ArrowRight" || event.code === "KeyD") {
    rightPressed = false;
  }
});

window.addEventListener("blur", () => {
  leftPressed = false;
  rightPressed = false;
});

// ============================================
// BUTTON CONTROLS
// ============================================

function bindHoldButton(buttonId, direction) {
  const button = document.getElementById(buttonId);

  button.addEventListener("pointerdown", event => {
    event.preventDefault();

    if (!started || paused) return;

    if (direction === "left") leftPressed = true;
    if (direction === "right") rightPressed = true;

    button.setPointerCapture(event.pointerId);
  });

  const release = () => {
    if (direction === "left") leftPressed = false;
    if (direction === "right") rightPressed = false;
  };

  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
}

bindHoldButton("leftButton", "left");
bindHoldButton("rightButton", "right");

document.getElementById("rescueButton")
  .addEventListener("click", attemptRescue);

startButton.addEventListener("click", () => {
  if (paused) {
    paused = false;
    started = true;
    overlay.classList.add("hidden");
    document.getElementById("pauseButton").textContent = "Pause";
    return;
  }

  startGame();
});

document.getElementById("pauseButton")
  .addEventListener("click", pauseGame);

document.getElementById("restartButton")
  .addEventListener("click", restartGame);

document.getElementById("levelOneButton")
  .addEventListener("click", () => {
    score = 0;
    diamondCount = 0;
    loadLevel(1);
  });

document.getElementById("levelTwoButton")
  .addEventListener("click", () => {
    score = 0;
    diamondCount = 0;
    loadLevel(2);
  });

// ============================================
// INITIAL GAME SETUP
// ============================================

initializeStage();

overlayTitle.textContent = "Pendulum Rescue";
overlayText.textContent =
  "Control the swinging rescue platform. Learn the controls, complete rescue objectives and collect optional diamonds.";

startButton.textContent = "Start Game";

updateInterface();
drawGame();
requestAnimationFrame(gameLoop);

"use strict";

// ======================================================
// G0425 - PENDULUM RESCUE
// Performance HUD + Stars + Timer + Characters
// ======================================================

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const $ = id => document.getElementById(id);

const WIDTH = canvas.width;
const HEIGHT = canvas.height;

const pivot = { x: 550, y: 85 };

const pendulum = {
  length: 235,
  angle: 0.28,
  velocity: 0,
  acceleration: 0,
  gravity: 0.0019,
  damping: 0.997,
  controlForce: 0.000055,
  platformWidth: 105,
  platformHeight: 19
};

// ======================================================
// GAME STATE
// ======================================================

let score = 0;
let rescueCount = 0;
let diamondCount = 0;
let lives = 3;

let currentLevel = 1;
let currentStage = 0;

let started = false;
let paused = false;
let gameOver = false;
let levelComplete = false;

let leftPressed = false;
let rightPressed = false;

let frame = 0;
let remainingTime = 180;
let elapsedTime = 0;
let lastTime = 0;
let rescueCooldown = 0;
let invulnerableTimer = 0;

let accurateRescues = 0;
let failedAttempts = 0;
let completedRescues = new Set();

let particles = [];
let diamonds = [];
let hazards = [];
let clouds = [];
let backgroundParticles = [];
let toastTimeout = null;

// ======================================================
// LEVEL CONFIGURATION
// ======================================================

const levelOneStages = [
  {
    name: "Practice Swing",
    targetAngle: 0.68,
    tolerance: 0.23,
    maxSpeed: 0.055,
    diamonds: [-0.12, 0.37],
    guide: "Practice swinging! Move left and right to approach the glowing destination."
  },
  {
    name: "The First Rescue",
    targetAngle: -0.88,
    tolerance: 0.19,
    maxSpeed: 0.047,
    diamonds: [-0.43, 0.18],
    guide: "Your first rescue character is waiting on the LEFT. Align your platform and press Space."
  },
  {
    name: "The Final Rescue",
    targetAngle: 1.02,
    tolerance: 0.17,
    maxSpeed: 0.043,
    diamonds: [0.45, 0.78],
    guide: "The final rescue character is waiting on the RIGHT. Control your swing carefully!"
  }
];

const levelTwoStages = [
  {
    name: "Moving Hazard",
    targetAngle: -0.95,
    tolerance: 0.15,
    maxSpeed: 0.039,
    diamonds: [-0.35, 0.25],
    guide: "Watch the moving hazard. Wait for a safe opening before rescuing."
  },
  {
    name: "Competing Hazards",
    targetAngle: 0.93,
    tolerance: 0.14,
    maxSpeed: 0.036,
    diamonds: [0.35, -0.52],
    guide: "Two hazards are moving through the arena. Time your swing carefully."
  },
  {
    name: "The Final Challenge",
    targetAngle: -1.12,
    tolerance: 0.12,
    maxSpeed: 0.032,
    diamonds: [-0.7, 0.58],
    guide: "Final challenge! Avoid the hazards and reach the rescue destination accurately."
  }
];

function getStages() {
  return currentLevel === 1 ? levelOneStages : levelTwoStages;
}

function getStage() {
  return getStages()[currentStage];
}

// ======================================================
// PENDULUM POSITION
// ======================================================

function getPlatformPosition() {
  return {
    x: pivot.x + Math.sin(pendulum.angle) * pendulum.length,
    y: pivot.y + Math.cos(pendulum.angle) * pendulum.length
  };
}

function getTargetPosition() {
  const angle = getStage().targetAngle;

  return {
    x: pivot.x + Math.sin(angle) * pendulum.length,
    y: pivot.y + Math.cos(angle) * pendulum.length
  };
}

// ======================================================
// TIMER
// ======================================================

function formatTime(seconds) {
  const safeSeconds = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(safeSeconds / 60);
  const remaining = safeSeconds % 60;

  return String(minutes).padStart(2, "0") + ":" +
    String(remaining).padStart(2, "0");
}

function updateTimerDisplay() {
  $("timer").textContent = formatTime(remainingTime);

  $("timer").parentElement.classList.toggle(
    "urgent",
    remainingTime <= 30
  );
}

function updateTimer(deltaSeconds) {
  if (!started || paused || gameOver || levelComplete) return;

  remainingTime -= deltaSeconds;
  elapsedTime += deltaSeconds;

  if (remainingTime <= 0) {
    remainingTime = 0;
    updateTimerDisplay();
    finishGameOver("TIME'S UP!");
    return;
  }

  updateTimerDisplay();
}

// ======================================================
// SCORING
// ======================================================

function addScore(points, message) {
  score = Math.max(0, score + points);

  updateInterface();

  if (message) showToast(message);
}

function scoreRescue(accurate) {
  addScore(100, "RESCUE COMPLETE! +100");

  if (accurate) {
    accurateRescues++;
    addScore(50, "PERFECT POSITION! +50");
  }
}

function scoreDiamond() {
  diamondCount++;
  addScore(50, "DIAMOND COLLECTED! +50");
}

function scoreFailedAttempt() {
  failedAttempts++;
  addScore(-10, "FAILED ATTEMPT! -10");
}

// ======================================================
// STAGE INITIALIZATION
// ======================================================

function initializeStage() {
  const stage = getStage();

  pendulum.angle = 0.28;
  pendulum.velocity = 0;
  pendulum.acceleration = 0;

  rescueCooldown = 0;
  invulnerableTimer = 0;

  diamonds = stage.diamonds.map((angle, index) => ({
    angle,
    collected: false,
    phase: index * 2.5,
    radius: 12
  }));

  createHazards();

  instruction.textContent = stage.guide;

  updateInterface();
}

// ======================================================
// RESCUE CHARACTER
// ======================================================

let rescueCharacter = null;

function createRescueCharacter() {
  const target = getTargetPosition();

  rescueCharacter = {
    x: target.x,
    y: target.y - 32,
    rescued: false,
    celebration: 0,
    phase: Math.random() * 6
  };
}

function drawCharacter() {
  if (!rescueCharacter || rescueCharacter.rescued) return;

  const character = rescueCharacter;

  const bob = Math.sin(frame * 0.08 + character.phase) * 5;
  const blink = Math.sin(frame * 0.035 + character.phase) > 0.97;

  const x = character.x;
  const y = character.y + bob;

  // Waiting shadow
  ctx.fillStyle = "rgba(30,50,60,0.2)";
  ctx.beginPath();
  ctx.ellipse(x, y + 27, 18, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Body
  ctx.fillStyle = "#f5bd80";
  ctx.beginPath();
  ctx.arc(x, y, 14, 0, Math.PI * 2);
  ctx.fill();

  // Hair
  ctx.fillStyle = "#49344a";
  ctx.beginPath();
  ctx.arc(x, y - 6, 13, Math.PI, Math.PI * 2);
  ctx.fill();

  // Eyes
  ctx.fillStyle = "#28374a";

  if (!blink) {
    ctx.beginPath();
    ctx.arc(x - 5, y - 1, 1.8, 0, Math.PI * 2);
    ctx.arc(x + 5, y - 1, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Smile
  ctx.strokeStyle = "#9d4f4f";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x, y + 3, 4, 0.15, Math.PI - 0.15);
  ctx.stroke();

  // Clothes
  ctx.fillStyle = "#55b9d0";
  ctx.beginPath();
  ctx.roundRect(x - 11, y + 13, 22, 18, 6);
  ctx.fill();

  // Arms
  ctx.strokeStyle = "#f5bd80";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 10, y + 17);
  ctx.lineTo(x - 17, y + 23 + Math.sin(frame * 0.1) * 3);
  ctx.moveTo(x + 10, y + 17);
  ctx.lineTo(x + 17, y + 23 - Math.sin(frame * 0.1) * 3);
  ctx.stroke();

  // Waiting indicator
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 11px Arial";
  ctx.textAlign = "center";
  ctx.fillText("HELP!", x, y - 25);
}

function celebrateCharacter() {
  if (!rescueCharacter) return;

  rescueCharacter.rescued = true;
  rescueCharacter.celebration = 45;

  createParticles(
    rescueCharacter.x,
    rescueCharacter.y,
    "#ffe58a",
    30
  );
}

// ======================================================
// HAZARDS
// ======================================================

function createHazards() {
  hazards = [];

  if (currentLevel === 1) return;

  if (currentStage === 0) {
    hazards.push({
      x: 550, y: 340,
      baseX: 550, baseY: 340,
      rangeX: 170, rangeY: 0,
      speed: 0.018, phase: 0,
      radius: 23
    });
  }

  if (currentStage === 1) {
    hazards.push({
      x: 420, y: 330,
      baseX: 420, baseY: 330,
      rangeX: 125, rangeY: 0,
      speed: 0.023, phase: 0,
      radius: 22
    });

    hazards.push({
      x: 700, y: 390,
      baseX: 700, baseY: 390,
      rangeX: 0, rangeY: 85,
      speed: 0.021, phase: 2.2,
      radius: 25
    });
  }

  if (currentStage === 2) {
    hazards.push({
      x: 420, y: 335,
      baseX: 420, baseY: 335,
      rangeX: 135, rangeY: 0,
      speed: 0.025, phase: 1,
      radius: 23
    });

    hazards.push({
      x: 710, y: 340,
      baseX: 710, baseY: 340,
      rangeX: 0, rangeY: 95,
      speed: 0.025, phase: 3,
      radius: 24
    });
  }
}

function updateHazards() {
  hazards.forEach(hazard => {
    hazard.x = hazard.baseX +
      Math.sin(frame * hazard.speed + hazard.phase) * hazard.rangeX;

    hazard.y = hazard.baseY +
      Math.sin(frame * hazard.speed + hazard.phase) * hazard.rangeY;
  });
}

function drawHazards() {
  hazards.forEach(hazard => {
    ctx.save();

    // Warning ring
    ctx.strokeStyle = "rgba(255,120,100,0.25)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(hazard.x, hazard.y, hazard.radius + 12, 0, Math.PI * 2);
    ctx.stroke();

    // Hazard body
    ctx.shadowColor = "#ff5c58";
    ctx.shadowBlur = 13;
    ctx.fillStyle = "#ef6262";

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

    ctx.strokeStyle = "#ffd0b7";
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(hazard.x - 7, hazard.y - 5, 4, 0, Math.PI * 2);
    ctx.arc(hazard.x + 7, hazard.y - 5, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  });
}

// ======================================================
// PHYSICS
// ======================================================

function updatePhysics() {
  let control = 0;

  if (leftPressed) control -= 1;
  if (rightPressed) control += 1;

  pendulum.acceleration =
    -pendulum.gravity * Math.sin(pendulum.angle) +
    control * pendulum.controlForce;

  pendulum.velocity += pendulum.acceleration;
  pendulum.velocity *= pendulum.damping;
  pendulum.angle += pendulum.velocity;

  pendulum.angle = Math.max(
    -1.35,
    Math.min(1.35, pendulum.angle)
  );

  if (Math.abs(pendulum.angle) >= 1.35) {
    pendulum.velocity *= -0.35;
  }

  if (rescueCooldown > 0) rescueCooldown--;
  if (invulnerableTimer > 0) invulnerableTimer--;

  updateHazards();
  checkDiamondCollection();
  checkHazardCollisions();
}

// ======================================================
// DIAMONDS
// ======================================================

function checkDiamondCollection() {
  const position = getPlatformPosition();

  diamonds.forEach(diamond => {
    if (diamond.collected) return;

    const x =
      pivot.x + Math.sin(diamond.angle) * pendulum.length;

    const y =
      pivot.y + Math.cos(diamond.angle) * pendulum.length;

    if (Math.hypot(position.x - x, position.y - y) < 27) {
      diamond.collected = true;

      scoreDiamond();

      createParticles(x, y, "#70f4ff", 18);
    }
  });
}

function drawDiamonds() {
  diamonds.forEach(diamond => {
    if (diamond.collected) return;

    const bob = Math.sin(frame * 0.06 + diamond.phase) * 6;
    const rotation = frame * 0.035 + diamond.phase;

    const x =
      pivot.x + Math.sin(diamond.angle) * pendulum.length;

    const y =
      pivot.y + Math.cos(diamond.angle) * pendulum.length + bob;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);

    ctx.shadowColor = "#5cf5ff";
    ctx.shadowBlur = 15;

    ctx.fillStyle = "#54e8f4";
    ctx.beginPath();
    ctx.moveTo(0, -diamond.radius);
    ctx.lineTo(diamond.radius, 0);
    ctx.lineTo(0, diamond.radius);
    ctx.lineTo(-diamond.radius, 0);
    ctx.closePath();
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();
  });
}

// ======================================================
// COLLISIONS
// ======================================================

function checkHazardCollisions() {
  if (currentLevel !== 2 || invulnerableTimer > 0) return;

  const position = getPlatformPosition();

  for (const hazard of hazards) {
    const distance = Math.hypot(
      position.x - hazard.x,
      position.y - hazard.y
    );

    if (distance < hazard.radius + 34) {
      handleHazardCollision();
      break;
    }
  }
}

function handleHazardCollision() {
  lives--;
  invulnerableTimer = 100;

  pendulum.angle = 0.28;
  pendulum.velocity = 0;

  leftPressed = false;
  rightPressed = false;

  addScore(-25, "HAZARD HIT! -25");

  createParticles(
    getPlatformPosition().x,
    getPlatformPosition().y,
    "#ff7777",
    20
  );

  if (lives <= 0) {
    finishGameOver("MISSION FAILED");
  }
}

// ======================================================
// RESCUE
// ======================================================

function attemptRescue() {
  if (!started || paused || gameOver || levelComplete) return;
  if (rescueCooldown > 0) return;

  rescueCooldown = 35;

  const stage = getStage();
  const difference = Math.abs(
    pendulum.angle - stage.targetAngle
  );

  const speed = Math.abs(pendulum.velocity);

  const aligned = difference <= stage.tolerance;
  const slowEnough = speed <= stage.maxSpeed;

  if (aligned && slowEnough) {
    completeRescue(true);
  } else if (aligned && !slowEnough) {
    showToast("GOOD POSITION! SLOW DOWN");
    instruction.textContent =
      "You are close! Allow the platform to slow down before rescuing.";
  } else {
    scoreFailedAttempt();
    showToast("NOT ALIGNED! TRY AGAIN");
    instruction.textContent =
      "Move closer to the character's destination before pressing Space.";
  }
}

function completeRescue(accurate) {
  const rescueKey = currentLevel + "-" + currentStage;

  // Prevent duplicate rewards.
  if (completedRescues.has(rescueKey)) return;

  completedRescues.add(rescueKey);

  scoreRescue(accurate);
  rescueCount++;

  const position = getPlatformPosition();

  celebrateCharacter();

  createParticles(position.x, position.y, "#ffe58a", 35);
  createParticles(position.x, position.y, "#75e8d5", 22);

  showToast("RESCUE SUCCESSFUL!");

  updateInterface();

  started = false;
  leftPressed = false;
  rightPressed = false;

  if (currentStage < getStages().length - 1) {
    currentStage++;

    overlayTitle.textContent = "RESCUE SUCCESSFUL!";
    overlayText.textContent =
      "Wonderful work! The next rescue character is waiting. Continue your mission.";
    $("resultStars").textContent = "";
    $("resultDetails").textContent = "";
    startButtonText("Next Rescue");
    overlay.classList.remove("hidden");

    instruction.textContent =
      "Rescue completed! Start the next stage when ready.";
  } else {
    completeLevel();
  }
}

// ======================================================
// STAR REWARD SYSTEM
// ======================================================

function calculateStars() {
  const stages = getStages().length;
  const rescueRatio = rescueCount / stages;
  const accuracyRatio = rescueCount > 0
    ? accurateRescues / rescueCount
    : 0;

  const diamondsCollected = diamondCount;

  const fastFinish = elapsedTime <= 120;

  let stars = 0;

  // Completing all rescue objectives is required for any stars.
  if (rescueRatio < 1) return 0;

  stars = 1;

  // Second star: strong accuracy or optional diamond collection.
  if (accuracyRatio >= 0.66 || diamondsCollected >= 2) {
    stars = 2;
  }

  // Third star: excellent accuracy, diamonds and quick completion.
  if (
    accuracyRatio >= 0.9 &&
    diamondsCollected >= 3 &&
    fastFinish
  ) {
    stars = 3;
  }

  return stars;
}

function calculatePerformanceBonus() {
  let bonus = 0;

  if (elapsedTime <= 60) bonus += 150;
  else if (elapsedTime <= 90) bonus += 100;
  else if (elapsedTime <= 120) bonus += 50;

  if (failedAttempts === 0) bonus += 75;

  return bonus;
}

function showStarCelebration(stars) {
  $("resultStars").innerHTML = "";

  for (let i = 0; i < 3; i++) {
    const star = document.createElement("span");

    star.textContent = "★";
    star.className = i < stars ? "earned" : "empty";
    star.style.animationDelay = (i * 0.3) + "s";

    $("resultStars").appendChild(star);
  }
}

// ======================================================
// LEVEL COMPLETION
// ======================================================

function completeLevel() {
  levelComplete = true;
  started = false;

  const stars = calculateStars();
  const performanceBonus = calculatePerformanceBonus();

  addScore(performanceBonus);

  overlayTitle.textContent = "LEVEL " + currentLevel + " COMPLETE!";
  overlayText.textContent =
    "All rescue objectives completed! Here is your performance reward.";

  showStarCelebration(stars);

  $("resultDetails").textContent =
    "Final time: " + formatTime(elapsedTime) +
    " • Performance bonus: +" + performanceBonus;

  startButtonText(
    currentLevel === 1 ? "Unlock Level 2" : "Play Again"
  );

  overlay.classList.remove("hidden");

  instruction.textContent =
    "Excellent work! You completed all rescue objectives and earned " +
    stars + " star(s).";

  updateInterface();

  // Celebration burst
  createParticles(550, 250, "#ffe58a", 60);
  createParticles(400, 270, "#74e5d4", 30);
  createParticles(700, 270, "#77c8ff", 30);
}

// ======================================================
// GAME OVER
// ======================================================

function finishGameOver(message) {
  started = false;
  paused = false;
  gameOver = true;

  leftPressed = false;
  rightPressed = false;

  overlayTitle.textContent = message;
  overlayText.textContent =
    "Your mission ended. Your final score is " + score +
    ". You can restart and try again.";

  $("resultStars").textContent = "";
  $("resultDetails").textContent =
    "Time played: " + formatTime(elapsedTime);

  startButtonText("Retry Mission");
  overlay.classList.remove("hidden");

  instruction.textContent =
    "Mission ended. Restart to try again.";

  updateInterface();
}

// ======================================================
// LEVEL MANAGEMENT
// ======================================================

function resetGameState(level) {
  currentLevel = level;
  currentStage = 0;

  score = 0;
  rescueCount = 0;
  diamondCount = 0;
  lives = 3;

  elapsedTime = 0;
  remainingTime = 180;

  accurateRescues = 0;
  failedAttempts = 0;

  completedRescues.clear();

  started = false;
  paused = false;
  gameOver = false;
  levelComplete = false;

  leftPressed = false;
  rightPressed = false;

  particles = [];

  initializeStage();

  overlayTitle.textContent =
    level === 1 ? "The First Rescue" : "The Hazard Rescue";

  overlayText.textContent =
    level === 1
      ? "Learn the controls and complete three beginner-friendly rescue objectives."
      : "Avoid moving hazards and complete three challenging rescue objectives.";

  $("resultStars").textContent = "";
  $("resultDetails").textContent = "";

  startButtonText("Start Game");
  overlay.classList.remove("hidden");

  updateInterface();
  updateTimerDisplay();
}

function loadNextStage() {
  initializeStage();
  createRescueCharacter();

  overlayTitle.textContent = "NEXT RESCUE";
  overlayText.textContent =
    "A new rescue character is waiting. Keep controlling your pendulum.";

  $("resultStars").textContent = "";
  $("resultDetails").textContent = "";

  startButtonText("Continue");
  overlay.classList.remove("hidden");

  updateInterface();
}

function startGame() {
  if (gameOver) {
    resetGameState(currentLevel);
    return;
  }

  if (levelComplete) {
    if (currentLevel === 1) {
      resetGameState(2);
    } else {
      resetGameState(1);
    }
    return;
  }

  started = true;
  paused = false;

  lastTime = performance.now();

  overlay.classList.add("hidden");

  instruction.textContent = getStage().guide;

  updateInterface();
}

function pauseGame() {
  if (gameOver || levelComplete) return;

  if (!started && !paused) return;

  if (!paused) {
    paused = true;
    started = false;

    leftPressed = false;
    rightPressed = false;

    overlayTitle.textContent = "GAME PAUSED";
    overlayText.textContent =
      "Your pendulum and timer are paused. Continue whenever you're ready.";

    startButtonText("Resume Game");
    overlay.classList.remove("hidden");

    $("pauseButton").textContent = "▶ Resume";
  } else {
    paused = false;
    started = true;

    lastTime = performance.now();

    overlay.classList.add("hidden");

    $("pauseButton").textContent = "Ⅱ Pause";
  }
}

function restartGame() {
  resetGameState(currentLevel);
  $("pauseButton").textContent = "Ⅱ Pause";
}

// ======================================================
// HUD
// ======================================================

function updateInterface() {
  $("score").textContent = score;
  $("rescues").textContent =
    rescueCount + " / " + getStages().length;

  $("diamonds").textContent = diamondCount;
  $("hudLevel").textContent = currentLevel;

  $("levelTitle").textContent =
    currentLevel === 1 ? "THE FIRST RESCUE" : "THE HAZARD RESCUE";

  $("stageName").textContent = getStage().name;

  $("stageProgress").textContent =
    "Stage " + (currentStage + 1) +
    " / " + getStages().length;

  $("progressFill").style.width =
    (rescueCount / getStages().length * 100) + "%";

  const stars = calculateStars();

  $("starProgress").textContent =
    "★".repeat(stars) + "☆".repeat(3 - stars);

  $("levelOneButton").classList.toggle(
    "active",
    currentLevel === 1
  );

  $("levelTwoButton").classList.toggle(
    "active",
    currentLevel === 2
  );

  updateTimerDisplay();
}

// ======================================================
// BUTTON HELPERS
// ======================================================

function startButtonText(text) {
  $("startButton").textContent = text;
}

function showToast(message) {
  $("toast").textContent = message;
  $("toast").classList.add("show");

  clearTimeout(toastTimeout);

  toastTimeout = setTimeout(() => {
    $("toast").classList.remove("show");
  }, 1800);
}

// ======================================================
// ENVIRONMENT INITIALIZATION
// ======================================================

function initializeEnvironment() {
  clouds = [
    { x: 130, y: 100, speed: 0.18, size: 1 },
    { x: 440, y: 150, speed: 0.12, size: 0.8 },
    { x: 840, y: 105, speed: 0.15, size: 1.1 }
  ];

  backgroundParticles = [];

  for (let i = 0; i < 35; i++) {
    backgroundParticles.push({
      x: Math.random() * WIDTH,
      y: Math.random() * HEIGHT,
      speed: 0.2 + Math.random() * 0.5,
      size: 1 + Math.random() * 2,
      phase: Math.random() * 6
    });
  }
}

function updateEnvironment() {
  clouds.forEach(cloud => {
    cloud.x += cloud.speed;

    if (cloud.x > WIDTH + 100) {
      cloud.x = -100;
    }
  });

  backgroundParticles.forEach(particle => {
    particle.y -= particle.speed;

    particle.x += Math.sin(
      frame * 0.01 + particle.phase
    ) * 0.2;

    if (particle.y < -10) {
      particle.y = HEIGHT + 10;
      particle.x = Math.random() * WIDTH;
    }
  });
}

// ======================================================
// BACKGROUND DRAWING
// ======================================================

function drawCloud(cloud) {
  const size = cloud.size;

  ctx.fillStyle =
    currentLevel === 1
      ? "rgba(255,255,255,0.58)"
      : "rgba(174,194,219,0.13)";

  ctx.beginPath();
  ctx.arc(cloud.x, cloud.y, 20 * size, 0, Math.PI * 2);
  ctx.arc(cloud.x + 23 * size, cloud.y - 9 * size,
    26 * size, 0, Math.PI * 2);
  ctx.arc(cloud.x + 51 * size, cloud.y,
    19 * size, 0, Math.PI * 2);
  ctx.fill();
}

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, 0, HEIGHT);

  if (currentLevel === 1) {
    gradient.addColorStop(0, "#a8dfea");
    gradient.addColorStop(1, "#e5f5d9");
  } else {
    gradient.addColorStop(0, "#263c58");
    gradient.addColorStop(1, "#111e32");
  }

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  if (currentLevel === 1) {
    // Distant parallax hills
    ctx.fillStyle = "#b0dfbd";
    ctx.beginPath();
    ctx.moveTo(0, 390);
    ctx.quadraticCurveTo(260, 270, 540, 390);
    ctx.quadraticCurveTo(850, 270, WIDTH, 390);
    ctx.lineTo(WIDTH, HEIGHT);
    ctx.lineTo(0, HEIGHT);
    ctx.fill();

    ctx.fillStyle = "#91d2ad";
    ctx.beginPath();
    ctx.moveTo(0, 455);
    ctx.quadraticCurveTo(230, 360, 460, 455);
    ctx.quadraticCurveTo(760, 355, WIDTH, 455);
    ctx.lineTo(WIDTH, HEIGHT);
    ctx.lineTo(0, HEIGHT);
    ctx.fill();

    clouds.forEach(drawCloud);
  } else {
    // Industrial background
    ctx.fillStyle = "#304660";

    for (let x = 25; x < WIDTH; x += 150) {
      ctx.fillRect(x, 160, 70, 280);

      ctx.fillStyle = "#47627d";
      ctx.fillRect(x + 12, 180, 45, 12);
      ctx.fillRect(x + 12, 220, 45, 12);

      ctx.fillStyle = "#304660";
    }

    clouds.forEach(drawCloud);
  }

  // Gentle floating environmental particles
  backgroundParticles.forEach(particle => {
    ctx.globalAlpha = 0.35;
    ctx.fillStyle =
      currentLevel === 1 ? "#ffffff" : "#9fc9e9";

    ctx.beginPath();
    ctx.arc(
      particle.x,
      particle.y,
      particle.size,
      0,
      Math.PI * 2
    );
    ctx.fill();
  });

  ctx.globalAlpha = 1;

  // Ground
  ctx.fillStyle =
    currentLevel === 1 ? "#77b98e" : "#364a61";

  ctx.fillRect(0, 505, WIDTH, 55);

  ctx.fillStyle =
    currentLevel === 1 ? "#a6d8a5" : "#71879c";

  ctx.fillRect(0, 505, WIDTH, 5);
}

// ======================================================
// TARGET DRAWING
// ======================================================

function drawTarget() {
  const target = getTargetPosition();
  const pulse = 1 + Math.sin(frame * 0.07) * 0.08;

  ctx.save();
  ctx.translate(target.x, target.y);
  ctx.scale(pulse, pulse);

  ctx.strokeStyle = "#f4a742";
  ctx.lineWidth = 4;

  ctx.beginPath();
  ctx.arc(0, 0, 42, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "rgba(255,221,135,0.25)";
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#f4a742";
  ctx.fillRect(-30, 15, 60, 15);

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 12px Arial";
  ctx.textAlign = "center";
  ctx.fillText("RESCUE", 0, -52);

  ctx.restore();
}

// ======================================================
// PENDULUM DRAWING
// ======================================================

function drawPendulum() {
  const position = getPlatformPosition();

  // Support beam
  ctx.fillStyle =
    currentLevel === 1 ? "#5b7081" : "#8994a4";

  ctx.fillRect(pivot.x - 95, 30, 190, 15);

  // Support tower
  ctx.fillStyle =
    currentLevel === 1 ? "#71899b" : "#596c82";

  ctx.fillRect(pivot.x - 12, 40, 24, 35);

  // Rope
  ctx.strokeStyle = "#344c5e";
  ctx.lineWidth = 5;

  ctx.beginPath();
  ctx.moveTo(pivot.x, pivot.y);
  ctx.lineTo(position.x, position.y);
  ctx.stroke();

  // Subtle rope highlight
  ctx.strokeStyle = "rgba(255,255,255,0.35)";
  ctx.lineWidth = 1;

  ctx.beginPath();
  ctx.moveTo(pivot.x - 1, pivot.y);
  ctx.lineTo(position.x - 1, position.y);
  ctx.stroke();

  // Rescue platform
  ctx.save();
  ctx.translate(position.x, position.y);
  ctx.rotate(-pendulum.angle);

  ctx.fillStyle = "#344b63";
  ctx.fillRect(
    -pendulum.platformWidth / 2,
    -pendulum.platformHeight / 2,
    pendulum.platformWidth,
    pendulum.platformHeight
  );

  ctx.fillStyle = "#73dfca";
  ctx.fillRect(
    -pendulum.platformWidth / 2,
    -pendulum.platformHeight / 2,
    pendulum.platformWidth,
    5
  );

  ctx.fillStyle = "#f4d16e";
  ctx.fillRect(-35, 5, 12, 9);
  ctx.fillRect(23, 5, 12, 9);

  ctx.restore();

  // Fixed pivot
  ctx.fillStyle = "#f6d16c";
  ctx.beginPath();
  ctx.arc(pivot.x, pivot.y, 11, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#344b63";
  ctx.lineWidth = 3;
  ctx.stroke();

  // Collision feedback
  if (invulnerableTimer > 0 && frame % 10 < 5) {
    ctx.strokeStyle = "#ff7676";
    ctx.lineWidth = 4;

    ctx.beginPath();
    ctx.arc(position.x, position.y, 47, 0, Math.PI * 2);
    ctx.stroke();
  }
}

// ======================================================
// PARTICLES
// ======================================================

function createParticles(x, y, color, amount) {
  for (let i = 0; i < amount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1 + Math.random() * 4;

    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 35 + Math.random() * 20,
      color,
      size: 2 + Math.random() * 4
    });
  }
}

function updateParticles() {
  particles.forEach(particle => {
    particle.x += particle.vx;
    particle.y += particle.vy;
    particle.vy += 0.07;
    particle.life--;
  });

  particles = particles.filter(p => p.life > 0);
}

function drawParticles() {
  particles.forEach(particle => {
    ctx.globalAlpha = Math.max(0, particle.life / 55);
    ctx.fillStyle = particle.color;

    ctx.beginPath();
    ctx.arc(
      particle.x,
      particle.y,
      particle.size,
      0,
      Math.PI * 2
    );
    ctx.fill();
  });

  ctx.globalAlpha = 1;
}

// ======================================================
// GAME LABELS
// ======================================================

function drawGameLabels() {
  ctx.fillStyle =
    currentLevel === 1 ? "#29475b" : "#ffffff";

  ctx.font = "bold 17px Arial";
  ctx.textAlign = "left";

  ctx.fillText(
    currentLevel === 1
      ? "THE FIRST RESCUE"
      : "THE HAZARD RESCUE",
    25,
    35
  );

  ctx.font = "13px Arial";
  ctx.fillText(getStage().name, 25, 58);

  if (currentLevel === 2) {
    ctx.fillStyle = "#ffd17b";
    ctx.fillText("WATCH THE MOVING HAZARDS!", 25, 82);
  }
}

// ======================================================
// MAIN RENDER
// ======================================================

function drawGame() {
  ctx.clearRect(0, 0, WIDTH, HEIGHT);

  drawBackground();
  drawTarget();
  drawDiamonds();
  drawHazards();
  drawCharacter();
  drawPendulum();
  drawParticles();
  drawGameLabels();
}

// ======================================================
// MAIN GAME LOOP
// ======================================================

function gameLoop(timestamp) {
  frame++;

  if (!lastTime) lastTime = timestamp;

  const deltaSeconds = Math.min(
    (timestamp - lastTime) / 1000,
    0.05
  );

  lastTime = timestamp;

  if (started && !paused && !gameOver && !levelComplete) {
    updateTimer(deltaSeconds);

    if (started) {
      updatePhysics();
    }
  }

  updateEnvironment();
  updateParticles();

  drawGame();

  requestAnimationFrame(gameLoop);
}

// ======================================================
// KEYBOARD CONTROLS
// ======================================================

document.addEventListener("keydown", event => {
  if (["ArrowLeft", "ArrowRight", "Space"].includes(event.code)) {
    event.preventDefault();
  }

  if (event.repeat && event.code === "Space") return;

  if (event.code === "ArrowLeft" || event.code === "KeyA") {
    leftPressed = true;
  }

  if (event.code === "ArrowRight" || event.code === "KeyD") {
    rightPressed = true;
  }

  if (event.code === "Space") {
    attemptRescue();
  }

  if (event.code === "KeyP") {
    pauseGame();
  }

  if (event.code === "KeyR") {
    restartGame();
  }
});

document.addEventListener("keyup", event => {
  if (event.code === "ArrowLeft" || event.code === "KeyA") {
    leftPressed = false;
  }

  if (event.code === "ArrowRight" || event.code === "KeyD") {
    rightPressed = false;
  }
});

window.addEventListener("blur", () => {
  leftPressed = false;
  rightPressed = false;
});

// ======================================================
// TOUCH AND MOUSE CONTROLS
// ======================================================

function bindHoldButton(buttonId, direction) {
  const button = $(buttonId);

  button.addEventListener("pointerdown", event => {
    event.preventDefault();

    if (!started || paused) return;

    if (direction === "left") leftPressed = true;
    if (direction === "right") rightPressed = true;

    button.setPointerCapture(event.pointerId);
  });

  const release = () => {
    if (direction === "left") leftPressed = false;
    if (direction === "right") rightPressed = false;
  };

  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
}

bindHoldButton("leftButton", "left");
bindHoldButton("rightButton", "right");

$("rescueButton").addEventListener("click", attemptRescue);
$("pauseButton").addEventListener("click", pauseGame);
$("restartButton").addEventListener("click", restartGame);

$("startButton").addEventListener("click", () => {
  if (paused) {
    pauseGame();
    return;
  }

  if (currentStage > 0 && !gameOver && !levelComplete) {
    startGame();
    return;
  }

  startGame();
});

$("levelOneButton").addEventListener("click", () => {
  resetGameState(1);
});

$("levelTwoButton").addEventListener("click", () => {
  resetGameState(2);
});

// ======================================================
// INITIAL SETUP
// ======================================================

function initialSetup() {
  initializeEnvironment();

  initializeStage();
  createRescueCharacter();

  updateInterface();
  updateTimerDisplay();

  overlayTitle.textContent = "Pendulum Rescue";
  overlayText.textContent =
    "Swing the rescue platform, save the waiting characters, collect diamonds and earn up to three stars.";

  startButtonText("Start Game");

  requestAnimationFrame(gameLoop);
}

initialSetup();
