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

    /**
     * Exact Circle-vs-AABB Minimum Translation Vector (pushes rect away from circle).
     * Returns null when separated; otherwise { nx, ny, penetration } pointing circle -> rect.
     */
    circleRectMTV(cx, cy, cr, rx, ry, rw, rh) {
      const closestX = GM.utils.clamp(cx, rx, rx + rw);
      const closestY = GM.utils.clamp(cy, ry, ry + rh);
      let dx = closestX - cx;
      let dy = closestY - cy;
      let distSq = dx * dx + dy * dy;

      if (distSq > cr * cr) return null;

      // Circle center is strictly inside the rectangle — push toward nearest face
      if (distSq < 1e-6) {
        const leftPen = cx - rx;
        const rightPen = rx + rw - cx;
        const topPen = cy - ry;
        const botPen = ry + rh - cy;
        const minPen = Math.min(leftPen, rightPen, topPen, botPen);
        if (minPen === leftPen) return { nx: -1, ny: 0, penetration: cr + leftPen };
        if (minPen === rightPen) return { nx: 1, ny: 0, penetration: cr + rightPen };
        if (minPen === topPen) return { nx: 0, ny: -1, penetration: cr + topPen };
        return { nx: 0, ny: 1, penetration: cr + botPen };
      }

      const dist = Math.sqrt(distSq);
      return {
        nx: dx / dist,
        ny: dy / dist,
        penetration: cr - dist,
      };
    },

    /**
     * Check if a point lies within horizontal/vertical world boundary limits.
     */
    clampRectToWorld(rect, worldW, worldH, topMargin = 8) {
      let hitWall = null;
      if (rect.x < 0) {
        rect.x = 0;
        hitWall = "left";
      } else if (rect.x + rect.w > worldW) {
        rect.x = worldW - rect.w;
        hitWall = "right";
      }
      if (rect.y < topMargin) {
        rect.y = topMargin;
        hitWall = hitWall || "top";
      }
      return hitWall;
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

    formatTime(seconds) {
      const total = Math.max(0, Math.floor(seconds || 0));
      const mins = Math.floor(total / 60);
      const secs = total % 60;
      return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    },
  };
})();
