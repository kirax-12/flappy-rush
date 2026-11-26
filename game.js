"use strict";
// Flappy Rush — a one-button arcade game.
// Everything on screen is drawn with Canvas 2D in this file: no image or audio assets.
const W = 880;
const H = 540;
const GROUND_H = 64;
const SKY_BOTTOM = H - GROUND_H;
const INK = "#1c1c1c";
const BIRD_X = 230;
const BIRD_R = 17;
const GRAVITY = 1900;
const FLAP_VY = -545;
const PIPE_W = 84;
const PIPE_SPACING = 305;
const BASE_SPEED = 195;
const MAX_SPEED = 330;
const SPEED_PER_POINT = 4.5;
const BASE_GAP = 198;
const MIN_GAP = 158;
const GAP_SHRINK_PER_POINT = 1.1;
const BEST_KEY = "flappyRushBest";
const MEDALS = [
    { min: 50, name: "Platinum", key: "Platinum" },
    { min: 35, name: "Gold", key: "Gold" },
    { min: 20, name: "Silver", key: "Silver" },
    { min: 10, name: "Bronze", key: "Bronze" },
];
function rand(min, max) {
    return min + Math.random() * (max - min);
}
function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
}
function medalFor(score) {
    for (const m of MEDALS) {
        if (score >= m.min)
            return { name: m.name, key: m.key };
    }
    return null;
}
// localStorage can throw (private mode, blocked cookies) — the game must run anyway.
function loadBest() {
    try {
        const raw = window.localStorage.getItem(BEST_KEY);
        const n = raw ? parseInt(raw, 10) : 0;
        return Number.isFinite(n) && n > 0 ? n : 0;
    }
    catch {
        return 0;
    }
}
function saveBest(n) {
    try {
        window.localStorage.setItem(BEST_KEY, String(n));
    }
    catch {
        // best score just won't persist
    }
}
function el(id) {
    const node = document.getElementById(id);
    if (!node)
        throw new Error(`Missing element #${id}`);
    return node;
}
class FlappyRush {
    constructor() {
        this.phase = "ready";
        this.birdY = H * 0.44;
        this.birdVY = 0;
        this.birdAngle = 0;
        this.wingTime = 0;
        this.pipes = [];
        this.clouds = [];
        this.feathers = [];
        this.floatTexts = [];
        this.score = 0;
        this.best = 0;
        this.speed = BASE_SPEED;
        this.gap = BASE_GAP;
        this.distSincePipe = 0;
        this.groundScroll = 0;
        this.hillScroll = 0;
        this.elapsed = 0;
        this.runCount = 0;
        this.lastTime = 0;
        this.frame = (t) => {
            const dt = this.lastTime === 0 ? 0 : Math.min((t - this.lastTime) / 1000, 0.033);
            this.lastTime = t;
            if (dt > 0)
                this.update(dt);
            this.draw();
            requestAnimationFrame(this.frame);
        };
        this.canvas = el("game");
        const ctx = this.canvas.getContext("2d");
        if (!ctx)
            throw new Error("Canvas 2D is not available");
        this.ctx = ctx;
        this.scoreEl = el("scoreVal");
        this.bestEl = el("bestVal");
        this.speedEl = el("speedVal");
        this.messageEl = el("message");
        this.overlayEl = el("overlay");
        this.overlayTitle = el("overlayTitle");
        this.overlayText = el("overlayText");
        this.overlayBtn = el("overlayBtn");
        this.flightLog = el("flightLog");
        this.best = loadBest();
        this.clouds = Array.from({ length: 6 }, (_, i) => ({
            x: (W / 6) * i + rand(0, 90),
            y: rand(36, 190),
            scale: rand(0.6, 1.25),
            speed: rand(0.08, 0.22),
        }));
        const stage = el("stage");
        stage.addEventListener("pointerdown", (e) => {
            e.preventDefault();
            this.press();
        });
        this.overlayEl.addEventListener("pointerdown", (e) => {
            e.preventDefault();
            this.press();
        });
        this.overlayBtn.addEventListener("click", () => {
            this.overlayBtn.blur();
            this.start();
        });
        const restartBtn = el("restartBtn");
        restartBtn.addEventListener("click", () => {
            restartBtn.blur();
            this.start();
        });
        window.addEventListener("keydown", (e) => {
            if (e.code !== "Space")
                return;
            e.preventDefault(); // keep the page (and a focused button) from eating the flap
            if (!e.repeat)
                this.press();
        });
        this.syncHud();
        this.showOverlay("FLAPPY RUSH", "One button is all you get. Flap through the bamboo gaps — every post you clear is +1, and the world only gets faster.", "Start flying");
        this.messageEl.textContent = "Tap, click or press Space to flap.";
        requestAnimationFrame(this.frame);
    }
    press() {
        if (this.phase === "playing")
            this.flap();
        else if (this.phase === "ready" || this.phase === "over")
            this.start();
    }
    start() {
        this.phase = "playing";
        this.score = 0;
        this.speed = BASE_SPEED;
        this.gap = BASE_GAP;
        this.pipes = [];
        this.feathers = [];
        this.floatTexts = [];
        this.distSincePipe = PIPE_SPACING * 0.55; // first post arrives a little sooner
        this.birdY = H * 0.44;
        this.birdVY = 0;
        this.birdAngle = 0;
        this.overlayEl.classList.add("hidden");
        this.messageEl.textContent = "";
        this.syncHud();
        this.flap();
    }
    flap() {
        this.birdVY = FLAP_VY;
        this.wingTime = 0;
    }
    update(dt) {
        this.elapsed += dt;
        this.wingTime += dt;
        // Clouds drift in every phase; the world only scrolls once you fly.
        const worldSpeed = this.phase === "playing" ? this.speed : this.phase === "ready" ? 24 : 0;
        for (const c of this.clouds) {
            c.x -= (12 + worldSpeed * c.speed) * dt;
            if (c.x < -130 * c.scale) {
                c.x = W + rand(10, 120);
                c.y = rand(36, 190);
            }
        }
        if (this.phase === "ready") {
            this.birdY = H * 0.44 + Math.sin(this.elapsed * 2.6) * 10;
            this.birdAngle = Math.sin(this.elapsed * 2.6 + 0.6) * 0.08;
            this.groundScroll += worldSpeed * dt;
            return;
        }
        if (this.phase === "over") {
            this.updateFx(dt);
            return;
        }
        // playing or falling: gravity always wins eventually
        this.birdVY += GRAVITY * dt;
        this.birdY += this.birdVY * dt;
        if (this.phase === "playing") {
            this.birdAngle = clamp(this.birdVY / 950, -0.42, 1.25);
            this.groundScroll += this.speed * dt;
            this.hillScroll += this.speed * 0.35 * dt;
            this.updatePipes(dt);
            this.checkCollisions();
        }
        else {
            // falling after a pipe hit: tumble nose-down to the ground
            this.birdAngle = Math.min(this.birdAngle + dt * 7, Math.PI / 2);
            if (this.birdY >= SKY_BOTTOM - BIRD_R) {
                this.birdY = SKY_BOTTOM - BIRD_R;
                this.gameOver();
            }
        }
        if (this.birdY < BIRD_R) {
            this.birdY = BIRD_R;
            this.birdVY = Math.max(this.birdVY, 0);
        }
        this.updateFx(dt);
    }
    updatePipes(dt) {
        this.distSincePipe += this.speed * dt;
        if (this.distSincePipe >= PIPE_SPACING) {
            this.distSincePipe -= PIPE_SPACING;
            const margin = 78;
            const gapY = rand(margin, SKY_BOTTOM - margin - this.gap);
            this.pipes.push({ x: W + 24, gapY, passed: false });
        }
        for (const p of this.pipes) {
            p.x -= this.speed * dt;
            if (!p.passed && p.x + PIPE_W < BIRD_X - BIRD_R) {
                p.passed = true;
                this.score += 1;
                this.speed = Math.min(MAX_SPEED, BASE_SPEED + this.score * SPEED_PER_POINT);
                this.gap = Math.max(MIN_GAP, BASE_GAP - this.score * GAP_SHRINK_PER_POINT);
                this.floatTexts.push({ x: BIRD_X + 34, y: this.birdY - 26, text: "+1", life: 0.8 });
                this.syncHud();
            }
        }
        this.pipes = this.pipes.filter((p) => p.x + PIPE_W > -12);
    }
    checkCollisions() {
        if (this.birdY + BIRD_R >= SKY_BOTTOM) {
            this.birdY = SKY_BOTTOM - BIRD_R;
            this.die(false);
            return;
        }
        for (const p of this.pipes) {
            if (BIRD_X + BIRD_R < p.x || BIRD_X - BIRD_R > p.x + PIPE_W)
                continue;
            const inGap = this.birdY - BIRD_R > p.gapY && this.birdY + BIRD_R < p.gapY + this.gap;
            if (!inGap) {
                this.die(true);
                return;
            }
        }
    }
    die(hitPipe) {
        // burst of feathers where it went wrong
        for (let i = 0; i < 12; i++) {
            this.feathers.push({
                x: BIRD_X + rand(-10, 10),
                y: this.birdY + rand(-10, 10),
                vx: rand(-130, 130),
                vy: rand(-190, 30),
                life: rand(0.5, 1.0),
                maxLife: 1,
                size: rand(3, 6.5),
                color: i % 3 === 0 ? "#ffffff" : "#ffd23f",
                spin: rand(0, Math.PI * 2),
            });
        }
        if (hitPipe) {
            this.phase = "falling";
            this.birdVY = Math.min(this.birdVY, -240); // knocked upward, then gravity takes over
        }
        else {
            this.gameOver();
        }
    }
    gameOver() {
        this.phase = "over";
        this.runCount += 1;
        const isRecord = this.score > this.best;
        if (isRecord) {
            this.best = this.score;
            saveBest(this.best);
        }
        this.syncHud();
        this.logRun();
        const medal = medalFor(this.score);
        let text = `You scored ${this.score}. Best: ${this.best}.`;
        if (isRecord && this.score > 0)
            text += " New record!";
        if (medal)
            text += ` ${medal.name} medal flight.`;
        else if (this.score > 0)
            text += ` Reach 10 for a Bronze medal.`;
        this.showOverlay("GAME OVER", text, "Fly again");
        this.messageEl.textContent = "Tap, click or press Space for an instant rematch.";
    }
    logRun() {
        const empty = this.flightLog.querySelector(".empty");
        if (empty)
            empty.remove();
        const medal = medalFor(this.score);
        const li = document.createElement("li");
        li.textContent = `Flight #${this.runCount} — ${this.score} pts${medal ? ` · ${medal.name}` : ""}`;
        if (medal)
            li.dataset.medal = medal.key;
        this.flightLog.prepend(li);
        while (this.flightLog.children.length > 6) {
            const last = this.flightLog.lastElementChild;
            if (last)
                last.remove();
        }
    }
    updateFx(dt) {
        for (const f of this.feathers) {
            f.life -= dt;
            f.vy += 620 * dt;
            f.x += f.vx * dt;
            f.y += f.vy * dt;
            f.spin += dt * 9;
        }
        this.feathers = this.feathers.filter((f) => f.life > 0);
        for (const t of this.floatTexts) {
            t.life -= dt;
            t.y -= 44 * dt;
        }
        this.floatTexts = this.floatTexts.filter((t) => t.life > 0);
    }
    syncHud() {
        this.scoreEl.textContent = String(this.score);
        this.bestEl.textContent = String(this.best);
        this.speedEl.textContent = `${Math.round(this.speed)}`;
    }
    showOverlay(title, text, btn) {
        this.overlayTitle.textContent = title;
        this.overlayText.textContent = text;
        this.overlayBtn.textContent = btn;
        this.overlayEl.classList.remove("hidden");
    }
    // ---------- drawing ----------
    draw() {
        const c = this.ctx;
        this.drawSky(c);
        this.drawPipes(c);
        this.drawGround(c);
        this.drawBird(c);
        this.drawFx(c);
        if (this.phase === "playing" || this.phase === "falling")
            this.drawScore(c);
    }
    drawSky(c) {
        const grad = c.createLinearGradient(0, 0, 0, SKY_BOTTOM);
        grad.addColorStop(0, "#8fd4ff");
        grad.addColorStop(1, "#d8f3ff");
        c.fillStyle = grad;
        c.fillRect(0, 0, W, SKY_BOTTOM);
        // distant hills, slow parallax
        c.fillStyle = "#b9e7a8";
        const off = -(this.hillScroll % 440);
        c.beginPath();
        for (let x = off - 440; x < W + 440; x += 440) {
            c.moveTo(x, SKY_BOTTOM);
            c.quadraticCurveTo(x + 110, SKY_BOTTOM - 120, x + 220, SKY_BOTTOM);
            c.quadraticCurveTo(x + 330, SKY_BOTTOM - 70, x + 440, SKY_BOTTOM);
        }
        c.fill();
        for (const cl of this.clouds) {
            c.save();
            c.translate(cl.x, cl.y);
            c.scale(cl.scale, cl.scale);
            c.fillStyle = "rgba(255,255,255,0.92)";
            c.beginPath();
            c.arc(0, 0, 24, 0, Math.PI * 2);
            c.arc(26, -8, 30, 0, Math.PI * 2);
            c.arc(56, 0, 22, 0, Math.PI * 2);
            c.arc(28, 8, 26, 0, Math.PI * 2);
            c.fill();
            c.restore();
        }
    }
    drawPipes(c) {
        for (const p of this.pipes) {
            this.drawBamboo(c, p.x, 0, p.gapY, true);
            this.drawBamboo(c, p.x, p.gapY + this.gap, SKY_BOTTOM - (p.gapY + this.gap), false);
        }
    }
    // A bamboo post: green stalk with darker node rings and a rim where it meets the gap.
    drawBamboo(c, x, y, h, isTop) {
        if (h <= 0)
            return;
        c.fillStyle = "#4ade80";
        c.fillRect(x, y, PIPE_W, h);
        c.fillStyle = "rgba(255,255,255,0.28)";
        c.fillRect(x + 10, y, 13, h);
        c.fillStyle = "rgba(28,28,28,0.16)";
        for (let ny = y + 26; ny < y + h - 6; ny += 46) {
            c.fillRect(x, ny, PIPE_W, 6);
        }
        c.strokeStyle = INK;
        c.lineWidth = 3;
        c.strokeRect(x, y - 4, PIPE_W, h + 8); // bleed past the sky edges so no seam shows
        const rimY = isTop ? y + h - 26 : y;
        c.fillStyle = "#2f9e5f";
        c.fillRect(x - 5, rimY, PIPE_W + 10, 26);
        c.strokeStyle = INK;
        c.lineWidth = 3;
        c.strokeRect(x - 5, rimY, PIPE_W + 10, 26);
        c.fillStyle = "rgba(255,255,255,0.25)";
        c.fillRect(x + 6, rimY + 4, 12, 18);
    }
    drawGround(c) {
        c.fillStyle = "#e3b264";
        c.fillRect(0, SKY_BOTTOM, W, GROUND_H);
        // scrolling dashes sell the forward motion
        c.fillStyle = "rgba(28,28,28,0.20)";
        const off = -(this.groundScroll % 56);
        for (let x = off; x < W; x += 56) {
            c.fillRect(x, SKY_BOTTOM + 34, 26, 6);
            c.fillRect(x + 22, SKY_BOTTOM + 50, 18, 5);
        }
        c.fillStyle = "#4ade80";
        c.fillRect(0, SKY_BOTTOM, W, 14);
        c.fillStyle = INK;
        c.fillRect(0, SKY_BOTTOM + 14, W, 3);
    }
    drawBird(c) {
        c.save();
        c.translate(BIRD_X, this.birdY);
        c.rotate(this.birdAngle);
        // tail feathers
        c.fillStyle = "#ff90e8";
        c.strokeStyle = INK;
        c.lineWidth = 2.5;
        c.beginPath();
        c.moveTo(-16, 0);
        c.lineTo(-30, -7);
        c.lineTo(-28, 5);
        c.lineTo(-30, 12);
        c.closePath();
        c.fill();
        c.stroke();
        // body
        c.fillStyle = "#ffd23f";
        c.beginPath();
        c.ellipse(0, 0, 23, 17.5, 0, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = INK;
        c.lineWidth = 3;
        c.stroke();
        // belly
        c.fillStyle = "#fff3c4";
        c.beginPath();
        c.ellipse(4, 7, 12, 8, 0, 0, Math.PI * 2);
        c.fill();
        // wing — flaps fast right after a press, then settles into a glide sweep
        const flapBoost = Math.max(0, 1 - this.wingTime * 5);
        const wingAngle = Math.sin(this.elapsed * (14 + flapBoost * 26)) * (0.55 + flapBoost * 0.5) - 0.15;
        c.save();
        c.translate(-5, 1);
        c.rotate(wingAngle);
        c.fillStyle = "#ff90e8";
        c.beginPath();
        c.ellipse(-6, 0, 13, 8.5, -0.5, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = INK;
        c.lineWidth = 2.5;
        c.stroke();
        c.restore();
        // crest
        c.strokeStyle = INK;
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(-3, -15);
        c.quadraticCurveTo(-5, -24, -12, -25);
        c.moveTo(3, -16);
        c.quadraticCurveTo(4, -25, -2, -28);
        c.stroke();
        // eye
        c.fillStyle = "#ffffff";
        c.beginPath();
        c.arc(10, -6, 6.5, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = INK;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = INK;
        c.beginPath();
        c.arc(12, -6, 3, 0, Math.PI * 2);
        c.fill();
        // beak
        c.fillStyle = "#ff8c42";
        c.strokeStyle = INK;
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(19, -4);
        c.lineTo(31, 0);
        c.lineTo(19, 4);
        c.closePath();
        c.fill();
        c.stroke();
        c.restore();
    }
    drawScore(c) {
        c.font = "700 54px 'Space Grotesk', sans-serif";
        c.textAlign = "center";
        c.lineWidth = 7;
        c.strokeStyle = INK;
        const label = String(this.score);
        c.strokeText(label, W / 2, 76);
        c.fillStyle = "#ffffff";
        c.fillText(label, W / 2, 76);
    }
    drawFx(c) {
        for (const f of this.feathers) {
            c.save();
            c.translate(f.x, f.y);
            c.rotate(f.spin);
            c.globalAlpha = Math.max(0, f.life / f.maxLife);
            c.fillStyle = f.color;
            c.beginPath();
            c.ellipse(0, 0, f.size, f.size * 0.55, 0, 0, Math.PI * 2);
            c.fill();
            c.restore();
        }
        c.globalAlpha = 1;
        c.font = "700 26px 'Space Grotesk', sans-serif";
        c.textAlign = "center";
        for (const t of this.floatTexts) {
            c.globalAlpha = Math.min(1, t.life / 0.4);
            c.lineWidth = 5;
            c.strokeStyle = INK;
            c.strokeText(t.text, t.x, t.y);
            c.fillStyle = "#4ade80";
            c.fillText(t.text, t.x, t.y);
        }
        c.globalAlpha = 1;
    }
}
new FlappyRush();
