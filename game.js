
const inspectionAreas = [
    {
        title: "1. Pendulum Physics",
        description: "Requires inspection of gravity, angular movement, momentum and swing calculations."
    },
    {
        title: "2. Player Controls",
        description: "Requires inspection of keyboard, mouse and touch controls."
    },
    {
        title: "3. Platform Movement",
        description: "Requires inspection of pivot connection, platform position and rotation."
    },
    {
        title: "4. Collision Detection",
        description: "Requires inspection of obstacle collisions, rescue detection and overlapping."
    },
    {
        title: "5. Level Structure",
        description: "Requires inspection of level count, progression, obstacles and rescue objectives."
    },
    {
        title: "6. Score and Timer",
        description: "Requires inspection of scoring, countdown, rewards and penalties."
    },
    {
        title: "7. Win and Lose Conditions",
        description: "Requires inspection of rescue completion, failure, restart and next-level logic."
    }
];

document.getElementById("inspectBtn").addEventListener("click", function () {

    const report = document.getElementById("report");
    const content = document.getElementById("reportContent");

    content.innerHTML = "";

    inspectionAreas.forEach(area => {

        const item = document.createElement("div");
        item.className = "report-item";

        const heading = document.createElement("h3");
        heading.textContent = area.title;

        const description = document.createElement("p");
        description.textContent = area.description;

        item.appendChild(heading);
        item.appendChild(description);

        content.appendChild(item);
    });

    const note = document.createElement("p");
    note.textContent =
        "Status: Inspection checklist generated. Actual project code has not yet been inspected.";

    content.appendChild(note);

    report.style.display = "block";
    report.scrollIntoView({ behavior: "smooth" });
});

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const angleDisplay = document.getElementById("angle");
const statusDisplay = document.getElementById("status");

// =====================================
// CANVAS SETTINGS
// =====================================

const WORLD_WIDTH = 1100;
const WORLD_HEIGHT = 520;

let pixelRatio = 1;

function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();

    pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(rect.width * pixelRatio);
    canvas.height = Math.round(rect.height * pixelRatio);
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();

// =====================================
// PENDULUM PHYSICS
// =====================================

// Fixed suspension point
const pivot = {
    x: 550,
    y: 90
};

// Pendulum properties
const pendulum = {
    length: 225,
    angle: 0.35,
    angularVelocity: 0,
    gravity: 9.81,
    damping: 0.45,
    controlForce: 5.5,
    maxAngle: 1.05,
    mass: 1
};

const platform = {
    width: 115,
    height: 25
};

// Input state
const keys = {
    left: false,
    right: false
};

// =====================================
// RESET PHYSICS
// =====================================

function resetGame() {
    pendulum.angle = 0.35;
    pendulum.angularVelocity = 0;

    keys.left = false;
    keys.right = false;

    statusDisplay.textContent = "Ready";
}

// =====================================
// INPUT CONTROLS
// =====================================

window.addEventListener("keydown", (e) => {

    if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") {
        keys.left = true;
        e.preventDefault();
    }

    if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") {
        keys.right = true;
        e.preventDefault();
    }

    if (e.code === "Space") {
        resetGame();
        e.preventDefault();
    }
});

window.addEventListener("keyup", (e) => {

    if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") {
        keys.left = false;
    }

    if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") {
        keys.right = false;
    }
});

// Mouse/touch buttons
function bindHoldButton(id, direction) {

    const button = document.getElementById(id);

    button.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        keys[direction] = true;
        button.setPointerCapture(e.pointerId);
    });

    button.addEventListener("pointerup", () => {
        keys[direction] = false;
    });

    button.addEventListener("pointercancel", () => {
        keys[direction] = false;
    });

    button.addEventListener("lostpointercapture", () => {
        keys[direction] = false;
    });
}

bindHoldButton("leftBtn", "left");
bindHoldButton("rightBtn", "right");

document.getElementById("resetBtn")
    .addEventListener("click", resetGame);

// =====================================
// PHYSICS UPDATE
// =====================================

const FIXED_STEP = 1 / 120;

function updatePhysics(dt) {

    // Gravity creates natural pendulum acceleration.
    const gravityAcceleration =
        -(pendulum.gravity / pendulum.length) *
        Math.sin(pendulum.angle);

    // Player-controlled angular acceleration.
    let playerAcceleration = 0;

    if (keys.left) {
        playerAcceleration = -pendulum.controlForce;
    }

    if (keys.right) {
        playerAcceleration = pendulum.controlForce;
    }

    // Gradual damping reduces angular velocity.
    const dampingAcceleration =
        -pendulum.damping * pendulum.angularVelocity;

    // Combine all angular accelerations.
    const totalAcceleration =
        gravityAcceleration +
        playerAcceleration +
        dampingAcceleration;

    // Semi-implicit Euler integration.
    pendulum.angularVelocity += totalAcceleration * dt;

    pendulum.angle += pendulum.angularVelocity * dt;

    // Keep the swing inside safe limits.
    if (pendulum.angle > pendulum.maxAngle) {
        pendulum.angle = pendulum.maxAngle;

        if (pendulum.angularVelocity > 0) {
            pendulum.angularVelocity = 0;
        }
    }

    if (pendulum.angle < -pendulum.maxAngle) {
        pendulum.angle = -pendulum.maxAngle;

        if (pendulum.angularVelocity < 0) {
            pendulum.angularVelocity = 0;
        }
    }

    // Update information.
    angleDisplay.textContent =
        (pendulum.angle * 180 / Math.PI).toFixed(1) + "°";

    statusDisplay.textContent =
        Math.abs(pendulum.angularVelocity) > 0.05
            ? "Swinging"
            : "Balanced";
}

// =====================================
// PLATFORM POSITION
// =====================================

function getPlatformPosition() {

    const x =
        pivot.x + pendulum.length * Math.sin(pendulum.angle);

    const y =
        pivot.y + pendulum.length * Math.cos(pendulum.angle);

    return { x, y };
}

// =====================================
// BACKGROUND
// =====================================

function drawBackground() {

    const gradient = ctx.createLinearGradient(
        0, 0, 0, WORLD_HEIGHT
    );

    gradient.addColorStop(0, "#142f4a");
    gradient.addColorStop(0.55, "#28617a");
    gradient.addColorStop(1, "#a4b8a1");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // Distant mountains
    ctx.fillStyle = "#23475b";

    ctx.beginPath();
    ctx.moveTo(0, 330);
    ctx.lineTo(160, 170);
    ctx.lineTo(310, 330);
    ctx.lineTo(480, 155);
    ctx.lineTo(700, 330);
    ctx.lineTo(880, 180);
    ctx.lineTo(1100, 330);
    ctx.lineTo(1100, 520);
    ctx.lineTo(0, 520);
    ctx.fill();

    // Sun
    ctx.beginPath();
    ctx.arc(900, 85, 38, 0, Math.PI * 2);
    ctx.fillStyle = "#ffdb8b";
    ctx.fill();

    // Clouds
    drawCloud(180, 95);
    drawCloud(760, 145);
}

function drawCloud(x, y) {

    ctx.fillStyle = "rgba(255,255,255,0.55)";

    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.arc(x + 25, y - 10, 28, 0, Math.PI * 2);
    ctx.arc(x + 53, y, 21, 0, Math.PI * 2);
    ctx.fill();
}

// =====================================
// ENVIRONMENT
// =====================================

function drawEnvironment() {

    // Ground
    ctx.fillStyle = "#344d3c";
    ctx.fillRect(0, 440, WORLD_WIDTH, 80);

    ctx.fillStyle = "#73945b";
    ctx.fillRect(0, 440, WORLD_WIDTH, 9);

    // Ground details
    ctx.strokeStyle = "#8cae6b";
    ctx.lineWidth = 2;

    for (let x = 20; x < WORLD_WIDTH; x += 75) {
        ctx.beginPath();
        ctx.moveTo(x, 440);
        ctx.lineTo(x + 10, 427);
        ctx.stroke();
    }

    // Obstacles
    drawObstacle(330, 395, 65, 45);
    drawObstacle(740, 375, 70, 65);

    // Destination platform
    ctx.fillStyle = "#f4bd56";
    ctx.fillRect(890, 415, 145, 18);

    ctx.fillStyle = "#fff1bd";
    ctx.font = "bold 17px Arial";
    ctx.textAlign = "center";
    ctx.fillText("RESCUE ZONE", 962, 397);

    // Rescue marker
    ctx.beginPath();
    ctx.arc(962, 380, 10, 0, Math.PI * 2);
    ctx.fillStyle = "#ffdf75";
    ctx.fill();

    // Support structures
    ctx.fillStyle = "#53677b";
    ctx.fillRect(500, 25, 100, 16);

    ctx.fillRect(505, 40, 12, 50);
    ctx.fillRect(583, 40, 12, 50);
}

function drawObstacle(x, y, width, height) {

    ctx.fillStyle = "#8b5140";
    ctx.fillRect(x, y, width, height);

    ctx.fillStyle = "#c47b4e";
    ctx.fillRect(x + 7, y + 7, width - 14, 8);

    ctx.strokeStyle = "#57392e";
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, width, height);
}

// =====================================
// PENDULUM RENDERING
// =====================================

function drawPendulum() {

    const pos = getPlatformPosition();

    ctx.save();

    // Cable
    ctx.beginPath();
    ctx.moveTo(pivot.x, pivot.y);
    ctx.lineTo(pos.x, pos.y);

    ctx.strokeStyle = "#e4e8ed";
    ctx.lineWidth = 6;
    ctx.stroke();

    // Cable highlight
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Pivot
    ctx.beginPath();
    ctx.arc(pivot.x, pivot.y, 13, 0, Math.PI * 2);
    ctx.fillStyle = "#e9ad4b";
    ctx.fill();

    ctx.strokeStyle = "#fff0c5";
    ctx.lineWidth = 3;
    ctx.stroke();

    // Platform rotates with the cable.
    ctx.translate(pos.x, pos.y);
    ctx.rotate(-pendulum.angle);

    // Platform shadow
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.fillRect(
        -platform.width / 2 + 4,
        -platform.height / 2 + 7,
        platform.width,
        platform.height
    );

    // Main platform
    ctx.fillStyle = "#e5a33e";
    ctx.fillRect(
        -platform.width / 2,
        -platform.height / 2,
        platform.width,
        platform.height
    );

    // Platform top
    ctx.fillStyle = "#ffe1a0";
    ctx.fillRect(
        -platform.width / 2,
        -platform.height / 2,
        platform.width,
        5
    );

    // Platform outline
    ctx.strokeStyle = "#704a23";
    ctx.lineWidth = 2;
    ctx.strokeRect(
        -platform.width / 2,
        -platform.height / 2,
        platform.width,
        platform.height
    );

    // Rescue symbol
    ctx.fillStyle = "#172b40";
    ctx.font = "bold 15px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("RESCUE", 0, 2);

    ctx.restore();
}

// =====================================
// RENDER
// =====================================

function render() {

    ctx.setTransform(
        canvas.width / WORLD_WIDTH,
        0,
        0,
        canvas.height / WORLD_HEIGHT,
        0,
        0
    );

    ctx.clearRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    drawBackground();
    drawEnvironment();
    drawPendulum();
}

// =====================================
// FRAME-RATE INDEPENDENT GAME LOOP
// =====================================

let previousTime = 0;
let accumulator = 0;

function gameLoop(timestamp) {

    if (!previousTime) {
        previousTime = timestamp;
    }

    let frameTime = (timestamp - previousTime) / 1000;
    previousTime = timestamp;

    // Avoid huge updates after switching tabs.
    frameTime = Math.min(frameTime, 0.05);

    accumulator += frameTime;

    while (accumulator >= FIXED_STEP) {
        updatePhysics(FIXED_STEP);
        accumulator -= FIXED_STEP;
    }

    render();

    requestAnimationFrame(gameLoop);
}

resetGame();
requestAnimationFrame(gameLoop);
