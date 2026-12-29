// Quantum Switch - Dark Cyber Arena renderer, virtual scaling, and game loop
(() => {
  const CFG = window.QuantumConfig;
  const Audio = window.QuantumAudio;

  // Virtual scene dimensions (consistent layout across desktop & mobile)
  const VW = CFG.ARENA.width;
  const VH = CFG.ARENA.height;
  const railYs = CFG.ARENA.railYs;
  const PLAYER_X = CFG.ARENA.playerX;

  // Static cyber arena architecture in virtual coordinates
  const PLATFORMS = [
    // Left spawn platform
    { x: 110, y: 492, w: 300, h: 36, accent: 0 },
    // Mid-arena upper bridge
    { x: 460, y: 322, w: 310, h: 28, accent: 1 },
    // Mid-arena lower deck
    { x: 520, y: 492, w: 360, h: 34, accent: 0 },
    // Right conduit platform
    { x: 930, y: 492, w: 250, h: 36, accent: 1 },
    // Right elevated pad
    { x: 890, y: 322, w: 220, h: 26, accent: 0 },
  ];

  // Paired quantum nodes anchored to the arena platforms
  const PAIRED_NODES = [
    {
      a: { x: 170, y: 492, phase: 0 },
      b: { x: 520, y: 322, phase: 1 },
    },
    {
      a: { x: 710, y: 322, phase: 1 },
      b: { x: 780, y: 492, phase: 0 },
    },
    {
      a: { x: 990, y: 322, phase: 0 },
      b: { x: 1100, y: 492, phase: 1 },
    },
  ];

  // Distant device (orbital quantum core monolith)
  const DISTANT_DEVICE = {
    x: 980,
    y: 195,
    baseRadius: 72,
  };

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

  // Viewport transform state
  let vpWidth = 0;
  let vpHeight = 0;
  let viewScale = 1;
  let viewOffsetX = 0;
  let viewOffsetY = 0;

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
      x: PLAYER_X,
      y: railYs[1],
      rail: 1, // starts on the left spawn pad
      phase: 0, // 0 = |0> cyan, 1 = |1> violet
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
      // Ignore storage errors
    }
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    vpWidth = window.innerWidth;
    vpHeight = window.innerHeight;

    canvas.width = Math.floor(vpWidth * dpr);
    canvas.height = Math.floor(vpHeight * dpr);
    canvas.style.width = `${vpWidth}px`;
    canvas.style.height = `${vpHeight}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Fit the virtual 1280x720 arena inside the viewport while preserving aspect ratio
    viewScale = Math.min(vpWidth / VW, vpHeight / VH);
    viewOffsetX = (vpWidth - VW * viewScale) * 0.5;
    viewOffsetY = (vpHeight - VH * viewScale) * 0.5;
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

    state.player.x = PLAYER_X;
    state.player.rail = 1;
    state.player.y = railYs[1];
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

  function phaseColor(phase) {
    return phase === 0 ? CFG.COLORS.phase0 : CFG.COLORS.phase1;
  }

  function phaseGlow(phase) {
    return phase === 0 ? CFG.COLORS.phase0Glow : CFG.COLORS.phase1Glow;
  }

  function switchPhase() {
    if (state.mode !== "playing") return;
    state.player.phase = state.player.phase === 0 ? 1 : 0;
    state.player.pulse = 1;
    Audio.playSwitch(state.player.phase);
    spawnBurst(state.player.x, state.player.y, phaseColor(state.player.phase), 12, 150);
    updateHUD();
  }

  function shiftRail(targetRail) {
    if (state.mode !== "playing") return;
    if (state.player.rail !== targetRail) {
      state.player.rail = targetRail;
      spawnBurst(state.player.x, state.player.y, phaseColor(state.player.phase), 6, 85);
    }
  }

  function spawnGate() {
    const phase = Math.random() < 0.5 ? 0 : 1;
    const x = VW + 60;
    state.gates.push({ x, phase, passed: false, flash: 0 });

    if (Math.random() < CFG.WORLD.orbChance) {
      const orbRail = Math.random() < 0.5 ? 0 : 1;
      state.orbs.push({
        x: x + Math.max(125, state.speed * 0.36),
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

    spawnBurst(state.player.x, state.player.y, phaseColor(state.player.phase), 28, 300);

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

    if (state.shakeTime > 0) {
      state.shakeTime = Math.max(0, state.shakeTime - dt);
    }

    const targetY = railYs[state.player.rail];
    state.player.y += (targetY - state.player.y) * Math.min(1, CFG.PLAYER.railLerpSpeed * dt);
    state.player.pulse = Math.max(0, state.player.pulse - dt * 3.4);

    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.life -= p.decay * dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    const bgSpeed = state.mode === "playing" ? state.speed : 48;
    state.gridOffset = (state.gridOffset + bgSpeed * dt) % 80;

    if (state.mode !== "playing") {
      if (state.mode === "menu") {
        state.player.y = railYs[1] + Math.sin(state.time * 2.4) * 7;
      }
      return;
    }

    state.speed = Math.min(CFG.WORLD.maxSpeed, state.speed + CFG.WORLD.speedAccel * dt);

    state.player.trail.push({ x: state.player.x, y: state.player.y, phase: state.player.phase });
    if (state.player.trail.length > CFG.PLAYER.trailLength) {
      state.player.trail.shift();
    }

    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnGate();
      const speedFactor = (state.speed - CFG.WORLD.baseSpeed) / (CFG.WORLD.maxSpeed - CFG.WORLD.baseSpeed);
      const baseInterval =
        CFG.WORLD.maxSpawnInterval - speedFactor * (CFG.WORLD.maxSpawnInterval - CFG.WORLD.minSpawnInterval);
      state.spawnTimer = baseInterval * (0.85 + Math.random() * 0.3);
    }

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
          if (state.score > state.best) state.best = state.score;
          Audio.playGatePass(state.combo);
          spawnBurst(px, state.player.y, phaseColor(g.phase), 9, 175);
          updateHUD();
        } else {
          triggerGameOver();
          return;
        }
      }

      if (g.x < -80) state.gates.splice(i, 1);
    }

    for (let i = state.orbs.length - 1; i >= 0; i--) {
      const o = state.orbs[i];
      o.x -= state.speed * dt;
      o.bob += dt * 4.5;

      const oy = railYs[o.rail] + Math.sin(o.bob) * 5;
      const dist = Math.hypot(px - o.x, state.player.y - oy);

      if (!o.collected && dist < pr + CFG.WORLD.orbRadius + 5) {
        o.collected = true;
        state.score += CFG.POINTS.orbBonus * state.combo;
        if (state.score > state.best) state.best = state.score;
        Audio.playOrb();
        spawnBurst(o.x, oy, CFG.COLORS.orb, 12, 180);
        updateHUD();
        state.orbs.splice(i, 1);
        continue;
      }

      if (o.x < -40) state.orbs.splice(i, 1);
    }
  }

  function drawFullViewportBackdrop() {
    const grad = ctx.createLinearGradient(0, 0, 0, vpHeight);
    grad.addColorStop(0, CFG.COLORS.bgTop);
    grad.addColorStop(0.55, CFG.COLORS.bgMid);
    grad.addColorStop(1, CFG.COLORS.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, vpWidth, vpHeight);

    // Ambient corner neon washes
    const cyanWash = ctx.createRadialGradient(vpWidth * 0.15, vpHeight * 0.8, 10, vpWidth * 0.15, vpHeight * 0.8, vpWidth * 0.45);
    cyanWash.addColorStop(0, "rgba(34, 211, 238, 0.10)");
    cyanWash.addColorStop(1, "rgba(34, 211, 238, 0)");
    ctx.fillStyle = cyanWash;
    ctx.fillRect(0, 0, vpWidth, vpHeight);

    const violetWash = ctx.createRadialGradient(vpWidth * 0.82, vpHeight * 0.25, 10, vpWidth * 0.82, vpHeight * 0.25, vpWidth * 0.48);
    violetWash.addColorStop(0, "rgba(168, 85, 247, 0.12)");
    violetWash.addColorStop(1, "rgba(168, 85, 247, 0)");
    ctx.fillStyle = violetWash;
    ctx.fillRect(0, 0, vpWidth, vpHeight);
  }

  function drawPerspectiveGrid() {
    const horizonY = 250;
    ctx.save();
    ctx.strokeStyle = CFG.COLORS.grid;
    ctx.lineWidth = 1;

    // Subtle upper sky grid
    ctx.beginPath();
    for (let x = -state.gridOffset; x < VW; x += 80) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, horizonY);
    }
    ctx.stroke();

    // Lower cyber floor perspective lines
    ctx.strokeStyle = CFG.COLORS.gridViolet;
    ctx.beginPath();
    for (let i = -8; i <= 18; i++) {
      const topX = VW * 0.5 + i * 95;
      const botX = VW * 0.5 + i * 210;
      ctx.moveTo(topX, horizonY);
      ctx.lineTo(botX, VH);
    }
    for (let y = horizonY; y < VH; y += 52) {
      ctx.moveTo(0, y);
      ctx.lineTo(VW, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawDistantDevice() {
    const { x, y, baseRadius } = DISTANT_DEVICE;
    const t = state.time;

    ctx.save();
    ctx.translate(x, y);

    // Distant energy spire
    const spireGrad = ctx.createLinearGradient(0, -160, 0, 340);
    spireGrad.addColorStop(0, "rgba(168, 85, 247, 0.0)");
    spireGrad.addColorStop(0.5, "rgba(168, 85, 247, 0.22)");
    spireGrad.addColorStop(1, "rgba(34, 211, 238, 0.08)");
    ctx.fillStyle = spireGrad;
    ctx.fillRect(-10, -120, 20, 440);

    // Outer rotating violet ring
    ctx.save();
    ctx.rotate(t * 0.22);
    ctx.strokeStyle = "rgba(168, 85, 247, 0.55)";
    ctx.shadowColor = CFG.COLORS.phase1Glow;
    ctx.shadowBlur = 22;
    ctx.lineWidth = 3;
    ctx.setLineDash([28, 16]);
    ctx.beginPath();
    ctx.arc(0, 0, baseRadius + 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Inner counter-rotating cyan ring
    ctx.save();
    ctx.rotate(-t * 0.38);
    ctx.strokeStyle = "rgba(34, 211, 238, 0.72)";
    ctx.shadowColor = CFG.COLORS.phase0Glow;
    ctx.shadowBlur = 18;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([18, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, baseRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Core glow
    const coreGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, 44);
    coreGrad.addColorStop(0, "#ffffff");
    coreGrad.addColorStop(0.32, "rgba(34, 211, 238, 0.9)");
    coreGrad.addColorStop(0.68, "rgba(168, 85, 247, 0.45)");
    coreGrad.addColorStop(1, "rgba(168, 85, 247, 0)");
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 44 + Math.sin(t * 2.5) * 3, 0, Math.PI * 2);
    ctx.fill();

    // Subtle label beneath distant device
    ctx.font = "700 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(226, 232, 240, 0.45)";
    ctx.fillText("CORE RELAY", 0, baseRadius + 46);

    ctx.restore();
  }

  function drawPlatforms() {
    for (const p of PLATFORMS) {
      const neon = phaseColor(p.accent);
      const glow = phaseGlow(p.accent);

      ctx.save();
      // Under-platform soft glow
      ctx.shadowColor = glow;
      ctx.shadowBlur = 24;
      ctx.fillStyle = CFG.COLORS.platformBody;
      ctx.beginPath();
      ctx.roundRect(p.x, p.y, p.w, p.h, 8);
      ctx.fill();

      // Top beveled deck
      ctx.shadowBlur = 0;
      ctx.fillStyle = CFG.COLORS.platformTop;
      ctx.beginPath();
      ctx.roundRect(p.x, p.y, p.w, 8, [8, 8, 2, 2]);
      ctx.fill();

      // Neon edge trim
      ctx.strokeStyle = neon;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x + 8, p.y + 1);
      ctx.lineTo(p.x + p.w - 8, p.y + 1);
      ctx.stroke();

      // Subtle outline
      ctx.strokeStyle = CFG.COLORS.platformEdge;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(p.x, p.y, p.w, p.h, 8);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawPlayerSpawn() {
    const sx = PLAYER_X;
    const sy = 492;
    const pulse = 0.65 + 0.35 * Math.sin(state.time * 3.2);

    ctx.save();
    // Vertical spawn beacon beam
    const beam = ctx.createLinearGradient(sx, sy - 110, sx, sy);
    beam.addColorStop(0, "rgba(34, 211, 238, 0)");
    beam.addColorStop(1, `rgba(34, 211, 238, ${0.18 * pulse})`);
    ctx.fillStyle = beam;
    ctx.fillRect(sx - 28, sy - 110, 56, 110);

    // Pedestal ring
    ctx.shadowColor = CFG.COLORS.phase0Glow;
    ctx.shadowBlur = 16;
    ctx.fillStyle = CFG.COLORS.phase0;
    ctx.beginPath();
    ctx.roundRect(sx - 34, sy - 4, 68, 7, 4);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.font = "700 10px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(34, 211, 238, 0.85)";
    ctx.fillText("SPAWN", sx, sy + 24);
    ctx.restore();
  }

  function drawPairedNodes() {
    const t = state.time;

    for (const pair of PAIRED_NODES) {
      const { a, b } = pair;
      const midX = (a.x + b.x) * 0.5;
      const midY = (a.y + b.y) * 0.5 - 38;

      // Glowing energy arc connecting paired nodes
      ctx.save();
      const arcGrad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
      arcGrad.addColorStop(0, phaseColor(a.phase));
      arcGrad.addColorStop(1, phaseColor(b.phase));
      ctx.strokeStyle = arcGrad;
      ctx.globalAlpha = 0.28 + 0.14 * Math.sin(t * 2.8 + a.x * 0.01);
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 8]);
      ctx.lineDashOffset = -t * 24;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y - 10);
      ctx.quadraticCurveTo(midX, midY, b.x, b.y - 10);
      ctx.stroke();
      ctx.restore();

      // Render both node pylons
      for (const n of [a, b]) {
        const col = phaseColor(n.phase);
        ctx.save();
        ctx.shadowColor = phaseGlow(n.phase);
        ctx.shadowBlur = 16;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(n.x, n.y - 10, 8, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(n.x, n.y - 10, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  function render() {
    drawFullViewportBackdrop();

    ctx.save();
    ctx.translate(viewOffsetX, viewOffsetY);
    ctx.scale(viewScale, viewScale);

    // Camera shake inside virtual space
    if (state.shakeTime > 0) {
      ctx.translate(
        (Math.random() - 0.5) * state.shakeMag * 2,
        (Math.random() - 0.5) * state.shakeMag * 2
      );
    }

    drawPerspectiveGrid();
    drawDistantDevice();

    // Subtle motion rails connecting the arena lanes
    ctx.strokeStyle = CFG.COLORS.rail;
    ctx.lineWidth = 2;
    for (const ry of railYs) {
      ctx.beginPath();
      ctx.moveTo(0, ry);
      ctx.lineTo(VW, ry);
      ctx.stroke();
    }

    drawPlatforms();
    drawPlayerSpawn();
    drawPairedNodes();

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
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(o.x - 2, oy - 2, CFG.WORLD.orbRadius * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Gates
    const gateTop = railYs[0] - 85;
    const gateBottom = railYs[1] + 55;
    const gateHeight = gateBottom - gateTop;
    const gw = CFG.WORLD.gateWidth;

    for (const g of state.gates) {
      const color = phaseColor(g.phase);
      const glow = phaseGlow(g.phase);

      ctx.save();
      ctx.globalAlpha = g.passed ? 0.32 + g.flash * 0.5 : 1;
      ctx.shadowColor = glow;
      ctx.shadowBlur = g.passed ? 10 : 22;
      ctx.fillStyle = color;
      ctx.fillRect(g.x - gw / 2, gateTop, gw, gateHeight);

      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
      ctx.fillRect(g.x - 2, gateTop, 4, gateHeight);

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
      ctx.save();
      ctx.globalAlpha = alpha * 0.36;
      ctx.fillStyle = phaseColor(t.phase);
      ctx.beginPath();
      ctx.arc(t.x - (state.player.trail.length - i) * 5, t.y, CFG.PLAYER.radius * alpha * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Player particle
    if (state.mode !== "gameover") {
      const pColor = phaseColor(state.player.phase);
      const pGlow = phaseGlow(state.player.phase);

      if (state.player.pulse > 0) {
        ctx.save();
        ctx.strokeStyle = pColor;
        ctx.globalAlpha = state.player.pulse * 0.72;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(
          state.player.x,
          state.player.y,
          CFG.PLAYER.radius + (1 - state.player.pulse) * 36,
          0,
          Math.PI * 2
        );
        ctx.stroke();
        ctx.restore();
      }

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
