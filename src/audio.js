// Procedural 3D Stereo Horror Audio Engine using Web Audio API

export class HorrorAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.ambGain = null;
    this.noiseBuffer = null;
    this.droneOsc = null;
    this.droneGain = null;
    this.droneFilter = null;

    this.settings = {
      master: 0.85,
      sfx: 0.9,
      ambience: 0.8
    };

    this.listenMode = false;
    this.heartbeatTimer = 0;
    this.muted = false;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();
    this.ambGain = this.ctx.createGain();

    this.sfxGain.connect(this.masterGain);
    this.ambGain.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    this.applySettings(this.settings);
    this._createNoiseBuffer();
    this._startAmbientDrone();
  }

  applySettings(settings) {
    this.settings = { ...this.settings, ...settings };
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.settings.master, now, 0.05);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfx, now, 0.05);
    this.ambGain.gain.setTargetAtTime(this.settings.ambience, now, 0.05);
  }

  setListenMode(active) {
    this.listenMode = active;
    if (!this.ctx || !this.droneFilter) return;
    const now = this.ctx.currentTime;
    // Slightly duck drone & brighten room tone when focusing on sounds
    this.droneFilter.frequency.setTargetAtTime(active ? 190 : 95, now, 0.15);
    if (active) {
      this._playTone(540, 280, 0.12, 'sine', 0.08, 0, this.sfxGain);
    }
  }

  _createNoiseBuffer() {
    const length = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  _startAmbientDrone() {
    if (!this.ctx) return;
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc1.type = 'sawtooth';
    osc1.frequency.value = 41;
    osc2.type = 'triangle';
    osc2.frequency.value = 61.5;

    filter.type = 'lowpass';
    filter.frequency.value = 95;
    filter.Q.value = 3;

    gain.gain.value = 0.08;

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.ambGain);

    osc1.start();
    osc2.start();

    this.droneOsc = [osc1, osc2];
    this.droneFilter = filter;
    this.droneGain = gain;
  }

  setAmbienceActive(active) {
    if (!this.ctx || !this.droneGain) return;
    this.droneGain.gain.setTargetAtTime(active ? 0.085 : 0.025, this.ctx.currentTime, 0.3);
  }

  computeSpatial(sx, sy, lx, ly, maxDist = 620) {
    const dx = sx - lx;
    const dy = sy - ly;
    const dist = Math.hypot(dx, dy);
    const effectiveMax = this.listenMode ? maxDist * 1.45 : maxDist;
    if (dist >= effectiveMax) return { gain: 0, pan: 0, dist };

    const norm = 1 - dist / effectiveMax;
    const gain = Math.pow(norm, 1.35) * (this.listenMode ? 1.45 : 1.0);
    // Top-down stereo pan: left/right relative to camera screen X
    const pan = Math.max(-0.95, Math.min(0.95, dx / 260));
    return { gain: Math.min(1.3, gain), pan, dist };
  }

  _createPanner(pan) {
    if (this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      return p;
    }
    return null;
  }

  _connectOutput(node, pan, bus = this.sfxGain) {
    const panner = this._createPanner(pan);
    if (panner) {
      node.connect(panner);
      panner.connect(bus);
    } else {
      node.connect(bus);
    }
  }

  _playTone(freqStart, freqEnd, dur, type, vol, pan = 0, bus = this.sfxGain) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + dur);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(gain);
    this._connectOutput(gain, pan, bus);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  _playNoise(dur, filterType, freqStart, freqEnd, q, vol, pan = 0, bus = this.sfxGain) {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + dur);
    }
    filter.Q.value = q;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + Math.min(0.04, dur * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    this._connectOutput(gain, pan, bus);
    src.start(now, Math.random() * 0.8, dur + 0.05);
  }

  playFlashlightClick(on) {
    this.init();
    if (!this.ctx) return;
    this._playTone(on ? 1550 : 1120, on ? 720 : 480, 0.045, 'square', 0.14);
    this._playNoise(0.035, 'highpass', 1800, 1400, 1, 0.12);
  }

  playFootstep(surface = 'concrete', isSprinting = false, isSneaking = false) {
    if (!this.ctx) return;
    const baseVol = isSneaking ? 0.045 : isSprinting ? 0.22 : 0.11;
    const jitter = (Math.random() - 0.5) * 18;
    if (surface === 'puddle') {
      this._playNoise(0.16, 'bandpass', 1100 + jitter * 8, 420, 1.5, baseVol * 1.45);
      this._playTone(340 + jitter, 140, 0.09, 'sine', baseVol * 0.6);
    } else if (surface === 'track') {
      this._playTone(210 + jitter, 90, 0.06, 'triangle', baseVol * 0.9);
      this._playNoise(0.05, 'bandpass', 900, 600, 2, baseVol * 0.7);
    } else {
      this._playTone(105 + jitter * 0.4, 48, 0.065, 'sine', baseVol);
      this._playNoise(0.06, 'lowpass', 650, 260, 1, baseVol * 0.75);
    }
  }

  playMonsterStep(sx, sy, lx, ly, isDragging = false) {
    if (!this.ctx) return;
    const { gain, pan } = this.computeSpatial(sx, sy, lx, ly, 660);
    if (gain <= 0.01) return;
    // Heavy dull thud + claw scrape
    this._playTone(78, 32, 0.16, 'sine', 0.32 * gain, pan);
    if (isDragging) {
      this._playNoise(0.24, 'bandpass', 540, 280, 3.2, 0.18 * gain, pan);
    }
  }

  playMonsterBreath(sx, sy, lx, ly, agitated = false) {
    if (!this.ctx) return;
    const { gain, pan } = this.computeSpatial(sx, sy, lx, ly, 580);
    if (gain <= 0.01) return;
    const dur = agitated ? 0.42 : 0.7;
    const f1 = agitated ? 480 : 280;
    const f2 = agitated ? 210 : 140;
    this._playNoise(dur, 'bandpass', f1, f2, 4.5, (agitated ? 0.24 : 0.15) * gain, pan, this.ambGain);
    this._playTone(agitated ? 115 : 82, 60, dur * 0.75, 'sawtooth', 0.05 * gain, pan, this.ambGain);
  }

  playWhisper(sx, sy, lx, ly) {
    if (!this.ctx) return;
    const { gain, pan } = this.computeSpatial(sx, sy, lx, ly, 650);
    const finalGain = Math.max(0.09, gain);
    this._playNoise(0.75, 'bandpass', 1650, 920, 6.5, 0.14 * finalGain, pan, this.ambGain);
    setTimeout(() => {
      if (this.ctx) {
        this._playNoise(0.55, 'bandpass', 1200, 1950, 7, 0.11 * finalGain, pan * 0.7, this.ambGain);
      }
    }, 240);
  }

  playWaterDrip(sx, sy, lx, ly) {
    if (!this.ctx) return;
    const { gain, pan } = this.computeSpatial(sx, sy, lx, ly, 520);
    if (gain <= 0.015) return;
    const base = 1150 + Math.random() * 450;
    this._playTone(base, base * 1.45, 0.075, 'sine', 0.09 * gain, pan, this.ambGain);
  }

  playDoorCreak(sx, sy, lx, ly) {
    if (!this.ctx) return;
    const { gain, pan } = this.computeSpatial(sx, sy, lx, ly, 620);
    const g = Math.max(0.25, gain);
    this._playTone(230, 145, 0.55, 'sawtooth', 0.09 * g, pan);
    this._playTone(347, 290, 0.48, 'triangle', 0.06 * g, pan);
  }

  playLockerLatch() {
    if (!this.ctx) return;
    this._playTone(420, 180, 0.08, 'square', 0.12);
    this._playNoise(0.07, 'bandpass', 1200, 700, 2, 0.1);
  }

  playPickup(type = 'battery') {
    if (!this.ctx) return;
    if (type === 'battery') {
      this._playTone(520, 880, 0.14, 'sine', 0.16);
    } else if (type === 'key') {
      this._playTone(1200, 1520, 0.09, 'triangle', 0.16);
      setTimeout(() => this._playTone(1580, 1920, 0.12, 'triangle', 0.14), 70);
    } else if (type === 'note') {
      this._playNoise(0.14, 'highpass', 1200, 2200, 1, 0.14);
    } else {
      this._playTone(440, 660, 0.16, 'sine', 0.15);
    }
  }

  playStinger(type = 'chase') {
    if (!this.ctx) return;
    if (type === 'chase') {
      this._playTone(130, 52, 0.65, 'sawtooth', 0.24, 0);
      this._playTone(195, 290, 0.5, 'sawtooth', 0.16, -0.3);
      this._playNoise(0.55, 'bandpass', 950, 320, 2, 0.22, 0.2);
    } else if (type === 'hurt') {
      this._playTone(160, 42, 0.32, 'sawtooth', 0.3);
      this._playNoise(0.28, 'lowpass', 800, 180, 1, 0.28);
    } else if (type === 'unlock') {
      this._playTone(320, 640, 0.22, 'triangle', 0.18);
    } else if (type === 'checkpoint') {
      this._playTone(420, 630, 0.28, 'sine', 0.12);
    } else if (type === 'victory') {
      this._playTone(330, 440, 0.35, 'triangle', 0.15);
      setTimeout(() => this._playTone(440, 660, 0.5, 'triangle', 0.16), 160);
    } else if (type === 'death') {
      this._playTone(110, 30, 1.1, 'sawtooth', 0.32);
      this._playNoise(0.9, 'lowpass', 700, 120, 1, 0.28);
    }
  }

  updateHeartbeat(dt, dangerLevel) {
    if (!this.ctx || dangerLevel <= 0.08) {
      this.heartbeatTimer = 0;
      return;
    }
    const bpm = 62 + dangerLevel * 102; // 62 .. 164 BPM
    const interval = 60 / bpm;
    this.heartbeatTimer -= dt;
    if (this.heartbeatTimer <= 0) {
      this.heartbeatTimer = interval;
      const vol = 0.09 + dangerLevel * 0.24;
      this._playTone(58, 32, 0.11, 'sine', vol);
      setTimeout(() => {
        if (this.ctx) this._playTone(50, 28, 0.13, 'sine', vol * 0.72);
      }, 135);
    }
  }
}
