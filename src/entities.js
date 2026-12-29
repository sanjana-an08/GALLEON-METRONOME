(function () {
  "use strict";

  window.GM = window.GM || {};

  // ===========================================================================
  // PLAYER
  // ===========================================================================
  class Player {
    constructor(spawnX, spawnY) {
      const P = GM.CONFIG.PLAYER;
      this.w = P.WIDTH;
      this.h = P.HEIGHT;
      this.reset(spawnX, spawnY);
    }

    reset(x, y) {
      this.x = x;
      this.y = y;
      this.vx = 0;
      this.vy = 0;
      this.facing = 1;
      this.onGround = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.dashTimer = 0;
      this.dashCooldown = 0;
      this.dashDir = 1;
      this.dashIsPerfect = false;
      this.invulnTimer = 0;
      this.bumperCooldown = 0;
      this.walkCycle = 0;
      this.squashX = 1;
      this.squashY = 1;
      this.afterimages = [];
      this.hurtFlash = 0;
      this.ridingPlatform = null;
    }

    getCenterX() {
      return this.x + this.w * 0.5;
    }

    getCenterY() {
      return this.y + this.h * 0.5;
    }

    isDashing() {
      return this.dashTimer > 0;
    }

    isInvulnerable() {
      return this.invulnTimer > 0 || (this.dashTimer > 0 && this.dashIsPerfect);
    }

    triggerLandSquash(impactSpeed) {
      const strength = GM.utils.clamp(impactSpeed / 700, 0.12, 0.34);
      this.squashX = 1 + strength;
      this.squashY = 1 - strength * 0.85;
    }

    triggerJumpSquash() {
      this.squashX = 0.78;
      this.squashY = 1.24;
    }

    updateVisuals(dt) {
      // Smoothly return squash/stretch to neutral
      this.squashX += (1 - this.squashX) * Math.min(1, dt * 14);
      this.squashY += (1 - this.squashY) * Math.min(1, dt * 14);
      if (this.hurtFlash > 0) this.hurtFlash = Math.max(0, this.hurtFlash - dt * 3.5);

      if (this.onGround && Math.abs(this.vx) > 20) {
        this.walkCycle += dt * (Math.abs(this.vx) / 28);
      } else if (!this.onGround) {
        this.walkCycle += dt * 3.5;
      }

      // Afterimages decay
      for (let i = this.afterimages.length - 1; i >= 0; i--) {
        this.afterimages[i].alpha -= dt * 3.8;
        if (this.afterimages[i].alpha <= 0) {
          this.afterimages.splice(i, 1);
        }
      }
      if (this.dashTimer > 0) {
        this.afterimages.push({
          x: this.x,
          y: this.y,
          facing: this.facing,
          perfect: this.dashIsPerfect,
          alpha: 0.65,
        });
      }
    }
  }

  // ===========================================================================
  // PARTICLE SYSTEM
  // ===========================================================================
  class ParticleSystem {
    constructor() {
      this.particles = [];
      this.rings = [];
      this.callouts = [];
      this.ambientBubbles = [];
    }

    clear() {
      this.particles.length = 0;
      this.rings.length = 0;
      this.callouts.length = 0;
    }

    initAmbientBubbles(worldWidth, worldHeight) {
      this.ambientBubbles.length = 0;
      for (let i = 0; i < 60; i++) {
        this.ambientBubbles.push({
          x: Math.random() * worldWidth,
          y: Math.random() * worldHeight,
          r: 1.4 + Math.random() * 4.2,
          speed: 18 + Math.random() * 40,
          wobble: Math.random() * Math.PI * 2,
          alpha: 0.14 + Math.random() * 0.28,
        });
      }
    }

    spawnBurst(x, y, count, opts = {}) {
      const color = opts.color || "#63e6d3";
      const minSpeed = opts.minSpeed ?? 40;
      const maxSpeed = opts.maxSpeed ?? 190;
      const minSize = opts.minSize ?? 2;
      const maxSize = opts.maxSize ?? 5;
      const gravity = opts.gravity ?? 0;
      const life = opts.life ?? 0.55;
      const upwardBias = opts.upwardBias ?? 0;

      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = minSpeed + Math.random() * (maxSpeed - minSpeed);
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - upwardBias,
          size: minSize + Math.random() * (maxSize - minSize),
          color,
          alpha: 1,
          life: life * (0.65 + Math.random() * 0.55),
          maxLife: life,
          gravity,
          isBubble: Boolean(opts.isBubble),
        });
      }
    }

    spawnRing(x, y, color = "#f8dc93", maxRadius = 72) {
      this.rings.push({
        x,
        y,
        r: 8,
        maxRadius,
        color,
        alpha: 0.95,
      });
    }

    spawnCallout(x, y, text, color = "#f8dc93", scale = 1) {
      this.callouts.push({
        x,
        y,
        vy: -56,
        text,
        color,
        life: 0.95,
        maxLife: 0.95,
        scale,
      });
    }

    update(dt, worldHeight) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.alpha = GM.utils.clamp(p.life / p.maxLife, 0, 1);
      }

      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.r += (r.maxRadius - r.r) * Math.min(1, dt * 8.5) + dt * 60;
        r.alpha -= dt * 2.1;
        if (r.alpha <= 0) {
          this.rings.splice(i, 1);
        }
      }

      for (let i = this.callouts.length - 1; i >= 0; i--) {
        const c = this.callouts[i];
        c.life -= dt;
        c.y += c.vy * dt;
        c.vy *= 0.94;
        if (c.life <= 0) {
          this.callouts.splice(i, 1);
        }
      }

      for (let i = 0; i < this.ambientBubbles.length; i++) {
        const b = this.ambientBubbles[i];
        b.wobble += dt * 1.9;
        b.y -= b.speed * dt;
        b.x += Math.sin(b.wobble) * 14 * dt;
        if (b.y < -10) {
          b.y = worldHeight + 10;
        }
      }
    }
  }

  // ===========================================================================
  // CAMERA
  // ===========================================================================
  class Camera {
    constructor(viewW, viewH) {
      this.viewW = viewW;
      this.viewH = viewH;
      this.x = 0;
      this.y = 0;
      this.shakeMag = 0;
      this.beatZoom = 0;
    }

    reset(targetX, targetY, worldW, worldH) {
      this.x = GM.utils.clamp(targetX - this.viewW * 0.36, 0, Math.max(0, worldW - this.viewW));
      this.y = GM.utils.clamp(targetY - this.viewH * 0.56, 0, Math.max(0, worldH - this.viewH));
      this.shakeMag = 0;
      this.beatZoom = 0;
    }

    shake(amount) {
      this.shakeMag = Math.max(this.shakeMag, amount);
    }

    pulse(amount) {
      this.beatZoom = Math.max(this.beatZoom, amount);
    }

    update(dt, player, worldW, worldH) {
      const lookAhead = player.facing * 95 + player.vx * 0.16;
      const desiredX = player.getCenterX() + lookAhead - this.viewW * 0.44;
      const desiredY = player.getCenterY() - this.viewH * 0.56;

      const clampedX = GM.utils.clamp(desiredX, 0, Math.max(0, worldW - this.viewW));
      const clampedY = GM.utils.clamp(desiredY, 0, Math.max(0, worldH - this.viewH));

      this.x += (clampedX - this.x) * Math.min(1, dt * 6.5);
      this.y += (clampedY - this.y) * Math.min(1, dt * 5.2);

      this.shakeMag = Math.max(0, this.shakeMag - dt * 28);
      this.beatZoom = Math.max(0, this.beatZoom - dt * 0.08);
    }

    getShakeOffset() {
      if (this.shakeMag <= 0.1) return { x: 0, y: 0 };
      return {
        x: (Math.random() * 2 - 1) * this.shakeMag,
        y: (Math.random() * 2 - 1) * this.shakeMag,
      };
    }
  }

  GM.Player = Player;
  GM.ParticleSystem = ParticleSystem;
  GM.Camera = Camera;
})();
