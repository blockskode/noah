// Audio utility using Web Audio API for procedural sound generation
// No external files needed - all sounds generated programmatically

class GameAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.musicEnabled = true;
    this.sfxEnabled = true;
    this.musicVolume = 0.3;
    this.sfxVolume = 0.5;
    this.currentMusic = null;
    this.engineOscillator = null;
    this.engineGain = null;
  }

  init() {
    if (this.ctx) return;

    this.ctx = new (window.AudioContext || window.webkitAudioContext)();

    // Master gain
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.7;
    this.masterGain.connect(this.ctx.destination);

    // Music channel
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.musicVolume;
    this.musicGain.connect(this.masterGain);

    // SFX channel
    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = this.sfxVolume;
    this.sfxGain.connect(this.masterGain);
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      return this.ctx.resume();
    }
    return Promise.resolve();
  }

  // Helper to play sound when context is ready
  whenReady(callback) {
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().then(callback);
    } else {
      callback();
    }
  }

  // --- Music ---

  startMusic() {
    if (!this.musicEnabled || this.currentMusic) return;
    this.init();

    const startMusicLoop = () => {
      if (!this.ctx || this.currentMusic) return;
      this.createMusicLoop();
    };

    this.whenReady(startMusicLoop);
  }

  createMusicLoop() {
    if (!this.musicEnabled || !this.ctx) return;

    // Create a simple looping synth music
    const now = this.ctx.currentTime;

    // Bass line pattern (simple loop)
    const bassNotes = [65.41, 73.42, 82.41, 73.42]; // C2, D2, E2, D2
    const loopDuration = 4; // 4 seconds per loop

    const loopGain = this.ctx.createGain();
    loopGain.gain.value = 0.15;
    loopGain.connect(this.musicGain);

    // Bass
    bassNotes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      env.gain.setValueAtTime(0, now + i);
      env.gain.linearRampToValueAtTime(0.3, now + i + 0.05);
      env.gain.linearRampToValueAtTime(0.1, now + i + 0.8);
      env.gain.linearRampToValueAtTime(0, now + i + 1);
      osc.connect(env);
      env.connect(loopGain);
      osc.start(now + i);
      osc.stop(now + i + 1);
    });

    // Melody arpeggios
    const melodyNotes = [261.63, 329.63, 392.00, 523.25, 392.00, 329.63]; // C4, E4, G4, C5, G4, E4
    melodyNotes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const startTime = now + (i * 0.5);
      env.gain.setValueAtTime(0, startTime);
      env.gain.linearRampToValueAtTime(0.15, startTime + 0.02);
      env.gain.linearRampToValueAtTime(0.05, startTime + 0.3);
      env.gain.linearRampToValueAtTime(0, startTime + 0.5);
      osc.connect(env);
      env.connect(loopGain);
      osc.start(startTime);
      osc.stop(startTime + 0.5);
    });

    // Hi-hat rhythm
    for (let i = 0; i < 16; i++) {
      const noise = this.ctx.createBufferSource();
      const noiseBuffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.05, this.ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let j = 0; j < data.length; j++) {
        data[j] = Math.random() * 2 - 1;
      }
      noise.buffer = noiseBuffer;

      const hihatGain = this.ctx.createGain();
      const hihatFilter = this.ctx.createBiquadFilter();
      hihatFilter.type = 'highpass';
      hihatFilter.frequency.value = 8000;

      const startTime = now + (i * 0.25);
      hihatGain.gain.setValueAtTime(i % 2 === 0 ? 0.08 : 0.04, startTime);
      hihatGain.gain.linearRampToValueAtTime(0, startTime + 0.05);

      noise.connect(hihatFilter);
      hihatFilter.connect(hihatGain);
      hihatGain.connect(loopGain);
      noise.start(startTime);
    }

    // Schedule next loop
    this.currentMusic = setTimeout(() => this.createMusicLoop(), loopDuration * 1000);
  }

  stopMusic() {
    if (this.currentMusic) {
      clearTimeout(this.currentMusic);
      this.currentMusic = null;
    }
  }

  // --- Sound Effects ---

  playCountdown(number) {
    if (!this.sfxEnabled) return;
    this.init();

    // Resume and play when ready
    const play = () => {
      if (!this.ctx) return;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();

      // Higher pitch for GO (0)
      osc.frequency.value = number === 0 ? 880 : 440;
      osc.type = 'square';

      env.gain.setValueAtTime(0, now);
      env.gain.linearRampToValueAtTime(0.5, now + 0.01);
      env.gain.linearRampToValueAtTime(0.2, now + 0.1);
      env.gain.linearRampToValueAtTime(0, now + (number === 0 ? 0.5 : 0.25));

      osc.connect(env);
      env.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.5);
    };

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().then(play);
    } else {
      play();
    }
  }

  playLapComplete() {
    if (!this.sfxEnabled) return;
    this.init();
    this.resume();

    const now = this.ctx.currentTime;

    // Victory jingle - ascending notes
    const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;

      const startTime = now + i * 0.1;
      env.gain.setValueAtTime(0, startTime);
      env.gain.linearRampToValueAtTime(0.25, startTime + 0.02);
      env.gain.linearRampToValueAtTime(0.1, startTime + 0.15);
      env.gain.linearRampToValueAtTime(0, startTime + 0.3);

      osc.connect(env);
      env.connect(this.sfxGain);
      osc.start(startTime);
      osc.stop(startTime + 0.3);
    });
  }

  playBestLap() {
    if (!this.sfxEnabled) return;
    this.init();
    this.resume();

    const now = this.ctx.currentTime;

    // Exciting fanfare
    const notes = [659.25, 783.99, 987.77, 1174.66, 1318.51]; // E5, G5, B5, D6, E6
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;

      const startTime = now + i * 0.08;
      env.gain.setValueAtTime(0, startTime);
      env.gain.linearRampToValueAtTime(0.2, startTime + 0.02);
      env.gain.linearRampToValueAtTime(0.08, startTime + 0.2);
      env.gain.linearRampToValueAtTime(0, startTime + 0.4);

      osc.connect(env);
      env.connect(this.sfxGain);
      osc.start(startTime);
      osc.stop(startTime + 0.4);
    });
  }

  playCollision() {
    if (!this.sfxEnabled) return;
    this.init();
    this.resume();

    const now = this.ctx.currentTime;

    // Crash sound - noise burst with low frequency
    const noise = this.ctx.createBufferSource();
    const noiseBuffer = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.3, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    noise.buffer = noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2000, now);
    filter.frequency.linearRampToValueAtTime(100, now + 0.3);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.5, now);
    env.gain.linearRampToValueAtTime(0, now + 0.3);

    noise.connect(filter);
    filter.connect(env);
    env.connect(this.sfxGain);
    noise.start(now);
    noise.stop(now + 0.3);

    // Low thump
    const osc = this.ctx.createOscillator();
    const oscEnv = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, now);
    osc.frequency.linearRampToValueAtTime(50, now + 0.1);
    oscEnv.gain.setValueAtTime(0.4, now);
    oscEnv.gain.linearRampToValueAtTime(0, now + 0.15);
    osc.connect(oscEnv);
    oscEnv.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playGameOver() {
    if (!this.sfxEnabled) return;
    this.init();
    this.resume();

    const now = this.ctx.currentTime;

    // Descending sad tones
    const notes = [392.00, 349.23, 329.63, 261.63]; // G4, F4, E4, C4
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;

      const startTime = now + i * 0.25;
      env.gain.setValueAtTime(0, startTime);
      env.gain.linearRampToValueAtTime(0.2, startTime + 0.02);
      env.gain.linearRampToValueAtTime(0.1, startTime + 0.2);
      env.gain.linearRampToValueAtTime(0, startTime + 0.4);

      osc.connect(env);
      env.connect(this.sfxGain);
      osc.start(startTime);
      osc.stop(startTime + 0.4);
    });
  }

  playFinish() {
    if (!this.sfxEnabled) return;
    this.init();
    this.resume();

    const now = this.ctx.currentTime;

    // Victory fanfare
    const melody = [
      { freq: 523.25, time: 0, dur: 0.15 },     // C5
      { freq: 659.25, time: 0.15, dur: 0.15 },  // E5
      { freq: 783.99, time: 0.3, dur: 0.15 },   // G5
      { freq: 1046.50, time: 0.45, dur: 0.4 },  // C6
      { freq: 783.99, time: 0.65, dur: 0.15 },  // G5
      { freq: 1046.50, time: 0.8, dur: 0.5 },   // C6
    ];

    melody.forEach(({ freq, time, dur }) => {
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;

      const startTime = now + time;
      env.gain.setValueAtTime(0, startTime);
      env.gain.linearRampToValueAtTime(0.15, startTime + 0.02);
      env.gain.linearRampToValueAtTime(0.08, startTime + dur * 0.8);
      env.gain.linearRampToValueAtTime(0, startTime + dur);

      osc.connect(env);
      env.connect(this.sfxGain);
      osc.start(startTime);
      osc.stop(startTime + dur);
    });
  }

  playObstacleDodge() {
    if (!this.sfxEnabled) return;
    this.init();
    this.resume();

    const now = this.ctx.currentTime;

    // Quick positive blip
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(800, now);
    osc.frequency.linearRampToValueAtTime(1200, now + 0.05);

    env.gain.setValueAtTime(0, now);
    env.gain.linearRampToValueAtTime(0.15, now + 0.01);
    env.gain.linearRampToValueAtTime(0, now + 0.08);

    osc.connect(env);
    env.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  // Engine sound (continuous)
  startEngine() {
    if (!this.sfxEnabled || this.engineOscillator) return;
    this.init();

    const createEngine = () => {
      if (!this.ctx || this.engineOscillator) return;

      // Create engine sound with multiple oscillators
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.08;
      this.engineGain.connect(this.sfxGain);

      // Base engine rumble
      this.engineOscillator = this.ctx.createOscillator();
      this.engineOscillator.type = 'sawtooth';
      this.engineOscillator.frequency.value = 80;

      // Add some wobble for realism
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.value = 6;
      lfoGain.gain.value = 5;
      lfo.connect(lfoGain);
      lfoGain.connect(this.engineOscillator.frequency);

      // Filter for warmth
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 400;

      this.engineOscillator.connect(filter);
      filter.connect(this.engineGain);

      this.engineOscillator.start();
      lfo.start();

      this.engineLfo = lfo;
      this.engineFilter = filter;
    };

    this.whenReady(createEngine);
  }

  updateEngineSpeed(speed) {
    if (!this.engineOscillator || !this.engineGain) return;

    // Map speed (0-200) to frequency (60-150) and volume (0.05-0.15)
    const normalizedSpeed = Math.min(speed, 200) / 200;
    const freq = 60 + normalizedSpeed * 90;
    const vol = 0.05 + normalizedSpeed * 0.1;

    this.engineOscillator.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.1);
    this.engineGain.gain.setTargetAtTime(vol, this.ctx.currentTime, 0.1);

    if (this.engineFilter) {
      this.engineFilter.frequency.setTargetAtTime(300 + normalizedSpeed * 600, this.ctx.currentTime, 0.1);
    }
  }

  stopEngine() {
    if (this.engineOscillator) {
      this.engineOscillator.stop();
      this.engineOscillator = null;
    }
    if (this.engineLfo) {
      this.engineLfo.stop();
      this.engineLfo = null;
    }
    this.engineGain = null;
    this.engineFilter = null;
  }

  // Volume controls
  setMusicVolume(vol) {
    this.musicVolume = vol;
    if (this.musicGain) {
      this.musicGain.gain.value = vol;
    }
  }

  setSfxVolume(vol) {
    this.sfxVolume = vol;
    if (this.sfxGain) {
      this.sfxGain.gain.value = vol;
    }
  }

  toggleMusic() {
    this.musicEnabled = !this.musicEnabled;
    if (!this.musicEnabled) {
      this.stopMusic();
    }
    return this.musicEnabled;
  }

  toggleSfx() {
    this.sfxEnabled = !this.sfxEnabled;
    if (!this.sfxEnabled) {
      this.stopEngine();
    }
    return this.sfxEnabled;
  }

  // Cleanup
  dispose() {
    this.stopMusic();
    this.stopEngine();
    if (this.ctx) {
      this.ctx.close();
      this.ctx = null;
    }
  }
}

// Singleton instance
const gameAudio = new GameAudio();

export default gameAudio;
