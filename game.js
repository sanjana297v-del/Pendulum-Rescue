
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

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// ==========================================
// GAME SETTINGS
// ==========================================

const W = 1100;
const H = 520;

let pixelRatio = 1;

function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();

    pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = rect.width * pixelRatio;
    canvas.height = rect.height * pixelRatio;
}

resizeCanvas();
window.addEventListener("resize", resizeCanvas);

// ==========================================
// GAME STATE
// ==========================================

let paused = false;
let completed = false;
let score = 0;
let rescues = 0;

let rescueAnimation = 0;
let rescueFlash = 0;
let message = "";
let messageTimer = 0;

let targetIndex = 0;

// ==========================================
// FIXED PENDULUM PIVOT
// ==========================================

const pivot = {
    x: 550,
    y: 90
};

const pendulum = {
    length: 225,
    angle: 0.35,
    velocity: 0,

    gravity: 9.81,
    damping: 0.45,
    controlForce: 5.5,

    maxAngle: 1.05
};

const platform = {
    width: 115,
    height: 25
};

// ==========================================
// RESCUE DESTINATIONS
// ==========================================

const targets = [
    { x: 700, y: 267, width: 130, height: 75 },
    { x: 400, y: 267, width: 130, height: 75 }
];

let target = targets[targetIndex];

// ==========================================
// CONTROLS
// ==========================================

const keys = {
    left: false,
    right: false
};

function clearControls() {
    keys.left = false;
    keys.right = false;
}

function togglePause() {
    if (completed) return;

    paused = !paused;

    document.getElementById("pauseOverlay")
        .classList.toggle("hidden", !paused);

    document.getElementById("pauseBtn").textContent =
        paused ? "▶ Resume" : "Ⅱ Pause";

    clearControls();

    updateStatus();
}

function restartLevel() {
    pendulum.angle = 0.35;
    pendulum.velocity = 0;

    paused = false;
    completed = false;

    rescueAnimation = 0;
    rescueFlash = 0;

    score = 0;
    rescues = 0;
    targetIndex = 0;
    target = targets[targetIndex];

    clearControls();

    document.getElementById("pauseOverlay")
        .classList.add("hidden");

    document.getElementById("successOverlay")
        .classList.add("hidden");

    document.getElementById("pauseBtn").textContent = "Ⅱ Pause";

    updateInterface();
    updateStatus();
}

window.addEventListener("keydown", (e) => {

    const key = e.key.toLowerCase();

    if (["arrowleft", "arrowright", " "].includes(e.key.toLowerCase()) ||
        e.code === "Space") {
        e.preventDefault();
    }

    if (e.repeat && ["p", "r", " "].includes(key)) return;

    if (key === "p") {
        togglePause();
        return;
    }

    if (key === "r") {
        restartLevel();
        return;
    }

    if (paused || completed) return;

    if (key === "arrowleft" || key === "a") {
        keys.left = true;
    }

    if (key === "arrowright" || key === "d") {
        keys.right = true;
    }

    if (e.code === "Space") {
        attemptRescue();
    }
});

window.addEventListener("keyup", (e) => {

    const key = e.key.toLowerCase();

    if (key === "arrowleft" || key === "a") {
        keys.left = false;
    }

    if (key === "arrowright" || key === "d") {
        keys.right = false;
    }
});

window.addEventListener("blur", clearControls);

document.addEventListener("visibilitychange", () => {
    clearControls();
});

// ==========================================
// MOBILE CONTROL BUTTONS
// ==========================================

function bindControl(id, direction) {

    const button = document.getElementById(id);

    button.addEventListener("pointerdown", (e) => {
        e.preventDefault();

        if (paused || completed) return;

        keys[direction] = true;

        button.setPointerCapture(e.pointerId);
    });

    function release() {
        keys[direction] = false;
    }

    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
}

bindControl("leftBtn", "left");
bindControl("rightBtn", "right");

document.getElementById("pauseBtn")
    .addEventListener("click", togglePause);

document.getElementById("resumeBtn")
    .addEventListener("click", togglePause);

document.getElementById("resetBtn")
    .addEventListener("click", restartLevel);

document.getElementById("continueBtn")
    .addEventListener("click", nextRescue);

// ==========================================
// PENDULUM PHYSICS
// ==========================================

const FIXED_STEP = 1 / 120;

function updatePhysics(dt) {

    if (paused || completed) return;

    // Gravity-based acceleration
    const gravityAcceleration =
        -(pendulum.gravity / pendulum.length) *
        Math.sin(pendulum.angle);

    // Player input
    let playerAcceleration = 0;

    if (keys.left && !keys.right) {
        playerAcceleration = -pendulum.controlForce;
    }

    if (keys.right && !keys.left) {
        playerAcceleration = pendulum.controlForce;
    }

    // Natural damping
    const dampingAcceleration =
        -pendulum.damping * pendulum.velocity;

    const acceleration =
        gravityAcceleration +
        playerAcceleration +
        dampingAcceleration;

    // Fixed-step semi-implicit Euler integration
    pendulum.velocity += acceleration * dt;
    pendulum.angle += pendulum.velocity * dt;

    // Swing boundaries
    if (pendulum.angle > pendulum.maxAngle) {
        pendulum.angle = pendulum.maxAngle;

        if (pendulum.velocity > 0) {
            pendulum.velocity = 0;
        }
    }

    if (pendulum.angle < -pendulum.maxAngle) {
        pendulum.angle = -pendulum.maxAngle;

        if (pendulum.velocity < 0) {
            pendulum.velocity = 0;
        }
    }

    // Rescue feedback
    if (rescueFlash > 0) {
        rescueFlash = Math.max(0, rescueFlash - dt);
    }

    if (messageTimer > 0) {
        messageTimer = Math.max(0, messageTimer - dt);
    }

    if (rescueAnimation > 0) {
        rescueAnimation += dt;

        if (rescueAnimation >= 0.9) {
            showSuccess();
        }
    }

    updateInterface();
}

// ==========================================
// PLATFORM POSITION
// ==========================================

function getPlatformPosition() {

    return {
        x: pivot.x +
            pendulum.length * Math.sin(pendulum.angle),

        y: pivot.y +
            pendulum.length * Math.cos(pendulum.angle)
    };
}

// ==========================================
// PLATFORM CORNERS
// ==========================================

function getPlatformCorners() {

    const pos = getPlatformPosition();

    const halfW = platform.width / 2;
    const halfH = platform.height / 2;

    const rotation = -pendulum.angle;

    const cos = Math.cos(rotation);
    const sin = Math.sin(rotation);

    const localCorners = [
        [-halfW, -halfH],
        [halfW, -halfH],
        [halfW, halfH],
        [-halfW, halfH]
    ];

    return localCorners.map(([x, y]) => ({
        x: pos.x + x * cos - y * sin,
        y: pos.y + x * sin + y * cos
    }));
}

// ==========================================
// COLLISION DETECTION - SAT
// ==========================================

function polygonsOverlap(polyA, polyB) {

    const polygons = [polyA, polyB];

    for (const polygon of polygons) {

        for (let i = 0; i < polygon.length; i++) {

            const p1 = polygon[i];
            const p2 = polygon[(i + 1) % polygon.length];

            const axis = {
                x: -(p2.y - p1.y),
                y: p2.x - p1.x
            };

            let minA = Infinity;
            let maxA = -Infinity;
            let minB = Infinity;
            let maxB = -Infinity;

            for (const p of polyA) {
                const projection = p.x * axis.x + p.y * axis.y;

                minA = Math.min(minA, projection);
                maxA = Math.max(maxA, projection);
            }

            for (const p of polyB) {
                const projection = p.x * axis.x + p.y * axis.y;

                minB = Math.min(minB, projection);
                maxB = Math.max(maxB, projection);
            }

            if (maxA < minB || maxB < minA) {
                return false;
            }
        }
    }

    return true;
}

function getTargetCorners() {

    return [
        { x: target.x - target.width / 2, y: target.y - target.height / 2 },
        { x: target.x + target.width / 2, y: target.y - target.height / 2 },
        { x: target.x + target.width / 2, y: target.y + target.height / 2 },
        { x: target.x - target.width / 2, y: target.y + target.height / 2 }
    ];
}

function checkRescueAlignment() {

    const platformPos = getPlatformPosition();

    const dx = platformPos.x - target.x;
    const dy = platformPos.y - target.y;

    const distance = Math.hypot(dx, dy);

    const overlap = polygonsOverlap(
        getPlatformCorners(),
        getTargetCorners()
    );

    // Position accuracy
    const accuratePosition = distance <= 45;

    // Avoid activating while platform is sharply tilted
    const accurateRotation = Math.abs(pendulum.angle) <= 0.95;

    return {
        overlap,
        distance,
        aligned: overlap && accuratePosition && accurateRotation
    };
}

// ==========================================
// RESCUE ACTION
// ==========================================

function attemptRescue() {

    if (paused || completed || rescueAnimation > 0) {
        return;
    }

    const result = checkRescueAlignment();

    if (result.aligned) {

        completed = true;
        clearControls();

        rescueAnimation = 0.001;
        rescueFlash = 0.9;

        const accuracyBonus =
            Math.max(0, Math.round(50 - result.distance));

        const speedBonus =
            Math.abs(pendulum.velocity) < 0.3 ? 25 : 0;

        const reward = 100 + accuracyBonus + speedBonus;

        score += reward;
        rescues++;

        document.getElementById("rewardText").textContent =
            `+${reward} POINTS`;

        message = "RESCUE SUCCESSFUL!";
        messageTimer = 2;

        updateInterface();

    } else {

        message = result.overlap
            ? "Adjust platform position!"
            : "Swing into the rescue zone!";

        messageTimer = 1.5;
    }
}

// ==========================================
// SUCCESS DISPLAY
// ==========================================

function showSuccess() {

    document.getElementById("successOverlay")
        .classList.remove("hidden");

    document.getElementById("rescues").textContent = rescues;
}

function nextRescue() {

    document.getElementById("successOverlay")
        .classList.add("hidden");

    targetIndex = (targetIndex + 1) % targets.length;
    target = targets[targetIndex];

    completed = false;
    rescueAnimation = 0;

    pendulum.velocity = 0;

    // Retain the pendulum's physical movement.
    // The player must swing to the next destination.
    updateStatus();
}

// ==========================================
// INTERFACE
// ==========================================

function updateInterface() {

    document.getElementById("score").textContent = score;

    document.getElementById("angle").textContent =
        (pendulum.angle * 180 / Math.PI).toFixed(1) + "°";

    document.getElementById("rescues").textContent = rescues;

    const alignment = checkRescueAlignment();

    document.getElementById("alignment").textContent =
        alignment.aligned ? "Perfect!" :
        alignment.overlap ? "Adjusting" : "Searching";
}

function updateStatus() {

    document.getElementById("status").textContent =
        paused ? "Paused" :
        completed ? "Rescued" :
        Math.abs(pendulum.velocity) > 0.05
            ? "Swinging" : "Ready";
}

// ==========================================
// BACKGROUND
// ==========================================

function drawBackground() {

    const gradient = ctx.createLinearGradient(0, 0, 0, H);

    gradient.addColorStop(0, "#142f4a");
    gradient.addColorStop(0.55, "#28617a");
    gradient.addColorStop(1, "#a4b8a1");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);

    // Mountains
    ctx.fillStyle = "#23475b";

    ctx.beginPath();
    ctx.moveTo(0, 330);
    ctx.lineTo(160, 170);
    ctx.lineTo(310, 330);
    ctx.lineTo(480, 155);
    ctx.lineTo(700, 330);
    ctx.lineTo(880, 180);
    ctx.lineTo(1100, 330);
    ctx.lineTo(1100, H);
    ctx.lineTo(0, H);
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

// ==========================================
// ENVIRONMENT
// ==========================================

function drawEnvironment() {

    // Ground
    ctx.fillStyle = "#344d3c";
    ctx.fillRect(0, 440, W, 80);

    ctx.fillStyle = "#73945b";
    ctx.fillRect(0, 440, W, 9);

    // Obstacles
    drawObstacle(330, 395, 65, 45);
    drawObstacle(740, 375, 70, 65);

    // Fixed support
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

// ==========================================
// RESCUE ZONE VISUAL
// ==========================================

function drawTarget(time) {

    const aligned = checkRescueAlignment().aligned;

    const pulse = 1 + Math.sin(time * 0.004) * 0.06;

    ctx.save();

    ctx.translate(target.x, target.y);
    ctx.scale(pulse, pulse);

    // Outer glow
    ctx.shadowBlur = aligned ? 35 : 18;
    ctx.shadowColor = aligned ? "#65ffb1" : "#ffdb66";

    ctx.fillStyle = aligned
        ? "rgba(70,255,160,0.25)"
        : "rgba(255,205,90,0.20)";

    ctx.fillRect(
        -target.width / 2,
        -target.height / 2,
        target.width,
        target.height
    );

    ctx.shadowBlur = 0;

    // Target border
    ctx.strokeStyle = aligned ? "#66ffb0" : "#ffdb66";
    ctx.lineWidth = 4;
    ctx.strokeRect(
        -target.width / 2,
        -target.height / 2,
        target.width,
        target.height
    );

    ctx.fillStyle = "white";
    ctx.font = "bold 17px Arial";
    ctx.textAlign = "center";
    ctx.fillText("RESCUE ZONE", 0, -8);

    ctx.font = "12px Arial";
    ctx.fillText(
        aligned ? "PRESS SPACE" : "ALIGN PLATFORM",
        0,
        14
    );

    ctx.restore();
}

// ==========================================
// PENDULUM AND PLATFORM
// ==========================================

function drawPendulum() {

    const pos = getPlatformPosition();

    ctx.save();

    // Rope
    ctx.beginPath();
    ctx.moveTo(pivot.x, pivot.y);
    ctx.lineTo(pos.x, pos.y);

    ctx.strokeStyle = "#e4e8ed";
    ctx.lineWidth = 6;
    ctx.stroke();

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

    // Platform
    ctx.translate(pos.x, pos.y);
    ctx.rotate(-pendulum.angle);

    // Target proximity indicator
    const distance = Math.hypot(
        pos.x - target.x,
        pos.y - target.y
    );

    if (distance < 110) {

        const alpha = 1 - distance / 110;

        ctx.strokeStyle = `rgba(100,255,170,${alpha})`;
        ctx.lineWidth = 3;

        ctx.beginPath();
        ctx.arc(
            0, 0, 74,
            0, Math.PI * 2
        );
        ctx.stroke();
    }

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

    // Top surface
    ctx.fillStyle = "#ffe1a0";

    ctx.fillRect(
        -platform.width / 2,
        -platform.height / 2,
        platform.width,
        5
    );

    // Outline
    ctx.strokeStyle = "#704a23";
    ctx.lineWidth = 2;

    ctx.strokeRect(
        -platform.width / 2,
        -platform.height / 2,
        platform.width,
        platform.height
    );

    // Platform label
    ctx.fillStyle = "#172b40";
    ctx.font = "bold 15px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.fillText("RESCUE", 0, 2);

    ctx.restore();
}

// ==========================================
// RESCUE ANIMATION
// ==========================================

function drawRescueAnimation() {

    if (rescueFlash <= 0) return;

    const pos = getPlatformPosition();

    const progress = 1 - rescueFlash / 0.9;

    ctx.save();

    ctx.globalAlpha = 1 - progress;

    ctx.strokeStyle = "#b4ffcb";
    ctx.lineWidth = 5;

    ctx.beginPath();

    ctx.arc(
        pos.x,
        pos.y,
        30 + progress * 65,
        0,
        Math.PI * 2
    );

    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 23px Arial";
    ctx.textAlign = "center";

    ctx.fillText(
        "RESCUED!",
        pos.x,
        pos.y - 65 - progress * 25
    );

    ctx.restore();
}

// ==========================================
// MESSAGE
// ==========================================

function drawMessage() {

    if (messageTimer <= 0) return;

    ctx.save();

    ctx.fillStyle = "rgba(10,20,35,0.85)";
    ctx.fillRect(390, 20, 320, 42);

    ctx.fillStyle = "#ffe1a0";
    ctx.font = "bold 17px Arial";
    ctx.textAlign = "center";

    ctx.fillText(message, 550, 47);

    ctx.restore();
}

// ==========================================
// RENDERING
// ==========================================

function render(timestamp) {

    ctx.setTransform(
        canvas.width / W,
        0,
        0,
        canvas.height / H,
        0,
        0
    );

    ctx.clearRect(0, 0, W, H);

    drawBackground();
    drawEnvironment();
    drawTarget(timestamp);
    drawPendulum();
    drawRescueAnimation();
    drawMessage();
}

// ==========================================
// GAME LOOP
// ==========================================

let previousTime = 0;
let accumulator = 0;

function gameLoop(timestamp) {

    if (!previousTime) {
        previousTime = timestamp;
    }

    let frameTime = (timestamp - previousTime) / 1000;

    previousTime = timestamp;

    frameTime = Math.min(frameTime, 0.05);

    if (!paused && !completed) {

        accumulator += frameTime;

        while (accumulator >= FIXED_STEP) {

            updatePhysics(FIXED_STEP);

            accumulator -= FIXED_STEP;
        }
    }

    render(timestamp);

    requestAnimationFrame(gameLoop);
}

// ==========================================
// START GAME
// ==========================================

restartLevel();
requestAnimationFrame(gameLoop);

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const W = 1100;
const H = 520;

let dpr = 1;

function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
}

resizeCanvas();
window.addEventListener("resize", resizeCanvas);

// ============================================
// GAME STATE
// ============================================

let currentLevel = 1;
let currentStage = 0;

let score = 0;
let lives = 3;
let totalRescues = 0;

let paused = true;
let gameOver = false;
let levelComplete = false;

let invulnerability = 0;
let celebration = 0;
let messageTimer = 0;

let gameTime = 0;
let tutorialStep = 0;
let practiceCompleted = false;

let message = "WELCOME TO PENDULUM RESCUE";

// ============================================
// FIXED PENDULUM
// ============================================

const pivot = {
    x: 550,
    y: 90
};

const pendulum = {
    length: 225,
    angle: 0.35,
    velocity: 0,

    gravity: 9.81,
    damping: 0.45,
    controlForce: 5.5,

    maxAngle: 1.05
};

const platform = {
    width: 115,
    height: 25
};

const keys = {
    left: false,
    right: false
};

// ============================================
// LEVEL 1: THE FIRST RESCUE
// ============================================

// First objective is a practice target.
// It does not award points or count as a rescue.

const level1Stages = [
    {
        x: 660,
        y: 275,
        name: "Practice Swing",
        practice: true
    },
    {
        x: 690,
        y: 275,
        name: "First Rescue",
        practice: false
    },
    {
        x: 450,
        y: 280,
        name: "Second Rescue",
        practice: false
    },
    {
        x: 720,
        y: 260,
        name: "Final Rescue",
        practice: false
    }
];

// ============================================
// LEVEL 2: THE HAZARD RESCUE
// ============================================

const level2Stages = [
    {
        x: 720,
        y: 270,
        name: "Hazard Rescue A"
    },
    {
        x: 380,
        y: 280,
        name: "Hazard Rescue B"
    },
    {
        x: 670,
        y: 295,
        name: "Hazard Rescue C"
    },
    {
        x: 440,
        y: 265,
        name: "Final Hazard Rescue"
    }
];

let target = level1Stages[0];

// ============================================
// TUTORIAL
// ============================================

const tutorial = [
    {
        title: "1. Meet Your Pendulum",
        text: "Look at the fixed golden pivot and the cable. Your rescue platform hangs from this cable. It cannot move independently."
    },
    {
        title: "2. Learn to Swing",
        text: "Hold LEFT or A to swing toward the left. Hold RIGHT or D to swing toward the right. Watch how the platform follows the arc."
    },
    {
        title: "3. Practice Your Control",
        text: "Try both directions. Notice how momentum carries the platform even after you release a key. There is no need to rush."
    },
    {
        title: "4. Find the Rescue Zone",
        text: "The glowing golden rectangle is your destination. Bring the platform into it and reduce your swinging movement."
    },
    {
        title: "5. Complete Your First Rescue",
        text: "When the platform is correctly aligned, the target turns green. Press SPACE to complete your rescue."
    }
];

function showTutorial() {

    const step = tutorial[tutorialStep];

    document.getElementById("tutorialTitle").textContent =
        step.title;

    document.getElementById("tutorialText").textContent =
        step.text;

    document.getElementById("guideButton").textContent =
        tutorialStep === tutorial.length - 1
            ? "Start Practice"
            : "Continue";
}

document.getElementById("guideButton").addEventListener("click", () => {

    if (tutorialStep < tutorial.length - 1) {
        tutorialStep++;
        showTutorial();
        return;
    }

    document.getElementById("gameOverlay").classList.add("hidden");

    paused = false;

    showMessage("PRACTICE YOUR SWING!");
});

// ============================================
// OVERLAY
// ============================================

function showOverlay(title, description, buttonText, icon, callback) {

    const overlay = document.getElementById("gameOverlay");

    document.getElementById("overlayTitle").textContent = title;
    document.getElementById("overlayDescription").textContent = description;
    document.getElementById("overlayButton").textContent = buttonText;
    document.getElementById("overlayIcon").textContent = icon;

    overlay.classList.remove("hidden");

    document.getElementById("overlayButton").onclick = callback;
}

// ============================================
// INITIAL START
// ============================================

showTutorial();

showOverlay(
    "THE FIRST RESCUE",
    "Welcome, rescuer! Learn the pendulum controls and complete your first mission.",
    "START LEVEL 1",
    "⚓",
    () => {
        document.getElementById("gameOverlay").classList.add("hidden");
        paused = false;
        showMessage("FOLLOW THE MISSION GUIDE");
    }
);

// ============================================
// CURRENT TARGET
// ============================================

function getStages() {
    return currentLevel === 1
        ? level1Stages
        : level2Stages;
}

function setTarget() {
    target = getStages()[currentStage];
}

// ============================================
// CONTROLS
// ============================================

function clearControls() {
    keys.left = false;
    keys.right = false;
}

window.addEventListener("keydown", (e) => {

    const key = e.key.toLowerCase();

    if (
        ["arrowleft", "arrowright", " "].includes(key) ||
        e.code === "Space"
    ) {
        e.preventDefault();
    }

    if (e.repeat && ["p", "r"].includes(key)) return;

    if (key === "p") {
        if (!gameOver && !levelComplete) togglePause();
        return;
    }

    if (key === "r") {
        restartCurrentLevel();
        return;
    }

    if (paused || gameOver || levelComplete) return;

    if (key === "arrowleft" || key === "a") {
        keys.left = true;
        tutorialInput();
    }

    if (key === "arrowright" || key === "d") {
        keys.right = true;
        tutorialInput();
    }

    if (e.code === "Space") {
        attemptRescue();
    }
});

window.addEventListener("keyup", (e) => {

    const key = e.key.toLowerCase();

    if (key === "arrowleft" || key === "a") {
        keys.left = false;
    }

    if (key === "arrowright" || key === "d") {
        keys.right = false;
    }
});

window.addEventListener("blur", clearControls);

// ============================================
// TUTORIAL INPUT PROGRESSION
// ============================================

let inputTime = 0;

function tutorialInput() {

    if (currentLevel !== 1 || practiceCompleted) return;

    inputTime++;

    if (inputTime >= 1) {
        showMessage("GOOD! NOW CONTROL THE SWING");
    }
}

// ============================================
// MOBILE CONTROLS
// ============================================

function bindHold(id, direction) {

    const button = document.getElementById(id);

    button.addEventListener("pointerdown", e => {

        e.preventDefault();

        if (paused || gameOver || levelComplete) return;

        keys[direction] = true;
        button.setPointerCapture(e.pointerId);

        tutorialInput();
    });

    const release = () => {
        keys[direction] = false;
    };

    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("lostpointercapture", release);
}

bindHold("leftBtn", "left");
bindHold("rightBtn", "right");

document.getElementById("pauseBtn").addEventListener("click", togglePause);

// ============================================
// PAUSE
// ============================================

function togglePause() {

    paused = !paused;

    clearControls();

    document.getElementById("pauseBtn").textContent =
        paused ? "▶ RESUME" : "Ⅱ PAUSE";

    if (paused) {

        showOverlay(
            "GAME PAUSED",
            "Your pendulum is safely paused. Continue whenever you are ready.",
            "RESUME",
            "Ⅱ",
            () => {
                document.getElementById("gameOverlay").classList.add("hidden");
                paused = false;
                document.getElementById("pauseBtn").textContent = "Ⅱ PAUSE";
            }
        );

    } else {

        document.getElementById("gameOverlay").classList.add("hidden");
    }
}

// ============================================
// RESTART CURRENT LEVEL
// ============================================

function restartCurrentLevel() {

    pendulum.angle = 0.35;
    pendulum.velocity = 0;

    lives = 3;
    invulnerability = 0;

    currentStage = 0;
    practiceCompleted = false;

    gameOver = false;
    levelComplete = false;
    paused = false;

    celebration = 0;
    gameTime = 0;

    clearControls();

    if (currentLevel === 1) {
        tutorialStep = 0;
        inputTime = 0;
        showTutorial();
    }

    setTarget();
    updateInterface();

    document.getElementById("gameOverlay").classList.add("hidden");
    showMessage("LEVEL RESTARTED");
}

// ============================================
// PHYSICS
// ============================================

const FIXED_STEP = 1 / 120;

function updatePhysics(dt) {

    if (paused || gameOver || levelComplete) return;

    gameTime += dt;

    if (invulnerability > 0) {
        invulnerability = Math.max(0, invulnerability - dt);
    }

    if (celebration > 0) {
        celebration = Math.max(0, celebration - dt);
    }

    if (messageTimer > 0) {
        messageTimer = Math.max(0, messageTimer - dt);
    }

    // Gravity
    const gravityAcceleration =
        -(pendulum.gravity / pendulum.length) *
        Math.sin(pendulum.angle);

    // Player control
    let input = 0;

    if (keys.left && !keys.right) input = -1;
    if (keys.right && !keys.left) input = 1;

    const playerAcceleration =
        input * pendulum.controlForce;

    // Damping
    const dampingAcceleration =
        -pendulum.damping * pendulum.velocity;

    const acceleration =
        gravityAcceleration +
        playerAcceleration +
        dampingAcceleration;

    // Fixed timestep physics
    pendulum.velocity += acceleration * dt;
    pendulum.angle += pendulum.velocity * dt;

    // Physical swing limits
    if (pendulum.angle > pendulum.maxAngle) {
        pendulum.angle = pendulum.maxAngle;

        if (pendulum.velocity > 0) {
            pendulum.velocity = 0;
        }
    }

    if (pendulum.angle < -pendulum.maxAngle) {
        pendulum.angle = -pendulum.maxAngle;

        if (pendulum.velocity < 0) {
            pendulum.velocity = 0;
        }
    }

    // Level 1 practice progression
    if (currentLevel === 1 && !practiceCompleted) {

        if (
            Math.abs(pendulum.angle) > 0.15 &&
            Math.abs(pendulum.velocity) > 0.05
        ) {
            practiceCompleted = true;

            showMessage("PRACTICE COMPLETE! FIND THE TARGET");

            setTimeout(() => {
                if (!paused && currentLevel === 1) {
                    showTutorialStageHint();
                }
            }, 1200);
        }
    }

    // Level 2 moving hazards
    if (currentLevel === 2) {
        updateHazards(dt);
        checkHazardCollision();
    }

    updateInterface();
}

function showTutorialStageHint() {
    document.getElementById("tutorialTitle").textContent =
        "Practice Completed!";

    document.getElementById("tutorialText").textContent =
        "Excellent! You have learned the swinging controls. Now guide the platform into the first real rescue destination.";

    document.getElementById("guideButton").textContent =
        "Let's Rescue!";
}

// ============================================
// PLATFORM POSITION
// ============================================

function getPlatformPosition() {

    return {
        x: pivot.x + pendulum.length * Math.sin(pendulum.angle),
        y: pivot.y + pendulum.length * Math.cos(pendulum.angle)
    };
}

function getPlatformCorners() {

    const pos = getPlatformPosition();

    const a = -pendulum.angle;

    const cos = Math.cos(a);
    const sin = Math.sin(a);

    const hw = platform.width / 2;
    const hh = platform.height / 2;

    const points = [
        [-hw, -hh],
        [hw, -hh],
        [hw, hh],
        [-hw, hh]
    ];

    return points.map(([x, y]) => ({
        x: pos.x + x * cos - y * sin,
        y: pos.y + x * sin + y * cos
    }));
}

// ============================================
// RESCUE COLLISION
// ============================================

function getTargetCorners() {

    return [
        { x: target.x - 65, y: target.y - 37 },
        { x: target.x + 65, y: target.y - 37 },
        { x: target.x + 65, y: target.y + 37 },
        { x: target.x - 65, y: target.y + 37 }
    ];
}

function polygonOverlap(a, b) {

    for (const polygon of [a, b]) {

        for (let i = 0; i < polygon.length; i++) {

            const p1 = polygon[i];
            const p2 = polygon[(i + 1) % polygon.length];

            const axis = {
                x: -(p2.y - p1.y),
                y: p2.x - p1.x
            };

            let minA = Infinity, maxA = -Infinity;
            let minB = Infinity, maxB = -Infinity;

            for (const p of a) {
                const v = p.x * axis.x + p.y * axis.y;
                minA = Math.min(minA, v);
                maxA = Math.max(maxA, v);
            }

            for (const p of b) {
                const v = p.x * axis.x + p.y * axis.y;
                minB = Math.min(minB, v);
                maxB = Math.max(maxB, v);
            }

            if (maxA < minB || maxB < minA) return false;
        }
    }

    return true;
}

function checkAlignment() {

    const pos = getPlatformPosition();

    const distance = Math.hypot(
        pos.x - target.x,
        pos.y - target.y
    );

    const overlap = polygonOverlap(
        getPlatformCorners(),
        getTargetCorners()
    );

    const accurateRotation =
        Math.abs(pendulum.angle) < 0.95;

    return {
        overlap,
        distance,
        aligned:
            overlap &&
            distance <= 45 &&
            accurateRotation
    };
}

// ============================================
// RESCUE ACTION
// ============================================

function attemptRescue() {

    if (paused || gameOver || levelComplete || celebration > 0) {
        return;
    }

    if (currentLevel === 1 && !practiceCompleted) {
        showMessage("PRACTICE YOUR SWING FIRST!");
        return;
    }

    const result = checkAlignment();

    if (!result.aligned) {

        showMessage(
            result.overlap
                ? "ADJUST YOUR PLATFORM POSITION!"
                : "SWING INTO THE GLOWING TARGET!"
        );

        return;
    }

    celebration = 1.2;

    clearControls();

    if (target.practice) {
        practiceCompleted = true;
        currentStage++;
        setTarget();
        showMessage("PRACTICE COMPLETE!");
        updateInterface();
        return;
    }

    // Score
    const accuracyBonus = Math.max(
        0,
        Math.round(50 - result.distance)
    );

    const stabilityBonus =
        Math.abs(pendulum.velocity) < 0.3 ? 25 : 0;

    const points = 100 + accuracyBonus + stabilityBonus;

    score += points;
    totalRescues++;

    showMessage("RESCUE SUCCESSFUL! +" + points);

    currentStage++;

    updateInterface();

    setTimeout(() => {

        if (currentLevel === 1) {
            if (currentStage >= level1Stages.length) {
                completeLevel1();
            } else {
                setTarget();
                showMessage("NEXT RESCUE OBJECTIVE UNLOCKED!");
                updateInterface();
            }
        } else {
            if (currentStage >= level2Stages.length) {
                completeLevel2();
            } else {
                setTarget();
                showMessage("NEXT HAZARD RESCUE UNLOCKED!");
                updateInterface();
            }
        }

    }, 1300);
}

// ============================================
// LEVEL COMPLETION
// ============================================

function completeLevel1() {

    levelComplete = true;
    clearControls();

    showOverlay(
        "LEVEL 1 COMPLETE!",
        "Amazing work! You completed the First Rescue tutorial and all rescue objectives. Level 2 is now unlocked.",
        "ENTER LEVEL 2",
        "🏆",
        startLevel2
    );
}

function startLevel2() {

    currentLevel = 2;
    currentStage = 0;

    lives = 3;
    invulnerability = 0;

    levelComplete = false;
    gameOver = false;
    paused = false;

    pendulum.angle = 0.35;
    pendulum.velocity = 0;

    gameTime = 0;

    createHazards();
    setTarget();

    document.getElementById("gameOverlay").classList.add("hidden");

    showMessage("LEVEL 2: THE HAZARD RESCUE");

    updateInterface();
}

function completeLevel2() {

    levelComplete = true;
    clearControls();

    showOverlay(
        "HAZARD RESCUE COMPLETE!",
        "Fantastic! You successfully navigated every moving hazard and completed all rescue objectives.",
        "PLAY LEVEL 2 AGAIN",
        "🏆",
        restartCurrentLevel
    );
}

// ============================================
// MOVING HAZARDS
// ============================================

let hazards = [];

function createHazards() {

    hazards = [
        {
            baseX: 590,
            baseY: 340,
            amplitudeX: 95,
            amplitudeY: 0,
            speed: 0.85,
            radius: 19,
            phase: 0,
            warning: "HORIZONTAL"
        },
        {
            baseX: 790,
            baseY: 270,
            amplitudeX: 0,
            amplitudeY: 55,
            speed: 1.1,
            radius: 17,
            phase: 1.5,
            warning: "VERTICAL"
        },
        {
            baseX: 370,
            baseY: 320,
            amplitudeX: 65,
            amplitudeY: 25,
            speed: 0.7,
            radius: 16,
            phase: 3,
            warning: "DIAGONAL"
        }
    ];
}

function updateHazards(dt) {

    // Hazard positions are derived from time,
    // making their movement predictable.
    for (const hazard of hazards) {

        hazard.x =
            hazard.baseX +
            Math.sin(gameTime * hazard.speed + hazard.phase) *
            hazard.amplitudeX;

        hazard.y =
            hazard.baseY +
            Math.cos(gameTime * hazard.speed + hazard.phase) *
            hazard.amplitudeY;
    }
}

// ============================================
// HAZARD COLLISION
// ============================================

function distanceToSegment(point, a, b) {

    const dx = b.x - a.x;
    const dy = b.y - a.y;

    const lengthSquared = dx * dx + dy * dy;

    if (lengthSquared === 0) {
        return Math.hypot(point.x - a.x, point.y - a.y);
    }

    const t = Math.max(0, Math.min(1,
        ((point.x - a.x) * dx + (point.y - a.y) * dy) /
        lengthSquared
    ));

    const nearestX = a.x + t * dx;
    const nearestY = a.y + t * dy;

    return Math.hypot(
        point.x - nearestX,
        point.y - nearestY
    );
}

function circleHitsPlatform(circle, corners) {

    // Check if circle center is inside platform polygon.
    let inside = false;

    for (let i = 0, j = corners.length - 1;
         i < corners.length;
         j = i++) {

        const a = corners[i];
        const b = corners[j];

        if (
            ((a.y > circle.y) !== (b.y > circle.y)) &&
            (circle.x < (b.x - a.x) *
            (circle.y - a.y) / (b.y - a.y) + a.x)
        ) {
            inside = !inside;
        }
    }

    if (inside) return true;

    // Check distance from circle to each edge.
    for (let i = 0; i < corners.length; i++) {

        const a = corners[i];
        const b = corners[(i + 1) % corners.length];

        if (distanceToSegment(circle, a, b) <= circle.radius) {
            return true;
        }
    }

    return false;
}

function checkHazardCollision() {

    if (invulnerability > 0 || paused || gameOver) return;

    const corners = getPlatformCorners();

    for (const hazard of hazards) {

        if (circleHitsPlatform(hazard, corners)) {

            applyHazardPenalty();
            break;
        }
    }
}

// ============================================
// FAIR HAZARD PENALTY
// ============================================

function applyHazardPenalty() {

    if (invulnerability > 0) return;

    lives--;

    invulnerability = 1.8;

    clearControls();

    // A small physical disturbance.
    // The pendulum continues swinging.
    pendulum.velocity *= 0.65;

    score = Math.max(0, score - 25);

    showMessage("HAZARD HIT! -25 POINTS");

    updateInterface();

    if (lives <= 0) {

        gameOver = true;
        clearControls();

        showOverlay(
            "RETRY REQUIRED",
            "Your rescue team needs another attempt. Restart Level 2 and try a different swing timing.",
            "RETRY LEVEL 2",
            "⚠",
            restartCurrentLevel
        );
    }
}

// ============================================
// INTERFACE
// ============================================

function showMessage(text) {

    message = text;
    messageTimer = 2.5;

    document.getElementById("gameMessage").textContent = text;
}

function updateInterface() {

    document.getElementById("levelName").textContent =
        "LEVEL " + currentLevel;

    const stages = getStages();

    document.getElementById("stageName").textContent =
        stages[Math.min(currentStage, stages.length - 1)].name;

    document.getElementById("score").textContent = score;

    document.getElementById("lives").textContent =
        "♥ ".repeat(lives) + "♡ ".repeat(3 - lives);

    const totalObjectives =
        currentLevel === 1 ? 3 : 4;

    const completedObjectives =
        currentLevel === 1
            ? Math.max(0, currentStage - 1)
            : currentStage;

    document.getElementById("progressText").textContent =
        "Level " + currentLevel + " Progress";

    document.getElementById("progressCount").textContent =
        completedObjectives + " / " + totalObjectives;

    document.getElementById("progressBar").style.width =
        (completedObjectives / totalObjectives * 100) + "%";

    document.getElementById("rescues").textContent =
        totalRescues;

    const alignment = checkAlignment();

    document.getElementById("alignment").textContent =
        alignment.aligned ? "ALIGNED!" :
        alignment.overlap ? "ADJUST POSITION" :
        "SEARCHING";

    document.getElementById("hazardStatus").textContent =
        currentLevel === 1 ? "No Hazards" :
        invulnerability > 0 ? "Recovery" : "Active";
}

// ============================================
// DRAW BACKGROUND
// ============================================

function drawLevel1Background() {

    const gradient = ctx.createLinearGradient(0, 0, 0, H);

    gradient.addColorStop(0, "#193d5b");
    gradient.addColorStop(0.55, "#5d94a1");
    gradient.addColorStop(1, "#b2b58a");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);

    // Mountains
    ctx.fillStyle = "#31586a";

    ctx.beginPath();
    ctx.moveTo(0, 350);
    ctx.lineTo(180, 170);
    ctx.lineTo(370, 350);
    ctx.lineTo(570, 180);
    ctx.lineTo(820, 350);
    ctx.lineTo(1000, 160);
    ctx.lineTo(1100, 280);
    ctx.lineTo(1100, H);
    ctx.lineTo(0, H);
    ctx.fill();

    // Sun
    ctx.beginPath();
    ctx.arc(920, 80, 38, 0, Math.PI * 2);

    ctx.fillStyle = "#ffe2a0";
    ctx.fill();
}

function drawLevel2Background() {

    const gradient = ctx.createLinearGradient(0, 0, 0, H);

    gradient.addColorStop(0, "#111b38");
    gradient.addColorStop(0.55, "#303c62");
    gradient.addColorStop(1, "#59435a");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);

    // Distant ruins
    ctx.fillStyle = "#303750";

    ctx.fillRect(0, 320, 1100, 120);

    ctx.fillRect(90, 210, 90, 230);
    ctx.fillRect(110, 170, 50, 40);

    ctx.fillRect(900, 190, 100, 250);
    ctx.fillRect(920, 150, 60, 40);

    // Glowing moon
    ctx.beginPath();
    ctx.arc(900, 85, 35, 0, Math.PI * 2);

    ctx.fillStyle = "#d5c7ef";
    ctx.fill();
}

// ============================================
// GROUND AND ENVIRONMENT
// ============================================

function drawGround() {

    ctx.fillStyle =
        currentLevel === 1 ? "#344d3c" : "#292d43";

    ctx.fillRect(0, 440, W, 80);

    ctx.fillStyle =
        currentLevel === 1 ? "#8cae6b" : "#78617c";

    ctx.fillRect(0, 440, W, 8);

    if (currentLevel === 1) {

        drawObstacle(330, 395, 65, 45);

    } else {

        drawObstacle(190, 385, 85, 55);
        drawObstacle(840, 380, 90, 60);

        // Hazard warning strips
        ctx.fillStyle = "#d45d65";

        for (let x = 190; x < 275; x += 20) {
            ctx.fillRect(x, 380, 10, 5);
        }
    }
}

function drawObstacle(x, y, width, height) {

    ctx.fillStyle =
        currentLevel === 1 ? "#8b5140" : "#66546f";

    ctx.fillRect(x, y, width, height);

    ctx.strokeStyle = "#b88b74";
    ctx.lineWidth = 3;

    ctx.strokeRect(x, y, width, height);
}

// ============================================
// SUPPORT STRUCTURE
// ============================================

function drawSupport() {

    ctx.fillStyle = "#52677b";

    ctx.fillRect(500, 25, 100, 16);
    ctx.fillRect(505, 40, 12, 50);
    ctx.fillRect(583, 40, 12, 50);

    ctx.beginPath();
    ctx.arc(pivot.x, pivot.y, 13, 0, Math.PI * 2);

    ctx.fillStyle = "#f0b34f";
    ctx.fill();

    ctx.strokeStyle = "#fff1c7";
    ctx.lineWidth = 3;
    ctx.stroke();
}

// ============================================
// RESCUE ZONE
// ============================================

function drawTarget(timestamp) {

    const aligned = checkAlignment().aligned;

    const pulse = 1 + Math.sin(timestamp * 0.004) * 0.06;

    ctx.save();

    ctx.translate(target.x, target.y);
    ctx.scale(pulse, pulse);

    ctx.shadowBlur = aligned ? 35 : 15;

    ctx.shadowColor =
        aligned ? "#5dffae" :
        currentLevel === 1 ? "#ffdb66" : "#e68bff";

    ctx.fillStyle = aligned
        ? "rgba(70,255,160,0.28)"
        : currentLevel === 1
            ? "rgba(255,205,90,0.22)"
            : "rgba(220,110,255,0.2)";

    ctx.fillRect(-65, -37, 130, 74);

    ctx.shadowBlur = 0;

    ctx.strokeStyle =
        aligned ? "#65ffae" :
        currentLevel === 1 ? "#ffdb66" : "#e68bff";

    ctx.lineWidth = 4;

    ctx.strokeRect(-65, -37, 130, 74);

    ctx.fillStyle = "white";
    ctx.font = "bold 16px Arial";
    ctx.textAlign = "center";

    ctx.fillText("RESCUE ZONE", 0, -8);

    ctx.font = "12px Arial";

    ctx.fillText(
        aligned ? "PRESS SPACE" : "ALIGN PLATFORM",
        0, 15
    );

    ctx.restore();
}

// ============================================
// MOVING HAZARDS VISUALS
// ============================================

function drawHazards(timestamp) {

    if (currentLevel !== 2) return;

    for (const hazard of hazards) {

        // Warning circle
        ctx.beginPath();
        ctx.arc(
            hazard.x,
            hazard.y,
            hazard.radius + 13,
            0,
            Math.PI * 2
        );

        ctx.strokeStyle = "rgba(255,120,130,0.35)";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Hazard glow
        ctx.beginPath();
        ctx.arc(
            hazard.x,
            hazard.y,
            hazard.radius + 4,
            0,
            Math.PI * 2
        );

        ctx.fillStyle = "rgba(255,65,90,0.2)";
        ctx.fill();

        // Main hazard
        ctx.beginPath();
        ctx.arc(
            hazard.x,
            hazard.y,
            hazard.radius,
            0,
            Math.PI * 2
        );

        ctx.fillStyle = "#ef5366";
        ctx.fill();

        ctx.strokeStyle = "#ffc0c8";
        ctx.lineWidth = 3;
        ctx.stroke();

        // Center
        ctx.beginPath();
        ctx.arc(hazard.x, hazard.y, 5, 0, Math.PI * 2);

        ctx.fillStyle = "#fff1c8";
        ctx.fill();
    }
}

// ============================================
// PENDULUM RENDERING
// ============================================

function drawPendulum(timestamp) {

    const pos = getPlatformPosition();

    ctx.save();

    // Rope
    ctx.beginPath();
    ctx.moveTo(pivot.x, pivot.y);
    ctx.lineTo(pos.x, pos.y);

    ctx.strokeStyle = "#e4e8ed";
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Platform
    ctx.translate(pos.x, pos.y);
    ctx.rotate(-pendulum.angle);

    // Target proximity ring
    const distance = Math.hypot(
        pos.x - target.x,
        pos.y - target.y
    );

    if (distance < 110) {

        ctx.strokeStyle = "rgba(100,255,170," +
            (1 - distance / 110) + ")";

        ctx.lineWidth = 3;

        ctx.beginPath();
        ctx.arc(0, 0, 75, 0, Math.PI * 2);
        ctx.stroke();
    }

    // Platform body
    ctx.fillStyle = "rgba(0,0,0,0.25)";

    ctx.fillRect(
        -platform.width / 2 + 4,
        -platform.height / 2 + 7,
        platform.width,
        platform.height
    );

    ctx.fillStyle = "#e5a33e";

    ctx.fillRect(
        -platform.width / 2,
        -platform.height / 2,
        platform.width,
        platform.height
    );

    ctx.fillStyle = "#ffe1a0";

    ctx.fillRect(
        -platform.width / 2,
        -platform.height / 2,
        platform.width,
        5
    );

    ctx.strokeStyle = "#704a23";
    ctx.lineWidth = 2;

    ctx.strokeRect(
        -platform.width / 2,
        -platform.height / 2,
        platform.width,
        platform.height
    );

    ctx.fillStyle = "#172b40";
    ctx.font = "bold 15px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.fillText("RESCUE", 0, 2);

    // Fair collision recovery blink
    if (invulnerability > 0 &&
        Math.floor(timestamp / 100) % 2 === 0) {
        ctx.globalAlpha = 0.4;
    }

    ctx.restore();
}

// ============================================
// CELEBRATION
// ============================================

function drawCelebration() {

    if (celebration <= 0) return;

    const pos = getPlatformPosition();

    const progress = 1 - celebration / 1.2;

    ctx.save();

    ctx.globalAlpha = 1 - progress;

    ctx.strokeStyle = "#b5ffcb";
    ctx.lineWidth = 5;

    ctx.beginPath();

    ctx.arc(
        pos.x,
        pos.y,
        30 + progress * 75,
        0,
        Math.PI * 2
    );

    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 22px Arial";
    ctx.textAlign = "center";

    ctx.fillText(
        "RESCUED!",
        pos.x,
        pos.y - 65 - progress * 25
    );

    ctx.restore();
}

// ============================================
// MESSAGE
// ============================================

function drawMessage() {

    if (messageTimer <= 0) return;

    ctx.save();

    ctx.fillStyle = "rgba(10,20,35,0.85)";
    ctx.fillRect(365, 20, 370, 43);

    ctx.fillStyle = "#ffe1a0";
    ctx.font = "bold 16px Arial";
    ctx.textAlign = "center";

    ctx.fillText(message, 550, 47);

    ctx.restore();
}

// ============================================
// RENDER
// ============================================

function render(timestamp) {

    ctx.setTransform(
        canvas.width / W,
        0,
        0,
        canvas.height / H,
        0,
        0
    );

    ctx.clearRect(0, 0, W, H);

    if (currentLevel === 1) {
        drawLevel1Background();
    } else {
        drawLevel2Background();
    }

    drawGround();
    drawSupport();

    if (currentLevel === 2) {
        drawHazards(timestamp);
    }

    drawTarget(timestamp);
    drawPendulum(timestamp);
    drawCelebration();
    drawMessage();
}

// ============================================
// GAME LOOP
// ============================================

let previousTime = 0;
let accumulator = 0;

function gameLoop(timestamp) {

    if (!previousTime) previousTime = timestamp;

    let frameTime = (timestamp - previousTime) / 1000;

    previousTime = timestamp;

    frameTime = Math.min(frameTime, 0.05);

    if (!paused && !gameOver && !levelComplete) {

        accumulator += frameTime;

        while (accumulator >= FIXED_STEP) {

            updatePhysics(FIXED_STEP);

            accumulator -= FIXED_STEP;
        }
    }

    render(timestamp);

    requestAnimationFrame(gameLoop);
}

// ============================================
// INITIALIZE
// ============================================

createHazards();
setTarget();
updateInterface();

requestAnimationFrame(gameLoop);
