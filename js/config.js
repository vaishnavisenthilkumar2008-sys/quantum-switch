// Game configuration, arena layout, and level definitions
window.QuantumConfig = {
  STORAGE_KEY: "quantum_switch_best_score",
  PROGRESS_KEY: "quantum_switch_completed_levels",
  AUDIO_KEY: "quantum_switch_audio_settings",

  ARENA: {
    width: 1280,
    height: 720,
    railYs: [300, 470],
    playerX: 280,
  },

  COLORS: {
    bgTop: "#04060f",
    bgMid: "#090d1f",
    bgBottom: "#100a24",
    grid: "rgba(34, 211, 238, 0.06)",
    gridViolet: "rgba(168, 85, 247, 0.05)",
    platformBody: "#0d1326",
    platformTop: "#17203b",
    platformEdge: "rgba(148, 163, 184, 0.18)",
    rail: "rgba(148, 163, 184, 0.2)",
    phase0: "#22d3ee",       // Cyan |0>
    phase0Glow: "rgba(34, 211, 238, 0.55)",
    phase1: "#a855f7",       // Violet |1>
    phase1Glow: "rgba(168, 85, 247, 0.55)",
    orb: "#38bdf8",
    orbGlow: "rgba(56, 189, 248, 0.55)",
    text: "#f1f5f9",
  },

  PLAYER: {
    width: 34,
    height: 34,
    radius: 17,
    moveSpeed: 460,
    accel: 3000,
    friction: 2400,
    airControl: 0.95,
    gravity: 1500,
    maxFallSpeed: 980,
    jumpVelocity: -920,   // ~282px peak height, ~565px max distance (clears 492 -> 228 easily)
    railLerpSpeed: 16,
    trailLength: 18,
  },

  WORLD: {
    gateWidth: 22,
    orbRadius: 10,
    orbChance: 0.65,
  },

  POINTS: {
    gateBase: 10,
    orbBonus: 25,
    comboStep: 4,
    maxCombo: 8,
  },

  LEVELS: [
    { id: 1, name: "Calibration", targetGates: 8,  baseSpeed: 290, maxSpeed: 370, speedAccel: 6,  minInterval: 1.05, maxInterval: 1.45 },
    { id: 2, name: "Phase Drift", targetGates: 12, baseSpeed: 330, maxSpeed: 430, speedAccel: 7,  minInterval: 0.92, maxInterval: 1.32 },
    { id: 3, name: "Dual Relay",  targetGates: 16, baseSpeed: 370, maxSpeed: 490, speedAccel: 8,  minInterval: 0.84, maxInterval: 1.20 },
    { id: 4, name: "Flux Surge",  targetGates: 20, baseSpeed: 410, maxSpeed: 560, speedAccel: 9,  minInterval: 0.76, maxInterval: 1.08 },
    { id: 5, name: "Singularity", targetGates: 25, baseSpeed: 455, maxSpeed: 640, speedAccel: 10, minInterval: 0.68, maxInterval: 0.96 },
  ],
};
