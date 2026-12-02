
/* =========================================================
   G0425 - PENDULUM RESCUE
   Fresh JavaScript Game Engine
   Implements requirements from Prompts 1–17 only.
   ========================================================= */

"use strict";

/* -------------------- CANVAS SETUP -------------------- */

const canvas = document.getElementById("gameCanvas");

if (!canvas) {
    throw new Error('Canvas with id="gameCanvas" was not found.');
}

const ctx = canvas.getContext("2d");

let width = 0;
let height = 0;

function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    width = canvas.width = rect.width || window.innerWidth;
    height = canvas.height = rect.height || window.innerHeight;
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();

/* -------------------- GAME CONFIGURATION -------------------- */

const CONFIG = {
    gravity: 9.8,
    damping: 0.992,
    swingPower: 5.5,
    ropeLength: 190,
    platformWidth: 115,
    platformHeight: 17,
    rescueDistance: 42,
    levelTime: 180,
    fixedStep: 1 / 120
};

/* -------------------- GAME STATE -------------------- */

const game = {
    running: false,
    paused: false,
    gameOver: false,
    levelComplete: false,

    level: 1,
    stage: 0,

    score: 0,
    rescues: 0,
    diamonds: 0,
    lives: 3,

    time: CONFIG.levelTime,
    elapsed: 0,

    stars: 0,
    rescueCooldown: 0,

    leftPressed: false,
    rightPressed: false,

    accumulator: 0,
    lastTime: 0,

    particles: [],
    floatingTexts: [],
    collectedDiamonds: new Set(),
    completedRescues: new Set()
};

/* -------------------- WORLD -------------------- */

const world = {
    pivot: { x: 0, y: 0 },
    platform: {
        angle: -0.65,
        velocity: 0,
        length: CONFIG.ropeLength,
        x: 0,
        y: 0,
        rotation: 0
    },
    character: null,
    target: null,
    hazards: [],
    diamonds: [],
    clouds: [],
    backgroundParticles: []
};

/* -------------------- LEVEL DATA -------------------- */

const levels = {
    1: {
        name: "The First Rescue",
        stages: [
            { x: 0.73, y: 0.72, name: "First Rescue" },
            { x: 0.30, y: 0.75, name: "Second Rescue" },
            { x: 0.70, y: 0.63, name: "Precision Rescue" },
            { x: 0.35, y: 0.65, name: "Final Rescue" }
        ],
        hazards: [],
        diamonds: 4
    },

    2: {
        name: "The Hazard Rescue",
        stages: [
            { x: 0.75, y: 0.70, name: "Moving Danger" },
            { x: 0.28, y: 0.72, name: "Careful Landing" },
            { x: 0.68, y: 0.62, name: "Hazard Crossing" },
            { x: 0.32, y: 0.63, name: "Final Mission" }
        ],
        hazards: 3,
        diamonds: 5
    }
};

/* -------------------- UTILITIES -------------------- */

const clamp = (value, min, max) =>
    Math.max(min, Math.min(max, value));

const random = (min, max) =>
    Math.random() * (max - min) + min;

const distance = (x1, y1, x2, y2) =>
    Math.hypot(x2 - x1, y2 - y1);

function getLevelData() {
    return levels[game.level];
}

function getCurrentStage() {
    return getLevelData().stages[game.stage];
}

/* -------------------- ENVIRONMENT -------------------- */

function createEnvironment() {
    world.clouds = [];
    world.backgroundParticles = [];

    for (let i = 0; i < 9; i++) {
        world.clouds.push({
            x: random(0, width),
            y: random(35, height * 0.42),
            size: random(20, 55),
            speed: random(5, 15)
        });
    }

    for (let i = 0; i < 35; i++) {
        world.backgroundParticles.push({
            x: random(0, width),
            y: random(0, height),
            size: random(1, 3),
            speed: random(5, 16)
        });
    }
}

function drawBackground(delta) {
    const gradient = ctx.createLinearGradient(0, 0, 0, height);

    gradient.addColorStop(0, "#142b48");
    gradient.addColorStop(0.55, "#28536c");
    gradient.addColorStop(1, "#80a9a0");

    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    // Distant mountains
    ctx.fillStyle = "#294b55";
    ctx.beginPath();
    ctx.moveTo(0, height * 0.72);

    for (let x = 0; x <= width; x += 100) {
        ctx.lineTo(
            x,
            height * 0.55 + Math.sin(x * 0.008) * 35
        );
    }

    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.fill();

    // Ground
    ctx.fillStyle = "#254c3c";
    ctx.fillRect(0, height * 0.84, width, height * 0.16);

    // Clouds
    for (const cloud of world.clouds) {
        cloud.x -= cloud.speed * delta;

        if (cloud.x < -100) {
            cloud.x = width + 100;
        }

        ctx.fillStyle = "rgba(255,255,255,0.13)";
        ctx.beginPath();
        ctx.arc(cloud.x, cloud.y, cloud.size, 0, Math.PI * 2);
        ctx.arc(cloud.x + cloud.size * 0.7,
            cloud.y - 8, cloud.size * 0.75, 0, Math.PI * 2);
        ctx.arc(cloud.x + cloud.size * 1.3,
            cloud.y, cloud.size * 0.65, 0, Math.PI * 2);
        ctx.fill();
    }

    // Floating atmosphere particles
    for (const particle of world.backgroundParticles) {
        particle.y -= particle.speed * delta;

        if (particle.y < 0) {
            particle.y = height;
            particle.x = random(0, width);
        }

        ctx.fillStyle = "rgba(255,255,255,0.3)";
        ctx.beginPath();
        ctx.arc(
            particle.x,
            particle.y,
            particle.size,
            0,
            Math.PI * 2
        );
        ctx.fill();
    }
}

/* -------------------- PENDULUM PHYSICS -------------------- */

function updatePendulum(delta) {
    const p = world.platform;

    let input = 0;

    if (game.leftPressed) input -= 1;
    if (game.rightPressed) input += 1;

    const angularAcceleration =
        -(CONFIG.gravity / p.length) * Math.sin(p.angle) +
        input * CONFIG.swingPower / p.length;

    p.velocity += angularAcceleration * delta;

    p.velocity *= Math.pow(CONFIG.damping, delta * 60);

    p.angle += p.velocity * delta;

    // Keep movement physically connected to the fixed pivot.
    p.x = world.pivot.x + Math.sin(p.angle) * p.length;
    p.y = world.pivot.y + Math.cos(p.angle) * p.length;

    p.rotation = p.angle;

    // Prevent unrealistic extreme movement.
    p.angle = clamp(p.angle, -1.35, 1.35);
}

/* -------------------- PENDULUM DRAWING -------------------- */

function drawPendulum() {
    const p = world.platform;

    // Fixed pivot
    ctx.fillStyle = "#e5bd68";
    ctx.beginPath();
    ctx.arc(world.pivot.x, world.pivot.y, 11, 0, Math.PI * 2);
    ctx.fill();

    // Rope
    ctx.strokeStyle = "#d6d0c1";
    ctx.lineWidth = 5;

    ctx.beginPath();
    ctx.moveTo(world.pivot.x, world.pivot.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();

    // Platform
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);

    ctx.shadowColor = "rgba(0,0,0,0.3)";
    ctx.shadowBlur = 10;

    const platformGradient = ctx.createLinearGradient(
        0, -10, 0, 15
    );

    platformGradient.addColorStop(0, "#f8d88b");
    platformGradient.addColorStop(1, "#a66d32");

    ctx.fillStyle = platformGradient;

    ctx.beginPath();
    ctx.roundRect(
        -CONFIG.platformWidth / 2,
        -CONFIG.platformHeight / 2,
        CONFIG.platformWidth,
        CONFIG.platformHeight,
        7
    );
    ctx.fill();

    ctx.restore();
}

/* -------------------- RESCUE CHARACTER -------------------- */

function createRescueCharacter() {
    const stage = getCurrentStage();

    world.character = {
        x: width * stage.x,
        y: height * stage.y,
        rescued: false,
        animation: 0,
        celebration: 0,
        name: stage.name
    };
}

function drawCharacter() {
    const character = world.character;

    if (!character || character.rescued) return;

    character.animation += 0.045;

    const bounce = Math.sin(character.animation) * 4;

    const x = character.x;
    const y = character.y + bounce;

    // Rescue zone
    ctx.strokeStyle = "rgba(255,220,110,0.85)";
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 5]);

    ctx.beginPath();
    ctx.ellipse(x, y + 10, 43, 25, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([]);

    // Character body
    ctx.fillStyle = "#ffcc83";
    ctx.beginPath();
    ctx.arc(x, y - 17, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#4d9ed8";
    ctx.beginPath();
    ctx.roundRect(x - 10, y - 5, 20, 25, 6);
    ctx.fill();

    // Eyes
    ctx.fillStyle = "#26394d";
    ctx.beginPath();
    ctx.arc(x - 4, y - 19, 1.7, 0, Math.PI * 2);
    ctx.arc(x + 4, y - 19, 1.7, 0, Math.PI * 2);
    ctx.fill();

    // Waiting indicator
    ctx.fillStyle = "#fff1bd";
    ctx.font = "bold 13px Arial";
    ctx.textAlign = "center";
    ctx.fillText("RESCUE ME!", x, y - 42);
}

/* -------------------- RESCUE DETECTION -------------------- */

function checkRescue() {
    const character = world.character;
    const platform = world.platform;

    if (!character || character.rescued) return;

    const distanceToTarget = distance(
        platform.x,
        platform.y,
        character.x,
        character.y
    );

    const alignment = Math.abs(platform.angle);

    const accurate =
        distanceToTarget < CONFIG.rescueDistance &&
        alignment < 0.55;

    // The rescue button is required.
    if (!game.rescuePressed || !accurate) return;

    const rescueId = `${game.level}-${game.stage}`;

    if (game.completedRescues.has(rescueId)) return;

    game.completedRescues.add(rescueId);

    character.rescued = true;
    character.celebration = 1;

    game.rescues++;

    const accuracyBonus = alignment < 0.25 ? 100 : 50;

    game.score += 200 + accuracyBonus;

    createParticles(character.x, character.y, "#ffe08a", 28);
    showFloatingText("+ " + (200 + accuracyBonus), character.x, character.y);

    game.rescuePressed = false;

    game.rescueCooldown = 1.2;

    updateHUD();

    setTimeout(() => {
        if (!game.running || game.paused) return;

        if (game.stage < getLevelData().stages.length - 1) {
            game.stage++;
            loadNextStage();
        } else {
            completeLevel();
        }
    }, 1200);
}

/* -------------------- RESCUE ZONE INDICATOR -------------------- */

function drawRescueIndicator() {
    if (!world.character || world.character.rescued) return;

    const d = distance(
        world.platform.x,
        world.platform.y,
        world.character.x,
        world.character.y
    );

    const near = d < CONFIG.rescueDistance * 2;

    ctx.fillStyle = near ? "#ffe08a" : "#ffffff";

    ctx.font = "bold 14px Arial";
    ctx.textAlign = "center";

    if (near) {
        ctx.fillText(
            "ALIGN + PRESS SPACE",
            world.character.x,
            world.character.y - 60
        );
    }
}

/* -------------------- DIAMONDS -------------------- */

function createDiamonds() {
    world.diamonds = [];

    const count = getLevelData().diamonds;

    for (let i = 0; i < count; i++) {
        world.diamonds.push({
            x: width * (0.18 + i * (0.64 / Math.max(count - 1, 1))),
            y: height * random(0.42, 0.72),
            rotation: random(0, Math.PI),
            collected: false
        });
    }
}

function drawDiamonds(delta) {
    for (let i = 0; i < world.diamonds.length; i++) {
        const diamond = world.diamonds[i];

        if (diamond.collected) continue;

        diamond.rotation += delta * 2.5;

        ctx.save();
        ctx.translate(diamond.x, diamond.y);
        ctx.rotate(diamond.rotation);

        ctx.fillStyle = "#52e5f4";
        ctx.shadowColor = "#52e5f4";
        ctx.shadowBlur = 12;

        ctx.beginPath();
        ctx.moveTo(0, -11);
        ctx.lineTo(9, 0);
        ctx.lineTo(0, 11);
        ctx.lineTo(-9, 0);
        ctx.closePath();
        ctx.fill();

        ctx.restore();

        if (distance(
            world.platform.x,
            world.platform.y,
            diamond.x,
            diamond.y
        ) < 25) {
            diamond.collected = true;

            game.diamonds++;
            game.score += 50;

            createParticles(diamond.x, diamond.y, "#52e5f4", 12);
            showFloatingText("+50", diamond.x, diamond.y);

            updateHUD();
        }
    }
}

/* -------------------- HAZARDS -------------------- */

function createHazards() {
    world.hazards = [];

    if (game.level !== 2) return;

    for (let i = 0; i < getLevelData().hazards; i++) {
        world.hazards.push({
            x: width * (0.25 + i * 0.25),
            y: height * (0.45 + (i % 2) * 0.16),
            baseY: height * (0.45 + (i % 2) * 0.16),
            speed: random(1.5, 2.5),
            phase: random(0, Math.PI * 2),
            radius: 17
        });
    }
}

function updateHazards(delta) {
    for (const hazard of world.hazards) {
        hazard.phase += delta * hazard.speed;
        hazard.y = hazard.baseY + Math.sin(hazard.phase) * 38;

        const hit = distance(
            world.platform.x,
            world.platform.y,
            hazard.x,
            hazard.y
        ) < hazard.radius + 20;

        if (hit && game.rescueCooldown <= 0) {
            game.lives--;
            game.rescueCooldown = 2;

            createParticles(hazard.x, hazard.y, "#ff6464", 16);

            if (game.lives <= 0) {
                endGame();
            }

            updateHUD();
        }
    }
}

function drawHazards() {
    for (const hazard of world.hazards) {
        ctx.fillStyle = "#e94b55";
        ctx.shadowColor = "#ff4747";
        ctx.shadowBlur = 14;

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

        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 12px Arial";
        ctx.textAlign = "center";
        ctx.fillText("!", hazard.x, hazard.y + 4);
    }
}

/* -------------------- PARTICLES -------------------- */

function createParticles(x, y, color, amount) {
    for (let i = 0; i < amount; i++) {
        world.particles.push({
            x,
            y,
            vx: random(-120, 120),
            vy: random(-150, 40),
            life: random(0.4, 1.1),
            maxLife: 1.1,
            size: random(2, 6),
            color
        });
    }
}

function updateParticles(delta) {
    for (let i = world.particles.length - 1; i >= 0; i--) {
        const p = world.particles[i];

        p.x += p.vx * delta;
        p.y += p.vy * delta;
        p.vy += 180 * delta;
        p.life -= delta;

        if (p.life <= 0) {
            world.particles.splice(i, 1);
        }
    }

    for (const p of world.particles) {
        ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        ctx.fillStyle = p.color;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.globalAlpha = 1;
}

/* -------------------- FLOATING TEXT -------------------- */

function showFloatingText(text, x, y) {
    game.floatingTexts.push({
        text,
        x,
        y,
        life: 1
    });
}

function updateFloatingTexts(delta) {
    for (let i = game.floatingTexts.length - 1; i >= 0; i--) {
        const item = game.floatingTexts[i];

        item.y -= 35 * delta;
        item.life -= delta;

        if (item.life <= 0) {
            game.floatingTexts.splice(i, 1);
            continue;
        }

        ctx.globalAlpha = item.life;
        ctx.fillStyle = "#ffe08a";
        ctx.font = "bold 22px Arial";
        ctx.textAlign = "center";
        ctx.fillText(item.text, item.x, item.y);
    }

    ctx.globalAlpha = 1;
}

/* -------------------- STAGE MANAGEMENT -------------------- */

function initializeStage() {
    world.pivot.x = width * 0.5;
    world.pivot.y = height * 0.13;

    world.platform.angle = -0.65;
    world.platform.velocity = 0;

    world.platform.length = Math.min(
        CONFIG.ropeLength,
        height * 0.38
    );

    world.platform.x =
        world.pivot.x + Math.sin(world.platform.angle) *
        world.platform.length;

    world.platform.y =
        world.pivot.y + Math.cos(world.platform.angle) *
        world.platform.length;

    game.rescueCooldown = 0;

    createRescueCharacter();
    createDiamonds();
    createHazards();
}

function loadNextStage() {
    if (game.stage >= getLevelData().stages.length) {
        completeLevel();
        return;
    }

    initializeStage();
    updateHUD();

    showFloatingText(
        "NEXT RESCUE!",
        width / 2,
        height * 0.25
    );
}

/* -------------------- LEVEL PROGRESSION -------------------- */

function completeLevel() {
    game.running = false;
    game.levelComplete = true;

    calculateStars();

    const isFinalLevel = game.level === 2;

    showMessage(
        isFinalLevel ? "ALL RESCUES COMPLETE!" : "LEVEL COMPLETE!",
        `Score: ${game.score} | Stars: ${"★".repeat(game.stars)}`
    );
}

function calculateStars() {
    let stars = 1;

    if (game.score >= 600) stars = 2;
    if (game.score >= 1200) stars = 3;

    if (game.time <= 0) {
        stars = Math.min(stars, 1);
    }

    game.stars = stars;
}

function startNextLevel() {
    if (game.level >= 2) {
        restartGame();
        return;
    }

    game.level = 2;
    game.stage = 0;

    game.time = CONFIG.levelTime;
    game.levelComplete = false;
    game.running = true;

    initializeStage();
    updateHUD();
}

/* -------------------- TIMER -------------------- */

function updateTimer(delta) {
    if (!game.running || game.paused) return;

    game.time -= delta;

    if (game.time <= 0) {
        game.time = 0;
        endGame();
    }
}

/* -------------------- GAME OVER -------------------- */

function endGame() {
    game.running = false;
    game.gameOver = true;

    showMessage(
        "MISSION FAILED",
        `Final Score: ${game.score}`
    );
}

/* -------------------- HUD -------------------- */

function updateHUD() {
    const setText = (id, value) => {
        const element = document.getElementById(id);
        if (element) element.textContent = value;
    };

    setText("score", game.score);
    setText("rescues", game.rescues);
    setText("diamonds", game.diamonds);
    setText("timer", Math.ceil(game.time));
    setText("hudLevel", `LEVEL ${game.level}`);
    setText("levelTitle", getLevelData().name);
    setText("stageName", getCurrentStage().name);
    setText(
        "stageProgress",
        `${game.stage + 1}/${getLevelData().stages.length}`
    );

    setText("lives", "♥".repeat(Math.max(0, game.lives)));

    setText(
        "starProgress",
        "★".repeat(game.stars) + "☆".repeat(3 - game.stars)
    );

    const progress = document.getElementById("progressFill");

    if (progress) {
        const percentage =
            ((game.stage + 1) / getLevelData().stages.length) * 100;

        progress.style.width = `${percentage}%`;
    }
}

/* -------------------- MESSAGE OVERLAY -------------------- */

function showMessage(title, description) {
    let overlay = document.getElementById("gameMessage");

    if (!overlay) {
        overlay = document.createElement("div");
        overlay.id = "gameMessage";

        Object.assign(overlay.style, {
            position: "absolute",
            inset: "0",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexDirection: "column",
            background: "rgba(5,15,28,0.86)",
            color: "white",
            zIndex: "1000",
            fontFamily: "Arial",
            textAlign: "center",
            padding: "20px"
        });

        canvas.parentElement.style.position = "relative";
        canvas.parentElement.appendChild(overlay);
    }

    overlay.innerHTML = "";

    const heading = document.createElement("h2");
    heading.textContent = title;

    const paragraph = document.createElement("p");
    paragraph.textContent = description;

    const button = document.createElement("button");

    button.textContent = game.levelComplete
        ? (game.level === 1 ? "NEXT LEVEL" : "PLAY AGAIN")
        : "RESTART";

    button.style.cssText =
        "padding:12px 28px;margin-top:15px;border:0;border-radius:8px;" +
        "background:#f2c66d;color:#17283b;font-weight:bold;cursor:pointer;";

    button.addEventListener("click", () => {
        overlay.remove();

        if (game.levelComplete && game.level === 1) {
            startNextLevel();
        } else {
            restartGame();
        }
    });

    overlay.append(heading, paragraph, button);
}

/* -------------------- GAME LOOP -------------------- */

function update(delta) {
    if (!game.running || game.paused) return;

    game.elapsed += delta;

    if (game.rescueCooldown > 0) {
        game.rescueCooldown -= delta;
    }

    updatePendulum(delta);
    updateHazards(delta);
    updateTimer(delta);

    if (!game.running) return;

    checkRescue();
    updateParticles(delta);
    updateFloatingTexts(delta);
}

function render(delta) {
    ctx.clearRect(0, 0, width, height);

    drawBackground(delta);
    drawDiamonds(delta);
    drawHazards();
    drawCharacter();
    drawRescueIndicator();
    drawPendulum();
    updateParticles(delta);
    updateFloatingTexts(delta);

    if (game.paused) {
        ctx.fillStyle = "rgba(0,0,0,0.6)";
        ctx.fillRect(0, 0, width, height);

        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 38px Arial";
        ctx.textAlign = "center";
        ctx.fillText("PAUSED", width / 2, height / 2);
    }
}

function gameLoop(timestamp) {
    if (!game.lastTime) game.lastTime = timestamp;

    let delta = (timestamp - game.lastTime) / 1000;
    game.lastTime = timestamp;

    delta = Math.min(delta, 0.05);

    if (game.running && !game.paused) {
        game.accumulator += delta;

        while (game.accumulator >= CONFIG.fixedStep) {
            update(CONFIG.fixedStep);
            game.accumulator -= CONFIG.fixedStep;
        }
    }

    render(delta);

    if (game.running) {
        updateHUD();
    }

    requestAnimationFrame(gameLoop);
}

/* -------------------- CONTROLS -------------------- */

function setControl(key, pressed) {
    if (key === "left") game.leftPressed = pressed;
    if (key === "right") game.rightPressed = pressed;
}

window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();

    if (["arrowleft", "arrowright", " "].includes(key)) {
        event.preventDefault();
    }

    if (key === "arrowleft" || key === "a") {
        setControl("left", true);
    }

    if (key === "arrowright" || key === "d") {
        setControl("right", true);
    }

    if (key === " " && game.running && !game.paused) {
        game.rescuePressed = true;
    }

    if (key === "p") {
        togglePause();
    }

    if (key === "r") {
        restartGame();
    }
});

window.addEventListener("keyup", (event) => {
    const key = event.key.toLowerCase();

    if (key === "arrowleft" || key === "a") {
        setControl("left", false);
    }

    if (key === "arrowright" || key === "d") {
        setControl("right", false);
    }
});

window.addEventListener("blur", () => {
    game.leftPressed = false;
    game.rightPressed = false;
});

/* -------------------- TOUCH CONTROLS -------------------- */

function bindTouchControl(id, direction) {
    const button = document.getElementById(id);

    if (!button) return;

    button.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        setControl(direction, true);
    });

    button.addEventListener("pointerup", () => {
        setControl(direction, false);
    });

    button.addEventListener("pointerleave", () => {
        setControl(direction, false);
    });

    button.addEventListener("pointercancel", () => {
        setControl(direction, false);
    });
}

bindTouchControl("leftButton", "left");
bindTouchControl("rightButton", "right");

const rescueButton = document.getElementById("rescueButton");

if (rescueButton) {
    rescueButton.addEventListener("click", () => {
        if (game.running && !game.paused) {
            game.rescuePressed = true;
        }
    });
}

/* -------------------- PAUSE / RESTART -------------------- */

function togglePause() {
    if (!game.running) return;

    game.paused = !game.paused;

    const button = document.getElementById("pauseButton");

    if (button) {
        button.textContent = game.paused ? "RESUME" : "PAUSE";
    }

    if (game.paused) {
        game.leftPressed = false;
        game.rightPressed = false;
    }
}

function restartGame() {
    game.running = true;
    game.paused = false;
    game.gameOver = false;
    game.levelComplete = false;

    game.level = 1;
    game.stage = 0;

    game.score = 0;
    game.rescues = 0;
    game.diamonds = 0;
    game.lives = 3;

    game.time = CONFIG.levelTime;
    game.stars = 0;

    game.rescueCooldown = 0;
    game.rescuePressed = false;

    game.leftPressed = false;
    game.rightPressed = false;

    game.accumulator = 0;
    game.lastTime = 0;

    game.particles = [];
    game.floatingTexts = [];
    game.collectedDiamonds.clear();
    game.completedRescues.clear();

    initializeStage();
    updateHUD();
}

/* -------------------- BUTTON CONNECTIONS -------------------- */

const pauseButton = document.getElementById("pauseButton");

if (pauseButton) {
    pauseButton.addEventListener("click", togglePause);
}

const restartButton = document.getElementById("restartButton");

if (restartButton) {
    restartButton.addEventListener("click", restartGame);
}

const startButton = document.getElementById("startButton");

if (startButton) {
    startButton.addEventListener("click", () => {
        const overlay = document.getElementById("gameMessage");
        if (overlay) overlay.remove();

        restartGame();
    });
}

/* -------------------- INITIALIZATION -------------------- */

function initializeGame() {
    resizeCanvas();
    createEnvironment();

    initializeStage();
    updateHUD();

    game.running = true;
    game.lastTime = 0;

    requestAnimationFrame(gameLoop);
}

initializeGame();

/* =========================================================
   END OF G0425 - PENDULUM RESCUE
   Prompts 1–17 implementation
   ========================================================= */

(() => {
    "use strict";

    /* =========================================
       PENDULUM RESCUE
       G0425 - Main Game Engine
       Exactly 2 playable levels
    ========================================= */

    const canvas = document.getElementById("gameCanvas");
    const ctx = canvas.getContext("2d");

    if (!canvas || !ctx) {
        console.error("Pendulum Rescue: Game canvas not found.");
        return;
    }

    const $ = (id) => document.getElementById(id);

    /* =========================================
       DOM ELEMENTS
    ========================================= */

    const UI = {
        mainMenu: $("mainMenu"),
        levelMenu: $("levelMenu"),
        howPanel: $("howPanel"),
        settingsPanel: $("settingsPanel"),
        creditsPanel: $("creditsPanel"),

        gameHud: $("gameHud"),
        pausePanel: $("pausePanel"),
        resultPanel: $("resultPanel"),

        playBtn: $("playBtn"),
        levelsBtn: $("levelsBtn"),
        howBtn: $("howBtn"),
        settingsBtn: $("settingsBtn"),
        creditsBtn: $("creditsBtn"),

        level2Choice: $("level2Choice"),

        musicToggle: $("musicToggle"),
        sfxToggle: $("sfxToggle"),
        volumeSlider: $("volumeSlider"),
        volumeValue: $("volumeValue"),

        hudLevel: $("hudLevel"),
        hudScore: $("hudScore"),
        hudTime: $("hudTime"),
        hudRescues: $("hudRescues"),
        hudDiamonds: $("hudDiamonds"),

        pauseBtn: $("pauseBtn"),
        restartBtn: $("restartBtn"),
        menuBtn: $("menuBtn"),

        hintText: $("hintText"),

        touchLeft: $("touchLeft"),
        touchRight: $("touchRight"),
        touchRescue: $("touchRescue"),

        resumeBtn: $("resumeBtn"),
        pauseRestartBtn: $("pauseRestartBtn"),

        resultEyebrow: $("resultEyebrow"),
        resultTitle: $("resultTitle"),
        resultMessage: $("resultMessage"),
        resultScore: $("resultScore"),
        resultTime: $("resultTime"),
        resultStars: $("resultStars"),
        resultDiamonds: $("resultDiamonds"),
        resultActions: $("resultActions")
    };

    /* =========================================
       GAME CONSTANTS
    ========================================= */

    const WORLD = {
        width: 1000,
        height: 650
    };

    const COLORS = {
        background: "#10172b",
        gold: "#ffd166",
        cyan: "#67e8f9",
        white: "#f7fbff",
        red: "#ff7474",
        green: "#79e6a5"
    };

    const LEVELS = {
        1: {
            name: "The First Rescue",
            targets: [
                { x: 270, y: 490 },
                { x: 730, y: 490 },
                { x: 500, y: 535 }
            ],
            diamonds: [
                { x: 300, y: 340 },
                { x: 700, y: 340 },
                { x: 500, y: 250 }
            ],
            hazards: []
        },

        2: {
            name: "The Hazard Rescue",
            targets: [
                { x: 230, y: 490 },
                { x: 500, y: 535 },
                { x: 770, y: 490 }
            ],
            diamonds: [
                { x: 300, y: 300 },
                { x: 700, y: 300 },
                { x: 500, y: 220 }
            ],
            hazards: [
                { x: 500, y: 390, radius: 27, speed: 1.2, range: 180, phase: 0 },
                { x: 500, y: 450, radius: 20, speed: 1.7, range: 110, phase: 2 }
            ]
        }
    };

    /* =========================================
       GAME STATE
    ========================================= */

    let state = "menu";
    let currentLevel = 1;

    let unlockedLevel2 = false;

    let score = 0;
    let rescues = 0;
    let diamondsCollected = 0;

    let elapsedTime = 0;
    let levelStartTime = 0;

    let animationFrame = null;
    let previousTime = 0;
    let accumulator = 0;

    const FIXED_STEP = 1 / 60;

    let screenScale = 1;
    let screenOffsetX = 0;
    let screenOffsetY = 0;

    const input = {
        left: false,
        right: false
    };

    const particles = [];
    const floatingTexts = [];

    let levelData = null;

    let targets = [];
    let diamonds = [];
    let hazards = [];

    let rescueCooldown = 0;
    let collisionFlash = 0;
    let celebrationTimer = 0;

    let totalCampaignScore = 0;

    /* =========================================
       PENDULUM PHYSICS
    ========================================= */

    const pendulum = {
        pivotX: 500,
        pivotY: 90,

        length: 310,

        angle: -0.25,
        velocity: 0,

        gravity: 2.1,
        damping: 0.994,
        controlPower: 3.6,

        platformWidth: 115,
        platformHeight: 24,

        x: 0,
        y: 0
    };

    function updatePendulumPosition() {
        pendulum.x =
            pendulum.pivotX +
            Math.sin(pendulum.angle) * pendulum.length;

        pendulum.y =
            pendulum.pivotY +
            Math.cos(pendulum.angle) * pendulum.length;
    }

    function updatePhysics(dt) {
        const control =
            (input.right ? 1 : 0) -
            (input.left ? 1 : 0);

        const acceleration =
            -(pendulum.gravity / pendulum.length) *
            Math.sin(pendulum.angle);

        const controlAcceleration =
            control * pendulum.controlPower / pendulum.length;

        pendulum.velocity +=
            (acceleration + controlAcceleration) * dt;

        pendulum.velocity *= Math.pow(pendulum.damping, dt * 60);

        pendulum.angle += pendulum.velocity * dt;

        // Keep the pendulum within its safe swing range.
        const maxAngle = 1.15;

        if (pendulum.angle > maxAngle) {
            pendulum.angle = maxAngle;
            pendulum.velocity *= -0.45;
        }

        if (pendulum.angle < -maxAngle) {
            pendulum.angle = -maxAngle;
            pendulum.velocity *= -0.45;
        }

        updatePendulumPosition();
    }

    updatePendulumPosition();

    /* =========================================
       CANVAS RESIZING
    ========================================= */

    function resizeCanvas() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        const width = window.innerWidth;
        const height = window.innerHeight;

        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);

        canvas.style.width = width + "px";
        canvas.style.height = height + "px";

        screenScale = Math.min(
            width / WORLD.width,
            height / WORLD.height
        );

        screenOffsetX =
            (width - WORLD.width * screenScale) / 2;

        screenOffsetY =
            (height - WORLD.height * screenScale) / 2;
    }

    window.addEventListener("resize", resizeCanvas);
    resizeCanvas();

    function beginWorldDrawing() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);

        ctx.setTransform(
            dpr * screenScale,
            0,
            0,
            dpr * screenScale,
            dpr * screenOffsetX,
            dpr * screenOffsetY
        );
    }

    /* =========================================
       AUDIO SYSTEM
    ========================================= */

    const audio = {
        context: null,
        master: null,
        musicEnabled: true,
        sfxEnabled: true,
        volume: 0.35,
        musicTimer: null,
        musicStep: 0,
        initialized: false
    };

    function initializeAudio() {
        if (audio.initialized) {
            if (audio.context && audio.context.state === "suspended") {
                audio.context.resume().catch(() => {});
            }
            return;
        }

        const AudioContextClass =
            window.AudioContext || window.webkitAudioContext;

        if (!AudioContextClass) return;

        try {
            audio.context = new AudioContextClass();

            audio.master = audio.context.createGain();
            audio.master.gain.value = audio.volume;

            audio.master.connect(audio.context.destination);

            audio.initialized = true;

            if (audio.context.state === "suspended") {
                audio.context.resume().catch(() => {});
            }

            startMusic();
        } catch (error) {
            console.warn("Audio could not be initialized.", error);
        }
    }

    function playTone(
        frequency,
        duration = 0.15,
        type = "sine",
        volume = 0.15
    ) {
        if (!audio.initialized || !audio.context) return;
        if (!audio.sfxEnabled) return;

        const oscillator = audio.context.createOscillator();
        const gain = audio.context.createGain();

        const now = audio.context.currentTime;

        oscillator.type = type;
        oscillator.frequency.setValueAtTime(frequency, now);

        gain.gain.setValueAtTime(
            volume * audio.volume,
            now
        );

        gain.gain.exponentialRampToValueAtTime(
            0.001,
            now + duration
        );

        oscillator.connect(gain);
        gain.connect(audio.master);

        oscillator.start(now);
        oscillator.stop(now + duration);
    }

    function playSound(name) {
        if (!audio.sfxEnabled) return;

        switch (name) {
            case "button":
                playTone(550, 0.08, "sine", 0.08);
                break;

            case "diamond":
                playTone(880, 0.12, "sine", 0.13);
                setTimeout(() => {
                    playTone(1175, 0.14, "sine", 0.1);
                }, 70);
                break;

            case "rescue":
                playTone(523, 0.18, "sine", 0.15);
                setTimeout(() => playTone(659, 0.18), 100);
                setTimeout(() => playTone(784, 0.25), 200);
                break;

            case "collision":
                playTone(115, 0.2, "triangle", 0.18);
                break;

            case "star":
                playTone(1046, 0.18, "sine", 0.12);
                break;

            case "victory":
                playTone(523, 0.2);
                setTimeout(() => playTone(659, 0.2), 150);
                setTimeout(() => playTone(784, 0.2), 300);
                setTimeout(() => playTone(1046, 0.35), 450);
                break;
        }
    }

    function startMusic() {
        if (!audio.initialized || audio.musicTimer) return;

        const notes = [
            261.63, 329.63, 392.00, 329.63,
            293.66, 349.23, 440.00, 349.23
        ];

        audio.musicTimer = setInterval(() => {
            if (
                !audio.musicEnabled ||
                state === "menu" ||
                state === "paused" ||
                state === "result"
            ) {
                return;
            }

            if (!audio.context || audio.context.state !== "running") {
                return;
            }

            const frequency = notes[audio.musicStep % notes.length];

            audio.musicStep++;

            if (!audio.sfxEnabled) {
                // Background music is independent of SFX.
            }

            const oscillator = audio.context.createOscillator();
            const gain = audio.context.createGain();

            const now = audio.context.currentTime;

            oscillator.type = "sine";
            oscillator.frequency.value = frequency;

            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.linearRampToValueAtTime(
                0.035 * audio.volume,
                now + 0.08
            );
            gain.gain.exponentialRampToValueAtTime(
                0.0001,
                now + 0.7
            );

            oscillator.connect(gain);
            gain.connect(audio.master);

            oscillator.start(now);
            oscillator.stop(now + 0.72);

        }, 650);
    }

    function stopMusic() {
        if (audio.musicTimer) {
            clearInterval(audio.musicTimer);
            audio.musicTimer = null;
        }
    }

    function updateAudioSettings() {
        audio.musicEnabled =
            UI.musicToggle ? UI.musicToggle.checked : true;

        audio.sfxEnabled =
            UI.sfxToggle ? UI.sfxToggle.checked : true;

        audio.volume =
            UI.volumeSlider
                ? Number(UI.volumeSlider.value) / 100
                : 0.35;

        if (audio.master) {
            audio.master.gain.value = audio.volume;
        }

        if (UI.volumeValue) {
            UI.volumeValue.textContent =
                Math.round(audio.volume * 100) + "%";
        }

        if (audio.musicEnabled) {
            startMusic();
        }
    }

    /* =========================================
       PARTICLE SYSTEM
    ========================================= */

    function createParticles(
        x,
        y,
        amount = 18,
        color = COLORS.gold,
        speed = 180
    ) {
        for (let i = 0; i < amount; i++) {
            const angle = Math.random() * Math.PI * 2;
            const velocity = Math.random() * speed + 30;

            particles.push({
                x,
                y,

                vx: Math.cos(angle) * velocity,
                vy: Math.sin(angle) * velocity,

                life: 0.5 + Math.random() * 0.7,
                maxLife: 1.2,

                size: 2 + Math.random() * 4,
                color,

                gravity: 110
            });
        }
    }

    function updateParticles(dt) {
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];

            p.x += p.vx * dt;
            p.y += p.vy * dt;

            p.vy += p.gravity * dt;

            p.life -= dt;

            if (p.life <= 0) {
                particles.splice(i, 1);
            }
        }

        for (let i = floatingTexts.length - 1; i >= 0; i--) {
            const text = floatingTexts[i];

            text.y -= 35 * dt;
            text.life -= dt;

            if (text.life <= 0) {
                floatingTexts.splice(i, 1);
            }
        }

        if (particles.length > 400) {
            particles.splice(0, particles.length - 400);
        }
    }

    function addFloatingText(x, y, message, color = COLORS.gold) {
        floatingTexts.push({
            x,
            y,
            message,
            color,
            life: 1.1
        });
    }

    function drawParticles() {
        for (const p of particles) {
            ctx.save();

            ctx.globalAlpha = Math.max(
                0,
                Math.min(1, p.life / p.maxLife)
            );

            ctx.fillStyle = p.color;

            ctx.shadowBlur = 12;
            ctx.shadowColor = p.color;

            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();
        }

        for (const text of floatingTexts) {
            ctx.save();

            ctx.globalAlpha = Math.max(0, text.life);

            ctx.fillStyle = text.color;
            ctx.font = "bold 19px sans-serif";
            ctx.textAlign = "center";

            ctx.shadowBlur = 8;
            ctx.shadowColor = text.color;

            ctx.fillText(text.message, text.x, text.y);

            ctx.restore();
        }
    }

    /* =========================================
       BACKGROUND
    ========================================= */

    const stars = Array.from({ length: 85 }, () => ({
        x: Math.random() * WORLD.width,
        y: Math.random() * WORLD.height,
        radius: Math.random() * 1.8 + 0.3,
        phase: Math.random() * Math.PI * 2
    }));

    function drawBackground(time) {
        const gradient = ctx.createLinearGradient(
            0, 0, 0, WORLD.height
        );

        gradient.addColorStop(0, "#10172b");
        gradient.addColorStop(0.6, "#182e4c");
        gradient.addColorStop(1, "#23445e");

        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, WORLD.width, WORLD.height);

        for (const star of stars) {
            const alpha =
                0.3 +
                Math.sin(time * 0.0015 + star.phase) * 0.25;

            ctx.globalAlpha = alpha;
            ctx.fillStyle = "#dff8ff";

            ctx.beginPath();
            ctx.arc(
                star.x,
                star.y,
                star.radius,
                0,
                Math.PI * 2
            );
            ctx.fill();
        }

        ctx.globalAlpha = 1;

        // Distant mountains
        ctx.fillStyle = "#182d46";

        ctx.beginPath();
        ctx.moveTo(0, 440);
        ctx.lineTo(150, 290);
        ctx.lineTo(300, 430);
        ctx.lineTo(470, 260);
        ctx.lineTo(650, 430);
        ctx.lineTo(830, 300);
        ctx.lineTo(1000, 440);
        ctx.lineTo(1000, 650);
        ctx.lineTo(0, 650);
        ctx.closePath();
        ctx.fill();

        // Ground
        const groundGradient = ctx.createLinearGradient(
            0, 500, 0, 650
        );

        groundGradient.addColorStop(0, "#254f65");
        groundGradient.addColorStop(1, "#122b42");

        ctx.fillStyle = groundGradient;
        ctx.fillRect(0, 550, WORLD.width, 100);

        ctx.fillStyle = "rgba(103,232,249,0.13)";
        ctx.fillRect(0, 550, WORLD.width, 3);
    }

    /* =========================================
       PENDULUM DRAWING
    ========================================= */

    function drawPendulum() {
        const x = pendulum.x;
        const y = pendulum.y;

        // Pivot support
        ctx.strokeStyle = "#8198b3";
        ctx.lineWidth = 8;

        ctx.beginPath();
        ctx.moveTo(pendulum.pivotX, 0);
        ctx.lineTo(pendulum.pivotX, pendulum.pivotY);
        ctx.stroke();

        // Pivot
        ctx.fillStyle = "#dce8f7";
        ctx.beginPath();
        ctx.arc(
            pendulum.pivotX,
            pendulum.pivotY,
            12,
            0,
            Math.PI * 2
        );
        ctx.fill();

        // Rope
        ctx.strokeStyle = "#e1eaf5";
        ctx.lineWidth = 5;

        ctx.beginPath();
        ctx.moveTo(pendulum.pivotX, pendulum.pivotY);
        ctx.lineTo(x, y);
        ctx.stroke();

        // Platform shadow
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(-pendulum.angle);

        ctx.fillStyle = "rgba(0,0,0,0.2)";
        ctx.fillRect(
            -pendulum.platformWidth / 2 + 5,
            -pendulum.platformHeight / 2 + 8,
            pendulum.platformWidth,
            pendulum.platformHeight
        );

        // Platform body
        const platformGradient = ctx.createLinearGradient(
            0,
            -pendulum.platformHeight,
            0,
            pendulum.platformHeight
        );

        platformGradient.addColorStop(0, "#ffe39a");
        platformGradient.addColorStop(1, "#e69b42");

        ctx.fillStyle = platformGradient;

        roundRect(
            ctx,
            -pendulum.platformWidth / 2,
            -pendulum.platformHeight / 2,
            pendulum.platformWidth,
            pendulum.platformHeight,
            8
        );

        ctx.fill();

        ctx.strokeStyle = "#fff1c6";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Platform lights
        ctx.fillStyle = "#fff8df";

        ctx.beginPath();
        ctx.arc(-35, -2, 3, 0, Math.PI * 2);
        ctx.arc(35, -2, 3, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    function roundRect(ctx, x, y, width, height, radius) {
        ctx.beginPath();

        ctx.roundRect(
            x,
            y,
            width,
            height,
            radius
        );
    }

    /* =========================================
       TARGET DRAWING
    ========================================= */

    function drawTargets() {
        for (const target of targets) {
            if (target.rescued) continue;

            ctx.save();

            ctx.fillStyle = "rgba(103,232,249,0.15)";
            ctx.strokeStyle = COLORS.cyan;
            ctx.lineWidth = 2;

            ctx.beginPath();
            ctx.arc(
                target.x,
                target.y,
                30,
                0,
                Math.PI * 2
            );
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = "#f7fbff";

            ctx.beginPath();
            ctx.arc(
                target.x,
                target.y - 8,
                8,
                0,
                Math.PI * 2
            );
            ctx.fill();

            ctx.fillStyle = "#67e8f9";

            ctx.beginPath();
            ctx.roundRect(
                target.x - 12,
                target.y + 2,
                24,
                18,
                6
            );
            ctx.fill();

            ctx.restore();
        }
    }

    /* =========================================
       DIAMOND DRAWING
    ========================================= */

    function drawDiamonds(time) {
        for (const diamond of diamonds) {
            if (diamond.collected) continue;

            const bob = Math.sin(time * 0.003 + diamond.x) * 5;

            ctx.save();

            ctx.translate(diamond.x, diamond.y + bob);
            ctx.rotate(Math.PI / 4);

            ctx.shadowBlur = 15;
            ctx.shadowColor = COLORS.cyan;

            ctx.fillStyle = "#67e8f9";

            ctx.fillRect(-9, -9, 18, 18);

            ctx.fillStyle = "#e8fdff";
            ctx.fillRect(-4, -4, 7, 7);

            ctx.restore();
        }
    }

    /* =========================================
       HAZARDS
    ========================================= */

    function updateHazards(time) {
        for (const hazard of hazards) {
            hazard.x =
                500 +
                Math.sin(time * hazard.speed + hazard.phase) *
                hazard.range;
        }
    }

    function drawHazards() {
        for (const hazard of hazards) {
            ctx.save();

            ctx.shadowBlur = 18;
            ctx.shadowColor = COLORS.red;

            ctx.fillStyle = "#ff626f";

            ctx.beginPath();
            ctx.arc(
                hazard.x,
                hazard.y,
                hazard.radius,
                0,
                Math.PI * 2
            );
            ctx.fill();

            ctx.strokeStyle = "#ffc1c1";
            ctx.lineWidth = 3;
            ctx.stroke();

            ctx.restore();
        }
    }

    /* =========================================
       LEVEL INITIALIZATION
    ========================================= */

    function loadLevel(levelNumber) {
        if (!LEVELS[levelNumber]) return;

        currentLevel = levelNumber;
        levelData = LEVELS[levelNumber];

        targets = levelData.targets.map((target) => ({
            ...target,
            rescued: false
        }));

        diamonds = levelData.diamonds.map((diamond) => ({
            ...diamond,
            collected: false
        }));

        hazards = levelData.hazards.map((hazard) => ({
            ...hazard
        }));

        pendulum.angle = -0.25;
        pendulum.velocity = 0;

        updatePendulumPosition();

        score = 0;
        rescues = 0;
        diamondsCollected = 0;

        elapsedTime = 0;
        levelStartTime = performance.now();

        rescueCooldown = 0;
        collisionFlash = 0;
        celebrationTimer = 0;

        particles.length = 0;
        floatingTexts.length = 0;

        updateHUD();

        if (UI.hudLevel) {
            UI.hudLevel.textContent =
                "LEVEL " + currentLevel;
        }

        if (UI.hintText) {
            UI.hintText.textContent =
                currentLevel === 1
                    ? "Swing the platform and align it with a rescue target. Press SPACE to rescue."
                    : "Watch the moving hazards. Avoid collisions and complete all rescues.";
        }
    }

    /* =========================================
       START GAME
    ========================================= */

    function startGame(levelNumber) {
        if (levelNumber === 2 && !unlockedLevel2) {
            return;
        }

        initializeAudio();

        loadLevel(levelNumber);

        state = "playing";

        showOnly(UI.gameHud);

        previousTime = performance.now();
        accumulator = 0;

        if (UI.gameHud) {
            UI.gameHud.classList.remove("hidden");
        }

        playSound("button");
    }

    /* =========================================
       RESCUE SYSTEM
    ========================================= */

    function attemptRescue() {
        if (state !== "playing") return;
        if (rescueCooldown > 0) return;

        rescueCooldown = 0.45;

        let nearest = null;
        let nearestDistance = Infinity;

        for (const target of targets) {
            if (target.rescued) continue;

            const dx = pendulum.x - target.x;
            const dy = pendulum.y - target.y;

            const distance = Math.hypot(dx, dy);

            if (distance < nearestDistance) {
                nearestDistance = distance;
                nearest = target;
            }
        }

        // A rescue is only successful when the swinging
        // platform is accurately positioned near the target.
        if (nearest && nearestDistance < 75) {
            nearest.rescued = true;

            rescues++;

            score += Math.max(
                100,
                Math.round(300 - nearestDistance)
            );

            createParticles(
                nearest.x,
                nearest.y,
                35,
                COLORS.green,
                220
            );

            addFloatingText(
                nearest.x,
                nearest.y - 40,
                "RESCUED!",
                COLORS.green
            );

            playSound("rescue");

            if (rescues === targets.length) {
                completeLevel();
            }
        } else {
            addFloatingText(
                pendulum.x,
                pendulum.y - 40,
                "ALIGN PLATFORM!",
                COLORS.gold
            );

            playSound("button");
        }

        updateHUD();
    }

    /* =========================================
       DIAMOND COLLECTION
    ========================================= */

    function checkDiamondCollection() {
        for (const diamond of diamonds) {
            if (diamond.collected) continue;

            const distance = Math.hypot(
                pendulum.x - diamond.x,
                pendulum.y - diamond.y
            );

            if (distance < 35) {
                diamond.collected = true;

                diamondsCollected++;
                score += 100;

                createParticles(
                    diamond.x,
                    diamond.y,
                    25,
                    COLORS.cyan,
                    180
                );

                addFloatingText(
                    diamond.x,
                    diamond.y - 25,
                    "+100",
                    COLORS.cyan
                );

                playSound("diamond");

                updateHUD();
            }
        }
    }

    /* =========================================
       HAZARD COLLISIONS
    ========================================= */

    function checkHazardCollisions() {
        if (currentLevel !== 2) return;

        for (const hazard of hazards) {
            const distance = Math.hypot(
                pendulum.x - hazard.x,
                pendulum.y - hazard.y
            );

            if (distance < hazard.radius + 24) {
                // Collision feedback without teleporting
                // or independently moving the platform.
                pendulum.velocity *= -0.65;

                pendulum.velocity +=
                    pendulum.angle >= 0 ? -0.15 : 0.15;

                collisionFlash = 0.3;

                createParticles(
                    pendulum.x,
                    pendulum.y,
                    14,
                    COLORS.red,
                    120
                );

                playSound("collision");

                hazard.phase += 0.7;

                break;
            }
        }
    }

    /* =========================================
       LEVEL COMPLETION
    ========================================= */

    function calculateStars() {
        const time = elapsedTime;

        if (rescues < targets.length) return 0;

        if (time < 55 && diamondsCollected >= 2) return 3;
        if (time < 90 || diamondsCollected >= 2) return 2;

        return 1;
    }

    function completeLevel() {
        if (state !== "playing") return;

        state = "result";

        const starsEarned = calculateStars();

        const completionBonus = starsEarned * 150;

        score += completionBonus;

        totalCampaignScore += score;

        createParticles(
            500,
            300,
            100,
            COLORS.gold,
            260
        );

        celebrationTimer = 2;

        playSound("victory");

        if (currentLevel === 1) {
            unlockedLevel2 = true;
            updateLevelUnlock();
        }

        showResult(true, starsEarned);
    }

    /* =========================================
       FAILURE SYSTEM
    ========================================= */

    function failLevel(message = "Keep practicing. You can try again!") {
        if (state !== "playing") return;

        state = "result";

        playSound("collision");

        showResult(false, 0, message);
    }

    /* =========================================
       RESULT SCREEN
    ========================================= */

    function showResult(victory, starsEarned, message = "") {
        if (!UI.resultPanel) return;

        showOnly(UI.resultPanel);

        if (UI.resultEyebrow) {
            UI.resultEyebrow.textContent =
                victory ? "MISSION COMPLETED" : "MISSION FAILED";
        }

        if (UI.resultTitle) {
            UI.resultTitle.textContent =
                victory ? "RESCUE SUCCESS!" : "TRY AGAIN!";
        }

        if (UI.resultMessage) {
            UI.resultMessage.textContent =
                message ||
                (victory
                    ? currentLevel === 1
                        ? "Excellent work! The first rescue is complete. The Hazard Rescue is now unlocked."
                        : "Amazing work! You have completed both rescue missions."
                    : "Your rescue mission isn't complete yet. Adjust your swing and try again.");
        }

        if (UI.resultScore) {
            UI.resultScore.textContent = score;
        }

        if (UI.resultTime) {
            UI.resultTime.textContent =
                formatTime(elapsedTime);
        }

        if (UI.resultStars) {
            UI.resultStars.textContent =
                "★".repeat(starsEarned) +
                "☆".repeat(3 - starsEarned);
        }

        if (UI.resultDiamonds) {
            UI.resultDiamonds.textContent =
                diamondsCollected;
        }

        if (UI.resultActions) {
            UI.resultActions.innerHTML = "";

            if (victory && currentLevel === 1) {
                createActionButton(
                    "CONTINUE TO LEVEL 2",
                    () => startGame(2),
                    true
                );
            } else {
                createActionButton(
                    victory ? "PLAY AGAIN" : "RESTART",
                    () => startGame(currentLevel),
                    true
                );
            }

            if (victory && currentLevel === 2) {
                createActionButton(
                    "REPLAY LEVEL 1",
                    () => startGame(1)
                );
            }

            createActionButton(
                "MAIN MENU",
                returnToMenu
            );
        }
    }

    function createActionButton(label, callback, primary = false) {
        const button = document.createElement("button");

        button.type = "button";
        button.textContent = label;

        if (primary) {
            button.style.background = "linear-gradient(100deg,#ffd166,#ffad5c)";
            button.style.color = "#18213a";
        }

        button.addEventListener("click", () => {
            initializeAudio();
            playSound("button");
            callback();
        });

        UI.resultActions.appendChild(button);
    }

    /* =========================================
       PAUSE AND RESUME
    ========================================= */

    function pauseGame() {
        if (state !== "playing") return;

        state = "paused";

        showOnly(UI.pausePanel);
    }

    function resumeGame() {
        if (state !== "paused") return;

        initializeAudio();

        state = "playing";

        previousTime = performance.now();
        accumulator = 0;

        showOnly(UI.gameHud);
    }

    /* =========================================
       RESTART
    ========================================= */

    function restartGame() {
        startGame(currentLevel);
    }

    /* =========================================
       MAIN MENU
    ========================================= */

    function returnToMenu() {
        state = "menu";

        input.left = false;
        input.right = false;

        showOnly(UI.mainMenu);

        if (UI.gameHud) {
            UI.gameHud.classList.add("hidden");
        }

        updateLevelUnlock();
    }

    /* =========================================
       SCREEN MANAGEMENT
    ========================================= */

    const screens = [
        UI.mainMenu,
        UI.levelMenu,
        UI.howPanel,
        UI.settingsPanel,
        UI.creditsPanel,
        UI.gameHud,
        UI.pausePanel,
        UI.resultPanel
    ];

    function showOnly(element) {
        for (const screen of screens) {
            if (!screen) continue;

            if (screen === element) {
                screen.classList.add("active");
            } else {
                screen.classList.remove("active");
            }
        }
    }

    /* =========================================
       LEVEL UNLOCK
    ========================================= */

    function updateLevelUnlock() {
        if (!UI.level2Choice) return;

        UI.level2Choice.disabled = !unlockedLevel2;

        UI.level2Choice.classList.toggle(
            "locked",
            !unlockedLevel2
        );

        UI.level2Choice.setAttribute(
            "aria-disabled",
            String(!unlockedLevel2)
        );
    }

    /* =========================================
       HUD
    ========================================= */

    function updateHUD() {
        if (UI.hudScore) {
            UI.hudScore.textContent = score;
        }

        if (UI.hudRescues) {
            UI.hudRescues.textContent =
                rescues + "/" + targets.length;
        }

        if (UI.hudDiamonds) {
            UI.hudDiamonds.textContent =
                diamondsCollected;
        }

        if (UI.hudTime) {
            UI.hudTime.textContent =
                formatTime(elapsedTime);
        }
    }

    function formatTime(seconds) {
        const total = Math.floor(seconds);

        const minutes = Math.floor(total / 60);
        const remainingSeconds = total % 60;

        return (
            String(minutes).padStart(2, "0") +
            ":" +
            String(remainingSeconds).padStart(2, "0")
        );
    }

    /* =========================================
       KEYBOARD CONTROLS
    ========================================= */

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
            input.left = true;
        }

        if (key === "arrowright" || key === "d") {
            input.right = true;
        }

        if (key === " " && !event.repeat) {
            attemptRescue();
        }

        if (key === "p" && !event.repeat) {
            if (state === "playing") {
                pauseGame();
            } else if (state === "paused") {
                resumeGame();
            }
        }

        if (key === "r" && !event.repeat) {
            if (state === "playing" || state === "paused") {
                restartGame();
            }
        }

        if (key === "escape" && state === "paused") {
            resumeGame();
        }
    });

    window.addEventListener("keyup", (event) => {
        const key = event.key.toLowerCase();

        if (key === "arrowleft" || key === "a") {
            input.left = false;
        }

        if (key === "arrowright" || key === "d") {
            input.right = false;
        }
    });

    window.addEventListener("blur", () => {
        input.left = false;
        input.right = false;

        if (state === "playing") {
            pauseGame();
        }
    });

    /* =========================================
       MOBILE TOUCH CONTROLS
    ========================================= */

    function bindHoldButton(button, direction) {
        if (!button) return;

        button.addEventListener("pointerdown", (event) => {
            event.preventDefault();

            initializeAudio();

            input[direction] = true;

            try {
                button.setPointerCapture(event.pointerId);
            } catch (_) {}
        });

        const release = (event) => {
            if (event) event.preventDefault();

            input[direction] = false;
        };

        button.addEventListener("pointerup", release);
        button.addEventListener("pointercancel", release);
        button.addEventListener("lostpointercapture", release);
    }

    bindHoldButton(UI.touchLeft, "left");
    bindHoldButton(UI.touchRight, "right");

    if (UI.touchRescue) {
        UI.touchRescue.addEventListener("pointerdown", (event) => {
            event.preventDefault();

            initializeAudio();
            attemptRescue();
        });
    }

    /* =========================================
       BUTTON EVENT CONNECTIONS
    ========================================= */

    function bindButton(element, callback) {
        if (!element) return;

        element.addEventListener("click", () => {
            initializeAudio();
            playSound("button");

            callback();
        });
    }

    bindButton(UI.playBtn, () => startGame(1));

    bindButton(UI.levelsBtn, () => {
        showOnly(UI.levelMenu);
        updateLevelUnlock();
    });

    bindButton(UI.howBtn, () => showOnly(UI.howPanel));

    bindButton(UI.settingsBtn, () => showOnly(UI.settingsPanel));

    bindButton(UI.creditsBtn, () => showOnly(UI.creditsPanel));

    bindButton(UI.resumeBtn, resumeGame);

    bindButton(UI.pauseBtn, pauseGame);

    bindButton(UI.restartBtn, restartGame);

    bindButton(UI.pauseRestartBtn, restartGame);

    bindButton(UI.menuBtn, returnToMenu);

    document.querySelectorAll("[data-level]").forEach((button) => {
        button.addEventListener("click", () => {
            const level = Number(button.dataset.level);

            if (level === 1 || (level === 2 && unlockedLevel2)) {
                initializeAudio();
                startGame(level);
            }
        });
    });

    document.querySelectorAll(".back-btn").forEach((button) => {
        button.addEventListener("click", () => {
            initializeAudio();
            playSound("button");
            showOnly(UI.mainMenu);
        });
    });

    /* =========================================
       SETTINGS EVENT CONNECTIONS
    ========================================= */

    if (UI.musicToggle) {
        UI.musicToggle.addEventListener(
            "change",
            updateAudioSettings
        );
    }

    if (UI.sfxToggle) {
        UI.sfxToggle.addEventListener(
            "change",
            updateAudioSettings
        );
    }

    if (UI.volumeSlider) {
        UI.volumeSlider.addEventListener(
            "input",
            updateAudioSettings
        );
    }

    updateAudioSettings();

    /* =========================================
       GAME UPDATE
    ========================================= */

    function updateGame(dt) {
        if (state !== "playing") return;

        elapsedTime += dt;

        rescueCooldown = Math.max(0, rescueCooldown - dt);

        collisionFlash = Math.max(
            0,
            collisionFlash - dt
        );

        updatePhysics(dt);

        updateHazards(elapsedTime);

        checkDiamondCollection();

        checkHazardCollisions();

        updateParticles(dt);

        if (celebrationTimer > 0) {
            celebrationTimer -= dt;
        }

        updateHUD();

        if (elapsedTime > 180) {
            failLevel("Time is up! Restart and complete your rescues.");
        }
    }

    /* =========================================
       MENU BACKGROUND ANIMATION
    ========================================= */

    function updateMenuPendulum(time) {
        if (state !== "menu") return;

        pendulum.angle =
            Math.sin(time * 0.0008) * 0.55;

        updatePendulumPosition();
    }

    /* =========================================
       DRAW GAME
    ========================================= */

    function drawGame(time) {
        beginWorldDrawing();

        drawBackground(time);

        if (state === "menu" || state === "paused" || state === "result") {
            drawPendulum();
        } else {
            drawTargets();
            drawDiamonds(time);
            drawHazards();
            drawPendulum();
        }

        drawParticles();

        if (collisionFlash > 0 && state === "playing") {
            ctx.fillStyle =
                `rgba(255,70,90,${collisionFlash * 0.16})`;

            ctx.fillRect(
                0,
                0,
                WORLD.width,
                WORLD.height
            );
        }

        if (state === "playing" && celebrationTimer > 0) {
            ctx.fillStyle =
                `rgba(255,209,102,${celebrationTimer * 0.06})`;

            ctx.fillRect(
                0,
                0,
                WORLD.width,
                WORLD.height
            );
        }
    }

    /* =========================================
       MAIN ANIMATION LOOP
    ========================================= */

    function gameLoop(timestamp) {
        if (!previousTime) {
            previousTime = timestamp;
        }

        let frameTime =
            (timestamp - previousTime) / 1000;

        previousTime = timestamp;

        frameTime = Math.min(frameTime, 0.05);

        if (state === "playing") {
            accumulator += frameTime;

            while (accumulator >= FIXED_STEP) {
                updateGame(FIXED_STEP);
                accumulator -= FIXED_STEP;
            }
        } else {
            updateMenuPendulum(timestamp);

            if (state === "result" || state === "menu") {
                updateParticles(frameTime);
            }
        }

        drawGame(timestamp);

        animationFrame = requestAnimationFrame(gameLoop);
    }

    /* =========================================
       INITIALIZATION
    ========================================= */

    function initializeGame() {
        resizeCanvas();

        updateLevelUnlock();

        updateAudioSettings();

        showOnly(UI.mainMenu);

        if (UI.gameHud) {
            UI.gameHud.classList.add("hidden");
        }

        if (UI.hudLevel) {
            UI.hudLevel.textContent = "LEVEL 1";
        }

        if (UI.hintText) {
            UI.hintText.textContent =
                "Welcome to Pendulum Rescue!";
        }

        previousTime = performance.now();

        if (animationFrame === null) {
            animationFrame = requestAnimationFrame(gameLoop);
        }

        console.log(
            "PENDULUM RESCUE initialized successfully."
        );

        console.log(
            "Available playable levels: 2"
        );
    }

    initializeGame();

})();
