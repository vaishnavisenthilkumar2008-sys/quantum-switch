// Lightweight Web Audio API synthesizer for game sound effects
window.QuantumAudio = (() => {
  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        ctx = new AudioCtx();
      }
    }
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone({ freq, endFreq, duration = 0.08, type = "sine", volume = 0.12 }) {
    if (muted) return;
    const ac = ensureContext();
    if (!ac) return;

    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ac.destination);

    osc.start(now);
    osc.stop(now + duration);
  }

  return {
    unlock() {
      ensureContext();
    },
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    playSwitch(phase) {
      playTone({
        freq: phase === 0 ? 520 : 380,
        endFreq: phase === 0 ? 740 : 280,
        duration: 0.075,
        type: "triangle",
        volume: 0.12,
      });
    },
    playGatePass(combo) {
      const base = 440 + Math.min(combo, 8) * 45;
      playTone({
        freq: base,
        endFreq: base * 1.18,
        duration: 0.09,
        type: "sine",
        volume: 0.09,
      });
    },
    playOrb() {
      playTone({
        freq: 780,
        endFreq: 1180,
        duration: 0.11,
        type: "sine",
        volume: 0.11,
      });
    },
    playCrash() {
      playTone({
        freq: 220,
        endFreq: 55,
        duration: 0.35,
        type: "sawtooth",
        volume: 0.16,
      });
    },
  };
})();
