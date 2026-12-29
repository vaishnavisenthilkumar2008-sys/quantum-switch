// Lightweight Web Audio API synthesizer with mute and volume persistence
window.QuantumAudio = (() => {
  const AUDIO_KEY = (window.QuantumConfig && window.QuantumConfig.AUDIO_KEY) || "quantum_switch_audio_settings";
  let ctx = null;
  let muted = false;
  let volume = 0.8;

  // Load saved audio preferences
  try {
    const raw = localStorage.getItem(AUDIO_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (typeof parsed.muted === "boolean") muted = parsed.muted;
      if (typeof parsed.volume === "number" && parsed.volume >= 0 && parsed.volume <= 1) {
        volume = parsed.volume;
      }
    }
  } catch {
    // Ignore storage errors
  }

  function save() {
    try {
      localStorage.setItem(AUDIO_KEY, JSON.stringify({ muted, volume }));
    } catch {
      // Ignore storage errors
    }
  }

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone({ freq, endFreq, duration = 0.08, type = "sine", gainScale = 0.14 }) {
    if (muted || volume <= 0) return;
    const ac = ensureContext();
    if (!ac) return;

    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    const peak = Math.max(0.002, gainScale * volume);

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  return {
    unlock() { ensureContext(); },
    isMuted() { return muted; },
    getVolume() { return volume; },
    setVolume(v) {
      volume = Math.max(0, Math.min(1, v));
      save();
      return volume;
    },
    toggleMute() {
      muted = !muted;
      save();
      return muted;
    },
    setMuted(flag) {
      muted = Boolean(flag);
      save();
      return muted;
    },
    playClick() {
      playTone({ freq: 620, endFreq: 480, duration: 0.05, type: "sine", gainScale: 0.10 });
    },
    playJump() {
      playTone({ freq: 240, endFreq: 460, duration: 0.09, type: "triangle", gainScale: 0.10 });
    },
    playNodeSelect(phase) {
      playTone({
        freq: phase === 0 ? 580 : 420,
        endFreq: phase === 0 ? 780 : 560,
        duration: 0.08,
        type: "sine",
        gainScale: 0.12,
      });
    },
    playNodeLink() {
      playTone({ freq: 520, endFreq: 880, duration: 0.12, type: "triangle", gainScale: 0.14 });
      setTimeout(() => playTone({ freq: 780, endFreq: 1040, duration: 0.14, type: "sine", gainScale: 0.12 }), 90);
    },
    playSwitch(phase) {
      playTone({
        freq: phase === 0 ? 520 : 380,
        endFreq: phase === 0 ? 740 : 280,
        duration: 0.075,
        type: "triangle",
        gainScale: 0.15,
      });
    },
    playGatePass(combo) {
      const base = 440 + Math.min(combo, 8) * 45;
      playTone({ freq: base, endFreq: base * 1.18, duration: 0.09, type: "sine", gainScale: 0.11 });
    },
    playOrb() {
      playTone({ freq: 780, endFreq: 1180, duration: 0.11, type: "sine", gainScale: 0.14 });
    },
    playLevelComplete() {
      playTone({ freq: 523, endFreq: 659, duration: 0.14, type: "triangle", gainScale: 0.16 });
      setTimeout(() => playTone({ freq: 659, endFreq: 784, duration: 0.14, type: "triangle", gainScale: 0.16 }), 120);
      setTimeout(() => playTone({ freq: 784, endFreq: 1046, duration: 0.24, type: "sine", gainScale: 0.18 }), 240);
    },
    playCrash() {
      playTone({ freq: 220, endFreq: 55, duration: 0.35, type: "sawtooth", gainScale: 0.18 });
    },
  };
})();
