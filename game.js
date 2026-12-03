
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


