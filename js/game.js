// Quantum Switch - Main game loop, rendering, physics, and input
(() => {
  const CFG = window.QuantumConfig;
  const Audio = window.QuantumAudio;

  // DOM elements
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const scoreEl = document.getElementById("scoreValue");
  const bestEl = document.getElementById("bestValue");
  const comboEl = document.getElementById("comboValue");
  const phaseBadge = document.getElementById("phaseBadge");
  const muteBtn = document.getElementById("muteBtn");

  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlayTitle");
  const overlaySubtitle = document.getElementById("overlaySubtitle");
  const finalStats = document.getElementById("finalStats");
  const finalScoreEl = document.getElementById("finalScore");
  const finalBestEl = document.getElementById("finalBest");
  const finalGatesEl = document.getElementById("finalGates");
  const startBtn = document.getElementById("startBtn");

  // Viewport dimensions in CSS pixels
  let width = 0;
  let height = 0;
  let railYs = [0, 0];

  // Game state
  const state = {
    mode: "menu", // "menu" | "playing" | "gameover"
    score: 0,
    best: loadBestScore(),
    gatesPassed: 0,
    combo: 1,
    speed: CFG.WORLD.baseSpeed,
    spawnTimer: 1.0,
    gridOffset: 0,
    shakeTime: 0,
    shakeMag: 0,
    time: 0,
    lastFrame: 0,
    player: {
      x: 0,
      y: 0,
      rail: 0, // 0 = top, 1 = bottom
      phase: 0, // 0 = |0> cyan, 1 = |1> magenta
      pulse: 0,
      trail: [],
    },
    gates: [],
    orbs: [],
    particles: [],
  };

  bestEl.textContent = state.best;

  function loadBestScore() {
    try {
      const saved = parseInt(localStorage.getItem(CFG.STORAGE_KEY), 10);
      return Number.isFinite(saved) && saved > 0 ? saved : 0;
    } catch {
      return 0;
    }
  }

  function saveBestScore(value) {
    try {
      localStorage.setItem(CFG.STORAGE_KEY, String(value));
    } catch {
      // Ignore storage errors (e.g., private browsing)
    }
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const railGap = Math.max(96, Math.min(180, height * 0.24));
    const centerY = height * 0.52;
    railYs = [centerY - railGap / 2, centerY + railGap / 2];

    state.player.x = Math.max(84, width * CFG.PLAYER.xRatio);
    if (state.mode === "menu") {
      state.player.y = railYs[state.player.rail];
    } else {
      state.player.y = Math.min(Math.max(state.player.y, railYs[0] - 40), railYs[1] + 40);
    }
  }

  function resetGame() {
    state.mode = "playing";
    state.score = 0;
    state.gatesPassed = 0;
    state.combo = 1;
    state.speed = CFG.WORLD.baseSpeed;
    state.spawnTimer = 0.85;
    state.shakeTime = 0;
    state.shakeMag = 0;
    state.gates = [];
    state.orbs = [];
    state.particles = [];

    state.player.rail = 0;
    state.player.y = railYs[0];
    state.player.phase = 0;
    state.player.pulse = 1;
    state.player.trail = [];

    updateHUD();
    overlay.classList.remove("visible");
  }

  function updateHUD() {
    scoreEl.textContent = state.score;
    bestEl.textContent = state.best;
    comboEl.textContent = `×${state.combo}`;
    phaseBadge.textContent = state.player.phase === 0 ? "|0⟩" : "|1⟩";
    phaseBadge.classList.toggle("phase-0", state.player.phase === 0);
    phaseBadge.classList.toggle("phase-1", state.player.phase === 1);
  }

  function switchPhase() {
    if (state.mode !== "playing") return;
    state.player.phase = state.player.phase === 0 ? 1 : 0;
    state.player.pulse = 1;
    Audio.playSwitch(state.player.phase);
    spawnBurst(
      state.player.x,
      state.player.y,
      state.player.phase === 0 ? CFG.COLORS.phase0 : CFG.COLORS.phase1,
      10,
      140
    );
    updateHUD();
  }

  function shiftRail(targetRail) {
    if (state.mode !== "playing") return;
    if (state.player.rail !== targetRail) {
      state.player.rail = targetRail;
      spawnBurst(
        state.player.x,
        state.player.y,
        state.player.phase === 0 ? CFG.COLORS.phase0 : CFG.COLORS.phase1,
        5,
        80
      );
    }
  }

  function spawnGate() {
    const phase = Math.random() < 0.5 ? 0 : 1;
    const x = width + 60;
    state.gates.push({
      x,
      phase,
      passed: false,
      flash: 0,
    });

    // Optional bonus orb on one of the rails between gates
    if (Math.random() < CFG.WORLD.orbChance) {
      const orbRail = Math.random() < 0.5 ? 0 : 1;
      state.orbs.push({
        x: x + Math.max(120, state.speed * 0.38),
        rail: orbRail,
        collected: false,
        bob: Math.random() * Math.PI * 2,
      });
    }
  }

  function spawnBurst(x, y, color, count, maxSpeed) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = maxSpeed * (0.35 + Math.random() * 0.65);
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        life: 1,
        decay: 1.8 + Math.random() * 1.4,
        size: 2.5 + Math.random() * 3.5,
        color,
      });
    }
  }

  function triggerGameOver() {
    state.mode = "gameover";
    state.shakeTime = 0.28;
    state.shakeMag = 10;
    Audio.playCrash();

    const color = state.player.phase === 0 ? CFG.COLORS.phase0 : CFG.COLORS.phase1;
    spawnBurst(state.player.x, state.player.y, color, 28, 300);

    if (state.score > state.best) {
      state.best = state.score;
      saveBestScore(state.best);
    }
    updateHUD();

    overlayTitle.innerHTML = `<span class="c1">DECOHERENCE</span>`;
    overlaySubtitle.textContent = "Opposite quantum phase collided with the gate.";
    finalScoreEl.textContent = state.score;
    finalBestEl.textContent = state.best;
    finalGatesEl.textContent = state.gatesPassed;
    finalStats.classList.remove("hidden");
    startBtn.textContent = "RETRY";
    overlay.classList.add("visible");
  }

  function update(dt) {
    state.time += dt;

    // Smooth camera shake decay
    if (state.shakeTime > 0) {
      state.shakeTime = Math.max(0, state.shakeTime - dt);
    }

    // Smooth rail interpolation
    const targetY = railYs[state.player.rail];
    state.player.y += (targetY - state.player.y) * Math.min(1, CFG.PLAYER.railLerpSpeed * dt);
    state.player.pulse = Math.max(0, state.player.pulse - dt * 3.6);

    // Update particles even on game over
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.life -= p.decay * dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    // Background drift
    const bgSpeed = state.mode === "playing" ? state.speed : 90;
    state.gridOffset = (state.gridOffset + bgSpeed * dt) % 64;

    if (state.mode !== "playing") {
      // Gentle idle hover in menu
      if (state.mode === "menu") {
        state.player.y = railYs[0] + Math.sin(state.time * 2.2) * 8;
      }
      return;
    }

    // Accelerate gradually
    state.speed = Math.min(CFG.WORLD.maxSpeed, state.speed + CFG.WORLD.speedAccel * dt);

    // Player trail
    state.player.trail.push({ x: state.player.x, y: state.player.y, phase: state.player.phase });
    if (state.player.trail.length > CFG.PLAYER.trailLength) {
      state.player.trail.shift();
    }

    // Spawn gates
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnGate();
      const speedFactor = (state.speed - CFG.WORLD.baseSpeed) / (CFG.WORLD.maxSpeed - CFG.WORLD.baseSpeed);
      const baseInterval =
        CFG.WORLD.maxSpawnInterval - speedFactor * (CFG.WORLD.maxSpawnInterval - CFG.WORLD.minSpawnInterval);
      state.spawnTimer = baseInterval * (0.85 + Math.random() * 0.3);
    }

    // Update gates & collisions
    const px = state.player.x;
    const pr = CFG.PLAYER.radius;
    const halfGate = CFG.WORLD.gateWidth / 2;

    for (let i = state.gates.length - 1; i >= 0; i--) {
      const g = state.gates[i];
      g.x -= state.speed * dt;
      g.flash = Math.max(0, g.flash - dt * 4);

      if (!g.passed && g.x - halfGate <= px + pr && g.x + halfGate >= px - pr) {
        if (g.phase === state.player.phase) {
          g.passed = true;
          g.flash = 1;
          state.gatesPassed += 1;
          state.combo = Math.min(
            CFG.POINTS.maxCombo,
            1 + Math.floor(state.gatesPassed / CFG.POINTS.comboStep)
          );
          state.score += CFG.POINTS.gateBase * state.combo;
          if (state.score > state.best) {
            state.best = state.score;
          }
          Audio.playGatePass(state.combo);
          spawnBurst(
            px,
            state.player.y,
            g.phase === 0 ? CFG.COLORS.phase0 : CFG.COLORS.phase1,
            8,
            170
          );
          updateHUD();
        } else {
          triggerGameOver();
          return;
        }
      }

      if (g.x < -80) {
        state.gates.splice(i, 1);
      }
    }

    // Update orbs
    for (let i = state.orbs.length - 1; i >= 0; i--) {
      const o = state.orbs[i];
      o.x -= state.speed * dt;
      o.bob += dt * 4.5;

      const oy = railYs[o.rail] + Math.sin(o.bob) * 5;
      const dx = px - o.x;
      const dy = state.player.y - oy;
      const dist = Math.hypot(dx, dy);

      if (!o.collected && dist < pr + CFG.WORLD.orbRadius + 4) {
        o.collected = true;
        state.score += CFG.POINTS.orbBonus * state.combo;
        if (state.score > state.best) {
          state.best = state.score;
        }
        Audio.playOrb();
        spawnBurst(o.x, oy, CFG.COLORS.orb, 12, 180);
        updateHUD();
        state.orbs.splice(i, 1);
        continue;
      }

      if (o.x < -40) {
        state.orbs.splice(i, 1);
      }
    }
  }

  function render() {
    ctx.save();

    // Camera shake
    if (state.shakeTime > 0) {
      const dx = (Math.random() - 0.5) * state.shakeMag * 2;
      const dy = (Math.random() - 0.5) * state.shakeMag * 2;
      ctx.translate(dx, dy);
    }

    // Background gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, CFG.COLORS.bgTop);
    bgGrad.addColorStop(1, CFG.COLORS.bgBottom);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle moving grid
    ctx.strokeStyle = CFG.COLORS.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = -state.gridOffset; x < width; x += 64) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = 0; y < height; y += 64) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    // Quantum rails
    ctx.strokeStyle = CFG.COLORS.rail;
    ctx.lineWidth = 2;
    for (const ry of railYs) {
      ctx.beginPath();
      ctx.moveTo(0, ry);
      ctx.lineTo(width, ry);
      ctx.stroke();
    }

    // Orbs
    for (const o of state.orbs) {
      const oy = railYs[o.rail] + Math.sin(o.bob) * 5;
      ctx.save();
      ctx.shadowColor = CFG.COLORS.orbGlow;
      ctx.shadowBlur = 16;
      ctx.fillStyle = CFG.COLORS.orb;
      ctx.beginPath();
      ctx.arc(o.x, oy, CFG.WORLD.orbRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff9db";
      ctx.beginPath();
      ctx.arc(o.x - 2, oy - 2, CFG.WORLD.orbRadius * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Gates
    const gateTop = railYs[0] - 80;
    const gateBottom = railYs[1] + 80;
    const gateHeight = gateBottom - gateTop;
    const gw = CFG.WORLD.gateWidth;

    for (const g of state.gates) {
      const color = g.phase === 0 ? CFG.COLORS.phase0 : CFG.COLORS.phase1;
      const glow = g.phase === 0 ? CFG.COLORS.phase0Glow : CFG.COLORS.phase1Glow;

      ctx.save();
      ctx.globalAlpha = g.passed ? 0.32 + g.flash * 0.5 : 1;
      ctx.shadowColor = glow;
      ctx.shadowBlur = g.passed ? 10 : 20;
      ctx.fillStyle = color;
      ctx.fillRect(g.x - gw / 2, gateTop, gw, gateHeight);

      // Inner bright core line
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
      ctx.fillRect(g.x - 2, gateTop, 4, gateHeight);

      // Gate phase label
      ctx.fillStyle = color;
      ctx.font = "800 13px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(g.phase === 0 ? "|0⟩" : "|1⟩", g.x, gateTop - 12);
      ctx.restore();
    }

    // Player trail
    for (let i = 0; i < state.player.trail.length; i++) {
      const t = state.player.trail[i];
      const alpha = (i + 1) / state.player.trail.length;
      const color = t.phase === 0 ? CFG.COLORS.phase0 : CFG.COLORS.phase1;
      ctx.save();
      ctx.globalAlpha = alpha * 0.35;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(t.x - (state.player.trail.length - i) * 5, t.y, CFG.PLAYER.radius * alpha * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Player particle
    if (state.mode !== "gameover") {
      const pColor = state.player.phase === 0 ? CFG.COLORS.phase0 : CFG.COLORS.phase1;
      const pGlow = state.player.phase === 0 ? CFG.COLORS.phase0Glow : CFG.COLORS.phase1Glow;

      // Pulse ring on phase switch
      if (state.player.pulse > 0) {
        ctx.save();
        ctx.strokeStyle = pColor;
        ctx.globalAlpha = state.player.pulse * 0.7;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(
          state.player.x,
          state.player.y,
          CFG.PLAYER.radius + (1 - state.player.pulse) * 34,
          0,
          Math.PI * 2
        );
        ctx.stroke();
        ctx.restore();
      }

      // Core orb
      ctx.save();
      ctx.shadowColor = pGlow;
      ctx.shadowBlur = 24;
      ctx.fillStyle = pColor;
      ctx.beginPath();
      ctx.arc(state.player.x, state.player.y, CFG.PLAYER.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(state.player.x, state.player.y, CFG.PLAYER.radius * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Particles
    for (const p of state.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  function loop(timestamp) {
    if (!state.lastFrame) state.lastFrame = timestamp;
    const dt = Math.min(0.05, (timestamp - state.lastFrame) / 1000);
    state.lastFrame = timestamp;

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Event listeners
  window.addEventListener("resize", resize);

  startBtn.addEventListener("click", () => {
    Audio.unlock();
    resetGame();
  });

  muteBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    Audio.unlock();
    const muted = Audio.toggleMute();
    muteBtn.textContent = muted ? "🔇" : "🔊";
  });

  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    Audio.unlock();
    if (state.mode === "playing") {
      switchPhase();
    }
  });

  window.addEventListener("keydown", (e) => {
    if (e.code === "Space" || e.code === "ShiftLeft" || e.code === "ShiftRight") {
      e.preventDefault();
      Audio.unlock();
      if (state.mode === "playing") {
        switchPhase();
      } else {
        resetGame();
      }
    } else if (e.code === "ArrowUp" || e.code === "KeyW") {
      e.preventDefault();
      shiftRail(0);
    } else if (e.code === "ArrowDown" || e.code === "KeyS") {
      e.preventDefault();
      shiftRail(1);
    } else if (e.code === "KeyM") {
      const muted = Audio.toggleMute();
      muteBtn.textContent = muted ? "🔇" : "🔊";
    }
  });

  // Boot
  resize();
  updateHUD();
  requestAnimationFrame(loop);
})();
