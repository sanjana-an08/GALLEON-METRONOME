(function () {
  "use strict";

  window.GM = window.GM || {};

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.droneGain = null;
      this.noiseBuffer = null;
      this.muted = false;
      this.unlocked = false;
    }

    unlock() {
      if (this.unlocked) {
        if (this.ctx && this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      try {
        this.ctx = new AudioCtx();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.48;
        this.master.connect(this.ctx.destination);

        // Pre-build short noise buffer for steam/dash bursts
        const length = Math.floor(this.ctx.sampleRate * 0.6);
        this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
        const data = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < length; i++) {
          data[i] = Math.random() * 2 - 1;
        }

        this.startAmbientDrone();
        this.unlocked = true;
      } catch (err) {
        // Ignore audio init errors gracefully
      }
    }

    setMuted(flag) {
      this.muted = Boolean(flag);
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.48, this.ctx.currentTime, 0.03);
      }
    }

    toggleMute() {
      this.setMuted(!this.muted);
      return this.muted;
    }

    startAmbientDrone() {
      if (!this.ctx || !this.master) return;
      const now = this.ctx.currentTime;
      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 180;

      const gain = this.ctx.createGain();
      gain.gain.value = 0.065;

      const osc1 = this.ctx.createOscillator();
      osc1.type = "sine";
      osc1.frequency.setValueAtTime(55, now); // deep A1

      const osc2 = this.ctx.createOscillator();
      osc2.type = "triangle";
      osc2.frequency.setValueAtTime(82.4, now); // subtle fifth E2

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);

      osc1.start(now);
      osc2.start(now);
      this.droneGain = gain;

      // Gentle breathing underwater ocean-current wash (LFO-swept filtered noise)
      if (this.noiseBuffer) {
        const currentLen = Math.floor(this.ctx.sampleRate * 2.5);
        const currentBuf = this.ctx.createBuffer(1, currentLen, this.ctx.sampleRate);
        const data = currentBuf.getChannelData(0);
        let last = 0;
        for (let i = 0; i < currentLen; i++) {
          const white = Math.random() * 2 - 1;
          last = (last + 0.03 * white) / 1.03; // soft brown/oceanic noise
          data[i] = last * 3.2;
        }
        const wash = this.ctx.createBufferSource();
        wash.buffer = currentBuf;
        wash.loop = true;

        const washFilter = this.ctx.createBiquadFilter();
        washFilter.type = "bandpass";
        washFilter.frequency.setValueAtTime(240, now);
        washFilter.Q.value = 0.9;

        const lfo = this.ctx.createOscillator();
        lfo.type = "sine";
        lfo.frequency.value = 0.14;
        const lfoGain = this.ctx.createGain();
        lfoGain.gain.value = 95;
        lfo.connect(lfoGain);
        lfoGain.connect(washFilter.frequency);

        const washGain = this.ctx.createGain();
        washGain.gain.value = 0.08;

        wash.connect(washFilter);
        washFilter.connect(washGain);
        washGain.connect(this.master);
        wash.start(now);
        lfo.start(now);
      }
    }

    // Soft distant underwater bubble pop for ambience
    playBubblePop() {
      if (!this.ctx || !this.master || this.muted) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const startF = 240 + Math.random() * 280;
      osc.type = "sine";
      osc.frequency.setValueAtTime(startF, now);
      osc.frequency.exponentialRampToValueAtTime(startF * 1.9, now + 0.06);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.038, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.08);
    }

    // Heavy hydraulic bulkhead gate thud
    playBulkheadThud() {
      if (!this.ctx || !this.master || this.muted) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(98, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.16);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.2);
    }

    // Warning sonar ping for urgent dual-target countdowns
    playCountdownPing(urgent = false) {
      if (!this.ctx || !this.master || this.muted) return;
      this.playBellTone(urgent ? 932.33 : 659.25, urgent ? 0.16 : 0.22, urgent ? 0.15 : 0.09);
    }

    // Soft telegraph warning chime before a dynamic tempo shift
    playTempoWarnPing() {
      if (!this.ctx || !this.master || this.muted) return;
      this.playBellTone(523.25, 0.2, 0.09);
      setTimeout(() => this.playBellTone(659.25, 0.24, 0.08), 110);
    }

    // Wooden-brass clockwork metronome tick/tock synced to level beat
    playTick(beatInMeasure, levelIndex) {
      if (!this.ctx || !this.master || this.muted) return;
      const now = this.ctx.currentTime;
      const isDownbeat = beatInMeasure === 0;
      const isOffEven = beatInMeasure % 2 === 1;

      // Primary woodblock knock
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = isDownbeat ? "triangle" : "sine";

      const baseFreq = isDownbeat
        ? levelIndex === 1
          ? 240
          : 210
        : isOffEven
          ? 370
          : 310;

      osc.frequency.setValueAtTime(baseFreq * 1.45, now);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.48, now + 0.07);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(isDownbeat ? 0.34 : 0.19, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (isDownbeat ? 0.16 : 0.095));

      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.18);

      // Subtle brass ship-hull resonance on downbeat
      if (isDownbeat) {
        const sub = this.ctx.createOscillator();
        const subGain = this.ctx.createGain();
        sub.type = "sine";
        sub.frequency.setValueAtTime(levelIndex === 1 ? 82 : 68, now);
        sub.frequency.exponentialRampToValueAtTime(42, now + 0.24);
        subGain.gain.setValueAtTime(0.28, now);
        subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
        sub.connect(subGain);
        subGain.connect(this.master);
        sub.start(now);
        sub.stop(now + 0.28);
      }

      // Crisp escapement click
      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = "bandpass";
        bp.frequency.value = isDownbeat ? 2100 : 2850;
        bp.Q.value = 3.2;
        const nGain = this.ctx.createGain();
        nGain.gain.setValueAtTime(isDownbeat ? 0.13 : 0.07, now);
        nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
        src.connect(bp);
        bp.connect(nGain);
        nGain.connect(this.master);
        src.start(now);
        src.stop(now + 0.032);
      }
    }

    playJump(timingGrade) {
      if (!this.ctx || !this.master || this.muted) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      const pitch = timingGrade === "PERFECT" ? 260 : 185;
      osc.frequency.setValueAtTime(pitch, now);
      osc.frequency.exponentialRampToValueAtTime(pitch * 2.15, now + 0.13);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.16);
    }

    playDash(perfect) {
      if (!this.ctx || !this.master || this.muted) return;
      const now = this.ctx.currentTime;

      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const lp = this.ctx.createBiquadFilter();
        lp.type = "bandpass";
        lp.frequency.setValueAtTime(perfect ? 1500 : 780, now);
        lp.frequency.exponentialRampToValueAtTime(260, now + 0.22);
        lp.Q.value = 1.6;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(perfect ? 0.34 : 0.24, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        src.connect(lp);
        lp.connect(gain);
        gain.connect(this.master);
        src.start(now);
        src.stop(now + 0.25);
      }

      if (perfect) {
        this.playBellTone(880, 0.28, 0.19);
        this.playBellTone(1318.5, 0.22, 0.11);
      }
    }

    playBellTone(freq, duration, volume) {
      if (!this.ctx || !this.master || this.muted) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playCoin() {
      if (!this.ctx || !this.master || this.muted) return;
      const now = this.ctx.currentTime;
      const notes = [987.77, 1318.51];
      notes.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(f, now + idx * 0.055);
        gain.gain.setValueAtTime(0.001, now + idx * 0.055);
        gain.gain.linearRampToValueAtTime(0.16, now + idx * 0.055 + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.24);
        osc.connect(gain);
        gain.connect(this.master);
        osc.start(now + idx * 0.055);
        osc.stop(now + idx * 0.055 + 0.26);
      });
    }

    playRelic() {
      if (!this.ctx || !this.master || this.muted) return;
      const chord = [440, 554.37, 659.25, 880];
      chord.forEach((f, idx) => {
        setTimeout(() => this.playBellTone(f, 0.55, 0.16), idx * 55);
      });
    }

    playCheckpoint() {
      if (!this.ctx || !this.master || this.muted) return;
      this.playBellTone(523.25, 0.65, 0.2);
      setTimeout(() => this.playBellTone(783.99, 0.72, 0.17), 90);
    }

    playSteam() {
      if (!this.ctx || !this.master || this.muted || !this.noiseBuffer) return;
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 1100;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      src.connect(hp);
      hp.connect(gain);
      gain.connect(this.master);
      src.start(now);
      src.stop(now + 0.26);
    }

    playHurt() {
      if (!this.ctx || !this.master || this.muted) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.28);
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 520;
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.32);
    }

    // Crisp brass ratchet detent click while sliding pendulum weights
    playRatchet(ratio) {
      if (!this.ctx || !this.master || this.muted) return;
      const now = this.ctx.currentTime;
      const freq = 340 + (1 - ratio) * 420; // higher pitch as weight lifts up
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.62, now + 0.045);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.055);
    }

    playTunedChime() {
      if (!this.ctx || !this.master || this.muted) return;
      this.playBellTone(698.46, 0.34, 0.14);
      setTimeout(() => this.playBellTone(1046.5, 0.42, 0.12), 55);
    }

    // Soft resonant brass bump when brushing against a synced counterweight
    playBumperClink() {
      if (!this.ctx || !this.master || this.muted) return;
      this.playBellTone(520, 0.16, 0.11);
    }

    // Double-pulse brass alert before the 3rd activation reverses conveyors
    playReversalWarning() {
      if (!this.ctx || !this.master || this.muted) return;
      this.playBellTone(622.25, 0.18, 0.12);
      setTimeout(() => this.playBellTone(587.33, 0.22, 0.11), 115);
    }

    // Deep gear-shift chime when adjacent conveyors reverse direction
    playReversalFlip() {
      if (!this.ctx || !this.master || this.muted) return;
      this.playBellTone(293.66, 0.34, 0.18);
      setTimeout(() => this.playBellTone(440, 0.36, 0.15), 80);
    }

    // Harmonic clockwork shift chord when the ship's target tempo changes
    playTempoShift(newBpm, oldBpm) {
      if (!this.ctx || !this.master || this.muted) return;
      const rising = newBpm >= oldBpm;
      this.playBellTone(rising ? 392.0 : 523.25, 0.38, 0.16);
      setTimeout(() => this.playBellTone(rising ? 587.33 : 392.0, 0.44, 0.14), 100);
    }

    playLevelComplete(levelIndex = 0) {
      if (!this.ctx || !this.master || this.muted) return;
      if (levelIndex === 0) {
        // Level 1: bright sunlit sea-bell rising major arpeggio
        const fanfare = [392.0, 493.88, 587.33, 783.99, 987.77];
        fanfare.forEach((f, idx) => {
          setTimeout(() => this.playBellTone(f, 0.72, 0.17), idx * 85);
        });
      } else {
        // Level 2: grand monumental brass cathedral chord & echoing chime
        const baseChord = [196.0, 293.66, 392.0, 493.88, 587.33, 783.99];
        baseChord.forEach((f, idx) => {
          setTimeout(() => this.playBellTone(f, 1.35, 0.14), idx * 65);
        });
        setTimeout(() => {
          this.playBellTone(1046.5, 1.1, 0.12);
          this.playBellTone(1174.66, 1.25, 0.1);
        }, 480);
      }
    }
  }

  GM.AudioEngine = AudioEngine;
})();
