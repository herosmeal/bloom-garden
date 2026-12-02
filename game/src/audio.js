// Synthesized sound, WebAudio only: no audio files, no network. Every effect is a
// short oscillator blip, so the game stays silent until the player first interacts
// (browsers require a gesture before audio starts) and stays quiet when muted.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, gain, when = 0, slideTo = 0) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      if (ac.state === 'suspended') void ac.resume();
      const t0 = ac.currentTime + when;
      const osc = ac.createOscillator();
      const amp = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo > 0) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      amp.gain.setValueAtTime(0.0001, t0);
      amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
      amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(amp).connect(ac.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch {
      // Audio is decoration: never let it break the game.
    }
  }

  return {
    get muted() { return muted; },
    toggleMute() { muted = !muted; return muted; },
    unlock() { ensure(); },
    click() { tone(660, 0.06, 'sine', 0.08); },
    plant() { tone(392, 0.12, 'triangle', 0.12, 0, 523); },
    water() { tone(880, 0.18, 'sine', 0.07, 0, 440); tone(1174, 0.14, 'sine', 0.05, 0.05, 660); },
    harvest() { tone(523, 0.1, 'triangle', 0.12); tone(659, 0.1, 'triangle', 0.12, 0.08); tone(784, 0.16, 'triangle', 0.12, 0.16); },
    coin() { tone(988, 0.09, 'square', 0.05); tone(1319, 0.18, 'square', 0.05, 0.07); },
    error() { tone(160, 0.16, 'sawtooth', 0.06, 0, 110); },
    pest() { tone(220, 0.1, 'square', 0.06, 0, 330); },
    day() { tone(440, 0.12, 'sine', 0.09); tone(554, 0.12, 'sine', 0.09, 0.1); },
    win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.11, i * 0.12)); },
  };
}
