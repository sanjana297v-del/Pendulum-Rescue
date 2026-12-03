
"use strict";

// =====================================
// G0425 - PENDULUM RESCUE
// Core pendulum physics and rescue logic
// =====================================

const world = document.getElementById("gameWorld");
const arm = document.getElementById("pendulumArm");
const platform = document.getElementById("platform");
const player = document.getElementById("player");

const levelDisplay = document.getElementById("level");
const rescuedDisplay = document.getElementById("rescued");
const scoreDisplay = document.getElementById("score");

const statusMessage = document.getElementById("status");
const resultMessage = document.getElementById("resultMessage");

const leftBtn = document.getElementById("leftBtn");
const rightBtn = document.getElementById("rightBtn");
const releaseBtn = document.getElementById("releaseBtn");
const restartBtn = document.getElementById("restartBtn");

const rescueZone = document.getElementById("rescueZone");

const GRAVITY = 0.0015;
const ARM_LENGTH = 220;
const MAX_ANGLE = 65;
const PLATFORM_WIDTH = 115;

let angle = 0;
let angularVelocity = 0;
let acceleration = 0;

let leftPressed = false;
let rightPressed = false;

let isReleased = false;
let isRescued = false;
let isGameOver = false;

let level = 1;
let rescued = 0;
let score = 0;

let playerX = 0;
let playerY = 0;
let playerVelocityX = 0;
let playerVelocityY = 0;

let animationId = null;

const keys = new Set();

// =====================================
// INITIALIZATION
// =====================================

function initializeGame() {
    angle = 0;
    angularVelocity = 0;

    leftPressed = false;
    rightPressed = false;

    isReleased = false;
    isRescued = false;
    isGameOver = false;

    playerX = 0;
    playerY = 0;
    playerVelocityX = 0;
    playerVelocityY = 0;

    resultMessage.textContent = "";
    statusMessage.textContent =
        "Swing the platform and rescue the character!";

    player.style.display = "block";
    arm.style.display = "block";

    updateDisplays();
    render();

    if (!animationId) {
        animationId = requestAnimationFrame(gameLoop);
    }
}

// =====================================
// PENDULUM PHYSICS
// =====================================

function updatePendulum() {

    if (isReleased || isGameOver) return;

    let inputForce = 0;

    if (leftPressed || keys.has("ArrowLeft") || keys.has("a")) {
        inputForce = -0.002;
    }

    if (rightPressed || keys.has("ArrowRight") || keys.has("d")) {
        inputForce = 0.002;
    }

    acceleration =
        -(GRAVITY / ARM_LENGTH) * Math.sin(angle)
        + inputForce
        - angularVelocity * 0.001;

    angularVelocity += acceleration;
    angle += angularVelocity;

    const maxAngle = MAX_ANGLE * Math.PI / 180;

    if (angle > maxAngle) {
        angle = maxAngle;
        angularVelocity = 0;
    }

    if (angle < -maxAngle) {
        angle = -maxAngle;
        angularVelocity = 0;
    }
}

// =====================================
// PLATFORM POSITION
// =====================================

function getPlatformPosition() {

    const pivotX = world.clientWidth / 2;
    const pivotY = 20;

    const x = pivotX + ARM_LENGTH * Math.sin(angle);
    const y = pivotY + ARM_LENGTH * Math.cos(angle);

    return { x, y };
}

// =====================================
// RELEASE MECHANIC
// =====================================

function releasePlatform() {

    if (isReleased || isGameOver) return;

    isReleased = true;

    const position = getPlatformPosition();

    playerX = position.x;
    playerY = position.y - 10;

    playerVelocityX =
        ARM_LENGTH * angularVelocity * Math.cos(angle);

    playerVelocityY =
        -ARM_LENGTH * angularVelocity * Math.sin(angle);

    // Include the tangential velocity caused by gravity
    // in the direction of the swinging platform.

    statusMessage.textContent = "Rescue attempt in progress!";

    arm.style.display = "none";
    player.style.position = "absolute";

    player.style.left = playerX + "px";
    player.style.top = playerY + "px";
}

// =====================================
// RELEASED PLAYER PHYSICS
// =====================================

function updateReleasedPlayer() {

    if (!isReleased || isRescued || isGameOver) return;

    playerVelocityY += 0.18;

    playerX += playerVelocityX;
    playerY += playerVelocityY;

    player.style.left = playerX + "px";
    player.style.top = playerY + "px";

    checkRescueCollision();
    checkWorldCollision();
}

// =====================================
// RESCUE COLLISION
// =====================================

function checkRescueCollision() {

    const worldRect = world.getBoundingClientRect();
    const zoneRect = rescueZone.getBoundingClientRect();

    const zoneLeft = zoneRect.left - worldRect.left;
    const zoneRight = zoneRect.right - worldRect.left;

    const zoneTop = zoneRect.top - worldRect.top;
    const zoneBottom = zoneRect.bottom - worldRect.top;

    const playerSize = 22;

    const playerCenterX = playerX + playerSize / 2;
    const playerCenterY = playerY + playerSize / 2;

    const insideZone =
        playerCenterX >= zoneLeft &&
        playerCenterX <= zoneRight &&
        playerCenterY >= zoneTop &&
        playerCenterY <= zoneBottom;

    if (insideZone && playerVelocityY > 0) {
        completeRescue();
    }
}

// =====================================
// WORLD COLLISION
// =====================================

function checkWorldCollision() {

    if (playerY > world.clientHeight - 35) {
        failRescue();
    }

    if (
        playerX < -30 ||
        playerX > world.clientWidth + 30 ||
        playerY < -100
    ) {
        failRescue();
    }
}

// =====================================
// RESCUE SUCCESS
// =====================================

function completeRescue() {

    if (isRescued || isGameOver) return;

    isRescued = true;
    rescued++;
    score += 100;

    statusMessage.textContent = "SUCCESS! Rescue completed!";
    resultMessage.textContent = "+100 POINTS";

    updateDisplays();

    setTimeout(() => {

        if (isGameOver) return;

        level++;

        initializeGame();

        statusMessage.textContent =
            "Level " + level + ": Prepare for the next rescue!";

    }, 1500);
}

// =====================================
// RESCUE FAILURE
// =====================================

function failRescue() {

    if (isGameOver || isRescued) return;

    isGameOver = true;

    statusMessage.textContent = "Rescue failed!";
    resultMessage.textContent =
        "Try again! Press RESTART GAME.";

}

// =====================================
// RENDERING
// =====================================

function render() {

    if (!isReleased) {

        arm.style.transform =
            `rotate(${angle * 180 / Math.PI}deg)`;

    }

}

// =====================================
// DISPLAY UPDATES
// =====================================

function updateDisplays() {

    levelDisplay.textContent = level;
    rescuedDisplay.textContent = rescued;
    scoreDisplay.textContent = score;

}

// =====================================
// MAIN GAME LOOP
// =====================================

function gameLoop() {

    updatePendulum();

    updateReleasedPlayer();

    render();

    animationId = requestAnimationFrame(gameLoop);

}

// =====================================
// KEYBOARD CONTROLS
// =====================================

document.addEventListener("keydown", (event) => {

    const key = event.key.toLowerCase();

    if (
        key === "arrowleft" ||
        key === "arrowright" ||
        key === " "
    ) {
        event.preventDefault();
    }

    keys.add(key);

    if (key === " ") {
        releasePlatform();
    }

});

document.addEventListener("keyup", (event) => {

    keys.delete(event.key.toLowerCase());

});

// =====================================
// BUTTON CONTROLS
// =====================================

leftBtn.addEventListener("pointerdown", () => {
    leftPressed = true;
});

leftBtn.addEventListener("pointerup", () => {
    leftPressed = false;
});

leftBtn.addEventListener("pointerleave", () => {
    leftPressed = false;
});

leftBtn.addEventListener("pointercancel", () => {
    leftPressed = false;
});

rightBtn.addEventListener("pointerdown", () => {
    rightPressed = true;
});

rightBtn.addEventListener("pointerup", () => {
    rightPressed = false;
});

rightBtn.addEventListener("pointerleave", () => {
    rightPressed = false;
});

rightBtn.addEventListener("pointercancel", () => {
    rightPressed = false;
});

releaseBtn.addEventListener("click", releasePlatform);

restartBtn.addEventListener("click", () => {
    level = 1;
    rescued = 0;
    score = 0;

    initializeGame();
});

// =====================================
// START GAME
// =====================================

initializeGame();

