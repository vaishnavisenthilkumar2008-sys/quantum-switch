// Quantum Switch - Dark Cyber Arena, full state machine, menus, and game loop
(() => {
  const CFG = window.QuantumConfig;
  const Audio = window.QuantumAudio;

  // Virtual scene dimensions (consistent layout across desktop & mobile)
  const VW = CFG.ARENA.width;
  const VH = CFG.ARENA.height;
  const railYs = CFG.ARENA.railYs;
  const PLAYER_X = CFG.ARENA.playerX;

  // Static & moving cyber arena architecture in virtual coordinates
  const PLATFORMS = [
    { x: 110, y: 492, w: 300, h: 36, accent: 0 },
    // Moving bridge section (activated on Level 2+)
    {
      x: 460, y: 322, w: 310, h: 28, accent: 1,
      movable: true,
      baseX: 460, baseY: 322,
      targetX: 600, targetY: 322,
      dx: 0, dy: 0,
      cycleState: "idleA", // "idleA" | "warnA" | "moveToB" | "idleB" | "warnB" | "moveToA"
      cycleTimer: 0,
      warning: false,
      dirLabel: "→",
    },
    { x: 520, y: 492, w: 360, h: 34, accent: 0 },
    { x: 930, y: 492, w: 250, h: 36, accent: 1 },
    // Second vertical-moving pad (activated on Level 2+)
    {
      x: 890, y: 322, w: 220, h: 26, accent: 0,
      movable: true,
      baseX: 890, baseY: 322,
      targetX: 890, targetY: 228,
      dx: 0, dy: 0,
      cycleState: "idleA",
      cycleTimer: 0,
      warning: false,
      dirLabel: "↑",
    },
  ];

  const PAIRED_NODES = [
    {
      id: 1,
      a: { x: 170, y: 492, phase: 0 },
      b: { x: 520, y: 322, phase: 1 },
      aSelected: false,
      bSelected: false,
      linked: false,
      pulse: 0,       // 0..1 energy traveling a <-> b
      beam: 0,        // 0..1 energy traveling toward DISTANT_DEVICE
      charged: false,
    },
    {
      id: 2,
      a: { x: 710, y: 322, phase: 1 },
      b: { x: 780, y: 492, phase: 0 },
      aSelected: false,
      bSelected: false,
      linked: false,
      pulse: 0,
      beam: 0,
      charged: false,
    },
    {
      id: 3,
      a: { x: 990, y: 322, phase: 0 },
      b: { x: 1100, y: 492, phase: 1 },
      aSelected: false,
      bSelected: false,
      linked: false,
      pulse: 0,
      beam: 0,
      charged: false,
    },
  ];

  const DISTANT_DEVICE = { x: 980, y: 195, baseRadius: 72 };
  const EXIT_PORTAL = { x: 1150, y: 492, w: 46, h: 74 };
  const FLOOR_Y = VH - 48;

  // Predictable hazards (active on Level 2+, disabled on low-hazard Level 1)
  const HAZARDS = [
    // Static floor plasma spikes in the gap between spawn & mid deck
    { type: "spikes", x: 430, y: FLOOR_Y - 18, w: 72, h: 18 },
    // Pulsing vertical laser gate between mid deck & right platform
    {
      type: "laser",
      x: 900, y: 382, w: 12, h: 110,
      cycleTimer: 0,
      mode: "safe", // "safe" | "warn" | "active"
    },
    // Sweeping vertical plasma orb along a predictable dashed rail
    {
      type: "orb",
      x: 685, y: 320,
      minY: 220, maxY: 440,
      radius: 14,
      speed: 85,
      dir: 1,
    },
  ];

  // Held input flags for smooth horizontal movement & jump
  const keys = {
    left: false,
    right: false,
  };

  // DOM Elements
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const hud = document.getElementById("hud");
  const levelValueEl = document.getElementById("levelValue");
  const progressLabelEl = document.getElementById("progressLabel");
  const progressValueEl = document.getElementById("progressValue");
  const timerValueEl = document.getElementById("timerValue");
  const phaseBadge = document.getElementById("phaseBadge");
  const comboEl = document.getElementById("comboValue");
  const scoreEl = document.getElementById("scoreValue");
  const muteBtn = document.getElementById("muteBtn");
  const pauseBtn = document.getElementById("pauseBtn");

  // Overlays
  const menuOverlay = document.getElementById("menuOverlay");
  const menuHome = document.getElementById("menuHome");
  const menuLevels = document.getElementById("menuLevels");
  const menuControls = document.getElementById("menuControls");
  const menuSound = document.getElementById("menuSound");
  const menuBestValue = document.getElementById("menuBestValue");
  const levelGrid = document.getElementById("levelGrid");

  const pausedOverlay = document.getElementById("pausedOverlay");
  const pausedLevelLabel = document.getElementById("pausedLevelLabel");

  const completeOverlay = document.getElementById("completeOverlay");
  const completeSubtitle = document.getElementById("completeSubtitle");
  const completeScoreEl = document.getElementById("completeScore");
  const completeGatesEl = document.getElementById("completeGates");
  const completeBestEl = document.getElementById("completeBest");
  const nextLevelBtn = document.getElementById("nextLevelBtn");

  const gameOverOverlay = document.getElementById("gameOverOverlay");
  const gameOverTitleEl = gameOverOverlay.querySelector(".title");
  const gameOverSubtitleEl = gameOverOverlay.querySelector(".subtitle");
  const finalScoreEl = document.getElementById("finalScore");
  const finalGatesEl = document.getElementById("finalGates");
  const finalBestEl = document.getElementById("finalBest");

  // Buttons
  const playBtn = document.getElementById("playBtn");
  const levelSelectBtn = document.getElementById("levelSelectBtn");
  const controlsBtn = document.getElementById("controlsBtn");
  const soundBtn = document.getElementById("soundBtn");
  const levelsBackBtn = document.getElementById("levelsBackBtn");
  const controlsBackBtn = document.getElementById("controlsBackBtn");
  const soundBackBtn = document.getElementById("soundBackBtn");
  const soundToggleBtn = document.getElementById("soundToggleBtn");
  const volumeSlider = document.getElementById("volumeSlider");
  const volumeValue = document.getElementById("volumeValue");
  const testSfxBtn = document.getElementById("testSfxBtn");

  const resumeBtn = document.getElementById("resumeBtn");
  const pauseRestartBtn = document.getElementById("pauseRestartBtn");
  const pauseLevelsBtn = document.getElementById("pauseLevelsBtn");
  const pauseMenuBtn = document.getElementById("pauseMenuBtn");

  const completeReplayBtn = document.getElementById("completeReplayBtn");
  const completeMenuBtn = document.getElementById("completeMenuBtn");

  const retryBtn = document.getElementById("retryBtn");
  const gameOverLevelsBtn = document.getElementById("gameOverLevelsBtn");
  const gameOverMenuBtn = document.getElementById("gameOverMenuBtn");

  // Touch controls
  const touchControls = document.getElementById("touchControls");
  const touchLeft = document.getElementById("touchLeft");
  const touchRight = document.getElementById("touchRight");
  const touchAction = document.getElementById("touchAction");
  const touchJump = document.getElementById("touchJump");

  // Viewport transform
  let vpWidth = 0;
  let vpHeight = 0;
  let viewScale = 1;
  let viewOffsetX = 0;
  let viewOffsetY = 0;

  // Game state
  // mode: "menu" | "playing" | "paused" | "level-complete" | "gameover" | "transition"
  const state = {
    mode: "menu",
    currentLevelIndex: 0,
    completedLevels: loadCompletedLevels(),
    unlockedLevel: loadUnlockedLevel(),
    score: 0,
    best: loadBestScore(),
    gatesPassed: 0,
    elapsedTime: 0,
    timeRemaining: 0,
    hasCountdown: false,
    combo: 1,
    speed: CFG.LEVELS[0].baseSpeed,
    spawnTimer: 1.0,
    gridOffset: 0,
    shakeTime: 0,
    shakeMag: 0,
    deviceCharge: 0,
    deviceState: "inactive", // "inactive" | "charging" | "powered"
    devicePointsAwarded: false,
    targetPairId: 1,
    feedback: { text: "", color: "#f43f5e", timer: 0 },
    tutorial: {
      active: false,
      step: 0,       // 0..3 active, 4 = complete
      movedDist: 0,
      jumped: false,
      doneTimer: 0,
    },
    time: 0,
    lastFrame: 0,
    transition: {
      active: false,
      progress: 0,
      phase: "out", // "out" -> "in"
      duration: 0.24,
      midCallback: null,
      targetMode: "menu",
    },
    player: {
      x: PLAYER_X,
      y: 492 - CFG.PLAYER.radius,
      vx: 0,
      vy: 0,
      onGround: true,
      rail: 1,
      phase: 0,
      pulse: 0,
      trail: [],
    },
    gates: [],
    orbs: [],
    particles: [],
  };

  function getLevel() {
    return CFG.LEVELS[state.currentLevelIndex] || CFG.LEVELS[0];
  }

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

  function loadCompletedLevels() {
    try {
      const raw = localStorage.getItem(CFG.PROGRESS_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }

  function loadUnlockedLevel() {
    try {
      const saved = parseInt(localStorage.getItem("quantum_switch_unlocked_level"), 10);
      return Number.isFinite(saved) && saved >= 1 ? Math.min(CFG.LEVELS.length, saved) : 1;
    } catch {
      return 1;
    }
  }

  function saveUnlockedLevel(levelId) {
    try {
      localStorage.setItem("quantum_switch_unlocked_level", String(levelId));
    } catch {
      // Ignore storage errors
    }
  }

  function saveCompletedLevels() {
    try {
      localStorage.setItem(CFG.PROGRESS_KEY, JSON.stringify(state.completedLevels));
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

    viewScale = Math.min(vpWidth / VW, vpHeight / VH);
    viewOffsetX = (vpWidth - VW * viewScale) * 0.5;
    viewOffsetY = (vpHeight - VH * viewScale) * 0.5;
  }

  function showMenuSubpanel(panelName) {
    menuHome.classList.toggle("hidden", panelName !== "home");
    menuLevels.classList.toggle("hidden", panelName !== "levels");
    menuControls.classList.toggle("hidden", panelName !== "controls");
    menuSound.classList.toggle("hidden", panelName !== "sound");
    if (panelName === "levels") renderLevelGrid();
    if (panelName === "sound") syncAudioUI();
  }

  function syncOverlays() {
    const m = state.mode;
    menuOverlay.classList.toggle("visible", m === "menu");
    pausedOverlay.classList.toggle("visible", m === "paused");
    completeOverlay.classList.toggle("visible", m === "level-complete");
    gameOverOverlay.classList.toggle("visible", m === "gameover");
    hud.classList.toggle("hidden", m !== "playing" && m !== "paused");
    if (touchControls) touchControls.classList.toggle("hidden", m !== "playing");
  }

  function syncAudioUI() {
    const muted = Audio.isMuted();
    const volPct = Math.round(Audio.getVolume() * 100);
    muteBtn.textContent = muted ? "🔇" : "🔊";
    soundToggleBtn.textContent = muted ? "OFF" : "ON";
    soundToggleBtn.classList.toggle("on", !muted);
    volumeSlider.value = String(volPct);
    volumeValue.textContent = `${volPct}%`;
  }

  function renderLevelGrid() {
    levelGrid.innerHTML = "";
    CFG.LEVELS.forEach((lvl, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "level-card";
      if (idx === state.currentLevelIndex) btn.classList.add("selected");

      const done = state.completedLevels.includes(lvl.id);
      const locked = lvl.id > state.unlockedLevel;
      if (locked) btn.classList.add("locked");
      btn.disabled = locked;
      btn.innerHTML = `
        <div class="lvl-head">
          <span>LVL ${lvl.id}</span>
          ${done ? '<span class="lvl-done">✓ DONE</span>' : locked ? '<span class="lvl-lock">🔒 LOCKED</span>' : ""}
        </div>
        <div class="lvl-name">${lvl.name}</div>
        <div class="lvl-meta">${lvl.targetGates} gates · ${lvl.baseSpeed} spd</div>
      `;
      if (!locked) {
        btn.addEventListener("click", () => {
          Audio.unlock();
          Audio.playClick();
          startTransition(() => {
            setupLevel(idx);
          }, "playing");
        });
      }
      levelGrid.appendChild(btn);
    });
  }

  function startTransition(midCallback, targetMode) {
    if (state.transition.active) return;
    state.mode = "transition";
    state.transition.active = true;
    state.transition.progress = 0;
    state.transition.phase = "out";
    state.transition.midCallback = midCallback;
    state.transition.targetMode = targetMode;
  }

  function setupLevel(levelIndex) {
    state.currentLevelIndex = Math.max(0, Math.min(CFG.LEVELS.length - 1, levelIndex));
    const lvl = getLevel();

    state.score = 0;
    state.gatesPassed = 0;
    state.elapsedTime = 0;
    state.hasCountdown = state.currentLevelIndex === 1; // Level 2 countdown
    state.timeRemaining = state.hasCountdown ? 55 : 0; // balanced for shifting-platform puzzle
    state.combo = 1;
    state.speed = lvl.baseSpeed;
    state.spawnTimer = 0.85;
    state.shakeTime = 0;
    state.shakeMag = 0;
    state.deviceCharge = 0;
    state.deviceState = "inactive";
    state.devicePointsAwarded = false;
    state.targetPairId = ((state.currentLevelIndex) % PAIRED_NODES.length) + 1;
    state.feedback.timer = 0;
    state.tutorial.active = state.currentLevelIndex === 0;
    state.tutorial.step = 0;
    state.tutorial.movedDist = 0;
    state.tutorial.jumped = false;
    state.tutorial.doneTimer = 0;
    state.gates = [];
    state.orbs = [];
    state.particles = [];
    // Keep nodes anchored to their moving platforms so they never float in mid-air
    const horizBridge = PLATFORMS[1];
    const vertPad = PLATFORMS[4];
    PAIRED_NODES[0].b.x = horizBridge.x + 60;
    PAIRED_NODES[0].b.y = horizBridge.y;
    PAIRED_NODES[1].a.x = horizBridge.x + 250;
    PAIRED_NODES[1].a.y = horizBridge.y;
    PAIRED_NODES[2].a.x = vertPad.x + 100;
    PAIRED_NODES[2].a.y = vertPad.y;

    for (const pair of PAIRED_NODES) {
      pair.aSelected = false;
      pair.bSelected = false;
      pair.linked = false;
      pair.pulse = 0;
      pair.beam = 0;
      pair.charged = false;
    }
    for (const p of PLATFORMS) {
      if (!p.movable) continue;
      p.x = p.baseX;
      p.y = p.baseY;
      p.dx = 0;
      p.dy = 0;
      p.cycleState = "idleA";
      p.cycleTimer = 0;
      p.warning = false;
    }
    for (const h of HAZARDS) {
      if (h.type === "laser") {
        h.cycleTimer = 0;
        h.mode = "safe";
      } else if (h.type === "orb") {
        h.y = 320;
        h.dir = 1;
      }
    }

    state.player.x = PLAYER_X;
    state.player.y = 492 - CFG.PLAYER.radius;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.onGround = true;
    state.player.rail = 1;
    state.player.phase = 0;
    state.player.pulse = 1;
    state.player.trail = [];
    keys.left = false;
    keys.right = false;

    updateHUD();
  }

  function formatTime(seconds) {
    const total = Math.max(0, Math.floor(seconds));
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  function updateHUD() {
    const lvl = getLevel();
    levelValueEl.textContent = String(lvl.id);
    if (state.currentLevelIndex <= 1) {
      progressLabelEl.textContent = "OBJ";
      progressValueEl.textContent = state.deviceState === "powered" ? "EXIT" : "0/1";
    } else {
      progressLabelEl.textContent = "GATES";
      progressValueEl.textContent = `${state.gatesPassed}/${lvl.targetGates}`;
    }
    if (state.hasCountdown) {
      timerValueEl.textContent = formatTime(Math.ceil(state.timeRemaining));
      timerValueEl.style.color = state.timeRemaining <= 10 ? "#f43f5e" : "";
    } else {
      timerValueEl.textContent = formatTime(state.elapsedTime);
      timerValueEl.style.color = "";
    }
    scoreEl.textContent = String(state.score);
    menuBestValue.textContent = String(state.best);
    comboEl.textContent = `×${state.combo}`;
    phaseBadge.textContent = state.player.phase === 0 ? "|0⟩" : "|1⟩";
    phaseBadge.classList.toggle("phase-0", state.player.phase === 0);
    phaseBadge.classList.toggle("phase-1", state.player.phase === 1);
  }

  function openMenu(subpanel = "home") {
    startTransition(() => {
      state.gates = [];
      state.orbs = [];
      state.particles = [];
      showMenuSubpanel(subpanel);
      updateHUD();
    }, "menu");
  }

  function pauseGame() {
    if (state.mode !== "playing") return;
    Audio.playClick();
    state.mode = "paused";
    pausedLevelLabel.textContent = String(getLevel().id);
    syncOverlays();
  }

  function resumeGame() {
    if (state.mode !== "paused") return;
    Audio.playClick();
    state.mode = "playing";
    syncOverlays();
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

  function jump() {
    if (state.mode !== "playing") return;
    if (state.player.onGround) {
      state.player.vy = CFG.PLAYER.jumpVelocity;
      state.player.onGround = false;
      Audio.playJump();
      if (state.tutorial.active && state.tutorial.step === 1) {
        state.tutorial.jumped = true;
      }
      spawnBurst(
        state.player.x,
        state.player.y + CFG.PLAYER.radius,
        phaseColor(state.player.phase),
        6,
        100
      );
    }
  }

  function updateHazards(dt) {
    // Keep Level 1 completely low-hazard
    if (state.currentLevelIndex === 0) return;

    const px = state.player.x;
    const py = state.player.y;
    const hw = CFG.PLAYER.width / 2 - 4; // fair inset hitbox
    const hh = CFG.PLAYER.height / 2 - 4;

    for (const h of HAZARDS) {
      if (h.type === "laser") {
        h.cycleTimer += dt;
        if (h.mode === "safe" && h.cycleTimer >= 1.8) {
          h.mode = "warn";
          h.cycleTimer = 0;
        } else if (h.mode === "warn" && h.cycleTimer >= 0.9) {
          h.mode = "active";
          h.cycleTimer = 0;
        } else if (h.mode === "active" && h.cycleTimer >= 1.4) {
          h.mode = "safe";
          h.cycleTimer = 0;
        }

        if (h.mode === "active") {
          const hit =
            px + hw > h.x - h.w / 2 + 2 &&
            px - hw < h.x + h.w / 2 - 2 &&
            py + hh > h.y &&
            py - hh < h.y + h.h;
          if (hit) {
            triggerGameOver("hazard");
            return;
          }
        }
      } else if (h.type === "spikes") {
        const hit =
          px + hw > h.x + 6 &&
          px - hw < h.x + h.w - 6 &&
          py + hh > h.y + 4 &&
          py - hh < h.y + h.h;
        if (hit) {
          triggerGameOver("hazard");
          return;
        }
      } else if (h.type === "orb") {
        h.y += h.dir * h.speed * dt;
        if (h.y >= h.maxY) { h.y = h.maxY; h.dir = -1; }
        if (h.y <= h.minY) { h.y = h.minY; h.dir = 1; }

        const dist = Math.hypot(px - h.x, py - h.y);
        if (dist < h.radius + Math.min(hw, hh) - 2) {
          triggerGameOver("hazard");
          return;
        }
      }
    }
  }

  function drawHazards() {
    if (state.currentLevelIndex === 0) return;

    for (const h of HAZARDS) {
      ctx.save();
      if (h.type === "spikes") {
        const count = 4;
        const sw = h.w / count;
        ctx.shadowColor = "rgba(244, 63, 94, 0.7)";
        ctx.shadowBlur = 12;
        ctx.fillStyle = "#f43f5e";
        for (let i = 0; i < count; i++) {
          const sx = h.x + i * sw;
          ctx.beginPath();
          ctx.moveTo(sx, h.y + h.h);
          ctx.lineTo(sx + sw / 2, h.y);
          ctx.lineTo(sx + sw, h.y + h.h);
          ctx.closePath();
          ctx.fill();
        }
      } else if (h.type === "laser") {
        // Emitter caps
        ctx.fillStyle = "#334155";
        ctx.fillRect(h.x - 10, h.y - 6, 20, 8);
        ctx.fillRect(h.x - 10, h.y + h.h - 2, 20, 8);

        if (h.mode === "warn") {
          const blink = Math.floor(state.time * 12) % 2 === 0;
          ctx.strokeStyle = blink ? "#facc15" : "rgba(250, 204, 21, 0.4)";
          ctx.lineWidth = 3;
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.moveTo(h.x, h.y);
          ctx.lineTo(h.x, h.y + h.h);
          ctx.stroke();
        } else if (h.mode === "active") {
          ctx.shadowColor = "rgba(244, 63, 94, 0.9)";
          ctx.shadowBlur = 20;
          ctx.fillStyle = "#f43f5e";
          ctx.fillRect(h.x - h.w / 2, h.y, h.w, h.h);
          ctx.shadowBlur = 0;
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(h.x - 2, h.y, 4, h.h);
        }
      } else if (h.type === "orb") {
        // Predictable path guide
        ctx.strokeStyle = "rgba(244, 63, 94, 0.28)";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(h.x, h.minY);
        ctx.lineTo(h.x, h.maxY);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.shadowColor = "rgba(244, 63, 94, 0.85)";
        ctx.shadowBlur = 18;
        ctx.fillStyle = "#f43f5e";
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#ffe4e6";
        ctx.beginPath();
        ctx.arc(h.x - 3, h.y - 3, h.radius * 0.35, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function updateMovingPlatforms(dt) {
    const active = state.currentLevelIndex >= 1; // Level 2+
    const IDLE_TIME = 2.0;
    const WARN_TIME = 1.0;
    const MOVE_TIME = 1.4;

    for (const p of PLATFORMS) {
      if (!p.movable) continue;
      p.dx = 0;
      p.dy = 0;
      p.warning = false;

      if (!active) {
        p.x = p.baseX;
        p.y = p.baseY;
        continue;
      }

      const prevX = p.x;
      const prevY = p.y;
      p.cycleTimer += dt;

      if (p.cycleState === "idleA") {
        if (p.cycleTimer >= IDLE_TIME) { p.cycleState = "warnA"; p.cycleTimer = 0; }
      } else if (p.cycleState === "warnA") {
        p.warning = true;
        p.dirLabel = p.targetX !== p.baseX ? "→" : "↑";
        if (p.cycleTimer >= WARN_TIME) { p.cycleState = "moveToB"; p.cycleTimer = 0; }
      } else if (p.cycleState === "moveToB") {
        const u = Math.min(1, p.cycleTimer / MOVE_TIME);
        const ease = u * u * (3 - 2 * u); // smoothstep
        p.x = p.baseX + (p.targetX - p.baseX) * ease;
        p.y = p.baseY + (p.targetY - p.baseY) * ease;
        if (u >= 1) { p.cycleState = "idleB"; p.cycleTimer = 0; }
      } else if (p.cycleState === "idleB") {
        if (p.cycleTimer >= IDLE_TIME) { p.cycleState = "warnB"; p.cycleTimer = 0; }
      } else if (p.cycleState === "warnB") {
        p.warning = true;
        p.dirLabel = p.targetX !== p.baseX ? "←" : "↓";
        if (p.cycleTimer >= WARN_TIME) { p.cycleState = "moveToA"; p.cycleTimer = 0; }
      } else if (p.cycleState === "moveToA") {
        const u = Math.min(1, p.cycleTimer / MOVE_TIME);
        const ease = u * u * (3 - 2 * u);
        p.x = p.targetX + (p.baseX - p.targetX) * ease;
        p.y = p.targetY + (p.baseY - p.targetY) * ease;
        if (u >= 1) { p.cycleState = "idleA"; p.cycleTimer = 0; }
      }

      p.dx = p.x - prevX;
      p.dy = p.y - prevY;
    }
  }

  function updatePlayerPhysics(dt) {
    const p = state.player;
    const hw = CFG.PLAYER.width / 2;
    const hh = CFG.PLAYER.height / 2;
    const EPS = 0.5;
    const moveDir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
    const control = p.onGround ? 1 : CFG.PLAYER.airControl;

    // Carry player smoothly when standing on a moving platform
    if (p.onGround) {
      for (const plat of PLATFORMS) {
        if (!plat.movable || (plat.dx === 0 && plat.dy === 0)) continue;
        const onTop =
          Math.abs(p.y + hh - plat.y) <= 4 &&
          p.x + hw > plat.x + EPS &&
          p.x - hw < plat.x + plat.w - EPS;
        if (onTop) {
          p.x += plat.dx;
          p.y += plat.dy;
          break;
        }
      }
    }

    // Horizontal acceleration & friction
    if (moveDir !== 0) {
      p.vx += moveDir * CFG.PLAYER.accel * control * dt;
      if (Math.abs(p.vx) > CFG.PLAYER.moveSpeed) {
        p.vx = Math.sign(p.vx) * CFG.PLAYER.moveSpeed;
      }
    } else {
      const decel = CFG.PLAYER.friction * control * dt;
      if (Math.abs(p.vx) <= decel) {
        p.vx = 0;
      } else {
        p.vx -= Math.sign(p.vx) * decel;
      }
    }

    // Apply gravity before sub-stepping
    p.vy = Math.min(CFG.PLAYER.maxFallSpeed, p.vy + CFG.PLAYER.gravity * dt);

    // Sub-step to guarantee the player cannot tunnel through thin platforms
    const maxMove = Math.max(Math.abs(p.vx * dt), Math.abs(p.vy * dt));
    const steps = Math.max(1, Math.ceil(maxMove / 10));
    const stepDt = dt / steps;
    let landed = false;

    for (let s = 0; s < steps; s++) {
      // --- Horizontal move + solid platform collision (X axis) ---
      const prevX = p.x;
      p.x += p.vx * stepDt;
      for (const plat of PLATFORMS) {
        const overlapY = p.y + hh > plat.y + EPS && p.y - hh < plat.y + plat.h - EPS;
        if (!overlapY) continue;
        if (p.vx > 0 && prevX + hw <= plat.x + EPS && p.x + hw > plat.x) {
          p.x = plat.x - hw;
          p.vx = 0;
        } else if (p.vx < 0 && prevX - hw >= plat.x + plat.w - EPS && p.x - hw < plat.x + plat.w) {
          p.x = plat.x + plat.w + hw;
          p.vx = 0;
        }
      }

      // Arena left/right bounds
      if (p.x - hw < 0) {
        p.x = hw;
        p.vx = 0;
      } else if (p.x + hw > VW) {
        p.x = VW - hw;
        p.vx = 0;
      }

      // --- Vertical move + solid platform collision (Y axis) ---
      const prevY = p.y;
      p.y += p.vy * stepDt;
      for (const plat of PLATFORMS) {
        const overlapX = p.x + hw > plat.x + EPS && p.x - hw < plat.x + plat.w - EPS;
        if (!overlapX) continue;
        if (p.vy >= 0 && prevY + hh <= plat.y + EPS && p.y + hh >= plat.y) {
          p.y = plat.y - hh;
          p.vy = 0;
          landed = true;
        } else if (p.vy < 0 && prevY - hh >= plat.y + plat.h - EPS && p.y - hh <= plat.y + plat.h) {
          p.y = plat.y + plat.h + hh;
          p.vy = 0;
        }
      }

      // Arena ceiling & solid ground floor
      if (p.y - hh < 0) {
        p.y = hh;
        p.vy = 0;
      }
      if (p.y + hh >= FLOOR_Y) {
        p.y = FLOOR_Y - hh;
        p.vy = 0;
        landed = true;
      }
    }

    p.onGround = landed;
  }

  function activateNode(pair, which) {
    if (pair.linked) return;
    const node = pair[which];
    if (which === "a") pair.aSelected = true;
    else pair.bSelected = true;

    Audio.playNodeSelect(node.phase);
    spawnBurst(node.x, node.y - 10, phaseColor(node.phase), 12, 160);

    // Form visible link when both nodes in the matching pair are selected
    if (pair.aSelected && pair.bSelected) {
      pair.linked = true;
      pair.pulse = 0;
      pair.beam = 0;

      if (pair.id === state.targetPairId) {
        // Correct paired state: begin charging the distant device
        state.deviceState = "charging";
        showFeedback(`N${pair.id} LINKED · CHARGING CORE`, CFG.COLORS.phase0, 2.2);
        Audio.playNodeLink();
      } else {
        // Incorrect pair choice: show feedback and do not charge the distant device
        state.shakeTime = 0.2;
        state.shakeMag = 6;
        showFeedback(`WRONG PAIR (N${pair.id}) · NEED N${state.targetPairId}`, "#f43f5e", 2.4);
        Audio.playCrash();
      }

      spawnBurst(pair.a.x, pair.a.y - 10, phaseColor(pair.a.phase), 14, 200);
      spawnBurst(pair.b.x, pair.b.y - 10, phaseColor(pair.b.phase), 14, 200);
      updateHUD();
    }
  }

  function showFeedback(text, color, duration = 2.0) {
    state.feedback.text = text;
    state.feedback.color = color;
    state.feedback.timer = duration;
  }

  function tryActivateNearbyNode() {
    if (state.mode !== "playing") return false;
    const px = state.player.x;
    const py = state.player.y;
    const maxDist = 72;
    let best = null;
    let bestDist = maxDist;

    // Keep nodes anchored to their moving platforms so they never float in mid-air
    const horizBridge = PLATFORMS[1];
    const vertPad = PLATFORMS[4];
    PAIRED_NODES[0].b.x = horizBridge.x + 60;
    PAIRED_NODES[0].b.y = horizBridge.y;
    PAIRED_NODES[1].a.x = horizBridge.x + 250;
    PAIRED_NODES[1].a.y = horizBridge.y;
    PAIRED_NODES[2].a.x = vertPad.x + 100;
    PAIRED_NODES[2].a.y = vertPad.y;

    for (const pair of PAIRED_NODES) {
      if (pair.linked) continue;
      for (const which of ["a", "b"]) {
        if ((which === "a" && pair.aSelected) || (which === "b" && pair.bSelected)) continue;
        const n = pair[which];
        const d = Math.hypot(px - n.x, py - (n.y - 10));
        if (d < bestDist) {
          bestDist = d;
          best = { pair, which };
        }
      }
    }

    if (best) {
      activateNode(best.pair, best.which);
      return true;
    }
    return false;
  }

  function updateTutorial(dt) {
    const tut = state.tutorial;
    if (!tut.active) return;

    if (tut.step === 0 && tut.movedDist >= 40) {
      tut.step = 1;
    } else if (tut.step === 1 && tut.jumped) {
      tut.step = 2;
    } else if (tut.step === 2) {
      const targetPair = PAIRED_NODES.find((p) => p.id === state.targetPairId);
      if (targetPair && (targetPair.aSelected || targetPair.bSelected || targetPair.linked)) {
        tut.step = targetPair.linked ? 4 : 3;
        if (tut.step === 4) tut.doneTimer = 2.6;
      }
    } else if (tut.step === 3) {
      const targetPair = PAIRED_NODES.find((p) => p.id === state.targetPairId);
      if (targetPair && targetPair.linked) {
        tut.step = 4;
        tut.doneTimer = 2.6;
      }
    } else if (tut.step === 4) {
      tut.doneTimer -= dt;
      if (tut.doneTimer <= 0) {
        tut.active = false;
      }
    }
  }

  function updatePairedNodes(dt) {
    if (state.feedback.timer > 0) {
      state.feedback.timer = Math.max(0, state.feedback.timer - dt);
    }

    // Keep nodes anchored to their moving platforms so they never float in mid-air
    const horizBridge = PLATFORMS[1];
    const vertPad = PLATFORMS[4];
    PAIRED_NODES[0].b.x = horizBridge.x + 60;
    PAIRED_NODES[0].b.y = horizBridge.y;
    PAIRED_NODES[1].a.x = horizBridge.x + 250;
    PAIRED_NODES[1].a.y = horizBridge.y;
    PAIRED_NODES[2].a.x = vertPad.x + 100;
    PAIRED_NODES[2].a.y = vertPad.y;

    for (const pair of PAIRED_NODES) {
      if (!pair.linked) continue;

      if (pair.pulse < 1) {
        pair.pulse = Math.min(1, pair.pulse + dt * 1.4);
        continue;
      }

      // Only the correct paired state sends energy to charge the distant device
      if (pair.id === state.targetPairId) {
        if (pair.beam < 1) {
          pair.beam = Math.min(1, pair.beam + dt * 1.0);
          state.deviceState = "charging";
          state.deviceCharge = pair.beam;
          if (pair.beam >= 1 && !pair.charged) {
            pair.charged = true;
            state.deviceState = "powered";
            state.deviceCharge = 1;
            if (!state.devicePointsAwarded) {
              state.devicePointsAwarded = true;
              state.score += 200;
              if (state.score > state.best) state.best = state.score;
              updateHUD();
              showFeedback("CORE POWERED · +200 PTS", "#4ade80", 2.8);
            }
            spawnBurst(DISTANT_DEVICE.x, DISTANT_DEVICE.y, CFG.COLORS.phase0, 26, 260);
            Audio.playLevelComplete();
          }
        }
      }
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

  function triggerLevelComplete() {
    const lvl = getLevel();
    state.mode = "level-complete";
    Audio.playLevelComplete();

    if (!state.completedLevels.includes(lvl.id)) {
      state.completedLevels.push(lvl.id);
      saveCompletedLevels();
    }
    if (lvl.id >= state.unlockedLevel && state.unlockedLevel < CFG.LEVELS.length) {
      state.unlockedLevel = lvl.id + 1;
      saveUnlockedLevel(state.unlockedLevel);
    }
    if (state.score > state.best) {
      state.best = state.score;
      saveBestScore(state.best);
    }

    const isFinal = state.currentLevelIndex >= CFG.LEVELS.length - 1;
    completeSubtitle.textContent = isFinal
      ? `All ${CFG.LEVELS.length} quantum relays synchronized!`
      : `Level ${lvl.id}: ${lvl.name} synchronized.`;
    nextLevelBtn.textContent = isFinal ? "PLAY AGAIN" : "NEXT LEVEL";
    completeScoreEl.textContent = String(state.score);
    completeGatesEl.textContent = `${state.gatesPassed}/${lvl.targetGates}`;
    completeBestEl.textContent = String(state.best);

    updateHUD();
    syncOverlays();
  }

  function triggerGameOver(reason = "collision") {
    state.mode = "gameover";
    state.shakeTime = 0.28;
    state.shakeMag = 10;
    Audio.playCrash();

    if (reason === "timeout") {
      gameOverTitleEl.innerHTML = `<span class="c1">TIME EXPIRED</span>`;
      gameOverSubtitleEl.textContent = "Time ran out before stabilizing the level.";
    } else if (reason === "hazard") {
      gameOverTitleEl.innerHTML = `<span class="c1">HAZARD HIT</span>`;
      gameOverSubtitleEl.textContent = "Contacted an active plasma hazard. Watch for warning flickers.";
    } else {
      gameOverTitleEl.innerHTML = `<span class="c1">DECOHERENCE</span>`;
      gameOverSubtitleEl.textContent = "Opposite quantum phase collided with the gate.";
    }

    spawnBurst(state.player.x, state.player.y, phaseColor(state.player.phase), 28, 300);

    if (state.score > state.best) {
      state.best = state.score;
      saveBestScore(state.best);
    }

    finalScoreEl.textContent = String(state.score);
    finalGatesEl.textContent = `${state.gatesPassed}/${getLevel().targetGates}`;
    finalBestEl.textContent = String(state.best);

    updateHUD();
    syncOverlays();
  }

  function update(dt) {
    state.time += dt;

    // Handle smooth screen transition state
    if (state.transition.active) {
      const tr = state.transition;
      tr.progress += dt / tr.duration;
      if (tr.phase === "out" && tr.progress >= 1) {
        tr.progress = 1;
        if (tr.midCallback) tr.midCallback();
        tr.phase = "in";
      } else if (tr.phase === "in" && tr.progress >= 2) {
        tr.active = false;
        tr.progress = 0;
        state.mode = tr.targetMode;
        syncOverlays();
      }
    }

    if (state.shakeTime > 0) {
      state.shakeTime = Math.max(0, state.shakeTime - dt);
    }

    // Decay particles
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.life -= p.decay * dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    // Pause freezes simulation cleanly
    if (state.mode === "paused") return;

    const bgSpeed = state.mode === "playing" ? state.speed : 48;
    state.gridOffset = (state.gridOffset + bgSpeed * dt) % 80;
    state.player.pulse = Math.max(0, state.player.pulse - dt * 3.4);

    if (state.mode !== "playing") {
      if (state.mode === "menu") {
        state.player.x = PLAYER_X;
        state.player.y = 492 - CFG.PLAYER.radius + Math.sin(state.time * 2.4) * 4;
      }
      return;
    }

    // Advance level timer strictly while playing (automatically pauses in paused/menu/end states)
    state.elapsedTime += dt;
    if (state.hasCountdown) {
      state.timeRemaining = Math.max(0, state.timeRemaining - dt);
      timerValueEl.textContent = formatTime(Math.ceil(state.timeRemaining));
      timerValueEl.style.color = state.timeRemaining <= 10 ? "#f43f5e" : "";
      if (state.timeRemaining <= 0) {
        triggerGameOver("timeout");
        return;
      }
    } else {
      timerValueEl.textContent = formatTime(state.elapsedTime);
      timerValueEl.style.color = "";
    }

    const prevPlayerX = state.player.x;
    updateMovingPlatforms(dt);
    updatePlayerPhysics(dt);
    updateHazards(dt);
    if (state.mode !== "playing") return;
    if (state.tutorial.active && state.tutorial.step === 0) {
      state.tutorial.movedDist += Math.abs(state.player.x - prevPlayerX);
    }
    updatePairedNodes(dt);
    updateTutorial(dt);

    // Levels 1 & 2 are paired-state puzzle rooms: power the Core Relay with the target pair, then reach EXIT
    if (state.currentLevelIndex <= 1) {
      if (state.deviceState === "powered") {
        const px = state.player.x;
        const py = state.player.y;
        const ex = EXIT_PORTAL.x;
        const ey = EXIT_PORTAL.y - EXIT_PORTAL.h / 2;
        if (Math.abs(px - ex) < EXIT_PORTAL.w * 0.7 && Math.abs(py - ey) < EXIT_PORTAL.h * 0.65) {
          triggerLevelComplete();
        }
      }
      return;
    }

    const lvl = getLevel();
    state.speed = Math.min(lvl.maxSpeed, state.speed + lvl.speedAccel * dt);

    state.player.trail.push({ x: state.player.x, y: state.player.y, phase: state.player.phase });
    if (state.player.trail.length > CFG.PLAYER.trailLength) {
      state.player.trail.shift();
    }

    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnGate();
      const range = Math.max(1, lvl.maxSpeed - lvl.baseSpeed);
      const speedFactor = (state.speed - lvl.baseSpeed) / range;
      const baseInterval = lvl.maxInterval - speedFactor * (lvl.maxInterval - lvl.minInterval);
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
          spawnBurst(px, state.player.y, phaseColor(g.phase), 10, 175);
          updateHUD();

          if (state.gatesPassed >= lvl.targetGates) {
            triggerLevelComplete();
            return;
          }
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

  // Subtle ambient cyber dust particles (low opacity, non-distracting)
  const AMBIENT_PARTICLES = Array.from({ length: 24 }, () => ({
    x: Math.random() * VW,
    y: Math.random() * VH,
    r: 1 + Math.random() * 1.8,
    speed: 12 + Math.random() * 20,
    phase: Math.random() < 0.5 ? 0 : 1,
    alpha: 0.12 + Math.random() * 0.18,
  }));

  function drawAmbientParticles() {
    ctx.save();
    for (const ap of AMBIENT_PARTICLES) {
      ap.y -= ap.speed * 0.016;
      if (ap.y < -10) {
        ap.y = VH + 10;
        ap.x = Math.random() * VW;
      }
      ctx.globalAlpha = ap.alpha;
      ctx.fillStyle = phaseColor(ap.phase);
      ctx.beginPath();
      ctx.arc(ap.x, ap.y, ap.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPerspectiveGrid() {
    const horizonY = 250;
    ctx.save();
    ctx.strokeStyle = CFG.COLORS.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = -state.gridOffset; x < VW; x += 80) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, horizonY);
    }
    ctx.stroke();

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
    const ds = state.deviceState; // "inactive" | "charging" | "powered"
    const charge = state.deviceCharge;
    const spinSpeed = ds === "powered" ? 2.4 : ds === "charging" ? 1.5 : 0.35;

    ctx.save();
    ctx.translate(x, y);

    // Distant energy spire
    const spireGrad = ctx.createLinearGradient(0, -160, 0, 340);
    if (ds === "powered") {
      spireGrad.addColorStop(0, "rgba(34, 211, 238, 0.05)");
      spireGrad.addColorStop(0.5, "rgba(34, 211, 238, 0.42)");
      spireGrad.addColorStop(1, "rgba(168, 85, 247, 0.2)");
    } else if (ds === "charging") {
      spireGrad.addColorStop(0, "rgba(168, 85, 247, 0.04)");
      spireGrad.addColorStop(0.5, "rgba(168, 85, 247, 0.3)");
      spireGrad.addColorStop(1, "rgba(34, 211, 238, 0.14)");
    } else {
      spireGrad.addColorStop(0, "rgba(148, 163, 184, 0)");
      spireGrad.addColorStop(0.5, "rgba(148, 163, 184, 0.1)");
      spireGrad.addColorStop(1, "rgba(148, 163, 184, 0.04)");
    }
    ctx.fillStyle = spireGrad;
    ctx.fillRect(-10, -120, 20, 440);

    // Outer rotating ring
    ctx.save();
    ctx.rotate(t * 0.22 * spinSpeed);
    ctx.strokeStyle =
      ds === "powered" ? "rgba(74, 222, 128, 0.85)" :
      ds === "charging" ? "rgba(168, 85, 247, 0.8)" :
      "rgba(148, 163, 184, 0.32)";
    ctx.shadowColor = ds === "powered" ? "rgba(74, 222, 128, 0.6)" : CFG.COLORS.phase1Glow;
    ctx.shadowBlur = ds === "inactive" ? 4 : 22;
    ctx.lineWidth = ds === "powered" ? 4 : 3;
    ctx.setLineDash([28, 16]);
    ctx.beginPath();
    ctx.arc(0, 0, baseRadius + 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Inner counter-rotating ring
    ctx.save();
    ctx.rotate(-t * 0.38 * spinSpeed);
    ctx.strokeStyle =
      ds === "powered" ? "rgba(34, 211, 238, 0.95)" :
      ds === "charging" ? "rgba(34, 211, 238, 0.8)" :
      "rgba(148, 163, 184, 0.28)";
    ctx.shadowColor = CFG.COLORS.phase0Glow;
    ctx.shadowBlur = ds === "inactive" ? 4 : 18;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([18, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, baseRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Charge progress arc when charging or powered
    if (charge > 0) {
      ctx.save();
      ctx.strokeStyle = ds === "powered" ? "#4ade80" : CFG.COLORS.phase0;
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(0, 0, baseRadius + 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * charge);
      ctx.stroke();
      ctx.restore();
    }

    // Core glow
    const coreRadius = ds === "powered" ? 64 : ds === "charging" ? 44 + charge * 14 : 32;
    const coreGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, coreRadius);
    if (ds === "powered") {
      coreGrad.addColorStop(0, "#ffffff");
      coreGrad.addColorStop(0.35, "rgba(74, 222, 128, 0.95)");
      coreGrad.addColorStop(0.7, "rgba(34, 211, 238, 0.5)");
      coreGrad.addColorStop(1, "rgba(34, 211, 238, 0)");
    } else if (ds === "charging") {
      coreGrad.addColorStop(0, "#ffffff");
      coreGrad.addColorStop(0.35, "rgba(34, 211, 238, 0.95)");
      coreGrad.addColorStop(0.7, "rgba(168, 85, 247, 0.5)");
      coreGrad.addColorStop(1, "rgba(168, 85, 247, 0)");
    } else {
      coreGrad.addColorStop(0, "rgba(226, 232, 240, 0.5)");
      coreGrad.addColorStop(0.5, "rgba(100, 116, 139, 0.25)");
      coreGrad.addColorStop(1, "rgba(100, 116, 139, 0)");
    }
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 0, coreRadius + Math.sin(t * 3) * 3, 0, Math.PI * 2);
    ctx.fill();

    // Status readout
    ctx.font = "800 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    if (ds === "powered") {
      ctx.fillStyle = "#4ade80";
      ctx.fillText(`POWERED · N${state.targetPairId}`, 0, baseRadius + 46);
    } else if (ds === "charging") {
      ctx.fillStyle = CFG.COLORS.phase0;
      ctx.fillText(`CHARGING ${Math.round(charge * 100)}%`, 0, baseRadius + 46);
    } else {
      ctx.fillStyle = "rgba(148, 163, 184, 0.78)";
      ctx.fillText(`INACTIVE · NEED N${state.targetPairId}`, 0, baseRadius + 46);
    }
    ctx.restore();
  }

  function drawPlatforms() {
    const showPaths = state.currentLevelIndex >= 1;
    for (const p of PLATFORMS) {
      // Draw predictable movement path for moving platforms on Level 2+
      if (p.movable && showPaths) {
        ctx.save();
        ctx.strokeStyle = p.warning ? "rgba(250, 204, 21, 0.7)" : "rgba(148, 163, 184, 0.28)";
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(p.baseX + p.w / 2, p.baseY + p.h / 2);
        ctx.lineTo(p.targetX + p.w / 2, p.targetY + p.h / 2);
        ctx.stroke();
        ctx.restore();
      }

      const warnFlash = p.warning && Math.floor(state.time * 8) % 2 === 0;
      const neon = warnFlash ? "#facc15" : phaseColor(p.accent);
      const glow = warnFlash ? "rgba(250, 204, 21, 0.65)" : phaseGlow(p.accent);

      ctx.save();
      ctx.shadowColor = glow;
      ctx.shadowBlur = warnFlash ? 28 : 24;
      ctx.fillStyle = CFG.COLORS.platformBody;
      ctx.beginPath();
      ctx.roundRect(p.x, p.y, p.w, p.h, 8);
      ctx.fill();

      ctx.shadowBlur = 0;
      ctx.fillStyle = CFG.COLORS.platformTop;
      ctx.beginPath();
      ctx.roundRect(p.x, p.y, p.w, 8, [8, 8, 2, 2]);
      ctx.fill();

      ctx.strokeStyle = neon;
      ctx.lineWidth = warnFlash ? 3 : 2;
      ctx.beginPath();
      ctx.moveTo(p.x + 8, p.y + 1);
      ctx.lineTo(p.x + p.w - 8, p.y + 1);
      ctx.stroke();

      ctx.strokeStyle = warnFlash ? "rgba(250, 204, 21, 0.8)" : CFG.COLORS.platformEdge;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(p.x, p.y, p.w, p.h, 8);
      ctx.stroke();

      if (p.warning && showPaths) {
        ctx.font = "800 11px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#facc15";
        ctx.fillText(`SHIFT ${p.dirLabel}`, p.x + p.w / 2, p.y - 8);
      }
      ctx.restore();
    }
  }

  function drawPlayerSpawn() {
    const sx = PLAYER_X;
    const sy = 492;
    const pulse = 0.65 + 0.35 * Math.sin(state.time * 3.2);

    ctx.save();
    const beam = ctx.createLinearGradient(sx, sy - 110, sx, sy);
    beam.addColorStop(0, "rgba(34, 211, 238, 0)");
    beam.addColorStop(1, `rgba(34, 211, 238, ${0.18 * pulse})`);
    ctx.fillStyle = beam;
    ctx.fillRect(sx - 28, sy - 110, 56, 110);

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

  function drawExitPortal() {
    if (state.currentLevelIndex > 1) return;
    const unlocked = state.deviceState === "powered";
    const { x, y, w, h } = EXIT_PORTAL;
    const col = unlocked ? "#4ade80" : "rgba(148, 163, 184, 0.5)";
    const pulse = unlocked ? 0.6 + 0.4 * Math.sin(state.time * 4.5) : 0.4;

    ctx.save();
    ctx.shadowColor = unlocked ? "rgba(74, 222, 128, 0.7)" : "transparent";
    ctx.shadowBlur = unlocked ? 26 : 0;
    ctx.fillStyle = unlocked ? `rgba(74, 222, 128, ${0.18 + 0.14 * pulse})` : "rgba(30, 41, 59, 0.55)";
    ctx.strokeStyle = col;
    ctx.lineWidth = unlocked ? 3 : 2;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - h, w, h, 10);
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.font = "800 11px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = unlocked ? "#4ade80" : "rgba(148, 163, 184, 0.85)";
    ctx.fillText(unlocked ? "EXIT OPEN" : "EXIT LOCKED", x, y - h - 10);

    if (!unlocked) {
      ctx.font = "700 10px system-ui, sans-serif";
      ctx.fillStyle = "rgba(148, 163, 184, 0.65)";
      ctx.fillText(`POWER N${state.targetPairId}`, x, y - h - 24);
    }
    ctx.restore();
  }

  function drawPairedNodes() {
    const t = state.time;
    // Keep nodes anchored to their moving platforms so they never float in mid-air
    const horizBridge = PLATFORMS[1];
    const vertPad = PLATFORMS[4];
    PAIRED_NODES[0].b.x = horizBridge.x + 60;
    PAIRED_NODES[0].b.y = horizBridge.y;
    PAIRED_NODES[1].a.x = horizBridge.x + 250;
    PAIRED_NODES[1].a.y = horizBridge.y;
    PAIRED_NODES[2].a.x = vertPad.x + 100;
    PAIRED_NODES[2].a.y = vertPad.y;

    for (const pair of PAIRED_NODES) {
      const { a, b } = pair;
      const midX = (a.x + b.x) * 0.5;
      const midY = (a.y + b.y) * 0.5 - 38;

      // Energy arc connecting paired nodes (bright solid link when matched)
      ctx.save();
      const arcGrad = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
      arcGrad.addColorStop(0, phaseColor(a.phase));
      arcGrad.addColorStop(1, phaseColor(b.phase));
      ctx.strokeStyle = arcGrad;
      if (pair.linked) {
        ctx.globalAlpha = 0.92;
        ctx.lineWidth = 4;
        ctx.shadowColor = CFG.COLORS.phase0Glow;
        ctx.shadowBlur = 18;
      } else {
        ctx.globalAlpha = 0.24 + 0.12 * Math.sin(t * 2.8 + a.x * 0.01);
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 8]);
        ctx.lineDashOffset = -t * 24;
      }
      ctx.beginPath();
      ctx.moveTo(a.x, a.y - 10);
      ctx.quadraticCurveTo(midX, midY, b.x, b.y - 10);
      ctx.stroke();
      ctx.restore();

      // Traveling energy pulse from a -> b along the quadratic curve
      if (pair.linked && pair.pulse > 0 && pair.pulse < 1) {
        const u = pair.pulse;
        const inv = 1 - u;
        const px = inv * inv * a.x + 2 * inv * u * midX + u * u * b.x;
        const py = inv * inv * (a.y - 10) + 2 * inv * u * midY + u * u * (b.y - 10);
        ctx.save();
        ctx.shadowColor = "#ffffff";
        ctx.shadowBlur = 20;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(px, py, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Energy beam sent from the paired node toward the distant CORE RELAY device
      if (pair.linked && pair.beam > 0) {
        const endX = b.x + (DISTANT_DEVICE.x - b.x) * pair.beam;
        const endY = (b.y - 10) + (DISTANT_DEVICE.y - (b.y - 10)) * pair.beam;
        ctx.save();
        const beamGrad = ctx.createLinearGradient(b.x, b.y - 10, DISTANT_DEVICE.x, DISTANT_DEVICE.y);
        beamGrad.addColorStop(0, phaseColor(b.phase));
        beamGrad.addColorStop(1, CFG.COLORS.phase0);
        ctx.strokeStyle = beamGrad;
        ctx.shadowColor = CFG.COLORS.phase0Glow;
        ctx.shadowBlur = 18;
        ctx.lineWidth = pair.charged ? 3.5 : 5;
        ctx.globalAlpha = pair.charged ? 0.55 + 0.2 * Math.sin(t * 4) : 0.95;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y - 10);
        ctx.lineTo(endX, endY);
        ctx.stroke();

        if (!pair.charged) {
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(endX, endY, 6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Render both node pylons with pair ID & selection ring
      for (const which of ["a", "b"]) {
        const n = pair[which];
        const selected = which === "a" ? pair.aSelected : pair.bSelected;
        const isTargetUnlinked = pair.id === state.targetPairId && !pair.linked && !selected;
        ctx.save();
        // Subtle expanding beacon ring on unlinked target nodes to aid visibility
        if (isTargetUnlinked) {
          const wave = (t * 0.9) % 1;
          ctx.strokeStyle = phaseColor(n.phase);
          ctx.globalAlpha = (1 - wave) * 0.55;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(n.x, n.y - 10, 12 + wave * 20, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        if (selected || pair.linked) {
          ctx.strokeStyle = phaseColor(n.phase);
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(n.x, n.y - 10, 15 + Math.sin(t * 5) * 2, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.shadowColor = phaseGlow(n.phase);
        ctx.shadowBlur = selected || pair.linked ? 22 : 14;
        ctx.fillStyle = phaseColor(n.phase);
        ctx.beginPath();
        ctx.arc(n.x, n.y - 10, selected || pair.linked ? 10 : 8, 0, Math.PI * 2);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(n.x, n.y - 10, 3.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = "700 10px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = phaseColor(n.phase);
        ctx.fillText(`N${pair.id}`, n.x, n.y - 26);
        ctx.restore();
      }
    }
  }

  function drawTransitionOverlay() {
    if (!state.transition.active) return;
    const p = state.transition.progress;
    const alpha = p <= 1 ? p : Math.max(0, 2 - p);
    ctx.save();
    ctx.fillStyle = `rgba(5, 7, 17, ${alpha})`;
    ctx.fillRect(0, 0, vpWidth, vpHeight);
    ctx.strokeStyle = `rgba(34, 211, 238, ${alpha * 0.65})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, vpHeight * alpha);
    ctx.lineTo(vpWidth, vpHeight * alpha);
    ctx.stroke();
    ctx.restore();
  }

  function render() {
    drawFullViewportBackdrop();

    ctx.save();
    ctx.translate(viewOffsetX, viewOffsetY);
    ctx.scale(viewScale, viewScale);

    if (state.shakeTime > 0) {
      ctx.translate(
        (Math.random() - 0.5) * state.shakeMag * 2,
        (Math.random() - 0.5) * state.shakeMag * 2
      );
    }

    drawPerspectiveGrid();
    drawAmbientParticles();
    drawDistantDevice();

    ctx.strokeStyle = CFG.COLORS.rail;
    ctx.lineWidth = 2;
    for (const ry of railYs) {
      ctx.beginPath();
      ctx.moveTo(0, ry);
      ctx.lineTo(VW, ry);
      ctx.stroke();
    }

    drawPlatforms();

    // Solid cyber arena floor
    ctx.save();
    ctx.fillStyle = CFG.COLORS.platformBody;
    ctx.fillRect(0, FLOOR_Y, VW, VH - FLOOR_Y);
    ctx.strokeStyle = CFG.COLORS.phase0;
    ctx.shadowColor = CFG.COLORS.phase0Glow;
    ctx.shadowBlur = 12;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, FLOOR_Y);
    ctx.lineTo(VW, FLOOR_Y);
    ctx.stroke();
    ctx.restore();

    drawPlayerSpawn();
    drawPairedNodes();
    drawHazards();
    drawExitPortal();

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

    const gateTop = railYs[0] - 85;
    const gateBottom = railYs[1] + 55;
    const gateHeight = gateBottom - gateTop;
    const gw = CFG.WORLD.gateWidth;

    for (const g of state.gates) {
      ctx.save();
      ctx.globalAlpha = g.passed ? 0.32 + g.flash * 0.5 : 1;
      ctx.shadowColor = phaseGlow(g.phase);
      ctx.shadowBlur = g.passed ? 10 : 22;
      ctx.fillStyle = phaseColor(g.phase);
      ctx.fillRect(g.x - gw / 2, gateTop, gw, gateHeight);

      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
      ctx.fillRect(g.x - 2, gateTop, 4, gateHeight);

      ctx.fillStyle = phaseColor(g.phase);
      ctx.font = "800 13px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(g.phase === 0 ? "|0⟩" : "|1⟩", g.x, gateTop - 12);
      ctx.restore();
    }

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

    if (state.mode !== "gameover") {
      const pColor = phaseColor(state.player.phase);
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
      ctx.shadowColor = phaseGlow(state.player.phase);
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

    // Floating feedback banner for correct/incorrect node choices
    if (state.feedback.timer > 0) {
      const alpha = Math.min(1, state.feedback.timer * 1.4);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = "800 16px system-ui, sans-serif";
      ctx.textAlign = "center";
      const tw = ctx.measureText(state.feedback.text).width;
      const bw = tw + 36;
      const bx = (vpWidth - bw) / 2;
      const by = 78;
      ctx.fillStyle = "rgba(8, 12, 26, 0.88)";
      ctx.strokeStyle = state.feedback.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, 36, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = state.feedback.color;
      ctx.fillText(state.feedback.text, vpWidth / 2, by + 23);
      ctx.restore();
    }

    // Level 1 Tutorial prompt (one simple instruction at a time + progress)
    if (state.mode === "playing" && state.tutorial.active) {
      const tut = state.tutorial;
      const steps = [
        "Use A / D or ← / → to move",
        "Press SPACE to jump",
        `Click or press E on an N${state.targetPairId} node`,
        `Activate the matching N${state.targetPairId} node to power the Core`,
        "Tutorial Complete!",
      ];
      const msg = steps[Math.min(tut.step, steps.length - 1)];
      const badge = tut.step < 4 ? `STEP ${tut.step + 1}/4` : "DONE";
      const accent = tut.step < 4 ? CFG.COLORS.phase0 : "#4ade80";

      ctx.save();
      ctx.font = "800 13px system-ui, sans-serif";
      const badgeW = ctx.measureText(badge).width + 18;
      ctx.font = "700 14px system-ui, sans-serif";
      const msgW = ctx.measureText(msg).width;
      const pad = 16;
      const bw = badgeW + msgW + pad * 2 + 12;
      const bx = (vpWidth - bw) / 2;
      const by = vpHeight - 62;

      ctx.fillStyle = "rgba(8, 12, 26, 0.88)";
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, 40, 12);
      ctx.fill();
      ctx.stroke();

      // Step progress pill
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.roundRect(bx + 10, by + 9, badgeW, 22, 999);
      ctx.fill();
      ctx.fillStyle = "#050711";
      ctx.font = "800 11px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(badge, bx + 10 + badgeW / 2, by + 24);

      // Single instruction text
      ctx.fillStyle = "#f1f5f9";
      ctx.font = "700 14px system-ui, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(msg, bx + 10 + badgeW + 12, by + 25);
      ctx.restore();
    }

    drawTransitionOverlay();
  }

  function loop(timestamp) {
    if (!state.lastFrame) state.lastFrame = timestamp;
    const dt = Math.min(0.05, (timestamp - state.lastFrame) / 1000);
    state.lastFrame = timestamp;

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // --- Wire Every Button ---
  window.addEventListener("resize", resize);

  // Main menu
  playBtn.addEventListener("click", () => {
    Audio.unlock();
    Audio.playClick();
    startTransition(() => setupLevel(state.currentLevelIndex), "playing");
  });

  levelSelectBtn.addEventListener("click", () => {
    Audio.unlock();
    Audio.playClick();
    showMenuSubpanel("levels");
  });

  controlsBtn.addEventListener("click", () => {
    Audio.unlock();
    Audio.playClick();
    showMenuSubpanel("controls");
  });

  soundBtn.addEventListener("click", () => {
    Audio.unlock();
    Audio.playClick();
    showMenuSubpanel("sound");
  });

  levelsBackBtn.addEventListener("click", () => {
    Audio.playClick();
    showMenuSubpanel("home");
  });

  controlsBackBtn.addEventListener("click", () => {
    Audio.playClick();
    showMenuSubpanel("home");
  });

  soundBackBtn.addEventListener("click", () => {
    Audio.playClick();
    showMenuSubpanel("home");
  });

  soundToggleBtn.addEventListener("click", () => {
    Audio.unlock();
    Audio.toggleMute();
    syncAudioUI();
    Audio.playClick();
  });

  volumeSlider.addEventListener("input", () => {
    Audio.unlock();
    Audio.setVolume(Number(volumeSlider.value) / 100);
    if (Audio.getVolume() > 0 && Audio.isMuted()) {
      Audio.setMuted(false);
    }
    syncAudioUI();
  });

  testSfxBtn.addEventListener("click", () => {
    Audio.unlock();
    Audio.playSwitch(0);
    setTimeout(() => Audio.playOrb(), 120);
  });

  // HUD buttons
  muteBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    Audio.unlock();
    Audio.toggleMute();
    syncAudioUI();
  });

  pauseBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    Audio.unlock();
    pauseGame();
  });

  // Paused overlay
  resumeBtn.addEventListener("click", () => {
    Audio.unlock();
    resumeGame();
  });

  pauseRestartBtn.addEventListener("click", () => {
    Audio.unlock();
    Audio.playClick();
    startTransition(() => setupLevel(state.currentLevelIndex), "playing");
  });

  pauseLevelsBtn.addEventListener("click", () => {
    Audio.unlock();
    Audio.playClick();
    openMenu("levels");
  });

  pauseMenuBtn.addEventListener("click", () => {
    Audio.unlock();
    Audio.playClick();
    openMenu("home");
  });

  // Level Complete overlay
  nextLevelBtn.addEventListener("click", () => {
    Audio.unlock();
    Audio.playClick();
    const nextIdx =
      state.currentLevelIndex < CFG.LEVELS.length - 1 ? state.currentLevelIndex + 1 : 0;
    startTransition(() => setupLevel(nextIdx), "playing");
  });

  completeReplayBtn.addEventListener("click", () => {
    Audio.unlock();
    Audio.playClick();
    startTransition(() => setupLevel(state.currentLevelIndex), "playing");
  });

  completeMenuBtn.addEventListener("click", () => {
    Audio.unlock();
    Audio.playClick();
    openMenu("home");
  });

  // Game Over overlay
  retryBtn.addEventListener("click", () => {
    Audio.unlock();
    Audio.playClick();
    startTransition(() => setupLevel(state.currentLevelIndex), "playing");
  });

  gameOverLevelsBtn.addEventListener("click", () => {
    Audio.unlock();
    Audio.playClick();
    openMenu("levels");
  });

  gameOverMenuBtn.addEventListener("click", () => {
    Audio.unlock();
    Audio.playClick();
    openMenu("home");
  });

  // Touch control bindings
  function bindHold(el, keyName) {
    if (!el) return;
    const down = (e) => {
      e.preventDefault();
      Audio.unlock();
      keys[keyName] = true;
      el.classList.add("active");
    };
    const up = (e) => {
      e.preventDefault();
      keys[keyName] = false;
      el.classList.remove("active");
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("pointerleave", up);
  }

  bindHold(touchLeft, "left");
  bindHold(touchRight, "right");

  if (touchJump) {
    touchJump.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      Audio.unlock();
      jump();
    });
  }

  if (touchAction) {
    touchAction.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      Audio.unlock();
      if (!tryActivateNearbyNode()) {
        switchPhase();
      }
    });
  }

  // Canvas & keyboard input
  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    Audio.unlock();
    if (state.mode !== "playing") return;

    // Convert pointer to virtual arena coordinates to allow clicking directly on nodes
    const rect = canvas.getBoundingClientRect();
    const vx = (e.clientX - rect.left - viewOffsetX) / viewScale;
    const vy = (e.clientY - rect.top - viewOffsetY) / viewScale;

    // Keep nodes anchored to their moving platforms so they never float in mid-air
    const horizBridge = PLATFORMS[1];
    const vertPad = PLATFORMS[4];
    PAIRED_NODES[0].b.x = horizBridge.x + 60;
    PAIRED_NODES[0].b.y = horizBridge.y;
    PAIRED_NODES[1].a.x = horizBridge.x + 250;
    PAIRED_NODES[1].a.y = horizBridge.y;
    PAIRED_NODES[2].a.x = vertPad.x + 100;
    PAIRED_NODES[2].a.y = vertPad.y;

    for (const pair of PAIRED_NODES) {
      if (pair.linked) continue;
      for (const which of ["a", "b"]) {
        if ((which === "a" && pair.aSelected) || (which === "b" && pair.bSelected)) continue;
        const n = pair[which];
        if (Math.hypot(vx - n.x, vy - (n.y - 10)) <= 32) {
          activateNode(pair, which);
          return;
        }
      }
    }
    switchPhase();
  });

  window.addEventListener("blur", () => {
    keys.left = false;
    keys.right = false;
  });

  window.addEventListener("keydown", (e) => {
    if (e.code === "Escape" || e.code === "KeyP") {
      if (state.mode === "playing") pauseGame();
      else if (state.mode === "paused") resumeGame();
      return;
    }
    if (e.code === "KeyM") {
      Audio.unlock();
      Audio.toggleMute();
      syncAudioUI();
      return;
    }
    if (e.code === "ArrowLeft" || e.code === "KeyA") {
      e.preventDefault();
      keys.left = true;
    } else if (e.code === "ArrowRight" || e.code === "KeyD") {
      e.preventDefault();
      keys.right = true;
    } else if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
      e.preventDefault();
      if (!e.repeat) jump();
    } else if (e.code === "KeyE" || e.code === "Enter") {
      e.preventDefault();
      Audio.unlock();
      if (state.mode === "playing" && !e.repeat) {
        tryActivateNearbyNode();
      }
    } else if (e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "KeyQ") {
      e.preventDefault();
      Audio.unlock();
      if (state.mode === "playing" && !e.repeat) {
        switchPhase();
      }
    }
  });

  window.addEventListener("keyup", (e) => {
    if (e.code === "ArrowLeft" || e.code === "KeyA") {
      keys.left = false;
    } else if (e.code === "ArrowRight" || e.code === "KeyD") {
      keys.right = false;
    }
  });

  // Boot
  resize();
  syncAudioUI();
  updateHUD();
  syncOverlays();
  requestAnimationFrame(loop);
})();
