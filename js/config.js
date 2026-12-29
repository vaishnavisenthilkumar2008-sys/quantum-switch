// Game configuration and tunable constants
window.QuantumConfig = {
  STORAGE_KEY: "quantum_switch_best_score",

  COLORS: {
    bgTop: "#060a14",
    bgBottom: "#0b1224",
    grid: "rgba(148, 163, 184, 0.06)",
    rail: "rgba(148, 163, 184, 0.22)",
    phase0: "#22d3ee",
    phase0Glow: "rgba(34, 211, 238, 0.45)",
    phase1: "#f43f5e",
    phase1Glow: "rgba(244, 63, 94, 0.45)",
    orb: "#facc15",
    orbGlow: "rgba(250, 204, 21, 0.45)",
    text: "#e2e8f0",
  },

  PLAYER: {
    xRatio: 0.22,
    radius: 16,
    railLerpSpeed: 16,
    trailLength: 18,
  },

  WORLD: {
    baseSpeed: 310,       // pixels per second
    maxSpeed: 640,
    speedAccel: 8,        // px/s gained per second played
    gateWidth: 22,
    minSpawnInterval: 0.72,
    maxSpawnInterval: 1.45,
    orbRadius: 10,
    orbChance: 0.65,
  },

  POINTS: {
    gateBase: 10,
    orbBonus: 25,
    comboStep: 5,         // gates per combo tier
    maxCombo: 8,
  },
};
