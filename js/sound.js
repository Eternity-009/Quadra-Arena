/**
 * QUADRA ARENA v3.0.0 — Procedural Royal-Arcade Audio & 3-Track BGM Sequencer
 * 100% original Web Audio synthesis (zero external audio files, works offline):
 *   1. Royal Groove (Default) — Upbeat Ludo-style marimba/kalimba melody, bass & snappy percussion
 *   2. Neon Phonk — Energetic arcade synthwave bassline, metallic lead hook & punchy drums
 *   3. Sakura Lo-Fi — Dreamy Japanese pentatonic koto/music-box melody & chill beat
 */

export const BGM_TRACKS = [
  { id: 'royal_groove', name: 'Royal Groove', bpm: 124 },
  { id: 'neon_phonk', name: 'Neon Phonk', bpm: 128 },
  { id: 'sakura_chill', name: 'Sakura Lo-Fi', bpm: 102 },
  { id: 'cartoon_boing', name: 'Cartoon Boing', bpm: 132 },
  { id: 'duck_quack', name: 'Duck Quack', bpm: 120 },
  { id: 'silly_kazoo', name: 'Silly Kazoo', bpm: 126 },
  { id: 'cyber_pulse', name: 'Cyber Pulse', bpm: 130 },
  { id: 'arcade_hero', name: 'Arcade Hero', bpm: 136 },
  { id: 'boss_rush', name: 'Boss Rush', bpm: 138 },
  { id: 'retro_synth', name: 'Retro Synth', bpm: 116 },
];

class SoundManager {
  constructor() {
    this.ctx = null;
    this.masterMuted = false;
    this.sfxVolume = 0.78;
    this.musicVolume = 0.42;
    this.trackId = 'royal_groove';
    this.musicTimer = null;
    this.musicStep = 0;
    this.musicPlaying = false;
    this._noiseBuf = null;
    this._wasPlayingBeforeHidden = false;
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this._wasPlayingBeforeHidden = this.musicPlaying;
          if (this.musicPlaying) this.stopMusic();
        } else if (this._wasPlayingBeforeHidden && !this.masterMuted && this.musicVolume > 0.01) {
          this._wasPlayingBeforeHidden = false;
          this.unlock();
          this.startMusic();
        }
      });
    }
  }

  configure({ masterMuted, sfxVolume, musicVolume, musicTrack }) {
    if (typeof masterMuted === 'boolean') this.masterMuted = masterMuted;
    if (typeof sfxVolume === 'number') this.sfxVolume = Math.max(0, Math.min(1, sfxVolume));
    if (typeof musicVolume === 'number') this.musicVolume = Math.max(0, Math.min(1, musicVolume));
    if (musicTrack && BGM_TRACKS.some((t) => t.id === musicTrack)) {
      const changed = this.trackId !== musicTrack;
      this.trackId = musicTrack;
      if (changed && this.musicPlaying) {
        this.stopMusic();
        this.startMusic();
        return;
      }
    }

    if (this.masterMuted || this.musicVolume <= 0.01) {
      this.stopMusic();
    } else if (this.ctx && this.ctx.state === 'running' && !this.musicPlaying) {
      this.startMusic();
    }
  }

  unlock() {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().then(() => {
        if (!this.masterMuted && this.musicVolume > 0.01 && !this.musicPlaying) {
          this.startMusic();
        }
      }).catch(() => {});
    }
    if (!this.masterMuted && this.musicVolume > 0.01 && !this.musicPlaying) {
      this.startMusic();
    }
  }

  _getNoiseBuffer() {
    if (this._noiseBuf || !this.ctx) return this._noiseBuf;
    const len = Math.floor(this.ctx.sampleRate * 0.25);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this._noiseBuf = buf;
    return buf;
  }

  _tone(freq, duration, { type = 'sine', gain = 0.2, delay = 0, endFreq = null, isMusic = false, filterFreq = null } = {}) {
    if (this.masterMuted || !this.ctx || this.ctx.state !== 'running' || !freq) return;
    const volScale = isMusic ? this.musicVolume : this.sfxVolume;
    const peak = gain * volScale;
    if (peak <= 0.001) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), now + duration);
    }

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peak, now + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    if (filterFreq) {
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(filterFreq, now);
      osc.connect(flt);
      flt.connect(env);
    } else {
      osc.connect(env);
    }

    env.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  /* ---------- DRUM & PERCUSSION SYNTH FOR DOPE BGM ---------- */

  _kick(gain = 0.28) {
    this._tone(135, 0.14, { type: 'sine', gain, endFreq: 42, isMusic: true });
  }

  _hat(gain = 0.06, open = false) {
    if (this.masterMuted || !this.ctx || this.ctx.state !== 'running') return;
    const vol = gain * this.musicVolume;
    if (vol <= 0.001) return;
    const buf = this._getNoiseBuffer();
    if (!buf) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 6500;
    const env = this.ctx.createGain();
    const dur = open ? 0.11 : 0.038;
    env.gain.setValueAtTime(vol, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(hp);
    hp.connect(env);
    env.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.01);
  }

  _snare(gain = 0.12) {
    this._tone(195, 0.08, { type: 'triangle', gain: gain * 0.7, endFreq: 110, isMusic: true });
    if (this.masterMuted || !this.ctx || this.ctx.state !== 'running') return;
    const vol = gain * this.musicVolume;
    if (vol <= 0.001) return;
    const buf = this._getNoiseBuffer();
    if (!buf) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2100;
    bp.Q.value = 0.9;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(vol, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    src.connect(bp);
    bp.connect(env);
    env.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.12);
  }

  _marimba(freq, dur = 0.22, gain = 0.18) {
    if (!freq) return;
    this._tone(freq, dur, { type: 'sine', gain, isMusic: true });
    this._tone(freq * 2, dur * 0.45, { type: 'triangle', gain: gain * 0.35, isMusic: true });
  }

  /* ---------- 3-TRACK BGM SEQUENCER ---------- */

  _stepRoyalGroove(s) {
    const i = s % 32;
    // Catchy upbeat royal marimba melody (C major / A minor bounce)
    const melody = [
      523.25, 0, 659.25, 783.99, 0, 659.25, 880, 783.99,
      659.25, 0, 523.25, 587.33, 659.25, 0, 523.25, 0,
      440, 0, 523.25, 659.25, 0, 587.33, 659.25, 783.99,
      880, 0, 783.99, 659.25, 587.33, 0, 523.25, 0,
    ];
    // Bouncy royal bassline
    const bass = [
      130.81, 0, 0, 130.81, 0, 0, 196, 0,
      174.61, 0, 0, 174.61, 0, 0, 196, 0,
      110, 0, 0, 110, 0, 0, 164.81, 0,
      146.83, 0, 196, 0, 196, 0, 130.81, 0,
    ];
    // Chord plucks on off-beats
    const chords = [
      [261.63, 329.63], [261.63, 392], [220, 261.63], [196, 293.66],
    ];
    if (melody[i]) this._marimba(melody[i], 0.22, 0.2);
    if (bass[i]) this._tone(bass[i], 0.2, { type: 'triangle', gain: 0.22, isMusic: true, filterFreq: 480 });
    if (i % 4 === 2) {
      const ch = chords[Math.floor(i / 8) % chords.length];
      ch.forEach((n) => this._tone(n, 0.14, { type: 'triangle', gain: 0.08, isMusic: true, filterFreq: 1400 }));
    }
    if (i % 4 === 0) this._kick(0.26);
    if (i % 8 === 4) this._snare(0.11);
    if (i % 2 === 1) this._hat(0.055, i % 8 === 7);
  }

  _stepNeonPhonk(s) {
    const i = s % 32;
    // Driving dark-arcade phonk hook (E minor)
    const hook = [
      659.25, 0, 783.99, 0, 659.25, 587.33, 659.25, 0,
      987.77, 0, 783.99, 0, 659.25, 0, 493.88, 0,
      659.25, 0, 783.99, 880, 783.99, 0, 659.25, 587.33,
      493.88, 0, 587.33, 659.25, 0, 493.88, 0, 0,
    ];
    const sub = [
      82.41, 0, 82.41, 0, 98, 0, 82.41, 0,
      73.42, 0, 73.42, 0, 98, 0, 110, 0,
      65.41, 0, 65.41, 0, 73.42, 0, 82.41, 0,
      98, 0, 98, 0, 110, 0, 82.41, 0,
    ];
    if (hook[i]) this._tone(hook[i], 0.16, { type: 'sawtooth', gain: 0.11, isMusic: true, filterFreq: 2200 });
    if (sub[i]) this._tone(sub[i], 0.22, { type: 'sawtooth', gain: 0.2, isMusic: true, filterFreq: 320 });
    if (i % 4 === 0 || i % 16 === 10) this._kick(0.3);
    if (i % 8 === 4) this._snare(0.15);
    this._hat(i % 2 === 0 ? 0.04 : 0.07, i % 8 === 6);
  }

  _stepSakuraChill(s) {
    const i = s % 32;
    // Japanese Hirajoshi pentatonic (D, E, F, A, Bb)
    const koto = [
      587.33, 0, 659.25, 698.46, 0, 880, 0, 698.46,
      659.25, 0, 587.33, 0, 466.16, 0, 440, 0,
      587.33, 0, 880, 932.33, 0, 880, 698.46, 0,
      659.25, 587.33, 440, 0, 587.33, 0, 0, 0,
    ];
    const pad = [146.83, 116.54, 110, 146.83];
    if (koto[i]) {
      this._tone(koto[i], 0.34, { type: 'triangle', gain: 0.17, isMusic: true, filterFreq: 2600 });
      this._tone(koto[i] * 2, 0.14, { type: 'sine', gain: 0.06, isMusic: true });
    }
    if (i % 8 === 0) {
      const root = pad[Math.floor(i / 8) % pad.length];
      this._tone(root, 0.9, { type: 'sine', gain: 0.16, isMusic: true });
      this._tone(root * 1.5, 0.85, { type: 'sine', gain: 0.08, isMusic: true });
    }
    if (i % 8 === 0 || i % 16 === 10) this._kick(0.2);
    if (i % 8 === 4) this._snare(0.08);
    if (i % 2 === 0) this._hat(0.035, false);
  }

  _stepCartoonBoing(s) {
    const i = s % 32;
    // Playful slapstick cartoon melody + springy boings
    const xylo = [
      523.25, 659.25, 783.99, 0, 1046.5, 0, 783.99, 659.25,
      587.33, 698.46, 880, 0, 783.99, 0, 0, 0,
      523.25, 659.25, 783.99, 880, 1046.5, 0, 880, 783.99,
      659.25, 587.33, 523.25, 0, 783.99, 0, 523.25, 0,
    ];
    const tuba = [130.81, 0, 196, 0, 146.83, 0, 196, 0];
    if (xylo[i]) this._marimba(xylo[i], 0.14, 0.2);
    if (i % 4 === 0) this._tone(tuba[Math.floor(i / 4) % tuba.length], 0.22, { type: 'sawtooth', gain: 0.16, isMusic: true, filterFreq: 380 });
    // Springy rubber boing on comical accents
    if (i === 5 || i === 14 || i === 21 || i === 30) {
      this._tone(190, 0.24, { type: 'sine', gain: 0.22, endFreq: 560, isMusic: true });
      this._tone(540, 0.18, { type: 'triangle', gain: 0.14, delay: 0.08, endFreq: 260, isMusic: true });
    }
    if (i % 4 === 0) this._kick(0.2);
    if (i % 4 === 2) this._snare(0.11);
  }

  _stepDuckQuack(s) {
    const i = s % 32;
    // Funny nasal duck-quack formant rhythm + bouncy polka bass
    const quackPattern = [
      392, 392, 0, 440, 0, 392, 0, 329.63,
      349.23, 349.23, 0, 392, 0, 329.63, 0, 0,
      440, 440, 0, 523.25, 0, 440, 392, 349.23,
      392, 0, 329.63, 0, 261.63, 0, 0, 0,
    ];
    const bass = [130.81, 0, 196, 0, 174.61, 0, 196, 0];
    if (quackPattern[i]) {
      const f = quackPattern[i];
      this._tone(f, 0.13, { type: 'sawtooth', gain: 0.15, endFreq: f * 0.78, isMusic: true, filterFreq: 1350 });
      this._tone(f * 1.5, 0.09, { type: 'square', gain: 0.06, endFreq: f * 1.1, isMusic: true, filterFreq: 1600 });
    }
    if (i % 2 === 0) this._tone(bass[Math.floor(i / 2) % bass.length], 0.15, { type: 'triangle', gain: 0.2, isMusic: true, filterFreq: 420 });
    if (i % 4 === 0) this._kick(0.22);
    if (i % 4 === 2) this._snare(0.12);
    if (i % 2 === 1) this._hat(0.05, false);
  }

  _stepSillyKazoo(s) {
    const i = s % 32;
    // Quirky buzzing kazoo melody + comical slide-whistle pops
    const kazoo = [
      587.33, 0, 659.25, 587.33, 523.25, 0, 440, 0,
      523.25, 587.33, 659.25, 0, 783.99, 0, 659.25, 0,
      880, 0, 783.99, 659.25, 587.33, 0, 523.25, 0,
      587.33, 659.25, 523.25, 0, 440, 0, 523.25, 0,
    ];
    if (kazoo[i]) {
      this._tone(kazoo[i], 0.17, { type: 'sawtooth', gain: 0.12, isMusic: true, filterFreq: 1900 });
      this._tone(kazoo[i] * 0.5, 0.17, { type: 'square', gain: 0.05, isMusic: true, filterFreq: 900 });
    }
    // Slide-whistle swoop at bar ends
    if (i === 15) this._tone(420, 0.22, { type: 'sine', gain: 0.16, endFreq: 1120, isMusic: true });
    if (i === 31) this._tone(1040, 0.22, { type: 'sine', gain: 0.16, endFreq: 380, isMusic: true });
    if (i % 4 === 0 || i % 8 === 6) this._kick(0.22);
    if (i % 8 === 4) this._snare(0.11);
    if (i % 2 === 1) this._hat(0.05, i % 8 === 7);
  }

  _stepCyberPulse(s) {
    const i = s % 32;
    const arp = [
      220, 329.63, 440, 659.25, 440, 329.63, 261.63, 392,
      293.66, 440, 587.33, 880, 587.33, 440, 329.63, 493.88,
      220, 329.63, 440, 659.25, 523.25, 392, 261.63, 392,
      196, 293.66, 392, 587.33, 493.88, 392, 329.63, 246.94,
    ];
    this._tone(arp[i], 0.14, { type: 'sawtooth', gain: 0.11, isMusic: true, filterFreq: 1850 });
    if (i % 4 === 0) this._kick(0.26);
    if (i % 8 === 4) this._snare(0.14);
    if (i % 2 === 1) this._hat(0.06, i % 4 === 3);
  }

  _stepArcadeHero(s) {
    const i = s % 32;
    const lead = [
      523.25, 659.25, 783.99, 1046.5, 0, 783.99, 880, 783.99,
      659.25, 587.33, 523.25, 0, 587.33, 659.25, 783.99, 0,
      880, 1046.5, 1174.66, 1046.5, 880, 783.99, 659.25, 523.25,
      587.33, 659.25, 783.99, 659.25, 523.25, 0, 523.25, 0,
    ];
    if (lead[i]) this._tone(lead[i], 0.13, { type: 'square', gain: 0.09, isMusic: true, filterFreq: 2100 });
    if (i % 4 === 0) this._tone(130.81, 0.18, { type: 'triangle', gain: 0.22, isMusic: true, filterFreq: 420 });
    if (i % 4 === 0) this._kick(0.22);
    if (i % 8 === 4) this._snare(0.13);
    if (i % 2 === 1) this._hat(0.05, false);
  }


  _stepBossRush(s) {
    const i = s % 16;
    const bass = [110, 110, 130.81, 146.83, 110, 110, 164.81, 146.83];
    const lead = [440, 523.25, 659.25, 587.33, 440, 0, 659.25, 880, 783.99, 659.25, 587.33, 523.25, 440, 523.25, 659.25, 0];
    if (i % 4 === 0) this._kick(0.28);
    if (i % 4 === 2) this._snare(0.16);
    this._hat(0.05, i % 4 === 3);
    if (i % 2 === 0) this._tone(bass[(i / 2) % bass.length], 0.14, { type: 'sawtooth', gain: 0.14, isMusic: true, filterFreq: 950 });
    if (lead[i]) this._tone(lead[i], 0.11, { type: 'square', gain: 0.1, isMusic: true, filterFreq: 2200 });
  }

  _stepRetroSynth(s) {
    const i = s % 16;
    const arp = [261.63, 329.63, 392, 523.25, 293.66, 349.23, 440, 587.33, 220, 261.63, 329.63, 440, 196, 246.94, 293.66, 392];
    if (i % 8 === 0) this._kick(0.22);
    if (i % 8 === 4) this._snare(0.11);
    if (i % 2 === 0) this._hat(0.04, false);
    this._tone(arp[i], 0.18, { type: 'triangle', gain: 0.13, isMusic: true, filterFreq: 1800 });
    if (i % 4 === 0) this._tone(arp[i] * 0.5, 0.34, { type: 'sine', gain: 0.16, isMusic: true, filterFreq: 500 });
  }

  startMusic() {
    if (this.musicPlaying || this.masterMuted || this.musicVolume <= 0.01) return;
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.musicPlaying = true;
    const track = BGM_TRACKS.find((t) => t.id === this.trackId) || BGM_TRACKS[0];
    const stepMs = Math.round((60000 / track.bpm) / 2); // crisp 8th-note groove
    this.musicTimer = setInterval(() => {
      if (this.masterMuted || this.musicVolume <= 0.01) {
        this.stopMusic();
        return;
      }
      if (this.trackId === 'neon_phonk') this._stepNeonPhonk(this.musicStep);
      else if (this.trackId === 'sakura_chill') this._stepSakuraChill(this.musicStep);
      else if (this.trackId === 'cartoon_boing') this._stepCartoonBoing(this.musicStep);
      else if (this.trackId === 'duck_quack') this._stepDuckQuack(this.musicStep);
      else if (this.trackId === 'silly_kazoo') this._stepSillyKazoo(this.musicStep);
      else if (this.trackId === 'cyber_pulse') this._stepCyberPulse(this.musicStep);
      else if (this.trackId === 'arcade_hero') this._stepArcadeHero(this.musicStep);
      else if (this.trackId === 'boss_rush') this._stepBossRush(this.musicStep);
      else if (this.trackId === 'retro_synth') this._stepRetroSynth(this.musicStep);
      else this._stepRoyalGroove(this.musicStep);
      this.musicStep += 1;
    }, stepMs);
  }

  stopMusic() {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.musicPlaying = false;
  }

  /* ---------- CRISP GAMEPLAY SFX ---------- */

  playClick() {
    this.unlock();
    this._tone(620, 0.05, { type: 'triangle', gain: 0.15, endFreq: 420 });
  }

  playPlace(playerIndex = 0) {
    this.unlock();
    const base = playerIndex === 0 ? 440 : 523.25;
    this._tone(base, 0.09, { type: 'sine', gain: 0.22, endFreq: base * 1.28 });
    this._tone(base * 1.5, 0.07, { type: 'triangle', gain: 0.12, delay: 0.035 });
  }

  playBoxCapture() {
    this.unlock();
    this._tone(523.25, 0.1, { type: 'triangle', gain: 0.2 });
    this._tone(659.25, 0.11, { type: 'triangle', gain: 0.2, delay: 0.055 });
    this._tone(783.99, 0.14, { type: 'sine', gain: 0.24, delay: 0.11 });
  }

  playCountdown(urgent = false) {
    this.unlock();
    this._tone(urgent ? 880 : 520, urgent ? 0.12 : 0.08, {
      type: urgent ? 'sawtooth' : 'sine',
      gain: urgent ? 0.15 : 0.13,
    });
  }

  playGo() {
    this.unlock();
    this._tone(587.33, 0.12, { type: 'triangle', gain: 0.24 });
    this._tone(880, 0.26, { type: 'triangle', gain: 0.26, delay: 0.07 });
  }

  playWin() {
    this.unlock();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this._tone(n, 0.18 + i * 0.04, { type: 'triangle', gain: 0.22, delay: i * 0.085 });
    });
  }

  playLose() {
    this.unlock();
    const notes = [392, 349.23, 311.13, 261.63];
    notes.forEach((n, i) => {
      this._tone(n, 0.19, { type: 'sine', gain: 0.2, delay: i * 0.11 });
    });
  }

  playDraw() {
    this.unlock();
    this._tone(440, 0.14, { type: 'triangle', gain: 0.18 });
    this._tone(440, 0.22, { type: 'triangle', gain: 0.18, delay: 0.18 });
  }

  playAchievement() {
    this.unlock();
    const notes = [659.25, 880, 1174.66, 1318.51];
    notes.forEach((n, i) => {
      this._tone(n, 0.2, { type: 'sine', gain: 0.2, delay: i * 0.075 });
    });
  }

  playOnlinePing() {
    this.unlock();
    this._tone(740, 0.09, { type: 'sine', gain: 0.16 });
    this._tone(987.77, 0.14, { type: 'triangle', gain: 0.18, delay: 0.07 });
  }

  playCombo() {
    this.unlock();
    const notes = [587.33, 783.99, 987.77, 1174.66];
    notes.forEach((n, i) => {
      this._tone(n, 0.14, { type: 'triangle', gain: 0.22, delay: i * 0.055 });
    });
  }

  playVsClash() {
    this.unlock();
    this._tone(160, 0.22, { type: 'sawtooth', gain: 0.22, endFreq: 75, filterFreq: 700 });
    this._tone(523.25, 0.16, { type: 'triangle', gain: 0.2, delay: 0.05 });
    this._tone(783.99, 0.22, { type: 'triangle', gain: 0.22, delay: 0.11 });
  }

  playTurnSwitch() {
    this.unlock();
    this._tone(480, 0.08, { type: 'sine', gain: 0.16, endFreq: 680 });
    this._tone(720, 0.11, { type: 'triangle', gain: 0.16, delay: 0.05 });
  }


  playCorrectChime() {
    this.unlock();
    this._tone(659.25, 0.09, { type: 'triangle', gain: 0.22 });
    this._tone(880, 0.11, { type: 'triangle', gain: 0.22, delay: 0.065 });
    this._tone(1318.5, 0.18, { type: 'sine', gain: 0.22, delay: 0.13 });
  }

  playGameSelect() {
    this.unlock();
    this._tone(440, 0.06, { type: 'sine', gain: 0.16 });
    this._tone(660, 0.09, { type: 'triangle', gain: 0.16, delay: 0.045 });
  }

  playMatchStart() {
    this.unlock();
    this._tone(523.25, 0.08, { type: 'triangle', gain: 0.18 });
    this._tone(659.25, 0.08, { type: 'triangle', gain: 0.18, delay: 0.08 });
    this._tone(783.99, 0.09, { type: 'triangle', gain: 0.2, delay: 0.16 });
    this._tone(1046.5, 0.22, { type: 'sine', gain: 0.24, delay: 0.24 });
  }

  playPop() {
    this.unlock();
    this._tone(540, 0.045, { type: 'sine', gain: 0.14 });
    this._tone(760, 0.055, { type: 'sine', gain: 0.12, delay: 0.035 });
  }

  playErrorBuzz() {
    this.unlock();
    this._tone(190, 0.14, { type: 'sawtooth', gain: 0.18, endFreq: 130, filterFreq: 650 });
  }
}

export const soundManager = new SoundManager();
