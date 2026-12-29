(function () {
  "use strict";

  window.GM = window.GM || {};

  GM.utils = {
    clamp(val, min, max) {
      return val < min ? min : val > max ? max : val;
    },

    lerp(a, b, t) {
      return a + (b - a) * t;
    },

    approach(current, target, maxDelta) {
      if (current < target) return Math.min(current + maxDelta, target);
      if (current > target) return Math.max(current - maxDelta, target);
      return target;
    },

    easeOutCubic(t) {
      return 1 - Math.pow(1 - t, 3);
    },

    easeInOutSine(t) {
      return -(Math.cos(Math.PI * t) - 1) / 2;
    },

    aabbOverlap(a, b) {
      return (
        a.x < b.x + b.w &&
        a.x + a.w > b.x &&
        a.y < b.y + b.h &&
        a.y + a.h > b.y
      );
    },

    circleRectOverlap(cx, cy, cr, rx, ry, rw, rh) {
      const closestX = GM.utils.clamp(cx, rx, rx + rw);
      const closestY = GM.utils.clamp(cy, ry, ry + rh);
      const dx = cx - closestX;
      const dy = cy - closestY;
      return dx * dx + dy * dy <= cr * cr;
    },

    // Deterministic seeded PRNG (Mulberry32) for procedural wood/decor
    createRng(seed) {
      let s = seed >>> 0;
      return function () {
        s += 0x6d2b79f5;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    },

    computeRank(score, perfects, livesLeft) {
      const total = score + perfects * 120 + livesLeft * 350;
      if (total >= 3200) return "S";
      if (total >= 2400) return "A";
      if (total >= 1650) return "B";
      return "C";
    },

    // Convert ballast weightRatio [MIN_RATIO..MAX_RATIO] -> BPM (higher weight = faster BPM)
    ballastRatioToBpm(ratio, bpmMin, bpmMax) {
      const PC = GM.CONFIG.PENDULUM;
      const t = GM.utils.clamp((ratio - PC.MIN_RATIO) / (PC.MAX_RATIO - PC.MIN_RATIO), 0, 1);
      return GM.utils.lerp(bpmMax, bpmMin, t);
    },

    // Inverse: target BPM -> exact ballast notch ratio along the rigging rod
    bpmToBallastRatio(bpm, bpmMin, bpmMax) {
      const PC = GM.CONFIG.PENDULUM;
      const t = GM.utils.clamp((bpmMax - bpm) / (bpmMax - bpmMin), 0, 1);
      return GM.utils.lerp(PC.MIN_RATIO, PC.MAX_RATIO, t);
    },
  };
})();
