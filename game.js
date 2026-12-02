const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// HUD Elements
const levelDisplay = document.getElementById('level-display');
const rescuedDisplay = document.getElementById('rescued-display');
const scoreDisplay = document.getElementById('score-display');
const timerDisplay = document.getElementById('timer-display');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayMessage = document.getElementById('overlay-message');
const actionBtn = document.getElementById('action-btn');

// Resize canvas to full laptop viewport
function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// Input state
const keys = {
  ArrowLeft: false,
  ArrowRight: false,
  ArrowUp: false,
  ArrowDown: false,
  Space: false
};

window.addEventListener('keydown', (e) => {
  if (e.code in keys) keys[e.code] = true;
});

window.addEventListener('keyup', (e) => {
  if (e.code in keys) keys[e.code] = false;
});

// Level configurations (normalized coordinates 0.0 - 1.0 for responsive scaling)
const LEVELS = [
  {
    timeLimit: 60,
    minLength: 140,
    maxLength: 420,
    gravity: 0.45,
    safeZone: { xRatio: 0.12, yRatio: 0.78, width: 140, height: 24 },
    ledges: [
      { xRatio: 0.78, yRatio: 0.65, width: 110, height: 20, hasSurvivor: true },
      { xRatio: 0.85, yRatio: 0.42, width: 110, height: 20, hasSurvivor: true }
    ],
    hazards: []
  },
  {
    timeLimit: 55,
    minLength: 130,
    maxLength: 450,
    gravity: 0.5,
    safeZone: { xRatio: 0.10, yRatio: 0.80, width: 130, height: 24 },
    ledges: [
      { xRatio: 0.72, yRatio: 0.72, width: 100, height: 20, hasSurvivor: true },
      { xRatio: 0.86, yRatio: 0.55, width: 100, height: 20, hasSurvivor: true },
      { xRatio: 0.65, yRatio: 0.40, width: 100, height: 20, hasSurvivor: true }
    ],
    hazards: [
      { xRatio: 0.50, yRatio: 0.58, radius: 22 }
    ]
  }
];

// Game State
let currentLevelIndex = 0;
let score = 0;
let timeLeft = 60;
let gameState = 'START'; // START, PLAYING, LEVEL_CLEAR, GAME_OVER, VICTORY
let lastTimestamp = 0;
let timerAccumulator = 0;

// Pendulum & Platform State
const pendulum = {
  pivotX: canvas.width / 2,
  pivotY: 90,
  length: 260,
  angle: 0.35,        // radians from vertical
  angularVel: 0,
  angularAcc: 0,
  damping: 0.995,
  platformWidth: 110,
  platformHeight: 18,
  platX: 0,
  platY: 0,
  carrying: false
};

let activeLedges = [];
let activeHazards = [];
let activeSafeZone = {};
let totalSurvivors = 0;
let rescuedCount = 0;

function loadLevel(index) {
  const cfg = LEVELS[index];
  timeLeft = cfg.timeLimit;
  timerAccumulator = 0;

  pendulum.pivotX = canvas.width * 0.5;
  pendulum.pivotY = 90;
  pendulum.length = 250;
  pendulum.angle = 0.25;
  pendulum.angularVel = 0;
  pendulum.carrying = false;

  activeSafeZone = {
    x: canvas.width * cfg.safeZone.xRatio,
    y: canvas.height * cfg.safeZone.yRatio,
    width: cfg.safeZone.width,
    height: cfg.safeZone.height
  };

  activeLedges = cfg.ledges.map((l) => ({
    x: canvas.width * l.xRatio,
    y: canvas.height * l.yRatio,
    width: l.width,
    height: l.height,
    hasSurvivor: l.hasSurvivor
  }));

  activeHazards = cfg.hazards.map((h) => ({
    x: canvas.width * h.xRatio,
    y: canvas.height * h.yRatio,
    radius: h.radius
  }));

  totalSurvivors = activeLedges.filter((l) => l.hasSurvivor).length;
  rescuedCount = 0;
  updateHUD();
}

function updateHUD() {
  levelDisplay.textContent = currentLevelIndex + 1;
  rescuedDisplay.textContent = `${rescuedCount}/${totalSurvivors}`;
  scoreDisplay.textContent = score;
  timerDisplay.textContent = Math.ceil(timeLeft);
}

function showOverlay(title, msg, btnText) {
  overlayTitle.textContent = title;
  overlayMessage.textContent = msg;
  actionBtn.textContent = btnText;
  overlay.classList.remove('hidden');
}

actionBtn.addEventListener('click', () => {
  overlay.classList.add('hidden');
  if (gameState === 'START' || gameState === 'GAME_OVER' || gameState === 'VICTORY') {
    currentLevelIndex = 0;
    score = 0;
    loadLevel(currentLevelIndex);
    gameState = 'PLAYING';
  } else if (gameState === 'LEVEL_CLEAR') {
    currentLevelIndex++;
    loadLevel(currentLevelIndex);
    gameState = 'PLAYING';
  }
});

// 1. Pendulum Physics & 2. Player Controls & 3. Platform Movement
function updatePhysics(dt) {
  const cfg = LEVELS[currentLevelIndex];
  pendulum.pivotX = canvas.width * 0.5;

  // Player swing pumping
  const pumpForce = 0.0018;
  if (keys.ArrowLeft) pendulum.angularVel += pumpForce;
  if (keys.ArrowRight) pendulum.angularVel -= pumpForce;

  // Rope reel in / out
  const reelSpeed = 220 * dt;
  if (keys.ArrowUp) {
    pendulum.length = Math.max(cfg.minLength, pendulum.length - reelSpeed);
  }
  if (keys.ArrowDown) {
    pendulum.length = Math.min(cfg.maxLength, pendulum.length + reelSpeed);
  }

  // Stabilizer brake
  if (keys.Space) {
    pendulum.angularVel *= 0.92;
  }

  // Standard pendulum equation: alpha = -(g / L) * sin(theta)
  pendulum.angularAcc = (-cfg.gravity / pendulum.length) * Math.sin(pendulum.angle);
  pendulum.angularVel += pendulum.angularAcc;
  pendulum.angularVel *= pendulum.damping;
  pendulum.angle += pendulum.angularVel;

  // Compute platform world coordinates (remains horizontal for rescue stability)
  pendulum.platX = pendulum.pivotX + pendulum.length * Math.sin(pendulum.angle);
  pendulum.platY = pendulum.pivotY + pendulum.length * Math.cos(pendulum.angle);
}

// 4. Collision Detection
function checkCollisions() {
  const pLeft = pendulum.platX - pendulum.platformWidth / 2;
  const pRight = pendulum.platX + pendulum.platformWidth / 2;
  const pTop = pendulum.platY - pendulum.platformHeight / 2;
  const pBottom = pendulum.platY + pendulum.platformHeight / 2;

  // Pickup survivor from ledges
  if (!pendulum.carrying) {
    for (const ledge of activeLedges) {
      if (!ledge.hasSurvivor) continue;
      const survivorX = ledge.x + ledge.width / 2;
      const survivorY = ledge.y - 16;

      if (
        survivorX >= pLeft &&
        survivorX <= pRight &&
        Math.abs(pBottom - ledge.y) < 28
      ) {
        ledge.hasSurvivor = false;
        pendulum.carrying = true;
        score += 100;
        updateHUD();
        break;
      }
    }
  }

  // Drop-off survivor at Safe Zone
  if (pendulum.carrying) {
    const inSafeX = pRight >= activeSafeZone.x && pLeft <= activeSafeZone.x + activeSafeZone.width;
    const inSafeY = Math.abs(pBottom - activeSafeZone.y) < 30;

    if (inSafeX && inSafeY) {
      pendulum.carrying = false;
      rescuedCount++;
      score += 250;
      updateHUD();

      if (rescuedCount >= totalSurvivors) {
        score += Math.ceil(timeLeft) * 10;
        updateHUD();
        if (currentLevelIndex + 1 < LEVELS.length) {
          gameState = 'LEVEL_CLEAR';
          showOverlay(
            `Level ${currentLevelIndex + 1} Complete!`,
            `All survivors rescued! Time bonus awarded. Current Score: ${score}`,
            'Next Level'
          );
        } else {
          gameState = 'VICTORY';
          showOverlay(
            'Mission Accomplished!',
            `You rescued everyone across all levels! Final Score: ${score}`,
            'Play Again'
          );
        }
      }
    }
  }

  // Hazard collision check
  for (const h of activeHazards) {
    const closestX = Math.max(pLeft, Math.min(h.x, pRight));
    const closestY = Math.max(pTop, Math.min(h.y, pBottom));
    const dx = h.x - closestX;
    const dy = h.y - closestY;

    if (dx * dx + dy * dy < h.radius * h.radius) {
      gameState = 'GAME_OVER';
      showOverlay(
        'Platform Damaged!',
        'You hit an aerial hazard. Keep the swing controlled and try again.',
        'Retry Mission'
      );
    }
  }
}

// Rendering
function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Draw Safe Zone
  ctx.fillStyle = '#10b981';
  ctx.fillRect(activeSafeZone.x, activeSafeZone.y, activeSafeZone.width, activeSafeZone.height);
  ctx.fillStyle = '#ecfdf5';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SAFE ZONE', activeSafeZone.x + activeSafeZone.width / 2, activeSafeZone.y + 16);

  // Draw Ledges & Waiting Survivors
  for (const ledge of activeLedges) {
    ctx.fillStyle = '#64748b';
    ctx.fillRect(ledge.x, ledge.y, ledge.width, ledge.height);

    if (ledge.hasSurvivor) {
      drawSurvivor(ledge.x + ledge.width / 2, ledge.y);
    }
  }

  // Draw Hazards
  for (const h of activeHazards) {
    ctx.beginPath();
    ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
    ctx.fillStyle = '#ef4444';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#fca5a5';
    ctx.stroke();
  }

  // Draw Pendulum Pivot & Cable
  ctx.beginPath();
  ctx.moveTo(pendulum.pivotX, pendulum.pivotY);
  ctx.lineTo(pendulum.platX, pendulum.platY);
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#94a3b8';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(pendulum.pivotX, pendulum.pivotY, 8, 0, Math.PI * 2);
  ctx.fillStyle = '#38bdf8';
  ctx.fill();

  // Draw Rescue Platform
  const pLeft = pendulum.platX - pendulum.platformWidth / 2;
  const pTop = pendulum.platY - pendulum.platformHeight / 2;
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.roundRect(pLeft, pTop, pendulum.platformWidth, pendulum.platformHeight, 6);
  ctx.fill();

  // Draw Passenger on Platform if carrying
  if (pendulum.carrying) {
    drawSurvivor(pendulum.platX, pTop);
  }
}

function drawSurvivor(x, feetY) {
  // Body
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(x - 7, feetY - 22, 14, 16);
  // Head
  ctx.beginPath();
  ctx.arc(x, feetY - 28, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#fde047';
  ctx.fill();
}

// Main Game Loop
function gameLoop(timestamp) {
  const dt = Math.min((timestamp - lastTimestamp) / 1000, 0.05);
  lastTimestamp = timestamp;

  if (gameState === 'PLAYING') {
    timerAccumulator += dt;
    if (timerAccumulator >= 1) {
      timeLeft -= 1;
      timerAccumulator -= 1;
      updateHUD();

      if (timeLeft <= 0) {
        gameState = 'GAME_OVER';
        showOverlay('Time Expired!', 'You ran out of time before completing the rescue.', 'Retry Mission');
      }
    }

    updatePhysics(dt);
    checkCollisions();
  }

  draw();
  requestAnimationFrame(gameLoop);
}

// Initialize Start Screen
loadLevel(0);
showOverlay(
  'Pendulum Rescue',
  'Left/Right Arrows: Pump swing • Up/Down Arrows: Adjust rope • Space: Brake. Pick up survivors and deliver them to the green Safe Zone!',
  'Start Mission'
);
requestAnimationFrame((ts) => {
  lastTimestamp = ts;
  gameLoop(ts);
});
(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  // HUD references
  const stageEl = document.getElementById("stage-value");
  const rescuedEl = document.getElementById("rescued-value");
  const scoreEl = document.getElementById("score-value");
  const timeEl = document.getElementById("time-value");

  // Modal references
  const modalBackdrop = document.getElementById("modal-backdrop");
  const modalTitle = document.getElementById("modal-title");
  const modalDesc = document.getElementById("modal-desc");
  const modalBtn = document.getElementById("modal-btn");

  // Rounded rectangle helper for broad browser compatibility
  function drawRoundedRect(x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  // Viewport & environment sizing
  const view = {
    width: window.innerWidth,
    height: window.innerHeight,
    groundY: Math.round(window.innerHeight * 0.88)
  };

  function handleResize() {
    view.width = window.innerWidth;
    view.height = window.innerHeight;
    view.groundY = Math.round(view.height * 0.88);
    canvas.width = view.width;
    canvas.height = view.height;
    rebuildStageEntities(false);
    buildEnvironmentProps();
  }

  // Input handling
  const input = {
    left: false,
    right: false,
    up: false,
    down: false,
    brake: false
  };

  function setKeyState(code, isDown) {
    switch (code) {
      case "ArrowLeft":
      case "KeyA":
        input.left = isDown;
        break;
      case "ArrowRight":
      case "KeyD":
        input.right = isDown;
        break;
      case "ArrowUp":
      case "KeyW":
        input.up = isDown;
        break;
      case "ArrowDown":
      case "KeyS":
        input.down = isDown;
        break;
      case "Space":
        input.brake = isDown;
        break;
      default:
        break;
    }
  }

  window.addEventListener("keydown", (e) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(e.code)) {
      e.preventDefault();
    }
    setKeyState(e.code, true);
  });

  window.addEventListener("keyup", (e) => {
    setKeyState(e.code, false);
  });

  window.addEventListener("resize", handleResize);

  // Stage configurations using normalized coordinates
  const STAGES = [
    {
      timeLimit: 60,
      gravity: 0.46,
      minLength: 140,
      maxLength: 430,
      rescueZone: { xRatio: 0.14, yRatio: 0.88, width: 146, height: 22 },
      ledges: [
        { xRatio: 0.72, yRatio: 0.68, width: 118, height: 18, survivor: true },
        { xRatio: 0.84, yRatio: 0.48, width: 118, height: 18, survivor: true }
      ],
      obstacles: [
        { xRatio: 0.48, yRatio: 0.63, radius: 22, patrolAmp: 24, patrolSpeed: 1.6, phase: 0 }
      ]
    },
    {
      timeLimit: 55,
      gravity: 0.52,
      minLength: 135,
      maxLength: 460,
      rescueZone: { xRatio: 0.12, yRatio: 0.88, width: 138, height: 22 },
      ledges: [
        { xRatio: 0.68, yRatio: 0.72, width: 108, height: 18, survivor: true },
        { xRatio: 0.85, yRatio: 0.54, width: 108, height: 18, survivor: true },
        { xRatio: 0.62, yRatio: 0.36, width: 108, height: 18, survivor: true }
      ],
      obstacles: [
        { xRatio: 0.42, yRatio: 0.62, radius: 22, patrolAmp: 30, patrolSpeed: 1.9, phase: 0.5 },
        { xRatio: 0.55, yRatio: 0.44, radius: 20, patrolAmp: 26, patrolSpeed: 2.2, phase: 2.1 }
      ]
    }
  ];

  // Pendulum & rescue platform state
  const pendulum = {
    pivotX: view.width * 0.5,
    pivotY: 74,
    length: 250,
    angle: 0.24,
    angularVel: 0,
    angularAcc: 0,
    damping: 0.995,
    platformWidth: 116,
    platformHeight: 18,
    platX: 0,
    platY: 0,
    hasPassenger: false
  };

  let currentStageIdx = 0;
  let score = 0;
  let timeRemaining = 60;
  let timerAccum = 0;
  let elapsedTime = 0;
  let gameMode = "TITLE"; // TITLE, PLAYING, STAGE_CLEAR, VICTORY, GAME_OVER

  let rescueZone = { x: 0, y: 0, width: 140, height: 22 };
  let ledges = [];
  let obstacles = [];
  let particles = [];
  let envProps = {
    clouds: [],
    bushes: [],
    lanterns: []
  };

  function buildEnvironmentProps() {
    envProps.clouds = [
      { xRatio: 0.14, yRatio: 0.16, scale: 1.0, speed: 6 },
      { xRatio: 0.42, yRatio: 0.11, scale: 0.8, speed: 4.5 },
      { xRatio: 0.74, yRatio: 0.19, scale: 1.15, speed: 7.2 },
      { xRatio: 0.92, yRatio: 0.13, scale: 0.75, speed: 5 }
    ];

    envProps.bushes = [];
    const bushCount = Math.max(6, Math.floor(view.width / 190));
    for (let i = 0; i < bushCount; i++) {
      envProps.bushes.push({
        x: ((i + 0.5) / bushCount) * view.width + ((i % 2 === 0 ? -1 : 1) * 18),
        radius: 16 + (i % 3) * 6,
        swayOffset: i * 1.1
      });
    }

    envProps.lanterns = [
      { x: Math.max(48, rescueZone.x - 26), y: view.groundY },
      { x: Math.min(view.width - 48, rescueZone.x + rescueZone.width + 26), y: view.groundY }
    ];
  }

  function rebuildStageEntities(resetSurvivors) {
    const cfg = STAGES[currentStageIdx] || STAGES[0];
    pendulum.pivotX = Math.round(view.width * 0.5);
    pendulum.pivotY = 74;

    rescueZone = {
      x: Math.round(view.width * cfg.rescueZone.xRatio - cfg.rescueZone.width / 2),
      y: view.groundY - cfg.rescueZone.height,
      width: cfg.rescueZone.width,
      height: cfg.rescueZone.height
    };

    const existingSurvivors = ledges.map((l) => l.hasSurvivor);
    ledges = cfg.ledges.map((l, idx) => ({
      x: Math.round(view.width * l.xRatio - l.width / 2),
      y: Math.round(view.height * l.yRatio),
      width: l.width,
      height: l.height,
      hasSurvivor: resetSurvivors ? l.survivor : (existingSurvivors[idx] ?? l.survivor)
    }));

    obstacles = cfg.obstacles.map((o) => ({
      baseX: Math.round(view.width * o.xRatio),
      baseY: Math.round(view.height * o.yRatio),
      x: Math.round(view.width * o.xRatio),
      y: Math.round(view.height * o.yRatio),
      radius: o.radius,
      patrolAmp: o.patrolAmp,
      patrolSpeed: o.patrolSpeed,
      phase: o.phase
    }));

    updatePlatformCoords();
  }

  function loadStage(index) {
    currentStageIdx = index;
    const cfg = STAGES[currentStageIdx];
    timeRemaining = cfg.timeLimit;
    timerAccum = 0;

    pendulum.length = 250;
    pendulum.angle = 0.24;
    pendulum.angularVel = 0;
    pendulum.angularAcc = 0;
    pendulum.hasPassenger = false;
    particles = [];

    rebuildStageEntities(true);
    buildEnvironmentProps();
    updateHud();
  }

  function totalStageSurvivors() {
    return (STAGES[currentStageIdx]?.ledges || []).filter((l) => l.survivor).length;
  }

  function rescuedInStage() {
    const remainingOnLedges = ledges.filter((l) => l.hasSurvivor).length;
    const carried = pendulum.hasPassenger ? 1 : 0;
    return Math.max(0, totalStageSurvivors() - remainingOnLedges - carried);
  }

  function updateHud() {
    stageEl.textContent = String(currentStageIdx + 1);
    rescuedEl.textContent = `${rescuedInStage()} / ${totalStageSurvivors()}`;
    scoreEl.textContent = String(score);
    timeEl.textContent = `${Math.max(0, Math.ceil(timeRemaining))}s`;
  }

  function openModal(title, descHtml, btnLabel) {
    modalTitle.textContent = title;
    modalDesc.innerHTML = descHtml;
    modalBtn.textContent = btnLabel;
    modalBackdrop.classList.remove("hidden");
  }

  function closeModal() {
    modalBackdrop.classList.add("hidden");
  }

  modalBtn.addEventListener("click", () => {
    closeModal();
    if (gameMode === "TITLE" || gameMode === "GAME_OVER" || gameMode === "VICTORY") {
      score = 0;
      loadStage(0);
      gameMode = "PLAYING";
    } else if (gameMode === "STAGE_CLEAR") {
      loadStage(currentStageIdx + 1);
      gameMode = "PLAYING";
    }
  });

  function spawnBurst(x, y, color, count = 14) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = 55 + Math.random() * 120;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 35,
        life: 0.55 + Math.random() * 0.3,
        maxLife: 0.85,
        radius: 2.5 + Math.random() * 3,
        color
      });
    }
  }

  function updatePlatformCoords() {
    pendulum.platX = pendulum.pivotX + pendulum.length * Math.sin(pendulum.angle);
    pendulum.platY = Math.min(
      view.groundY - pendulum.platformHeight / 2 - 4,
      pendulum.pivotY + pendulum.length * Math.cos(pendulum.angle)
    );
  }

  function updatePhysics(dt) {
    const cfg = STAGES[currentStageIdx];
    const stepScale = dt * 60;

    // Player controls for swinging, rope length, and stabilization
    const pumpAccel = 0.00165;
    if (input.left) {
      pendulum.angularVel += pumpAccel * stepScale;
    }
    if (input.right) {
      pendulum.angularVel -= pumpAccel * stepScale;
    }

    const reelSpeed = 210;
    if (input.up) {
      pendulum.length = Math.max(cfg.minLength, pendulum.length - reelSpeed * dt);
    }
    if (input.down) {
      pendulum.length = Math.min(cfg.maxLength, pendulum.length + reelSpeed * dt);
    }

    if (input.brake) {
      pendulum.angularVel *= Math.pow(0.91, stepScale);
    }

    // Core pendulum angular motion: alpha = -(g / L) * sin(theta)
    pendulum.angularAcc = (-cfg.gravity / pendulum.length) * Math.sin(pendulum.angle);
    pendulum.angularVel += pendulum.angularAcc * stepScale;
    pendulum.angularVel *= Math.pow(pendulum.damping, stepScale);
    pendulum.angle += pendulum.angularVel * stepScale;

    // Prevent full inversion past near-horizontal limits
    const maxAngle = Math.PI * 0.46;
    if (pendulum.angle > maxAngle) {
      pendulum.angle = maxAngle;
      if (pendulum.angularVel > 0) pendulum.angularVel *= -0.35;
    } else if (pendulum.angle < -maxAngle) {
      pendulum.angle = -maxAngle;
      if (pendulum.angularVel < 0) pendulum.angularVel *= -0.35;
    }

    updatePlatformCoords();

    // Update patrolling hazard obstacles
    for (const obs of obstacles) {
      obs.x = obs.baseX + Math.sin(elapsedTime * obs.patrolSpeed + obs.phase) * obs.patrolAmp;
      obs.y = obs.baseY + Math.cos(elapsedTime * obs.patrolSpeed * 0.7 + obs.phase) * (obs.patrolAmp * 0.35);
    }

    // Update ambient/effect particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 240 * dt;
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
      }
    }
  }

  function evaluateInteractions() {
    const halfW = pendulum.platformWidth * 0.5;
    const halfH = pendulum.platformHeight * 0.5;
    const pLeft = pendulum.platX - halfW;
    const pRight = pendulum.platX + halfW;
    const pTop = pendulum.platY - halfH;
    const pBottom = pendulum.platY + halfH;

    // 1. Pick up survivor from a ledge when not already carrying one
    if (!pendulum.hasPassenger) {
      for (const ledge of ledges) {
        if (!ledge.hasSurvivor) continue;
        const survivorX = ledge.x + ledge.width * 0.5;
        const withinX = survivorX >= pLeft - 6 && survivorX <= pRight + 6;
        const nearY = Math.abs(pBottom - ledge.y) <= 28;

        if (withinX && nearY) {
          ledge.hasSurvivor = false;
          pendulum.hasPassenger = true;
          score += 120;
          spawnBurst(survivorX, ledge.y - 12, "#fde047", 14);
          updateHud();
          break;
        }
      }
    }

    // 2. Deliver passenger to the Rescue Zone
    if (pendulum.hasPassenger) {
      const zoneCenterX = rescueZone.x + rescueZone.width * 0.5;
      const overlapX = pRight >= rescueZone.x && pLeft <= rescueZone.x + rescueZone.width;
      const nearZoneTop = Math.abs(pBottom - rescueZone.y) <= 32;

      if (overlapX && nearZoneTop) {
        pendulum.hasPassenger = false;
        score += 280;
        spawnBurst(zoneCenterX, rescueZone.y - 8, "#34d399", 20);
        updateHud();

        if (rescuedInStage() >= totalStageSurvivors()) {
          const timeBonus = Math.max(0, Math.ceil(timeRemaining)) * 15;
          score += timeBonus;
          updateHud();

          if (currentStageIdx + 1 < STAGES.length) {
            gameMode = "STAGE_CLEAR";
            openModal(
              `Stage ${currentStageIdx + 1} Complete`,
              `All survivors brought safely to the Rescue Zone!<br/>Time Bonus: <strong>+${timeBonus}</strong> · Current Score: <strong>${score}</strong>`,
              "Next Stage"
            );
          } else {
            gameMode = "VICTORY";
            openModal(
              "Rescue Mission Complete!",
              `Every survivor is safe across all stages.<br/>Time Bonus: <strong>+${timeBonus}</strong> · Final Score: <strong>${score}</strong>`,
              "Play Again"
            );
          }
          return;
        }
      }
    }

    // 3. Check hazard collisions against the rescue platform
    for (const obs of obstacles) {
      const closestX = Math.max(pLeft, Math.min(obs.x, pRight));
      const closestY = Math.max(pTop, Math.min(obs.y, pBottom));
      const dx = obs.x - closestX;
      const dy = obs.y - closestY;

      if (dx * dx + dy * dy < obs.radius * obs.radius) {
        spawnBurst(closestX, closestY, "#fb7185", 22);
        gameMode = "GAME_OVER";
        openModal(
          "Platform Struck a Hazard",
          `A hazard impacted your rescue platform.<br/>Current Score: <strong>${score}</strong>`,
          "Retry Mission"
        );
        return;
      }
    }
  }

  // Rendering helpers
  function drawSkyAndMountains() {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, view.groundY);
    skyGrad.addColorStop(0, "#0b1d33");
    skyGrad.addColorStop(0.55, "#153b5c");
    skyGrad.addColorStop(1, "#27647b");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, view.width, view.groundY);

    // Subtle sunlit glow
    const sunX = view.width * 0.82;
    const sunY = view.height * 0.2;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 150);
    sunGlow.addColorStop(0, "rgba(254, 240, 138, 0.55)");
    sunGlow.addColorStop(0.45, "rgba(125, 211, 252, 0.16)");
    sunGlow.addColorStop(1, "rgba(125, 211, 252, 0)");
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 150, 0, Math.PI * 2);
    ctx.fill();

    // Drifting clouds
    for (const cloud of envProps.clouds) {
      const cx = ((cloud.xRatio * view.width + elapsedTime * cloud.speed) % (view.width + 220)) - 110;
      const cy = cloud.yRatio * view.height;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(cloud.scale, cloud.scale);
      ctx.fillStyle = "rgba(226, 242, 254, 0.16)";
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.arc(24, -6, 32, 0, Math.PI * 2);
      ctx.arc(52, 0, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Distant mountain ridge
    ctx.fillStyle = "#122b44";
    ctx.beginPath();
    ctx.moveTo(0, view.groundY);
    ctx.lineTo(0, view.groundY - 130);
    ctx.lineTo(view.width * 0.18, view.groundY - 235);
    ctx.lineTo(view.width * 0.36, view.groundY - 145);
    ctx.lineTo(view.width * 0.58, view.groundY - 265);
    ctx.lineTo(view.width * 0.81, view.groundY - 160);
    ctx.lineTo(view.width, view.groundY - 210);
    ctx.lineTo(view.width, view.groundY);
    ctx.closePath();
    ctx.fill();

    // Closer layered hills
    ctx.fillStyle = "#16384d";
    ctx.beginPath();
    ctx.moveTo(0, view.groundY);
    ctx.quadraticCurveTo(view.width * 0.22, view.groundY - 125, view.width * 0.48, view.groundY - 68);
    ctx.quadraticCurveTo(view.width * 0.76, view.groundY - 15, view.width, view.groundY - 95);
    ctx.lineTo(view.width, view.groundY);
    ctx.closePath();
    ctx.fill();
  }

  function drawGroundAndProps() {
    const soilHeight = view.height - view.groundY;
    const soilGrad = ctx.createLinearGradient(0, view.groundY, 0, view.height);
    soilGrad.addColorStop(0, "#234e3d");
    soilGrad.addColorStop(0.22, "#19332b");
    soilGrad.addColorStop(1, "#0b1419");
    ctx.fillStyle = soilGrad;
    ctx.fillRect(0, view.groundY, view.width, soilHeight);

    // Top turf strip
    ctx.fillStyle = "#34d399";
    ctx.fillRect(0, view.groundY - 4, view.width, 7);

    // Swaying bushes along ground
    for (const bush of envProps.bushes) {
      const sway = Math.sin(elapsedTime * 2.2 + bush.swayOffset) * 2.5;
      ctx.fillStyle = "#1f6f54";
      ctx.beginPath();
      ctx.arc(bush.x + sway, view.groundY - 6, bush.radius, Math.PI, 0);
      ctx.arc(bush.x + bush.radius * 0.75 + sway, view.groundY - 5, bush.radius * 0.72, Math.PI, 0);
      ctx.fill();
    }

    // Rescue zone post lanterns
    for (const lantern of envProps.lanterns) {
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(lantern.x, lantern.y);
      ctx.lineTo(lantern.x, lantern.y - 44);
      ctx.stroke();

      const pulse = 0.75 + 0.25 * Math.sin(elapsedTime * 5);
      ctx.fillStyle = `rgba(110, 231, 183, ${pulse})`;
      ctx.beginPath();
      ctx.arc(lantern.x, lantern.y - 48, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawRescueZone() {
    const { x, y, width, height } = rescueZone;

    // Soft vertical beacon column above safe pad
    const beaconGrad = ctx.createLinearGradient(0, y - 140, 0, y);
    beaconGrad.addColorStop(0, "rgba(52, 211, 153, 0)");
    beaconGrad.addColorStop(1, "rgba(52, 211, 153, 0.22)");
    ctx.fillStyle = beaconGrad;
    ctx.fillRect(x + 12, y - 140, width - 24, 140);

    // Landing pad base
    drawRoundedRect(x, y, width, height, 6);
    ctx.fillStyle = "#059669";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#6ee7b7";
    ctx.stroke();

    // Label
    ctx.fillStyle = "#ecfdf5";
    ctx.font = "700 11px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("RESCUE ZONE", x + width * 0.5, y + height * 0.5 + 4);
  }

  function drawSurvivorFigure(x, feetY) {
    // Torso
    ctx.fillStyle = "#38bdf8";
    drawRoundedRect(x - 6, feetY - 20, 12, 14, 3);
    ctx.fill();

    // Head
    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.arc(x, feetY - 26, 6, 0, Math.PI * 2);
    ctx.fill();

    // Waving arm for visibility
    const wave = Math.sin(elapsedTime * 7) * 4;
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x + 6, feetY - 16);
    ctx.lineTo(x + 13, feetY - 23 + wave);
    ctx.stroke();
  }

  function drawLedges() {
    for (const ledge of ledges) {
      // Support bracket down toward lower scenery
      ctx.fillStyle = "rgba(15, 23, 42, 0.45)";
      ctx.beginPath();
      ctx.moveTo(ledge.x + 14, ledge.y + ledge.height);
      ctx.lineTo(ledge.x + ledge.width - 14, ledge.y + ledge.height);
      ctx.lineTo(ledge.x + ledge.width * 0.5, ledge.y + ledge.height + 34);
      ctx.closePath();
      ctx.fill();

      // Ledge deck
      drawRoundedRect(ledge.x, ledge.y, ledge.width, ledge.height, 5);
      ctx.fillStyle = "#475569";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#94a3b8";
      ctx.stroke();

      if (ledge.hasSurvivor) {
        drawSurvivorFigure(ledge.x + ledge.width * 0.5, ledge.y);
      }
    }
  }

  function drawObstacles() {
    for (const obs of obstacles) {
      // Caution aura
      const aura = ctx.createRadialGradient(obs.x, obs.y, obs.radius * 0.4, obs.x, obs.y, obs.radius * 1.75);
      aura.addColorStop(0, "rgba(244, 63, 94, 0.35)");
      aura.addColorStop(1, "rgba(244, 63, 94, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(obs.x, obs.y, obs.radius * 1.75, 0, Math.PI * 2);
      ctx.fill();

      // Spiked / hazard core
      ctx.fillStyle = "#e11d48";
      ctx.beginPath();
      ctx.arc(obs.x, obs.y, obs.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#fda4af";
      ctx.stroke();

      // Inner warning ring
      ctx.strokeStyle = "#ffe4e6";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(obs.x, obs.y, obs.radius * 0.48, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawPendulumAndPlatform() {
    const { pivotX, pivotY, platX, platY, platformWidth, platformHeight } = pendulum;

    // Overhead anchor beam & fixed suspension pivot
    ctx.fillStyle = "#1e293b";
    drawRoundedRect(pivotX - 70, 0, 140, 22, 6);
    ctx.fill();

    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(pivotX, 22);
    ctx.lineTo(pivotX, pivotY);
    ctx.stroke();

    // Pendulum cable with subtle segment markers
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(platX, platY);
    ctx.stroke();

    // Fixed pivot joint
    ctx.fillStyle = "#0f172a";
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rescue platform
    const pLeft = platX - platformWidth * 0.5;
    const pTop = platY - platformHeight * 0.5;

    // Struts connecting cable end to platform corners
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(platX, platY);
    ctx.lineTo(pLeft + 14, pTop);
    ctx.moveTo(platX, platY);
    ctx.lineTo(pLeft + platformWidth - 14, pTop);
    ctx.stroke();

    // Platform deck
    drawRoundedRect(pLeft, pTop, platformWidth, platformHeight, 6);
    ctx.fillStyle = "#f59e0b";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#fef08a";
    ctx.stroke();

    // Side rails
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(pLeft + 6, pTop);
    ctx.lineTo(pLeft + 6, pTop - 9);
    ctx.moveTo(pLeft + platformWidth - 6, pTop);
    ctx.lineTo(pLeft + platformWidth - 6, pTop - 9);
    ctx.stroke();

    // Passenger if currently on board
    if (pendulum.hasPassenger) {
      drawSurvivorFigure(platX, pTop);
    }
  }

  function drawParticles() {
    for (const p of particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function render() {
    ctx.clearRect(0, 0, view.width, view.height);
    drawSkyAndMountains();
    drawGroundAndProps();
    drawRescueZone();
    drawLedges();
    drawObstacles();
    drawPendulumAndPlatform();
    drawParticles();
  }

  let lastFrameTime = 0;

  function loop(timestamp) {
    if (!lastFrameTime) {
      lastFrameTime = timestamp;
    }
    const dt = Math.min((timestamp - lastFrameTime) / 1000, 0.05);
    lastFrameTime = timestamp;
    elapsedTime += dt;

    if (gameMode === "PLAYING") {
      timerAccum += dt;
      if (timerAccum >= 1) {
        const wholeSeconds = Math.floor(timerAccum);
        timerAccum -= wholeSeconds;
        timeRemaining -= wholeSeconds;
        updateHud();

        if (timeRemaining <= 0) {
          timeRemaining = 0;
          updateHud();
          gameMode = "GAME_OVER";
          openModal(
            "Time Expired",
            `The mission clock ran out before all survivors reached safety.<br/>Current Score: <strong>${score}</strong>`,
            "Retry Mission"
          );
        }
      }

      updatePhysics(dt);
      evaluateInteractions();
    }

    render();
    requestAnimationFrame(loop);
  }

  // Initial setup
  canvas.width = view.width;
  canvas.height = view.height;
  loadStage(0);
  openModal(
    "Pendulum Rescue",
    "<strong>Left / Right</strong> or <strong>A / D</strong>: Pump swing · <strong>Up / Down</strong> or <strong>W / S</strong>: Cable length · <strong>Space</strong>: Brake.<br/>Pick up survivors from ledges and deliver them to the <strong>Rescue Zone</strong>.",
    "Launch Rescue"
  );
  requestAnimationFrame(loop);
})();
(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  // HUD references
  const stageEl = document.getElementById("stage-value");
  const rescuedEl = document.getElementById("rescued-value");
  const scoreEl = document.getElementById("score-value");
  const timeEl = document.getElementById("time-value");

  // Modal references
  const modalBackdrop = document.getElementById("modal-backdrop");
  const modalTitle = document.getElementById("modal-title");
  const modalDesc = document.getElementById("modal-desc");
  const modalBtn = document.getElementById("modal-btn");

  // Fixed-timestep physics constants for frame-rate independence
  const FIXED_DT = 1 / 120; // 120 Hz physics simulation
  const MAX_FRAME_DT = 0.05; // Clamp large tab-switch spikes
  const PIXELS_PER_METER = 140;

  // Rounded rectangle helper
  function drawRoundedRect(x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  // Viewport & environment sizing
  const view = {
    width: window.innerWidth,
    height: window.innerHeight,
    groundY: Math.round(window.innerHeight * 0.88)
  };

  function handleResize() {
    view.width = window.innerWidth;
    view.height = window.innerHeight;
    view.groundY = Math.round(view.height * 0.88);
    canvas.width = view.width;
    canvas.height = view.height;
    rebuildStageEntities(false);
    buildEnvironmentProps();
  }

  // Input handling
  const input = {
    left: false,
    right: false,
    up: false,
    down: false,
    brake: false
  };

  function setKeyState(code, isDown) {
    switch (code) {
      case "ArrowLeft":
      case "KeyA":
        input.left = isDown;
        break;
      case "ArrowRight":
      case "KeyD":
        input.right = isDown;
        break;
      case "ArrowUp":
      case "KeyW":
        input.up = isDown;
        break;
      case "ArrowDown":
      case "KeyS":
        input.down = isDown;
        break;
      case "Space":
        input.brake = isDown;
        break;
      default:
        break;
    }
  }

  window.addEventListener("keydown", (e) => {
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(e.code)) {
      e.preventDefault();
    }
    setKeyState(e.code, true);
  });

  window.addEventListener("keyup", (e) => {
    setKeyState(e.code, false);
  });

  window.addEventListener("resize", handleResize);

  // Stage configurations
  const STAGES = [
    {
      timeLimit: 60,
      gravityMps2: 9.81,
      dampingRate: 0.14, // Natural air/pivot drag coefficient (1/s)
      minLength: 140,
      maxLength: 430,
      rescueZone: { xRatio: 0.14, yRatio: 0.88, width: 146, height: 22 },
      ledges: [
        { xRatio: 0.72, yRatio: 0.68, width: 118, height: 18, survivor: true },
        { xRatio: 0.84, yRatio: 0.48, width: 118, height: 18, survivor: true }
      ],
      obstacles: [
        { xRatio: 0.48, yRatio: 0.63, radius: 22, patrolAmp: 24, patrolSpeed: 1.6, phase: 0 }
      ]
    },
    {
      timeLimit: 55,
      gravityMps2: 10.6,
      dampingRate: 0.15,
      minLength: 135,
      maxLength: 460,
      rescueZone: { xRatio: 0.12, yRatio: 0.88, width: 138, height: 22 },
      ledges: [
        { xRatio: 0.68, yRatio: 0.72, width: 108, height: 18, survivor: true },
        { xRatio: 0.85, yRatio: 0.54, width: 108, height: 18, survivor: true },
        { xRatio: 0.62, yRatio: 0.36, width: 108, height: 18, survivor: true }
      ],
      obstacles: [
        { xRatio: 0.42, yRatio: 0.62, radius: 22, patrolAmp: 30, patrolSpeed: 1.9, phase: 0.5 },
        { xRatio: 0.55, yRatio: 0.44, radius: 20, patrolAmp: 26, patrolSpeed: 2.2, phase: 2.1 }
      ]
    }
  ];

  // Pendulum & attached rescue platform state
  const pendulum = {
    pivotX: view.width * 0.5,
    pivotY: 74,
    length: 250,
    prevLength: 250,
    angle: 0.24,        // Radians from downward vertical (0 = straight down)
    prevAngle: 0.24,
    angularVel: 0,      // rad/s
    angularAcc: 0,      // rad/s^2
    platformWidth: 116,
    platformHeight: 18,
    platX: 0,
    platY: 0,
    hasPassenger: false
  };

  let currentStageIdx = 0;
  let score = 0;
  let timeRemaining = 60;
  let timerAccum = 0;
  let physicsAccum = 0;
  let elapsedTime = 0;
  let gameMode = "TITLE"; // TITLE, PLAYING, STAGE_CLEAR, VICTORY, GAME_OVER

  let rescueZone = { x: 0, y: 0, width: 140, height: 22 };
  let ledges = [];
  let obstacles = [];
  let particles = [];
  let envProps = {
    clouds: [],
    bushes: [],
    lanterns: []
  };

  function buildEnvironmentProps() {
    envProps.clouds = [
      { xRatio: 0.14, yRatio: 0.16, scale: 1.0, speed: 6 },
      { xRatio: 0.42, yRatio: 0.11, scale: 0.8, speed: 4.5 },
      { xRatio: 0.74, yRatio: 0.19, scale: 1.15, speed: 7.2 },
      { xRatio: 0.92, yRatio: 0.13, scale: 0.75, speed: 5 }
    ];

    envProps.bushes = [];
    const bushCount = Math.max(6, Math.floor(view.width / 190));
    for (let i = 0; i < bushCount; i++) {
      envProps.bushes.push({
        x: ((i + 0.5) / bushCount) * view.width + ((i % 2 === 0 ? -1 : 1) * 18),
        radius: 16 + (i % 3) * 6,
        swayOffset: i * 1.1
      });
    }

    envProps.lanterns = [
      { x: Math.max(48, rescueZone.x - 26), y: view.groundY },
      { x: Math.min(view.width - 48, rescueZone.x + rescueZone.width + 26), y: view.groundY }
    ];
  }

  function rebuildStageEntities(resetSurvivors) {
    const cfg = STAGES[currentStageIdx] || STAGES[0];
    pendulum.pivotX = Math.round(view.width * 0.5);
    pendulum.pivotY = 74;

    rescueZone = {
      x: Math.round(view.width * cfg.rescueZone.xRatio - cfg.rescueZone.width / 2),
      y: view.groundY - cfg.rescueZone.height,
      width: cfg.rescueZone.width,
      height: cfg.rescueZone.height
    };

    const existingSurvivors = ledges.map((l) => l.hasSurvivor);
    ledges = cfg.ledges.map((l, idx) => ({
      x: Math.round(view.width * l.xRatio - l.width / 2),
      y: Math.round(view.height * l.yRatio),
      width: l.width,
      height: l.height,
      hasSurvivor: resetSurvivors ? l.survivor : (existingSurvivors[idx] ?? l.survivor)
    }));

    obstacles = cfg.obstacles.map((o) => ({
      baseX: Math.round(view.width * o.xRatio),
      baseY: Math.round(view.height * o.yRatio),
      x: Math.round(view.width * o.xRatio),
      y: Math.round(view.height * o.yRatio),
      radius: o.radius,
      patrolAmp: o.patrolAmp,
      patrolSpeed: o.patrolSpeed,
      phase: o.phase
    }));

    computePlatformPosition(pendulum.angle, pendulum.length);
  }

  function loadStage(index) {
    currentStageIdx = index;
    const cfg = STAGES[currentStageIdx];
    timeRemaining = cfg.timeLimit;
    timerAccum = 0;
    physicsAccum = 0;

    pendulum.length = 250;
    pendulum.prevLength = 250;
    pendulum.angle = 0.24;
    pendulum.prevAngle = 0.24;
    pendulum.angularVel = 0;
    pendulum.angularAcc = 0;
    pendulum.hasPassenger = false;
    particles = [];

    rebuildStageEntities(true);
    buildEnvironmentProps();
    updateHud();
  }

  function totalStageSurvivors() {
    return (STAGES[currentStageIdx]?.ledges || []).filter((l) => l.survivor).length;
  }

  function rescuedInStage() {
    const remainingOnLedges = ledges.filter((l) => l.hasSurvivor).length;
    const carried = pendulum.hasPassenger ? 1 : 0;
    return Math.max(0, totalStageSurvivors() - remainingOnLedges - carried);
  }

  function updateHud() {
    stageEl.textContent = String(currentStageIdx + 1);
    rescuedEl.textContent = `${rescuedInStage()} / ${totalStageSurvivors()}`;
    scoreEl.textContent = String(score);
    timeEl.textContent = `${Math.max(0, Math.ceil(timeRemaining))}s`;
  }

  function openModal(title, descHtml, btnLabel) {
    modalTitle.textContent = title;
    modalDesc.innerHTML = descHtml;
    modalBtn.textContent = btnLabel;
    modalBackdrop.classList.remove("hidden");
  }

  function closeModal() {
    modalBackdrop.classList.add("hidden");
  }

  modalBtn.addEventListener("click", () => {
    closeModal();
    if (gameMode === "TITLE" || gameMode === "GAME_OVER" || gameMode === "VICTORY") {
      score = 0;
      loadStage(0);
      gameMode = "PLAYING";
    } else if (gameMode === "STAGE_CLEAR") {
      loadStage(currentStageIdx + 1);
      gameMode = "PLAYING";
    }
  });

  function spawnBurst(x, y, color, count = 14) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = 55 + Math.random() * 120;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 35,
        life: 0.55 + Math.random() * 0.3,
        maxLife: 0.85,
        radius: 2.5 + Math.random() * 3,
        color
      });
    }
  }

  // Constrain platform strictly to the fixed-pivot pendulum arc
  function computePlatformPosition(angle, length) {
    const maxVerticalDrop = view.groundY - pendulum.pivotY - pendulum.platformHeight * 0.5 - 4;
    const cosAngle = Math.max(0.05, Math.cos(angle));
    const effectiveLength = Math.min(length, maxVerticalDrop / cosAngle);

    pendulum.platX = pendulum.pivotX + effectiveLength * Math.sin(angle);
    pendulum.platY = pendulum.pivotY + effectiveLength * Math.cos(angle);
  }

  // Compute angular acceleration: alpha = -(g / L) * sin(theta) + playerDrive - damping
  function computeAngularAcceleration(angle, angularVel, lengthMeters, cfg) {
    // 1. Gravity restoring torque (strongest at steeper angles, zero at vertical center)
    const gravityAcc = -(cfg.gravityMps2 / lengthMeters) * Math.sin(angle);

    // 2. Player swing pumping torque (smoothly tapered near steep angles for natural feel)
    const swingHeadroom = Math.max(0.25, Math.cos(angle * 0.85));
    const playerTorque = 2.65 * swingHeadroom;
    let driveAcc = 0;
    if (input.left) driveAcc += playerTorque;
    if (input.right) driveAcc -= playerTorque;

    // 3. Natural viscous damping + active stabilizer brake
    const brakeRate = input.brake ? 3.2 : 0;
    const dragAcc = -(cfg.dampingRate + brakeRate) * angularVel;

    return gravityAcc + driveAcc + dragAcc;
  }

  // Single deterministic fixed-timestep physics sub-step (dt = FIXED_DT)
  function stepPendulumPhysics(dt) {
    const cfg = STAGES[currentStageIdx];

    pendulum.prevAngle = pendulum.angle;
    pendulum.prevLength = pendulum.length;

    // Adjust cable length smoothly via winch controls
    const winchSpeed = 215; // px/s
    const oldLength = pendulum.length;
    if (input.up) {
      pendulum.length = Math.max(cfg.minLength, pendulum.length - winchSpeed * dt);
    }
    if (input.down) {
      pendulum.length = Math.min(cfg.maxLength, pendulum.length + winchSpeed * dt);
    }

    // Subtle angular momentum adjustment when reeling cable in/out (conservation of L = m*r^2*omega)
    if (pendulum.length !== oldLength) {
      const ratio = oldLength / pendulum.length;
      pendulum.angularVel *= Math.pow(ratio, 0.85);
    }

    const lengthMeters = pendulum.length / PIXELS_PER_METER;

    // Velocity-Verlet integration for smooth, energy-preserving left/right swing transitions
    const acc0 = computeAngularAcceleration(pendulum.angle, pendulum.angularVel, lengthMeters, cfg);
    const nextAngle = pendulum.angle + pendulum.angularVel * dt + 0.5 * acc0 * dt * dt;
    const predictedVel = pendulum.angularVel + acc0 * dt;
    const acc1 = computeAngularAcceleration(nextAngle, predictedVel, lengthMeters, cfg);
    const nextVel = pendulum.angularVel + 0.5 * (acc0 + acc1) * dt;

    pendulum.angle = nextAngle;
    pendulum.angularVel = nextVel;
    pendulum.angularAcc = acc1;

    // Soft angular limit cushion so extreme swings rebound smoothly without jarring stops
    const maxAngle = Math.PI * 0.46;
    if (pendulum.angle > maxAngle) {
      pendulum.angle = maxAngle;
      if (pendulum.angularVel > 0) {
        pendulum.angularVel *= -0.35;
      }
    } else if (pendulum.angle < -maxAngle) {
      pendulum.angle = -maxAngle;
      if (pendulum.angularVel < 0) {
        pendulum.angularVel *= -0.35;
      }
    }

    // Snap tiny residual micro-oscillations to rest when near vertical with no input
    if (
      !input.left &&
      !input.right &&
      Math.abs(pendulum.angle) < 0.0015 &&
      Math.abs(pendulum.angularVel) < 0.004
    ) {
      pendulum.angle = 0;
      pendulum.angularVel = 0;
    }

    computePlatformPosition(pendulum.angle, pendulum.length);
  }

  function updateWorldEntities(dt) {
    // Patrolling hazard obstacles
    for (const obs of obstacles) {
      obs.x = obs.baseX + Math.sin(elapsedTime * obs.patrolSpeed + obs.phase) * obs.patrolAmp;
      obs.y = obs.baseY + Math.cos(elapsedTime * obs.patrolSpeed * 0.7 + obs.phase) * (obs.patrolAmp * 0.35);
    }

    // Visual particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 240 * dt;
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
      }
    }
  }

  function evaluateInteractions() {
    const halfW = pendulum.platformWidth * 0.5;
    const halfH = pendulum.platformHeight * 0.5;
    const pLeft = pendulum.platX - halfW;
    const pRight = pendulum.platX + halfW;
    const pTop = pendulum.platY - halfH;
    const pBottom = pendulum.platY + halfH;

    // 1. Pick up survivor from a ledge
    if (!pendulum.hasPassenger) {
      for (const ledge of ledges) {
        if (!ledge.hasSurvivor) continue;
        const survivorX = ledge.x + ledge.width * 0.5;
        const withinX = survivorX >= pLeft - 6 && survivorX <= pRight + 6;
        const nearY = Math.abs(pBottom - ledge.y) <= 28;

        if (withinX && nearY) {
          ledge.hasSurvivor = false;
          pendulum.hasPassenger = true;
          score += 120;
          spawnBurst(survivorX, ledge.y - 12, "#fde047", 14);
          updateHud();
          break;
        }
      }
    }

    // 2. Deliver passenger to the Rescue Zone
    if (pendulum.hasPassenger) {
      const zoneCenterX = rescueZone.x + rescueZone.width * 0.5;
      const overlapX = pRight >= rescueZone.x && pLeft <= rescueZone.x + rescueZone.width;
      const nearZoneTop = Math.abs(pBottom - rescueZone.y) <= 32;

      if (overlapX && nearZoneTop) {
        pendulum.hasPassenger = false;
        score += 280;
        spawnBurst(zoneCenterX, rescueZone.y - 8, "#34d399", 20);
        updateHud();

        if (rescuedInStage() >= totalStageSurvivors()) {
          const timeBonus = Math.max(0, Math.ceil(timeRemaining)) * 15;
          score += timeBonus;
          updateHud();

          if (currentStageIdx + 1 < STAGES.length) {
            gameMode = "STAGE_CLEAR";
            openModal(
              `Stage ${currentStageIdx + 1} Complete`,
              `All survivors brought safely to the Rescue Zone!<br/>Time Bonus: <strong>+${timeBonus}</strong> · Current Score: <strong>${score}</strong>`,
              "Next Stage"
            );
          } else {
            gameMode = "VICTORY";
            openModal(
              "Rescue Mission Complete!",
              `Every survivor is safe across all stages.<br/>Time Bonus: <strong>+${timeBonus}</strong> · Final Score: <strong>${score}</strong>`,
              "Play Again"
            );
          }
          return;
        }
      }
    }

    // 3. Check hazard collisions against the rescue platform
    for (const obs of obstacles) {
      const closestX = Math.max(pLeft, Math.min(obs.x, pRight));
      const closestY = Math.max(pTop, Math.min(obs.y, pBottom));
      const dx = obs.x - closestX;
      const dy = obs.y - closestY;

      if (dx * dx + dy * dy < obs.radius * obs.radius) {
        spawnBurst(closestX, closestY, "#fb7185", 22);
        gameMode = "GAME_OVER";
        openModal(
          "Platform Struck a Hazard",
          `A hazard impacted your rescue platform.<br/>Current Score: <strong>${score}</strong>`,
          "Retry Mission"
        );
        return;
      }
    }
  }

  // Rendering helpers
  function drawSkyAndMountains() {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, view.groundY);
    skyGrad.addColorStop(0, "#0b1d33");
    skyGrad.addColorStop(0.55, "#153b5c");
    skyGrad.addColorStop(1, "#27647b");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, view.width, view.groundY);

    const sunX = view.width * 0.82;
    const sunY = view.height * 0.2;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 150);
    sunGlow.addColorStop(0, "rgba(254, 240, 138, 0.55)");
    sunGlow.addColorStop(0.45, "rgba(125, 211, 252, 0.16)");
    sunGlow.addColorStop(1, "rgba(125, 211, 252, 0)");
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 150, 0, Math.PI * 2);
    ctx.fill();

    for (const cloud of envProps.clouds) {
      const cx = ((cloud.xRatio * view.width + elapsedTime * cloud.speed) % (view.width + 220)) - 110;
      const cy = cloud.yRatio * view.height;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(cloud.scale, cloud.scale);
      ctx.fillStyle = "rgba(226, 242, 254, 0.16)";
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.arc(24, -6, 32, 0, Math.PI * 2);
      ctx.arc(52, 0, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.fillStyle = "#122b44";
    ctx.beginPath();
    ctx.moveTo(0, view.groundY);
    ctx.lineTo(0, view.groundY - 130);
    ctx.lineTo(view.width * 0.18, view.groundY - 235);
    ctx.lineTo(view.width * 0.36, view.groundY - 145);
    ctx.lineTo(view.width * 0.58, view.groundY - 265);
    ctx.lineTo(view.width * 0.81, view.groundY - 160);
    ctx.lineTo(view.width, view.groundY - 210);
    ctx.lineTo(view.width, view.groundY);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#16384d";
    ctx.beginPath();
    ctx.moveTo(0, view.groundY);
    ctx.quadraticCurveTo(view.width * 0.22, view.groundY - 125, view.width * 0.48, view.groundY - 68);
    ctx.quadraticCurveTo(view.width * 0.76, view.groundY - 15, view.width, view.groundY - 95);
    ctx.lineTo(view.width, view.groundY);
    ctx.closePath();
    ctx.fill();
  }

  function drawGroundAndProps() {
    const soilHeight = view.height - view.groundY;
    const soilGrad = ctx.createLinearGradient(0, view.groundY, 0, view.height);
    soilGrad.addColorStop(0, "#234e3d");
    soilGrad.addColorStop(0.22, "#19332b");
    soilGrad.addColorStop(1, "#0b1419");
    ctx.fillStyle = soilGrad;
    ctx.fillRect(0, view.groundY, view.width, soilHeight);

    ctx.fillStyle = "#34d399";
    ctx.fillRect(0, view.groundY - 4, view.width, 7);

    for (const bush of envProps.bushes) {
      const sway = Math.sin(elapsedTime * 2.2 + bush.swayOffset) * 2.5;
      ctx.fillStyle = "#1f6f54";
      ctx.beginPath();
      ctx.arc(bush.x + sway, view.groundY - 6, bush.radius, Math.PI, 0);
      ctx.arc(bush.x + bush.radius * 0.75 + sway, view.groundY - 5, bush.radius * 0.72, Math.PI, 0);
      ctx.fill();
    }

    for (const lantern of envProps.lanterns) {
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(lantern.x, lantern.y);
      ctx.lineTo(lantern.x, lantern.y - 44);
      ctx.stroke();

      const pulse = 0.75 + 0.25 * Math.sin(elapsedTime * 5);
      ctx.fillStyle = `rgba(110, 231, 183, ${pulse})`;
      ctx.beginPath();
      ctx.arc(lantern.x, lantern.y - 48, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawRescueZone() {
    const { x, y, width, height } = rescueZone;

    const beaconGrad = ctx.createLinearGradient(0, y - 140, 0, y);
    beaconGrad.addColorStop(0, "rgba(52, 211, 153, 0)");
    beaconGrad.addColorStop(1, "rgba(52, 211, 153, 0.22)");
    ctx.fillStyle = beaconGrad;
    ctx.fillRect(x + 12, y - 140, width - 24, 140);

    drawRoundedRect(x, y, width, height, 6);
    ctx.fillStyle = "#059669";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#6ee7b7";
    ctx.stroke();

    ctx.fillStyle = "#ecfdf5";
    ctx.font = "700 11px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("RESCUE ZONE", x + width * 0.5, y + height * 0.5 + 4);
  }

  function drawSurvivorFigure(x, feetY) {
    ctx.fillStyle = "#38bdf8";
    drawRoundedRect(x - 6, feetY - 20, 12, 14, 3);
    ctx.fill();

    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.arc(x, feetY - 26, 6, 0, Math.PI * 2);
    ctx.fill();

    const wave = Math.sin(elapsedTime * 7) * 4;
    ctx.strokeStyle = "#fde047";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x + 6, feetY - 16);
    ctx.lineTo(x + 13, feetY - 23 + wave);
    ctx.stroke();
  }

  function drawLedges() {
    for (const ledge of ledges) {
      ctx.fillStyle = "rgba(15, 23, 42, 0.45)";
      ctx.beginPath();
      ctx.moveTo(ledge.x + 14, ledge.y + ledge.height);
      ctx.lineTo(ledge.x + ledge.width - 14, ledge.y + ledge.height);
      ctx.lineTo(ledge.x + ledge.width * 0.5, ledge.y + ledge.height + 34);
      ctx.closePath();
      ctx.fill();

      drawRoundedRect(ledge.x, ledge.y, ledge.width, ledge.height, 5);
      ctx.fillStyle = "#475569";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#94a3b8";
      ctx.stroke();

      if (ledge.hasSurvivor) {
        drawSurvivorFigure(ledge.x + ledge.width * 0.5, ledge.y);
      }
    }
  }

  function drawObstacles() {
    for (const obs of obstacles) {
      const aura = ctx.createRadialGradient(obs.x, obs.y, obs.radius * 0.4, obs.x, obs.y, obs.radius * 1.75);
      aura.addColorStop(0, "rgba(244, 63, 94, 0.35)");
      aura.addColorStop(1, "rgba(244, 63, 94, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(obs.x, obs.y, obs.radius * 1.75, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#e11d48";
      ctx.beginPath();
      ctx.arc(obs.x, obs.y, obs.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#fda4af";
      ctx.stroke();

      ctx.strokeStyle = "#ffe4e6";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(obs.x, obs.y, obs.radius * 0.48, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawPendulumAndPlatform(alpha) {
    const { pivotX, pivotY, platformWidth, platformHeight } = pendulum;

    // Interpolate angle & cable length between fixed physics steps for silky rendering at any refresh rate
    const renderAngle = pendulum.prevAngle + (pendulum.angle - pendulum.prevAngle) * alpha;
    const renderLength = pendulum.prevLength + (pendulum.length - pendulum.prevLength) * alpha;

    const maxVerticalDrop = view.groundY - pivotY - platformHeight * 0.5 - 4;
    const cosAngle = Math.max(0.05, Math.cos(renderAngle));
    const effectiveLength = Math.min(renderLength, maxVerticalDrop / cosAngle);

    const platX = pivotX + effectiveLength * Math.sin(renderAngle);
    const platY = pivotY + effectiveLength * Math.cos(renderAngle);

    // Overhead anchor beam & fixed suspension support
    ctx.fillStyle = "#1e293b";
    drawRoundedRect(pivotX - 70, 0, 140, 22, 6);
    ctx.fill();

    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(pivotX, 22);
    ctx.lineTo(pivotX, pivotY);
    ctx.stroke();

    // Taut cable connecting fixed pivot to rescue platform
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(platX, platY);
    ctx.stroke();

    // Fixed suspension pivot joint
    ctx.fillStyle = "#0f172a";
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rescue platform attached to cable
    const pLeft = platX - platformWidth * 0.5;
    const pTop = platY - platformHeight * 0.5;

    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(platX, platY);
    ctx.lineTo(pLeft + 14, pTop);
    ctx.moveTo(platX, platY);
    ctx.lineTo(pLeft + platformWidth - 14, pTop);
    ctx.stroke();

    drawRoundedRect(pLeft, pTop, platformWidth, platformHeight, 6);
    ctx.fillStyle = "#f59e0b";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#fef08a";
    ctx.stroke();

    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(pLeft + 6, pTop);
    ctx.lineTo(pLeft + 6, pTop - 9);
    ctx.moveTo(pLeft + platformWidth - 6, pTop);
    ctx.lineTo(pLeft + platformWidth - 6, pTop - 9);
    ctx.stroke();

    if (pendulum.hasPassenger) {
      drawSurvivorFigure(platX, pTop);
    }
  }

  function drawParticles() {
    for (const p of particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function render(interpolationAlpha) {
    ctx.clearRect(0, 0, view.width, view.height);
    drawSkyAndMountains();
    drawGroundAndProps();
    drawRescueZone();
    drawLedges();
    drawObstacles();
    drawPendulumAndPlatform(interpolationAlpha);
    drawParticles();
  }

  let lastFrameTime = 0;

  function loop(timestamp) {
    if (!lastFrameTime) {
      lastFrameTime = timestamp;
    }
    const frameDt = Math.min((timestamp - lastFrameTime) / 1000, MAX_FRAME_DT);
    lastFrameTime = timestamp;
    elapsedTime += frameDt;

    if (gameMode === "PLAYING") {
      // Countdown timer
      timerAccum += frameDt;
      if (timerAccum >= 1) {
        const wholeSeconds = Math.floor(timerAccum);
        timerAccum -= wholeSeconds;
        timeRemaining -= wholeSeconds;
        updateHud();

        if (timeRemaining <= 0) {
          timeRemaining = 0;
          updateHud();
          gameMode = "GAME_OVER";
          openModal(
            "Time Expired",
            `The mission clock ran out before all survivors reached safety.<br/>Current Score: <strong>${score}</strong>`,
            "Retry Mission"
          );
        }
      }

      // Fixed-timestep pendulum physics loop
      physicsAccum += frameDt;
      while (physicsAccum >= FIXED_DT && gameMode === "PLAYING") {
        stepPendulumPhysics(FIXED_DT);
        evaluateInteractions();
        physicsAccum -= FIXED_DT;
      }

      updateWorldEntities(frameDt);
    }

    const alpha = gameMode === "PLAYING" ? physicsAccum / FIXED_DT : 1;
    render(alpha);
    requestAnimationFrame(loop);
  }

  // Initial setup
  canvas.width = view.width;
  canvas.height = view.height;
  loadStage(0);
  openModal(
    "Pendulum Rescue",
    "<strong>Left / Right</strong> or <strong>A / D</strong>: Pump swing · <strong>Up / Down</strong> or <strong>W / S</strong>: Cable length · <strong>Space</strong>: Brake.<br/>Pick up survivors from ledges and deliver them to the <strong>Rescue Zone</strong>.",
    "Launch Rescue"
  );
  requestAnimationFrame(loop);
})();