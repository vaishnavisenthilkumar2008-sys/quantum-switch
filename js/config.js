// Game configuration and tunable constants for the Dark Cyber Arena
window.QuantumConfig = {
  STORAGE_KEY: "quantum_switch_best_score",

  // Virtual scene coordinates scaled cleanly to any desktop or mobile viewport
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
    radius: 17,
    railLerpSpeed: 16,
    trailLength: 18,
  },

  WORLD: {
    baseSpeed: 310,
    maxSpeed: 640,
    speedAccel: 8,
    gateWidth: 22,
    minSpawnInterval: 0.72,
    maxSpawnInterval: 1.45,
    orbRadius: 10,
    orbChance: 0.65,
  },

  POINTS: {
    gateBase: 10,
    orbBonus: 25,
    comboStep: 5,
    maxCombo: 8,
  },
};
