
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
