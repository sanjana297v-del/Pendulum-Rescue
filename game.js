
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
