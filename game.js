
"use strict";

// ==========================================
// G0425 - PENDULUM RESCUE
// Complete vanilla JavaScript game
// ==========================================

// DOM ELEMENTS

const world = document.getElementById("gameWorld");
const arm = document.getElementById("pendulumArm");
const rescueZone = document.getElementById("rescueZone");

const levelDisplay = document.getElementById("level");
const rescuedDisplay = document.getElementById("rescued");
const scoreDisplay = document.getElementById("score");

const statusMessage = document.getElementById("statusMessage");
const resultMessage = document.getElementById("resultMessage");

const leftBtn = document.getElementById("leftBtn");
const rightBtn = document.getElementById("rightBtn");
const restartBtn = document.getElementById("restartBtn");

// ==========================================
// PHYSICS SETTINGS
// ==========================================

const GRAVITY = 9.81;
const DAMPING = 0.18;
const CONTROL_ACCELERATION = 0.12;

const MAX_ANGLE = 65 * Math.PI / 180;
const MAX_TARGET_ANGLE = 45 * Math.PI / 180;

const FIXED_STEP = 1 / 120;

// ==========================================
// GAME STATE
// ==========================================

let angle = 0;
let angularVelocity = 0;
let angularAcceleration = 0;

let armLength = 250;

let leftPressed = false;
let rightPressed = false;

let level = 1;
let rescued = 0;
let score = 0;

let targetSide = -1;
let targetAngle = 0;

let rescueHoldTime = 0;
let resultTimer = 0;

let lastTimestamp = 0;
let accumulator = 0;

const keys = new Set();

// ==========================================
// INITIALIZE GAME
// ==========================================

function initializeGame() {

    resizeGame();

    targetAngle = calculateTargetAngle();

    positionRescueZone();

    updateStats();

    render();

    statusMessage.textContent =
        "Use LEFT and RIGHT to swing the platform.";

    requestAnimationFrame(gameLoop);
}

// ==========================================
// RESPONSIVE GAME DIMENSIONS
// ==========================================

function resizeGame() {

    armLength = Math.min(
        world.clientHeight * 0.58,
        280
    );

    arm.style.height = armLength + "px";

    targetAngle = calculateTargetAngle();

    positionRescueZone();

    render();
}

// ==========================================
// FIXED PIVOT POSITION
// ==========================================

function getPivotPosition() {

    return {
        x: world.clientWidth / 2,
        y: 52
    };
}

// ==========================================
// TARGET ANGLE
// ==========================================

function calculateTargetAngle() {

    const maximumHorizontalDistance =
        Math.max(30, world.clientWidth / 2 - 78);

    const availableAngle = Math.asin(
        Math.min(
            Math.sin(MAX_TARGET_ANGLE),
            maximumHorizontalDistance / armLength
        )
    );

    return targetSide * availableAngle;
}

// ==========================================
// PLATFORM POSITION
// ==========================================

function getPlatformPosition(currentAngle) {

    const pivot = getPivotPosition();

    return {
        x: pivot.x + armLength * Math.sin(currentAngle),
        y: pivot.y + armLength * Math.cos(currentAngle)
    };
}

// ==========================================
// RESCUE TARGET POSITION
// ==========================================

function getTargetPosition() {

    return getPlatformPosition(targetAngle);
}

function positionRescueZone() {

    const target = getTargetPosition();

    rescueZone.style.left =
        (target.x - 66) + "px";

    rescueZone.style.top =
        (target.y - 19) + "px";
}

// ==========================================
// PENDULUM PHYSICS
// ==========================================

function updatePhysics(dt) {

    let input = 0;

    if (
        leftPressed ||
        keys.has("arrowleft") ||
        keys.has("a")
    ) {
        input -= 1;
    }

    if (
        rightPressed ||
        keys.has("arrowright") ||
        keys.has("d")
    ) {
        input += 1;
    }

    // Gravity creates natural pendulum motion.
    const gravityAcceleration =
        -(GRAVITY / armLength) * Math.sin(angle);

    // Damping gradually reduces excessive swinging.
    const dampingAcceleration =
        -DAMPING * angularVelocity;

    // Player input influences the pendulum.
    const controlAcceleration =
        input * CONTROL_ACCELERATION;

    angularAcceleration =
        gravityAcceleration +
        dampingAcceleration +
        controlAcceleration;

    // Preserve angular velocity and momentum.
    angularVelocity += angularAcceleration * dt;

    // Update the angular position.
    angle += angularVelocity * dt;

    // Keep the pendulum within its mechanical limits.
    if (angle > MAX_ANGLE) {

        angle = MAX_ANGLE;

        if (angularVelocity > 0) {
            angularVelocity = 0;
        }
    }

    if (angle < -MAX_ANGLE) {

        angle = -MAX_ANGLE;

        if (angularVelocity < 0) {
            angularVelocity = 0;
        }
    }

    checkRescue(dt);
}

// ==========================================
// RESCUE COLLISION / ALIGNMENT DETECTION
// ==========================================

function checkRescue(dt) {

    const platformPosition =
        getPlatformPosition(angle);

    const targetPosition =
        getTargetPosition();

    const distance = Math.hypot(
        platformPosition.x - targetPosition.x,
        platformPosition.y - targetPosition.y
    );

    // Platform must be close to the target.
    const insideTarget = distance < 20;

    // Platform must also move slowly.
    const platformSpeed =
        armLength * Math.abs(angularVelocity);

    const movingSlowly = platformSpeed < 30;

    if (insideTarget && movingSlowly) {

        rescueHoldTime += dt;

        statusMessage.textContent =
            "Excellent! Hold the platform steady...";

        if (rescueHoldTime >= 0.65) {
            completeRescue();
        }

    } else {

        rescueHoldTime = 0;

        statusMessage.textContent =
            "Align the swinging platform with the rescue target.";
    }
}

// ==========================================
// COMPLETE RESCUE
// ==========================================

function completeRescue() {

    rescued++;
    score += 100;
    level++;

    updateStats();

    resultMessage.textContent =
        "RESCUE COMPLETE! +100";

    resultTimer = 1.5;

    rescueHoldTime = 0;

    // Move the next rescue target to the opposite side.
    targetSide *= -1;

    targetAngle = calculateTargetAngle();

    positionRescueZone();

    statusMessage.textContent =
        "Next level! Guide the platform to the new target.";
}

// ==========================================
// UPDATE SCOREBOARD
// ==========================================

function updateStats() {

    levelDisplay.textContent = level;
    rescuedDisplay.textContent = rescued;
    scoreDisplay.textContent = score;
}

// ==========================================
// RENDER PENDULUM
// ==========================================

function render() {

    // The arm rotates around the fixed pivot.
    // The platform remains attached to the arm.
    arm.style.transform =
        `rotate(${angle}rad)`;

}

// ==========================================
// KEYBOARD CONTROLS
// ==========================================

document.addEventListener("keydown", function(event) {

    const key = event.key.toLowerCase();

    if (
        key === "arrowleft" ||
        key === "arrowright"
    ) {
        event.preventDefault();
    }

    keys.add(key);

});

document.addEventListener("keyup", function(event) {

    keys.delete(event.key.toLowerCase());

});

// ==========================================
// BUTTON CONTROLS
// ==========================================

function setupHoldButton(button, direction) {

    function press(event) {

        event.preventDefault();

        if (direction === "left") {
            leftPressed = true;
        } else {
            rightPressed = true;
        }
    }

    function release() {

        if (direction === "left") {
            leftPressed = false;
        } else {
            rightPressed = false;
        }
    }

    button.addEventListener("pointerdown", press);
    button.addEventListener("pointerup", release);
    button.addEventListener("pointerleave", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
}

setupHoldButton(leftBtn, "left");
setupHoldButton(rightBtn, "right");

// ==========================================
// CLEAR CONTROLS WHEN WINDOW LOSES FOCUS
// ==========================================

function clearControls() {

    leftPressed = false;
    rightPressed = false;

    keys.clear();
}

window.addEventListener("blur", clearControls);

// ==========================================
// RESTART GAME
// ==========================================

function restartGame() {

    angle = 0;
    angularVelocity = 0;
    angularAcceleration = 0;

    level = 1;
    rescued = 0;
    score = 0;

    targetSide = -1;

    rescueHoldTime = 0;
    resultTimer = 0;

    accumulator = 0;

    clearControls();

    targetAngle = calculateTargetAngle();

    positionRescueZone();

    updateStats();

    resultMessage.textContent = "";

    statusMessage.textContent =
        "Game restarted! Start swinging.";

    render();
}

restartBtn.addEventListener("click", restartGame);

// ==========================================
// MAIN GAME LOOP
// ==========================================

function gameLoop(timestamp) {

    if (lastTimestamp === 0) {
        lastTimestamp = timestamp;
    }

    let frameTime =
        (timestamp - lastTimestamp) / 1000;

    lastTimestamp = timestamp;

    // Prevent large physics jumps after a delayed frame.
    frameTime = Math.min(frameTime, 0.05);

    accumulator += frameTime;

    // Fixed timestep gives consistent physics.
    while (accumulator >= FIXED_STEP) {

        updatePhysics(FIXED_STEP);

        accumulator -= FIXED_STEP;
    }

    // Clear rescue notification after its display time.
    if (resultTimer > 0) {

        resultTimer -= frameTime;

        if (resultTimer <= 0) {
            resultMessage.textContent = "";
        }
    }

    render();

    requestAnimationFrame(gameLoop);
}

// ==========================================
// WINDOW RESIZE
// ==========================================

window.addEventListener("resize", resizeGame);

// ==========================================
// START GAME
// ==========================================

initializeGame();

/* ==========================================
   PENDULUM RESCUE — CONNECTED GAME ADD-ON
   Scoring, timer, rescue checks and tutorial
   ========================================== */

(() => {
  "use strict";

  const PR = {
    score: 0,
    level: 1,
    rescued: 0,
    timeLeft: 90,
    timerId: null,
    lastTick: 0,
    paused: true,
    ended: false,
    scoredTargets: new Set(),
    rescueStart: 0,
    tutorialStep: 0,

    levelSettings: {
      1: { time: 90, targets: 2 },
      2: { time: 75, targets: 3 }
    },

    tutorial: [
      ["Pendulum movement", "Watch how the platform swings from its fixed pivot."],
      ["Swing control", "Use your existing left and right controls to move the platform."],
      ["Target positioning", "Guide the platform towards the rescue target."],
      ["Accurate collision", "Slow down and position the platform carefully."],
      ["Successful rescue", "Hold the platform in position to complete the rescue."]
    ]
  };

  const prElement = id => document.getElementById(id);

  const prUI = {
    timer: prElement("prTimer"),
    score: prElement("prScore"),
    rescues: prElement("prRescues"),
    popup: prElement("prScorePopup"),
    tutorialTitle: prElement("prTutorialTitle"),
    tutorialText: prElement("prTutorialText"),
    tutorialStep: prElement("prTutorialStep"),
    message: prElement("prLevelMessage")
  };

  if (Object.values(prUI).some(element => !element)) {
    console.error("Pendulum Rescue add-on: Missing PR HTML elements.");
    return;
  }

  function prRender() {
    const minutes = Math.floor(PR.timeLeft / 60);
    const seconds = Math.floor(PR.timeLeft % 60);

    prUI.timer.textContent =
      `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

    prUI.timer.classList.toggle("pr-warning", PR.timeLeft <= 15);
    prUI.score.textContent = PR.score;
    prUI.rescues.textContent =
      `${PR.rescued} / ${PR.levelSettings[PR.level].targets}`;
  }

  function prAward(points, reason) {
    PR.score += points;
    prUI.score.textContent = PR.score;

    prUI.score.classList.remove("pr-pop");
    void prUI.score.offsetWidth;
    prUI.score.classList.add("pr-pop");

    prUI.popup.textContent = `+${points}`;
    prUI.popup.classList.remove("pr-popup-animation");
    void prUI.popup.offsetWidth;
    prUI.popup.classList.add("pr-popup-animation");

    prUI.message.textContent = `${reason} +${points} points`;
  }

  function prStartTimer() {
    prStopTimer();

    PR.paused = false;
    PR.ended = false;
    PR.lastTick = performance.now();

    PR.timerId = setInterval(() => {
      if (PR.paused || PR.ended) return;

      const now = performance.now();
      const elapsed = (now - PR.lastTick) / 1000;
      PR.lastTick = now;

      PR.timeLeft = Math.max(0, PR.timeLeft - elapsed);
      prRender();

      if (PR.timeLeft <= 0) {
        prStopTimer();
        PR.ended = true;
        PR.paused = true;
        prUI.message.textContent = "Time is up! Level failed.";

        document.dispatchEvent(new CustomEvent("pr:time-up", {
          detail: { level: PR.level, score: PR.score }
        }));
      }
    }, 100);
  }

  function prStopTimer() {
    if (PR.timerId !== null) {
      clearInterval(PR.timerId);
      PR.timerId = null;
    }
  }

  function prPauseTimer() {
    if (PR.ended || PR.paused) return;

    PR.paused = true;
    prStopTimer();
  }

  function prResumeTimer() {
    if (PR.ended || !PR.paused || PR.timeLeft <= 0) return;

    prStartTimer();
  }

  function prStartLevel(level) {
    if (!PR.levelSettings[level]) return;

    PR.level = level;
    PR.rescued = 0;
    PR.scoredTargets.clear();
    PR.timeLeft = PR.levelSettings[level].time;
    PR.ended = false;
    PR.paused = true;

    prStopTimer();
    prRender();

    if (level === 1) {
      PR.tutorialStep = 0;
      prShowTutorial();
    } else {
      prUI.message.textContent = "Level 2 — Complete all rescues!";
    }
  }

  function prShowTutorial() {
    const step = PR.tutorial[PR.tutorialStep];
    if (!step) return;

    prUI.tutorialTitle.textContent = step[0];
    prUI.tutorialText.textContent = step[1];
    prUI.tutorialStep.textContent =
      `Step ${PR.tutorialStep + 1} of ${PR.tutorial.length}`;
  }

  function prNextTutorialStep() {
    if (PR.level !== 1 || PR.tutorialStep >= PR.tutorial.length - 1) {
      return;
    }

    PR.tutorialStep++;
    prShowTutorial();
  }

  function prRegisterRescue(targetId, accuracy, efficiency) {
    if (PR.paused || PR.ended) return false;

    const key = `${PR.level}-${targetId}`;

    if (PR.scoredTargets.has(key)) return false;

    PR.scoredTargets.add(key);
    PR.rescued++;

    prAward(100, "Successful rescue!");

    if (accuracy >= 0.85) {
      prAward(25, "Precision bonus!");
    }

    if (efficiency) {
      prAward(20, "Efficiency bonus!");
    }

    prRender();

    if (PR.level === 1) {
      prNextTutorialStep();
    }

    if (PR.rescued >= PR.levelSettings[PR.level].targets) {
      prCompleteLevel();
    }

    return true;
  }

  function prCompleteLevel() {
    if (PR.ended) return;

    PR.ended = true;
    PR.paused = true;
    prStopTimer();

    const bonus = Math.floor(PR.timeLeft) * 2;
    prAward(bonus, "Level completion time bonus!");

    prUI.message.textContent =
      `Level ${PR.level} completed! Score: ${PR.score}`;

    document.dispatchEvent(new CustomEvent("pr:level-complete", {
      detail: {
        level: PR.level,
        score: PR.score,
        nextLevel: PR.level < 2 ? PR.level + 1 : null
      }
    }));
  }

  /*
    Call this from your existing rescue collision code.
    accuracy must be between 0 and 1.
    Example:
    PendulumRescueAddon.rescue("target-1", 0.95, true);
  */

  window.PendulumRescueAddon = {
    startLevel: prStartLevel,
    startTimer: prStartTimer,
    pauseTimer: prPauseTimer,
    resumeTimer: prResumeTimer,
    stopTimer: prStopTimer,
    rescue: prRegisterRescue,
    completeLevel: prCompleteLevel,
    nextTutorialStep: prNextTutorialStep,
    getState: () => ({
      score: PR.score,
      level: PR.level,
      rescued: PR.rescued,
      timeLeft: PR.timeLeft,
      paused: PR.paused,
      ended: PR.ended
    })
  };

  prStartLevel(1);

  document.addEventListener("pr:game-start", prStartTimer);
  document.addEventListener("pr:game-pause", prPauseTimer);
  document.addEventListener("pr:game-resume", prResumeTimer);
  document.addEventListener("pr:game-end", () => {
    PR.ended = true;
    PR.paused = true;
    prStopTimer();
  });

  prRender();

})();

/* ============================================
   PENDULUM RESCUE — LEVEL 2 EXTENSION
   Hazards, power-ups and checkpoints
   ============================================ */

(() => {
  "use strict";

  const world = document.getElementById("gameWorld");
  const arm = document.getElementById("pendulumArm");
  const target = document.getElementById("rescueTarget");

  const hazardLayer = document.getElementById("prHazardLayer");
  const powerLayer = document.getElementById("prPowerLayer");
  const checkpointDisplay = document.getElementById("prCheckpoint");
  const powerStatus = document.getElementById("prPowerStatus");
  const message = document.getElementById("prExtraMessage");
  const restartButton = document.getElementById("prRestartLevel");
  const menuButton = document.getElementById("prMainMenu");

  const addon = window.PendulumRescueAddon;

  if (
    !world || !arm || !target || !hazardLayer ||
    !powerLayer || !checkpointDisplay || !powerStatus ||
    !message || !restartButton || !menuButton || !addon
  ) {
    console.error(
      "Pendulum Rescue extension: Required elements or previous add-on are missing."
    );
    return;
  }

  const EXTRA = {
    level: 1,
    active: false,
    paused: true,
    ended: false,
    lastTime: 0,
    frame: null,
    session: {},
    hazards: [],
    powers: [],
    collected: new Set(),
    activePower: null,
    powerEnd: 0,
    collisionCooldown: 0,
    hazardPenalty: 0,
    checkpoint: 0,
    checkpointTargets: new Set()
  };

  const LEVELS = {
    1: {
      hazards: [],
      powers: [
        { id: "p1", type: "precision", x: 0.35, y: 0.58 },
        { id: "p2", type: "time", x: 0.72, y: 0.65 }
      ]
    },
    2: {
      hazards: [
        {
          id: "h1",
          axis: "x",
          start: 0.22,
          end: 0.78,
          y: 0.48,
          speed: 0.55,
          size: 46
        },
        {
          id: "h2",
          axis: "y",
          start: 0.45,
          end: 0.78,
          x: 0.78,
          speed: 0.38,
          size: 46
        }
      ],
      powers: [
        { id: "p3", type: "precision", x: 0.25, y: 0.72 },
        { id: "p4", type: "time", x: 0.54, y: 0.32 },
        { id: "p5", type: "rescue", x: 0.87, y: 0.65 }
      ]
    }
  };

  const POWER_INFO = {
    precision: {
      icon: "◎",
      label: "Precision Assist",
      duration: 7000
    },
    time: {
      icon: "◷",
      label: "Time Bonus",
      duration: 0
    },
    rescue: {
      icon: "★",
      label: "Rescue Bonus",
      duration: 0
    }
  };

  function getState() {
    return addon.getState();
  }

  function getPlatformElement() {
    return arm.querySelector(".platform") || arm;
  }

  function rectanglesOverlap(a, b) {
    return (
      a.left < b.right &&
      a.right > b.left &&
      a.top < b.bottom &&
      a.bottom > b.top
    );
  }

  function getRelativeRect(element) {
    const elementRect = element.getBoundingClientRect();
    const worldRect = world.getBoundingClientRect();

    return {
      left: elementRect.left - worldRect.left,
      right: elementRect.right - worldRect.left,
      top: elementRect.top - worldRect.top,
      bottom: elementRect.bottom - worldRect.top
    };
  }

  function getPlatformRect() {
    return getRelativeRect(getPlatformElement());
  }

  function createHazards() {
    hazardLayer.innerHTML = "";
    EXTRA.hazards = [];

    LEVELS[EXTRA.level].hazards.forEach(config => {
      const element = document.createElement("div");
      element.className = "pr-hazard";
      element.setAttribute("aria-label", "Moving hazard");
      hazardLayer.appendChild(element);

      EXTRA.hazards.push({
        ...config,
        element,
        phase: 0,
        x: config.start,
        y: config.y ?? config.start,
        hit: false
      });
    });
  }

  function createPowerUps() {
    powerLayer.innerHTML = "";
    EXTRA.powers = [];

    LEVELS[EXTRA.level].powers.forEach(config => {
      if (EXTRA.collected.has(config.id)) return;

      const element = document.createElement("div");
      element.className = `pr-power ${config.type}`;
      element.textContent = POWER_INFO[config.type].icon;
      element.setAttribute(
        "aria-label",
        POWER_INFO[config.type].label
      );

      element.style.left = `${config.x * 100}%`;
      element.style.top = `${config.y * 100}%`;

      powerLayer.appendChild(element);

      EXTRA.powers.push({
        ...config,
        element,
        collected: false
      });
    });
  }

  function updateHazards(delta) {
    const width = world.clientWidth;
    const height = world.clientHeight;

    EXTRA.hazards.forEach(hazard => {
      hazard.phase += delta * hazard.speed;

      // Smooth back-and-forth movement, never random.
      const wave = (Math.sin(hazard.phase) + 1) / 2;

      if (hazard.axis === "x") {
        hazard.x =
          hazard.start + (hazard.end - hazard.start) * wave;

        hazard.element.style.left =
          `${hazard.x * width - hazard.size / 2}px`;

        hazard.element.style.top =
          `${hazard.y * height - hazard.size / 2}px`;
      } else {
        hazard.y =
          hazard.start + (hazard.end - hazard.start) * wave;

        hazard.element.style.left =
          `${hazard.x * width - hazard.size / 2}px`;

        hazard.element.style.top =
          `${hazard.y * height - hazard.size / 2}px`;
      }
    });
  }

  function updatePowerStatus(label) {
    powerStatus.textContent = label;
    message.textContent = label;
  }

  function activatePower(power) {
    if (power.collected || EXTRA.collected.has(power.id)) return;

    power.collected = true;
    EXTRA.collected.add(power.id);
    power.element.remove();

    const info = POWER_INFO[power.type];

    if (power.type === "precision") {
      EXTRA.activePower = "precision";
      EXTRA.powerEnd = performance.now() + info.duration;

      target.classList.add("pr-precision-active");
      updatePowerStatus("Precision Assist active!");

      return;
    }

    if (power.type === "time") {
      document.dispatchEvent(new CustomEvent("pr:add-time", {
        detail: { seconds: 10 }
      }));

      updatePowerStatus("Time Bonus: +10 seconds!");
      return;
    }

    if (power.type === "rescue") {
      EXTRA.session.rescueBonus = true;

      updatePowerStatus("Rescue Bonus ready: +50 points!");
    }
  }

  function updatePowerDuration(now) {
    if (
      EXTRA.activePower === "precision" &&
      now >= EXTRA.powerEnd
    ) {
      EXTRA.activePower = null;
      target.classList.remove("pr-precision-active");
      updatePowerStatus("Precision Assist ended");
    }
  }

  function checkPowerCollisions(platformRect) {
    EXTRA.powers.forEach(power => {
      if (power.collected) return;

      const powerRect = getRelativeRect(power.element);

      if (rectanglesOverlap(platformRect, powerRect)) {
        activatePower(power);
      }
    });
  }

  function checkHazardCollisions(platformRect) {
    if (EXTRA.collisionCooldown > 0) return;

    for (const hazard of EXTRA.hazards) {
      const hazardRect = getRelativeRect(hazard.element);

      if (rectanglesOverlap(platformRect, hazardRect)) {
        EXTRA.collisionCooldown = 1.2;

        // Fair penalty: no change to pendulum physics.
        document.dispatchEvent(new CustomEvent("pr:hazard-hit", {
          detail: { penaltySeconds: 3, hazardId: hazard.id }
        }));

        message.textContent = "Hazard contact! Watch your timing.";
        return;
      }
    }
  }

  function updateCheckpoint() {
    const state = getState();
    const rescued = state.rescued;

    if (rescued > EXTRA.checkpoint) {
      EXTRA.checkpoint = rescued;
      checkpointDisplay.textContent =
        `${EXTRA.checkpoint} / ${LEVELS[EXTRA.level].targets ?? (EXTRA.level === 1 ? 2 : 3)}`;
    }
  }

  function gameFrame(now) {
    if (!EXTRA.active || EXTRA.paused || EXTRA.ended) return;

    if (!EXTRA.lastTime) EXTRA.lastTime = now;

    const delta = Math.min((now - EXTRA.lastTime) / 1000, 0.05);
    EXTRA.lastTime = now;

    if (EXTRA.collisionCooldown > 0) {
      EXTRA.collisionCooldown =
        Math.max(0, EXTRA.collisionCooldown - delta);
    }

    updateHazards(delta);
    updatePowerDuration(now);

    const platformRect = getPlatformRect();

    checkHazardCollisions(platformRect);
    checkPowerCollisions(platformRect);
    updateCheckpoint();

    // Stop this extension when the main game is no longer active.
    const state = getState();

    if (state.ended) {
      stopExtension();
      return;
    }

    EXTRA.frame = requestAnimationFrame(gameFrame);
  }

  function startExtension(level) {
    if (!LEVELS[level]) return;

    stopExtension();

    EXTRA.level = level;
    EXTRA.active = true;
    EXTRA.paused = false;
    EXTRA.ended = false;
    EXTRA.lastTime = 0;
    EXTRA.checkpoint = 0;
    EXTRA.collisionCooldown = 0;
    EXTRA.activePower = null;
    EXTRA.powerEnd = 0;
    EXTRA.checkpointTargets.clear();

    target.classList.remove("pr-precision-active");
    checkpointDisplay.textContent =
      `0 / ${level === 1 ? 2 : 3}`;

    updatePowerStatus("None active");

    createHazards();
    createPowerUps();

    EXTRA.frame = requestAnimationFrame(gameFrame);
  }

  function stopExtension() {
    EXTRA.active = false;

    if (EXTRA.frame !== null) {
      cancelAnimationFrame(EXTRA.frame);
      EXTRA.frame = null;
    }
  }

  function pauseExtension() {
    EXTRA.paused = true;
    EXTRA.lastTime = 0;
  }

  function resumeExtension() {
    if (!EXTRA.active || EXTRA.ended) return;

    EXTRA.paused = false;
    EXTRA.lastTime = 0;

    if (EXTRA.frame === null) {
      EXTRA.frame = requestAnimationFrame(gameFrame);
    }
  }

  function restartCurrentLevel() {
    stopExtension();

    // Restart only the current level. Keep the session score.
    EXTRA.collected.clear();
    EXTRA.session.rescueBonus = false;

    addon.startLevel(EXTRA.level);
    startExtension(EXTRA.level);

    document.dispatchEvent(new Event("pr:game-start"));
    message.textContent = "Level restarted. Good luck!";
  }

  function returnToMenu() {
    stopExtension();
    addon.stopTimer();

    document.dispatchEvent(new CustomEvent("pr:return-to-menu", {
      detail: { level: EXTRA.level }
    }));

    message.textContent = "Returning to main menu...";
  }

  restartButton.addEventListener("click", restartCurrentLevel);
  menuButton.addEventListener("click", returnToMenu);

  document.addEventListener("pr:game-start", () => {
    resumeExtension();
  });

  document.addEventListener("pr:game-pause", pauseExtension);
  document.addEventListener("pr:game-resume", resumeExtension);

  document.addEventListener("pr:level-complete", event => {
    stopExtension();

    const nextLevel = event.detail.nextLevel;

    if (nextLevel) {
      message.textContent =
        `Level ${EXTRA.level} complete! Prepare for Level ${nextLevel}.`;
    } else {
      message.textContent = "All levels completed!";
    }
  });

  document.addEventListener("pr:time-up", () => {
    EXTRA.ended = true;
    stopExtension();
  });

  document.addEventListener("pr:game-end", () => {
    EXTRA.ended = true;
    stopExtension();
  });

  document.addEventListener("pr:target-rescued", event => {
    if (EXTRA.session.rescueBonus) {
      EXTRA.session.rescueBonus = false;

      addon.rescue(
        event.detail.targetId,
        event.detail.accuracy ?? 0.9,
        event.detail.efficient ?? false
      );

      // Bonus is awarded separately through the main score API
      // only if your scoring add-on exposes a bonus method.
    }
  });

  window.PendulumRescueExtras = {
    start: startExtension,
    pause: pauseExtension,
    resume: resumeExtension,
    stop: stopExtension,
    restart: restartCurrentLevel,
    getCheckpoint: () => EXTRA.checkpoint
  };

  // Start with the current level from the existing add-on.
  startExtension(getState().level);
})();

/* ===========================================
   PENDULUM RESCUE — MENU, AUDIO & EFFECTS
   Append-only visual extension
   =========================================== */

(() => {
  "use strict";

  const get = id => document.getElementById(id);

  const menu = get("prMainMenuScreen");
  const instructions = get("prInstructionsScreen");
  const levelSelect = get("prLevelSelect");
  const playButton = get("prPlayButton");
  const howButton = get("prHowButton");
  const backButton = get("prBackButton");
  const soundButton = get("prSoundButton");
  const muteButton = get("prMuteButton");
  const canvas = get("prEffectsCanvas");

  const addon = window.PendulumRescueAddon;
  const extras = window.PendulumRescueExtras;

  if (
    !menu || !instructions || !levelSelect ||
    !playButton || !howButton || !backButton ||
    !soundButton || !muteButton || !canvas ||
    !addon || !extras
  ) {
    console.error("Menu extension: Missing HTML elements or game add-ons.");
    return;
  }

  const context = canvas.getContext("2d");

  if (!context) {
    console.error("Menu extension: Canvas context unavailable.");
    return;
  }

  let soundEnabled = true;
  let audioContext = null;
  let particles = [];
  let particleFrame = null;
  let playing = false;

  function resizeCanvas() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);

    canvas.style.width = `${window.innerWidth}px`;
    canvas.style.height = `${window.innerHeight}px`;

    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();

  function showMenu() {
    menu.classList.remove("pr-hidden");
    instructions.classList.add("pr-hidden");
    playing = false;
  }

  function showInstructions() {
    menu.classList.add("pr-hidden");
    instructions.classList.remove("pr-hidden");
  }

  function startAudio() {
    if (!soundEnabled) return;

    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext;

    if (!AudioContextClass) return;

    if (!audioContext) {
      audioContext = new AudioContextClass();
    }

    if (audioContext.state === "suspended") {
      audioContext.resume();
    }
  }

  function playTone(frequency, duration, type = "sine", volume = 0.04) {
    if (!soundEnabled || !audioContext) return;

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(
      frequency,
      audioContext.currentTime
    );

    gain.gain.setValueAtTime(volume, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(
      0.001,
      audioContext.currentTime + duration
    );

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);
  }

  const sounds = {
    swing() {
      playTone(170, 0.09, "sine", 0.012);
    },
    rescue() {
      playTone(550, 0.12);
      setTimeout(() => playTone(780, 0.2), 100);
    },
    collision() {
      playTone(110, 0.18, "triangle", 0.06);
    },
    power() {
      playTone(620, 0.1);
      setTimeout(() => playTone(880, 0.18), 90);
    },
    complete() {
      playTone(520, 0.15);
      setTimeout(() => playTone(660, 0.15), 150);
      setTimeout(() => playTone(820, 0.3), 300);
    },
    lose() {
      playTone(250, 0.35, "triangle", 0.05);
    }
  };

  function toggleSound() {
    soundEnabled = !soundEnabled;

    soundButton.textContent =
      `SOUND: ${soundEnabled ? "ON" : "OFF"}`;

    muteButton.textContent = soundEnabled ? "🔊" : "🔇";

    if (soundEnabled) startAudio();
  }

  function playGame() {
    const selectedLevel = Number(levelSelect.value);

    if (selectedLevel !== 1 && selectedLevel !== 2) return;

    // Audio starts only after this player click.
    startAudio();

    menu.classList.add("pr-hidden");
    instructions.classList.add("pr-hidden");

    playing = true;

    addon.startLevel(selectedLevel);
    extras.start(selectedLevel);

    document.dispatchEvent(new Event("pr:game-start"));

    playTone(440, 0.12);
  }

  playButton.addEventListener("click", playGame);
  howButton.addEventListener("click", showInstructions);
  backButton.addEventListener("click", showMenu);
  soundButton.addEventListener("click", toggleSound);
  muteButton.addEventListener("click", toggleSound);

  /* PARTICLE SYSTEM */

  function createParticles(x, y, amount = 18) {
    for (let i = 0; i < amount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 35 + Math.random() * 100;

      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.65 + Math.random() * 0.35,
        maxLife: 1,
        radius: 2 + Math.random() * 3
      });
    }

    if (particleFrame === null) {
      particleFrame = requestAnimationFrame(drawParticles);
    }
  }

  let lastParticleTime = 0;

  function drawParticles(timestamp) {
    if (!lastParticleTime) lastParticleTime = timestamp;

    const delta = Math.min((timestamp - lastParticleTime) / 1000, 0.04);
    lastParticleTime = timestamp;

    context.clearRect(0, 0, window.innerWidth, window.innerHeight);

    particles = particles.filter(particle => particle.life > 0);

    particles.forEach(particle => {
      particle.x += particle.vx * delta;
      particle.y += particle.vy * delta;
      particle.vy += 65 * delta;
      particle.life -= delta;

      context.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      context.fillStyle = "#ffe19a";
      context.beginPath();
      context.arc(
        particle.x,
        particle.y,
        particle.radius,
        0,
        Math.PI * 2
      );
      context.fill();
    });

    context.globalAlpha = 1;

    if (particles.length > 0) {
      particleFrame = requestAnimationFrame(drawParticles);
    } else {
      context.clearRect(0, 0, window.innerWidth, window.innerHeight);
      particleFrame = null;
      lastParticleTime = 0;
    }
  }

  function burstAtGameCenter(amount) {
    const world = get("gameWorld");

    if (!world) return;

    const rect = world.getBoundingClientRect();

    createParticles(
      rect.left + rect.width / 2,
      rect.top + rect.height / 2,
      amount
    );
  }

  /* SOUND AND EFFECT EVENT CONNECTIONS */

  document.addEventListener("pr:target-rescued", () => {
    sounds.rescue();
    burstAtGameCenter(18);
  });

  document.addEventListener("pr:hazard-hit", () => {
    sounds.collision();
    burstAtGameCenter(8);
  });

  document.addEventListener("pr:power-collected", () => {
    sounds.power();
    burstAtGameCenter(12);
  });

  document.addEventListener("pr:level-complete", () => {
    sounds.complete();
    burstAtGameCenter(35);
  });

  document.addEventListener("pr:time-up", () => {
    sounds.lose();
  });

  document.addEventListener("pr:game-end", () => {
    playing = false;
  });

  document.addEventListener("pr:return-to-menu", showMenu);

  // Keep the menu visible until the player chooses Play.
  showMenu();

  window.PendulumRescuePresentation = {
    sound: sounds,
    particles: createParticles,
    showMenu,
    showInstructions,
    toggleSound
  };

})();
document.dispatchEvent(
  new CustomEvent("pr:target-rescued")
);
document.dispatchEvent(
  new CustomEvent("pr:power-collected")
);
/* ==========================================
   PENDULUM RESCUE - FINAL STATE CONTROLLER
   Connects pause, resume, win and lose
========================================== */

(() => {
  "use strict";

  const addon = window.PendulumRescueAddon;
  const extras = window.PendulumRescueExtras;
  const presentation = window.PendulumRescuePresentation;

  if (!addon || !extras) {
    console.error("Pendulum Rescue: Previous add-ons are missing.");
    return;
  }

  const $ = id => document.getElementById(id);

  const screens = [
    "prPauseScreen",
    "prWinScreen",
    "prLoseScreen"
  ];

  let currentLevel = 1;
  let gameState = "menu";
  let transitionLocked = false;

  function showScreen(id) {
    screens.forEach(screenId => {
      const element = $(screenId);
      if (element) element.classList.add("pr-hidden");
    });

    const screen = $(id);
    if (screen) screen.classList.remove("pr-hidden");
  }

  function getGameState() {
    return typeof addon.getState === "function"
      ? addon.getState()
      : {};
  }

  function stopGameplay() {
    addon.pauseTimer?.();
    extras.pause?.();

    document.dispatchEvent(new Event("pr:game-pause"));
  }

  function startGameplay() {
    addon.resumeTimer?.();
    extras.resume?.();

    document.dispatchEvent(new Event("pr:game-resume"));
  }

  function pauseGame() {
    if (gameState !== "playing") return;

    gameState = "paused";
    stopGameplay();
    showScreen("prPauseScreen");
  }

  function resumeGame() {
    if (gameState !== "paused") return;

    gameState = "playing";
    showScreen("__none__");
    startGameplay();
  }

  function restartGame() {
    transitionLocked = false;
    gameState = "playing";

    showScreen("__none__");

    addon.startLevel(currentLevel);
    extras.restart?.();

    document.dispatchEvent(new Event("pr:game-start"));
    startGameplay();
  }

  function returnToMenu() {
    gameState = "menu";
    transitionLocked = false;

    addon.stopTimer?.();
    extras.stop?.();

    document.dispatchEvent(new Event("pr:return-to-menu"));

    screens.forEach(id => {
      const element = $(id);
      if (element) element.classList.add("pr-hidden");
    });

    $("prMainMenuScreen")?.classList.remove("pr-hidden");
    $("prInstructionsScreen")?.classList.add("pr-hidden");
  }

  function winGame() {
    if (gameState !== "playing" || transitionLocked) return;

    transitionLocked = true;
    gameState = "won";

    stopGameplay();
    addon.stopTimer?.();
    extras.stop?.();

    const state = getGameState();

    $("prWinLevel").textContent =
      `Level ${currentLevel} completed!`;

    $("prWinRescues").textContent =
      `${state.rescued ?? 0} rescue objectives completed.`;

    $("prWinScore").textContent =
      `Final Score: ${state.score ?? 0}`;

    showScreen("prWinScreen");

    document.dispatchEvent(new Event("pr:game-end"));
  }

  function loseGame(reason = "The rescue mission has ended.") {
    if (gameState !== "playing" || transitionLocked) return;

    transitionLocked = true;
    gameState = "lost";

    stopGameplay();
    addon.stopTimer?.();
    extras.stop?.();

    const state = getGameState();

    $("prLoseReason").textContent = reason;
    $("prLoseScore").textContent =
      `Final Score: ${state.score ?? 0}`;

    showScreen("prLoseScreen");

    document.dispatchEvent(new Event("pr:game-end"));
  }

  function startSelectedLevel(level) {
    currentLevel = Number(level) === 2 ? 2 : 1;
    transitionLocked = false;
    gameState = "playing";

    screens.forEach(id => {
      $(id)?.classList.add("pr-hidden");
    });

    addon.startLevel(currentLevel);
    extras.start(currentLevel);

    document.dispatchEvent(new Event("pr:game-start"));
    startGameplay();
  }

  /* BUTTON CONNECTIONS */

  $("prPauseGameButton")?.addEventListener("click", pauseGame);
  $("prResumeButton")?.addEventListener("click", resumeGame);

  $("prPauseRestart")?.addEventListener("click", restartGame);
  $("prLoseRetry")?.addEventListener("click", restartGame);

  $("prPauseMenu")?.addEventListener("click", returnToMenu);
  $("prLoseMenu")?.addEventListener("click", returnToMenu);
  $("prWinMenu")?.addEventListener("click", returnToMenu);

  $("prWinContinue")?.addEventListener("click", () => {
    if (currentLevel === 1) {
      startSelectedLevel(2);
    } else {
      returnToMenu();
    }
  });

  /* MAIN MENU PLAY BUTTON */
  $("prPlayButton")?.addEventListener("click", event => {
    event.stopImmediatePropagation();

    const selected = $("prLevelSelect")?.value || "1";
    presentation?.sound?.("start");

    startSelectedLevel(selected);
  });

  /* TIMER EXPIRED */
  document.addEventListener("pr:time-up", () => {
    loseGame("Time has expired. Try the level again.");
  });

  /* FAILURE CONDITION */
  document.addEventListener("pr:game-failed", event => {
    loseGame(event.detail?.reason || "The rescue mission failed.");
  });

  /* ALL RESCUES COMPLETED */
  document.addEventListener("pr:all-rescues-complete", winGame);

  /* LEVEL COMPLETED */
  document.addEventListener("pr:level-complete", () => {
    winGame();
  });

  /* KEEP GAME PAUSED WHEN A SCREEN IS OPEN */
  document.addEventListener("pr:game-end", () => {
    addon.stopTimer?.();
    extras.stop?.();
  });

  /* KEYBOARD PAUSE */
  document.addEventListener("keydown", event => {
    if (event.code !== "Escape") return;

    if (gameState === "playing") {
      pauseGame();
    } else if (gameState === "paused") {
      resumeGame();
    }
  });

  /* CONNECT EXISTING RESTART BUTTON */
  $("restartBtn")?.addEventListener("click", () => {
    if (gameState === "playing" || gameState === "paused") {
      restartGame();
    }
  });

  /* INITIAL STATE */
  screens.forEach(id => $(id)?.classList.add("pr-hidden"));

  window.PendulumRescueFinal = {
    pause: pauseGame,
    resume: resumeGame,
    restart: restartGame,
    win: winGame,
    lose: loseGame,
    startLevel: startSelectedLevel,
    returnToMenu,
    getState: () => ({
      state: gameState,
      level: currentLevel,
      score: getGameState().score ?? 0
    })
  };
})();
document.dispatchEvent(new Event("pr:all-rescues-complete"));

