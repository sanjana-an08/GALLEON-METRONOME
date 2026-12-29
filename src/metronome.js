(function () {
  "use strict";

  window.GM = window.GM || {};

  /**
   * Drives the entire ship's clockwork rhythm:
   *  - Tracks exact elapsed beat position (continuous float)
   *  - Emits discrete beat-tick callbacks for audio, steam vents, bulkheads, gears
   *  - Evaluates player actions against the closest beat peak (PERFECT / GOOD / OFF)
   *  - Computes harmonic pendulum angle synced so angle reaches peak amplitude at every beat
   */
  class Metronome {
    constructor(bpm = 84) {
      this.setBpm(bpm);
      this.reset();
    }

    setBpm(bpm) {
      const prevFloat = Number.isFinite(this.beatFloat) ? this.beatFloat : 0;
      this.bpm = bpm;
      this.beatDuration = 60 / bpm;
      // Preserve continuous beat phase when shifting BPM dynamically mid-level!
      this.totalTime = prevFloat * this.beatDuration;
    }

    reset() {
      this.totalTime = 0;
      this.beatFloat = 0;
      this.beatCount = 0; // integer beats elapsed since start (0, 1, 2, ...)
      this.pulse = 1; // decays rapidly after each beat (1 -> 0)
      this.downbeatPulse = 1;
      this.lastTriggeredBeat = -1;
      this.gearRotation = 0;
      this.onBeatCallback = null;
    }

    onBeat(fn) {
      this.onBeatCallback = fn;
    }

    update(dt) {
      this.totalTime += dt;
      this.beatFloat = this.totalTime / this.beatDuration;

      const currentBeat = Math.floor(this.beatFloat);
      if (currentBeat > this.lastTriggeredBeat) {
        this.lastTriggeredBeat = currentBeat;
        this.beatCount = currentBeat;
        this.pulse = 1;
        if (this.getBeatInMeasure() === 0) {
          this.downbeatPulse = 1;
        }
        if (this.onBeatCallback) {
          this.onBeatCallback(this.beatCount, this.getBeatInMeasure());
        }
      }

      // Smooth exponential pulse decay
      this.pulse = Math.max(0, this.pulse - dt * 3.8);
      this.downbeatPulse = Math.max(0, this.downbeatPulse - dt * 2.1);

      // Clockwork escapement rotation advances subtly on each beat
      const targetGear = this.beatCount * (Math.PI / 8) + this.getBeatPhase() * 0.04;
      this.gearRotation += (targetGear - this.gearRotation) * Math.min(1, dt * 11);
    }

    // 0..1 progress within the current beat
    getBeatPhase() {
      return this.beatFloat - Math.floor(this.beatFloat);
    }

    // 0, 1, 2, 3 inside a 4/4 measure
    getBeatInMeasure() {
      return ((this.beatCount % 4) + 4) % 4;
    }

    // 1-based beat label (1, 2, 3, 4)
    getBeatNumber() {
      return this.getBeatInMeasure() + 1;
    }

    // Even or odd beat parity (true on beats 1, 3 / false on beats 2, 4)
    isOddBeat() {
      return this.getBeatInMeasure() % 2 === 0;
    }

    // Distance in seconds to the nearest integer beat
    getSecondsFromNearestBeat() {
      const phase = this.getBeatPhase();
      const distPhase = Math.min(phase, 1 - phase);
      return distPhase * this.beatDuration;
    }

    evaluateTiming() {
      const err = this.getSecondsFromNearestBeat();
      if (err <= GM.CONFIG.TIMING.PERFECT_WINDOW) return "PERFECT";
      if (err <= GM.CONFIG.TIMING.GOOD_WINDOW) return "GOOD";
      return "OFF";
    }

    /**
     * Smooth harmonic swing that crosses peak angle on every tick:
     * cos(pi * beatFloat) = +1 at beat 0, -1 at beat 1, +1 at beat 2 ...
     */
    getPendulumAngle(maxAngle = 0.62, phaseOffsetBeats = 0) {
      return Math.cos(Math.PI * (this.beatFloat + phaseOffsetBeats)) * maxAngle;
    }
  }

  GM.Metronome = Metronome;
})();
