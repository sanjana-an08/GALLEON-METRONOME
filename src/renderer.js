(function () {
  "use strict";

  window.GM = window.GM || {};

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.W = GM.CONFIG.LOGICAL_WIDTH;
      this.H = GM.CONFIG.LOGICAL_HEIGHT;
      this.bgDecor = this._buildBgDecor();
    }

    _buildBgDecor() {
      const rng = GM.utils.createRng(1684);
      const kelp = [];
      for (let i = 0; i < 24; i++) {
        kelp.push({
          x: i * 165 + rng() * 90,
          height: 110 + rng() * 145,
          phase: rng() * Math.PI * 2,
          blades: 3 + Math.floor(rng() * 3),
        });
      }
      const gears = [
        { x: 0.14, y: 0.3, r: 98, teeth: 14, dir: 1, speed: 1.0, alpha: 0.16 },
        { x: 0.25, y: 0.56, r: 64, teeth: 10, dir: -1, speed: 1.4, alpha: 0.14 },
        { x: 0.78, y: 0.26, r: 122, teeth: 16, dir: -1, speed: 0.8, alpha: 0.15 },
        { x: 0.88, y: 0.58, r: 78, teeth: 12, dir: 1, speed: 1.2, alpha: 0.14 },
        { x: 0.52, y: 0.22, r: 54, teeth: 12, dir: 1, speed: 1.8, alpha: 0.12 },
      ];
      // Schooling fish for Level 1 ocean depth
      const fish = [];
      for (let i = 0; i < 18; i++) {
        fish.push({
          x: rng() * 1600,
          y: 110 + rng() * 380,
          size: 5 + rng() * 7,
          speed: 22 + rng() * 26,
          phase: rng() * Math.PI * 2,
        });
      }
      // Rising thermal embers / spores for Level 2 midnight core
      const embers = [];
      for (let i = 0; i < 38; i++) {
        embers.push({
          x: rng() * 1500,
          y: rng() * 760,
          r: 1.5 + rng() * 3.4,
          speed: 20 + rng() * 44,
          phase: rng() * Math.PI * 2,
          isJelly: i < 5,
        });
      }
      return { kelp, gears, fish, embers };
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.round(this.W * dpr);
      const targetH = Math.round(this.H * dpr);
      if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
        this.canvas.width = targetW;
        this.canvas.height = targetH;
      }
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    render(game) {
      const ctx = this.ctx;
      const level = game.level;
      const metro = game.metronome;
      const cam = game.camera;
      const shake = cam.getShakeOffset();

      ctx.save();
      this._drawBackground(ctx, level, metro, cam);

      // Subtle camera beat zoom centered on canvas
      if (cam.beatZoom > 0.0005) {
        const z = 1 + cam.beatZoom;
        ctx.translate(this.W * 0.5, this.H * 0.5);
        ctx.scale(z, z);
        ctx.translate(-this.W * 0.5, -this.H * 0.5);
      }

      // World transform
      ctx.save();
      ctx.translate(-Math.round(cam.x - shake.x), -Math.round(cam.y - shake.y));

      this._drawWorldHints(ctx, level, metro);
      this._drawBackProps(ctx, level, metro);
      this._drawRiggingLinks(ctx, level, metro);
      this._drawGoalHatch(ctx, level, metro, game.relicsCollected, game.rigsSynced, game.getSyncProgress());
      this._drawCheckpoints(ctx, level, metro);
      this._drawBulkheads(ctx, level, metro);
      this._drawPlatforms(ctx, level, metro, game.reversalWarning);
      this._drawNarrowZones(ctx, level, metro);
      this._drawTargetPlates(ctx, level, metro);
      this._drawBoundaries(ctx, level);
      this._drawObstacles(ctx, level, metro);
      this._drawHazardGears(ctx, level, metro);
      this._drawFrontProps(ctx, level, metro);
      this._drawSteamVents(ctx, level, metro);
      this._drawPendulums(ctx, level, metro);
      this._drawCoins(ctx, level, metro);
      this._drawRelics(ctx, level, metro);
      this._drawPlayer(ctx, game.player, metro, game.dashReadyRatio());
      this._drawParticles(ctx, game.particles);
      this._drawAbyssalWater(ctx, level, metro, cam);

      ctx.restore();

      // Subtle vignette & beat pulse edge glow
      this._drawAtmosphereOverlay(ctx, level, metro);

      // Distinct celebratory Victory Animations behind the overlay cards!
      if (game.state === GM.CONFIG.STATES.LEVEL_COMPLETE || game.state === GM.CONFIG.STATES.VICTORY) {
        this._drawVictoryAnimation(ctx, game);
      }

      // Diegetic HUD (only during gameplay / paused / level complete / gameover)
      if (game.state !== GM.CONFIG.STATES.TITLE) {
        this._drawHUD(ctx, game);
        this._drawRhythmBar(ctx, metro, level);
      }

      // Reversal warning / post-reversal / tempo shift / dual-target countdown ribbon
      if (game.state === GM.CONFIG.STATES.PLAYING) {
        if (game.targetWindowActive && game.targetWindowTimer > 0) {
          const urgent = game.targetWindowTimer <= 6.0;
          const col = urgent ? "#ff6b5b" : "#ff9b54";
          const alpha = urgent ? 0.72 + Math.sin(metro.totalTime * 14) * 0.25 : 0.94;
          const pending = (level.targetPlates || []).find((tp) => !tp.activated);
          const pName = pending ? pending.label : "2ND TARGET";
          this._drawReversalBanner(
            ctx,
            `⏱  ACTIVATE ${pName} WITHIN ${game.targetWindowTimer.toFixed(1)}s TO LOCK SYNC!`,
            col,
            alpha
          );
        } else if (game.reversalFlashTimer > 0) {
          this._drawReversalBanner(ctx, "⇄  ADJACENT CONVEYORS REVERSED!", "#ff8d66", Math.min(1, game.reversalFlashTimer * 1.4));
        } else if (game.reversalWarning) {
          const blink = 0.72 + Math.sin(metro.totalTime * 10) * 0.24;
          this._drawReversalBanner(ctx, "⚠  WARNING: NEXT ACTIVATION REVERSES CONVEYOR DIRECTION!", "#f5c25b", blink);
        } else if (game.tempoFlashTimer > 0) {
          this._drawReversalBanner(
            ctx,
            `♪  TEMPO SHIFTED: ${level.bpm} BPM (${game.tempoPhaseLabel}) — READJUST WEIGHTS!`,
            "#63e6d3",
            Math.min(1, game.tempoFlashTimer * 0.9)
          );
        } else if (game.tempoWarning && game.nextTempoBpm) {
          const secsLeft = Math.max(1, Math.ceil(game.tempoTimer));
          const blink = 0.75 + Math.sin(metro.totalTime * 9) * 0.22;
          this._drawReversalBanner(
            ctx,
            `♪  TEMPO SHIFT IN ${secsLeft}s  →  ${game.nextTempoBpm} BPM!`,
            "#ffe29c",
            blink
          );
        }
      }

      // Deck intro title ribbon
      if (game.introBannerTimer > 0 && game.state === GM.CONFIG.STATES.PLAYING) {
        this._drawIntroBanner(ctx, level, game.introBannerTimer);
      }

      // Reactive HUD feedback flashes (hurt crimson & sync seafoam edge pulses)
      if (game.hurtVignette > 0.01) {
        ctx.save();
        ctx.strokeStyle = `rgba(242, 92, 76, ${game.hurtVignette * 0.55})`;
        ctx.lineWidth = 26;
        ctx.strokeRect(0, 0, this.W, this.H);
        ctx.restore();
      }
      if (game.syncVignette > 0.01) {
        ctx.save();
        ctx.strokeStyle = `rgba(99, 230, 211, ${game.syncVignette * 0.45})`;
        ctx.lineWidth = 20;
        ctx.strokeRect(0, 0, this.W, this.H);
        ctx.restore();
      }

      // Smooth fade-in transition curtain between levels & restarts
      if (game.transitionAlpha > 0.01) {
        ctx.save();
        ctx.fillStyle = `rgba(4, 14, 22, ${GM.utils.clamp(game.transitionAlpha, 0, 1)})`;
        ctx.fillRect(0, 0, this.W, this.H);
        ctx.restore();
      }

      ctx.restore();
    }

    // =========================================================================
    // BACKGROUND & COLOSSAL GALLEON METRONOME (DISTINCT PER DECK)
    // =========================================================================
    _drawBackground(ctx, level, metro, cam) {
      const theme = level.theme;
      const isDeck2 = level.index === 1;
      const t = metro.totalTime;

      const grad = ctx.createLinearGradient(0, 0, 0, this.H);
      grad.addColorStop(0, theme.skyTop);
      grad.addColorStop(0.55, theme.skyMid);
      grad.addColorStop(1, theme.skyBot);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.W, this.H);

      // Level 1: bright ocean surface shimmer / Level 2: deep furnace magma-glow from below
      ctx.save();
      if (!isDeck2) {
        const surfGlow = ctx.createRadialGradient(this.W * 0.52, -40, 60, this.W * 0.52, -40, this.W * 0.72);
        surfGlow.addColorStop(0, "rgba(130, 248, 240, 0.34)");
        surfGlow.addColorStop(0.5, "rgba(32, 146, 166, 0.14)");
        surfGlow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = surfGlow;
        ctx.fillRect(0, 0, this.W, 420);

        // Animated surface caustic ripple band
        ctx.strokeStyle = "rgba(170, 255, 248, 0.2)";
        ctx.lineWidth = 3;
        for (let row = 0; row < 3; row++) {
          ctx.beginPath();
          for (let x = 0; x <= this.W; x += 28) {
            const y = 18 + row * 18 + Math.sin(x * 0.015 + t * 1.4 + row * 2) * 7;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
      } else {
        const coreGlow = ctx.createRadialGradient(
          this.W * 0.5,
          this.H * 0.96,
          40,
          this.W * 0.5,
          this.H * 0.96,
          this.W * 0.65
        );
        coreGlow.addColorStop(0, `rgba(245, 130, 56, ${0.28 + metro.pulse * 0.08})`);
        coreGlow.addColorStop(0.45, "rgba(166, 56, 78, 0.14)");
        coreGlow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = coreGlow;
        ctx.fillRect(0, 0, this.W, this.H);
      }
      ctx.restore();

      // Volumetric light shafts (sunlight aqua rays on Deck I, furnace amber beams on Deck II)
      ctx.save();
      for (let i = 0; i < 6; i++) {
        const baseX = (i * 255 + 110) - ((cam.x * 0.1) % 255) + Math.sin(t * 0.4 + i) * 30;
        const w = 95 + (i % 3) * 38;
        const rayGrad = ctx.createLinearGradient(
          baseX,
          isDeck2 ? this.H : 0,
          baseX - 95,
          isDeck2 ? this.H * 0.1 : this.H * 0.88
        );
        rayGrad.addColorStop(0, theme.rayColor);
        rayGrad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = rayGrad;
        ctx.beginPath();
        if (!isDeck2) {
          ctx.moveTo(baseX, 0);
          ctx.lineTo(baseX + w, 0);
          ctx.lineTo(baseX + w - 190, this.H);
          ctx.lineTo(baseX - 155, this.H);
        } else {
          ctx.moveTo(baseX, this.H);
          ctx.lineTo(baseX + w * 0.85, this.H);
          ctx.lineTo(baseX + w * 0.85 + 130, 0);
          ctx.lineTo(baseX + 60, 0);
        }
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Distant parallax ocean trench ridges / volcanic spires
      ctx.save();
      ctx.fillStyle = theme.ridgeColor;
      ctx.beginPath();
      ctx.moveTo(0, this.H);
      for (let x = 0; x <= this.W + 40; x += 40) {
        const wx = x + cam.x * 0.12;
        const peak = isDeck2
          ? Math.abs(Math.sin(wx * 0.0055)) * 185 + Math.sin(wx * 0.017) * 45
          : Math.sin(wx * 0.004) * 85 + Math.cos(wx * 0.011) * 38;
        ctx.lineTo(x, this.H - 130 - peak);
      }
      ctx.lineTo(this.W, this.H);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Ambient ocean life: schooling silver fish (Deck I) vs glowing embers & deep jellies (Deck II)
      ctx.save();
      if (!isDeck2) {
        ctx.fillStyle = "rgba(155, 238, 240, 0.24)";
        for (const f of this.bgDecor.fish) {
          const fx = ((f.x - cam.x * 0.18 + t * f.speed) % (this.W + 220)) - 110;
          const fy = f.y + Math.sin(t * 2.2 + f.phase) * 9;
          ctx.beginPath();
          ctx.ellipse(fx, fy, f.size, f.size * 0.42, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(fx - f.size * 0.9, fy);
          ctx.lineTo(fx - f.size * 1.55, fy - f.size * 0.45);
          ctx.lineTo(fx - f.size * 1.55, fy + f.size * 0.45);
          ctx.closePath();
          ctx.fill();
        }
      } else {
        for (const e of this.bgDecor.embers) {
          const ex = ((e.x - cam.x * 0.22 + Math.sin(t * 1.2 + e.phase) * 28) % (this.W + 80) + this.W + 80) % (this.W + 80) - 40;
          const ey = ((e.y - t * e.speed) % (this.H + 80) + this.H + 80) % (this.H + 80) - 40;
          if (e.isJelly) {
            const pulse = Math.sin(t * 2.8 + e.phase) * 3;
            ctx.fillStyle = "rgba(255, 132, 92, 0.22)";
            ctx.strokeStyle = "rgba(255, 192, 128, 0.35)";
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(ex, ey, 14 + pulse * 0.4, Math.PI, 0);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            for (let tt = -1; tt <= 1; tt++) {
              ctx.beginPath();
              ctx.moveTo(ex + tt * 6, ey);
              ctx.quadraticCurveTo(ex + tt * 6 + pulse, ey + 14, ex + tt * 8 - pulse, ey + 28);
              ctx.stroke();
            }
          } else {
            ctx.fillStyle = "rgba(255, 186, 98, 0.46)";
            ctx.beginPath();
            ctx.arc(ex, ey, e.r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();

      // Parallax sunken hull ribs (curved oak ship ribs on Deck I, riveted iron engine arches on Deck II)
      ctx.save();
      ctx.strokeStyle = theme.hullRibColor;
      ctx.lineWidth = isDeck2 ? 34 : 28;
      const ribSpacing = 220;
      const ribOffset = -(cam.x * 0.24) % ribSpacing;
      for (let rx = ribOffset - ribSpacing; rx < this.W + ribSpacing; rx += ribSpacing) {
        ctx.beginPath();
        ctx.moveTo(rx, -20);
        ctx.quadraticCurveTo(rx + (isDeck2 ? 44 : 74), this.H * 0.46, rx + 8, this.H + 20);
        ctx.stroke();
        if (isDeck2) {
          // Brass rib rivets along arched engine supports
          ctx.fillStyle = "rgba(224, 168, 84, 0.2)";
          for (let ry = 80; ry < this.H; ry += 85) {
            ctx.beginPath();
            ctx.arc(rx + 28, ry, 3, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();

      // Giant background brass clockwork gears rotating strictly on the metronome
      const gearTint = isDeck2 ? "rgba(245, 166, 66," : "rgba(180, 214, 188,";
      for (const g of this.bgDecor.gears) {
        const gx = g.x * this.W - ((cam.x * 0.08) % 120) + 40;
        const gy = g.y * this.H;
        const angle = metro.gearRotation * g.dir * g.speed;
        const alphaBoost = isDeck2 ? g.alpha * 1.45 : g.alpha * 0.85;
        this._drawGear(ctx, gx, gy, g.r, g.teeth, angle, `${gearTint} ${alphaBoost})`);
      }

      // Colossal Galleon Metronome centerpiece anchored behind the action
      this._drawGiantMetronome(ctx, level, metro);

      // Silhouette kelp swaying with the beat (more lush emerald kelp on Deck I; sparse dark seaweeds on Deck II)
      ctx.save();
      ctx.strokeStyle = isDeck2 ? "rgba(44, 24, 48, 0.56)" : "rgba(12, 86, 82, 0.58)";
      ctx.lineCap = "round";
      for (const k of this.bgDecor.kelp) {
        const sx = k.x - cam.x * 0.38;
        if (sx < -60 || sx > this.W + 60) continue;
        const hScale = isDeck2 ? 0.62 : 1.08;
        for (let b = 0; b < k.blades; b++) {
          const sway = Math.sin(metro.beatFloat * 0.8 + k.phase + b) * 20;
          ctx.lineWidth = 6.5 - b * 1.2;
          ctx.beginPath();
          ctx.moveTo(sx + b * 11, this.H);
          ctx.quadraticCurveTo(
            sx + b * 11 + sway,
            this.H - k.height * hScale * 0.55,
            sx + b * 11 + sway * 1.5,
            this.H - k.height * hScale + b * 14
          );
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    _drawGiantMetronome(ctx, level, metro) {
      const cx = this.W * 0.5;
      const baseY = this.H * 0.9;
      const topY = 92;
      const pivotY = baseY - 95;
      const armLen = 435;
      const angle = metro.getPendulumAngle(0.46, 0);

      ctx.save();

      // Concentric beat sonar ring radiating from the clock core
      const phase = metro.getBeatPhase();
      const ringR = 60 + phase * 310;
      const ringAlpha = (1 - phase) * (metro.getBeatInMeasure() === 0 ? 0.22 : 0.11);
      ctx.strokeStyle = level.theme.tintAccent;
      ctx.globalAlpha = ringAlpha;
      ctx.lineWidth = metro.getBeatInMeasure() === 0 ? 3.5 : 2;
      ctx.beginPath();
      ctx.arc(cx, pivotY - 220, ringR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Ornate wooden pyramid housing (Deck I) or bronze arched engine vault frame (Deck II)
      const isDeck2 = level.index === 1;
      ctx.fillStyle = isDeck2 ? "rgba(32, 16, 22, 0.52)" : "rgba(18, 28, 36, 0.42)";
      ctx.strokeStyle = isDeck2 ? "rgba(245, 166, 66, 0.34)" : "rgba(122, 245, 232, 0.24)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      if (isDeck2) {
        ctx.arc(cx, pivotY - 125, 148, Math.PI, 0);
        ctx.lineTo(cx + 175, baseY);
        ctx.lineTo(cx - 175, baseY);
      } else {
        ctx.moveTo(cx - 170, baseY);
        ctx.lineTo(cx - 58, topY);
        ctx.lineTo(cx + 58, topY);
        ctx.lineTo(cx + 170, baseY);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Engraved brass beat arc
      ctx.strokeStyle = "rgba(224, 180, 92, 0.25)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, pivotY, armLen * 0.78, -Math.PI * 0.5 - 0.52, -Math.PI * 0.5 + 0.52);
      ctx.stroke();

      // 4 Beat marker notches along the arc
      for (let i = 0; i < 4; i++) {
        const a = -Math.PI * 0.5 - 0.42 + (i / 3) * 0.84;
        const r1 = armLen * 0.75;
        const r2 = armLen * 0.81;
        const isCurrent = metro.getBeatInMeasure() === i;
        ctx.strokeStyle = isCurrent ? level.theme.brassGlow : "rgba(224, 180, 92, 0.25)";
        ctx.lineWidth = isCurrent ? 4 : 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r1, pivotY + Math.sin(a) * r1);
        ctx.lineTo(cx + Math.cos(a) * r2, pivotY + Math.sin(a) * r2);
        ctx.stroke();
      }

      // Swinging giant brass pendulum arm
      ctx.translate(cx, pivotY);
      ctx.rotate(angle);
      ctx.strokeStyle = "rgba(224, 180, 92, 0.34)";
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(0, 12);
      ctx.lineTo(0, -armLen);
      ctx.stroke();

      // Heavy sliding brass weight (pulses on beat)
      const weightY = -armLen * 0.68;
      const glowAlpha = 0.22 + metro.pulse * 0.28;
      ctx.fillStyle = `rgba(224, 180, 92, ${glowAlpha})`;
      ctx.beginPath();
      ctx.moveTo(0, weightY - 34);
      ctx.lineTo(36, weightY + 18);
      ctx.lineTo(-36, weightY + 18);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = `rgba(248, 220, 147, ${0.32 + metro.pulse * 0.3})`;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.restore();
    }

    _drawGear(ctx, x, y, radius, teeth, angle, color) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.fillStyle = color;
      ctx.beginPath();
      const innerR = radius * 0.84;
      const outerR = radius;
      for (let i = 0; i < teeth; i++) {
        const a0 = (i / teeth) * Math.PI * 2;
        const a1 = ((i + 0.3) / teeth) * Math.PI * 2;
        const a2 = ((i + 0.5) / teeth) * Math.PI * 2;
        const a3 = ((i + 0.8) / teeth) * Math.PI * 2;
        if (i === 0) ctx.moveTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
        else ctx.lineTo(Math.cos(a0) * innerR, Math.sin(a0) * innerR);
        ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
        ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
        ctx.lineTo(Math.cos(a3) * innerR, Math.sin(a3) * innerR);
      }
      ctx.closePath();
      ctx.arc(0, 0, radius * 0.45, 0, Math.PI * 2, true);
      ctx.fill();

      // Spokes
      ctx.strokeStyle = color;
      ctx.lineWidth = radius * 0.11;
      for (let s = 0; s < 4; s++) {
        const sa = (s * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(sa) * radius * 0.46, Math.sin(sa) * radius * 0.46);
        ctx.stroke();
      }

      // Subtle inner brass bevel rim & sheen arc
      if (radius >= 20) {
        ctx.strokeStyle = "rgba(255, 240, 200, 0.28)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.72, -0.8, 0.7);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, radius * 0.2, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // =========================================================================
    // WORLD PROPS & HINTS
    // =========================================================================
    _drawWorldHints(ctx, level, metro) {
      if (!level.hints) return;
      ctx.save();
      ctx.font = "700 12px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      for (const h of level.hints) {
        const alpha = 0.58 + Math.sin(metro.totalTime * 2 + h.x) * 0.14;
        const textW = ctx.measureText(h.text).width + 22;
        ctx.fillStyle = `rgba(5, 19, 30, ${alpha * 0.85})`;
        ctx.strokeStyle = `rgba(224, 180, 92, ${alpha * 0.55})`;
        ctx.lineWidth = 1;
        this._roundRect(ctx, h.x - textW * 0.5, h.y - 13, textW, 24, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = `rgba(248, 220, 147, ${alpha + 0.25})`;
        ctx.fillText(h.text, h.x, h.y + 3);
      }
      ctx.restore();
    }

    // =========================================================================
    // WORLD PROPS: BACK LAYER (MASTS, BOILERS, ROPES, CHAINS, RAILINGS, WHEELS)
    // =========================================================================
    _drawBackProps(ctx, level, metro) {
      const t = metro.totalTime;
      for (const pr of level.props) {
        if (pr.type === "mast") {
          ctx.save();
          // Tall weathered timber mast
          const mastGrad = ctx.createLinearGradient(pr.x - 16, 0, pr.x + 16, 0);
          mastGrad.addColorStop(0, "#24170e");
          mastGrad.addColorStop(0.5, "#593b22");
          mastGrad.addColorStop(1, "#1e120a");
          ctx.fillStyle = mastGrad;
          ctx.fillRect(pr.x - 16, pr.y - pr.height, 32, pr.height);

          // Rope lashings around mast
          ctx.fillStyle = "#8a6d45";
          for (let ly = pr.y - pr.height + 70; ly < pr.y - 40; ly += 130) {
            ctx.fillRect(pr.x - 18, ly, 36, 10);
          }

          // Cross-yard & torn billowing sunken sail
          if (pr.sail) {
            const yardY = pr.y - pr.height + 150;
            ctx.fillStyle = "#472f1c";
            ctx.fillRect(pr.x - 125, yardY, 250, 12);
            const billow = Math.sin(t * 1.1 + pr.x * 0.01) * 18;
            ctx.fillStyle = "rgba(182, 206, 198, 0.16)";
            ctx.strokeStyle = "rgba(148, 176, 166, 0.25)";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(pr.x - 110, yardY + 12);
            ctx.lineTo(pr.x + 110, yardY + 12);
            ctx.quadraticCurveTo(pr.x + 118 + billow, yardY + 100, pr.x + 76, yardY + 162);
            ctx.lineTo(pr.x + 36, yardY + 128);
            ctx.lineTo(pr.x - 8, yardY + 174);
            ctx.lineTo(pr.x - 52, yardY + 132);
            ctx.lineTo(pr.x - 96, yardY + 158);
            ctx.quadraticCurveTo(pr.x - 116 + billow, yardY + 95, pr.x - 110, yardY + 12);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
          ctx.restore();
        } else if (pr.type === "boilerSilo") {
          ctx.save();
          const topY = pr.y - pr.h;
          const bGrad = ctx.createLinearGradient(pr.x - pr.w * 0.5, 0, pr.x + pr.w * 0.5, 0);
          bGrad.addColorStop(0, "#1c1315");
          bGrad.addColorStop(0.35, "#4f3428");
          bGrad.addColorStop(0.7, "#301e18");
          bGrad.addColorStop(1, "#130b0d");
          ctx.fillStyle = bGrad;
          this._roundRect(ctx, pr.x - pr.w * 0.5, topY, pr.w, pr.h, 24);
          ctx.fill();
          ctx.strokeStyle = "#8a6230";
          ctx.lineWidth = 2;
          ctx.stroke();

          // Riveted iron bands
          ctx.fillStyle = "#6e4e2a";
          for (let by = topY + 42; by < pr.y - 24; by += 56) {
            ctx.fillRect(pr.x - pr.w * 0.5 - 3, by, pr.w + 6, 9);
          }

          // Glowing amber furnace slit pulsing with the beat
          const slitGlow = 0.45 + metro.pulse * 0.45;
          ctx.fillStyle = `rgba(255, 148, 66, ${slitGlow})`;
          this._roundRect(ctx, pr.x - 16, topY + 90, 32, 48, 8);
          ctx.fill();
          ctx.strokeStyle = "#1d120a";
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(pr.x - 6, topY + 90);
          ctx.lineTo(pr.x - 6, topY + 138);
          ctx.moveTo(pr.x + 6, topY + 90);
          ctx.lineTo(pr.x + 6, topY + 138);
          ctx.stroke();
          ctx.restore();
        } else if (pr.type === "ropeSpan") {
          const midX = (pr.x1 + pr.x2) * 0.5;
          const sway = Math.sin(metro.beatFloat * 0.7 + pr.x1 * 0.01) * 9;
          const midY = (pr.y1 + pr.y2) * 0.5 + pr.sag + sway;
          ctx.save();
          if (pr.kind === "hemp") {
            ctx.strokeStyle = "#8f7146";
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(pr.x1, pr.y1);
            ctx.quadraticCurveTo(midX, midY, pr.x2, pr.y2);
            ctx.stroke();
            ctx.strokeStyle = "rgba(235, 208, 150, 0.35)";
            ctx.lineWidth = 1.4;
            ctx.setLineDash([7, 7]);
            ctx.stroke();
            ctx.setLineDash([]);
          } else if (pr.kind === "chain") {
            const steps = Math.max(10, Math.round(Math.hypot(pr.x2 - pr.x1, pr.y2 - pr.y1) / 22));
            for (let s = 0; s <= steps; s++) {
              const u = s / steps;
              const px = (1 - u) * (1 - u) * pr.x1 + 2 * (1 - u) * u * midX + u * u * pr.x2;
              const py = (1 - u) * (1 - u) * pr.y1 + 2 * (1 - u) * u * midY + u * u * pr.y2;
              ctx.strokeStyle = s % 2 === 0 ? "#8a7866" : "#4a3e33";
              ctx.lineWidth = 2.6;
              ctx.beginPath();
              ctx.ellipse(px, py, 7, 4, Math.atan2(pr.y2 - pr.y1, pr.x2 - pr.x1), 0, Math.PI * 2);
              ctx.stroke();
            }
          } else if (pr.kind === "cable") {
            // Glowing copper conduit cable pulsing on beat
            ctx.strokeStyle = "#4d3524";
            ctx.lineWidth = 6;
            ctx.beginPath();
            ctx.moveTo(pr.x1, pr.y1);
            ctx.quadraticCurveTo(midX, midY, pr.x2, pr.y2);
            ctx.stroke();
            ctx.strokeStyle = `rgba(248, 182, 82, ${0.35 + metro.pulse * 0.45})`;
            ctx.lineWidth = 2;
            ctx.setLineDash([12, 10]);
            ctx.lineDashOffset = -t * 28;
            ctx.stroke();
            ctx.setLineDash([]);
          }
          ctx.restore();
        } else if (pr.type === "railing") {
          ctx.save();
          const posts = Math.max(2, Math.floor(pr.w / 34) + 1);
          const step = pr.w / (posts - 1);
          const isIron = pr.style === "iron";
          const topY = pr.y - 44;

          // Draped rope or iron chain between posts
          ctx.strokeStyle = isIron ? "#7c6a56" : "#9c7c4e";
          ctx.lineWidth = isIron ? 3 : 3.5;
          for (let i = 0; i < posts - 1; i++) {
            const x1 = pr.x + i * step;
            const x2 = pr.x + (i + 1) * step;
            ctx.beginPath();
            ctx.moveTo(x1, topY + 6);
            ctx.quadraticCurveTo((x1 + x2) * 0.5, topY + 18, x2, topY + 6);
            ctx.stroke();
          }

          // Vertical posts
          for (let i = 0; i < posts; i++) {
            const px = pr.x + i * step;
            ctx.fillStyle = isIron ? "#383430" : "#5c3d22";
            ctx.fillRect(px - 4, topY, 8, 44);
            ctx.fillStyle = isIron ? "#b8893c" : "#996f3a";
            ctx.beginPath();
            ctx.arc(px, topY, 5, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        } else if (pr.type === "shipWheel") {
          ctx.save();
          ctx.translate(pr.x, pr.y - pr.r - 12);
          ctx.rotate(metro.gearRotation * 0.6);
          ctx.strokeStyle = "#7a522a";
          ctx.lineWidth = 7;
          ctx.beginPath();
          ctx.arc(0, 0, pr.r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = "#c99a45";
          ctx.lineWidth = 2;
          ctx.stroke();
          for (let s = 0; s < 8; s++) {
            const a = (s * Math.PI) / 4;
            ctx.strokeStyle = "#694320";
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(Math.cos(a) * (pr.r + 13), Math.sin(a) * (pr.r + 13));
            ctx.stroke();
          }
          ctx.fillStyle = "#c99a45";
          ctx.beginPath();
          ctx.arc(0, 0, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (pr.type === "pulley") {
          const sway = Math.sin(metro.beatFloat * Math.PI * 0.5 + pr.x * 0.02) * 0.08;
          ctx.save();
          ctx.translate(pr.x, pr.y);
          ctx.rotate(sway);
          ctx.strokeStyle = "#8f7146";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(0, pr.length);
          ctx.stroke();
          // Wooden deadeye block
          ctx.fillStyle = "#5c3b20";
          ctx.strokeStyle = "#b88a3b";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, pr.length, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#1c1209";
          ctx.beginPath();
          ctx.arc(0, pr.length, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (pr.type === "rustGear") {
          // Corroded, oxidized iron & rust gear (slow grinding, or jammed with beat shudder!)
          const shudder = pr.dir === 0 ? Math.sin(metro.totalTime * 28) * metro.pulse * 0.04 : 0;
          const rot = pr.dir === 0 ? 0.24 + shudder : metro.gearRotation * pr.dir * (pr.speed || 0.4);
          this._drawGear(ctx, pr.x, pr.y, pr.r, pr.teeth, rot, "rgba(110, 56, 34, 0.72)");
          ctx.save();
          ctx.translate(pr.x, pr.y);
          ctx.rotate(rot);
          // Rust oxide patches & verdigris speckles
          ctx.fillStyle = "rgba(166, 78, 36, 0.5)";
          ctx.beginPath();
          ctx.arc(pr.r * 0.34, -pr.r * 0.2, pr.r * 0.2, 0, Math.PI * 2);
          ctx.arc(-pr.r * 0.28, pr.r * 0.28, pr.r * 0.16, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "rgba(38, 20, 12, 0.72)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, pr.r * 0.84, 0, Math.PI * 2);
          ctx.stroke();
          // Axle bolt
          ctx.fillStyle = "#362015";
          ctx.beginPath();
          ctx.arc(0, 0, pr.r * 0.18, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (pr.type === "brokenRope") {
          // Snapped dangling hemp rope or severed iron chain with frayed ends
          const sway = Math.sin(metro.totalTime * 1.6 + pr.x * 0.03) * 14;
          const isChain = pr.kind === "chain";
          ctx.save();
          if (isChain) {
            const links = Math.max(5, Math.floor(pr.length / 20));
            for (let i = 0; i < links; i++) {
              const u = i / links;
              const lx = pr.x + sway * u * u;
              const ly = pr.y + pr.length * u;
              ctx.strokeStyle = i % 2 === 0 ? "#695246" : "#3a2d28";
              ctx.lineWidth = 2.8;
              ctx.beginPath();
              ctx.ellipse(lx, ly, 4.5, 8.5, sway * 0.012 * u, 0, Math.PI * 2);
              ctx.stroke();
            }
            // Broken jagged end link
            ctx.strokeStyle = "#b56945";
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.arc(pr.x + sway, pr.y + pr.length, 6, 0.4, Math.PI * 1.5);
            ctx.stroke();
          } else {
            ctx.strokeStyle = "#6e5436";
            ctx.lineWidth = 4;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(pr.x, pr.y);
            ctx.quadraticCurveTo(pr.x + sway * 0.45, pr.y + pr.length * 0.55, pr.x + sway, pr.y + pr.length);
            ctx.stroke();
            // Frayed broken strands splayed at bottom tip
            ctx.strokeStyle = "#8a6d45";
            ctx.lineWidth = 1.6;
            const endX = pr.x + sway;
            const endY = pr.y + pr.length;
            for (let s = -2; s <= 2; s++) {
              ctx.beginPath();
              ctx.moveTo(endX, endY);
              ctx.lineTo(endX + s * 6 + sway * 0.15, endY + 14 + Math.abs(s) * 2);
              ctx.stroke();
            }
          }
          ctx.restore();
        }
      }
    }

    // =========================================================================
    // NARROW INTERACTION ZONES (PRECISION CALIBRATION BOOTHS)
    // =========================================================================
    _drawNarrowZones(ctx, level, metro) {
      if (!level.narrowZones || level.narrowZones.length === 0) return;
      for (const nz of level.narrowZones) {
        const col = nz.color || "#63e6d3";
        const topY = nz.y - nz.h;
        ctx.save();

        // Translucent vertical light booth column
        const grad = ctx.createLinearGradient(nz.x, nz.y, nz.x, topY);
        grad.addColorStop(0, nz.active ? "rgba(99, 230, 211, 0.28)" : "rgba(248, 220, 147, 0.14)");
        grad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(nz.x, topY, nz.w, nz.h);

        // Narrow dashed vertical side boundaries
        ctx.strokeStyle = nz.active ? "#a8fff3" : col;
        ctx.globalAlpha = nz.active ? 0.92 : 0.52;
        ctx.lineWidth = nz.active ? 2.5 : 1.6;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.moveTo(nz.x, nz.y);
        ctx.lineTo(nz.x, topY);
        ctx.moveTo(nz.x + nz.w, nz.y);
        ctx.lineTo(nz.x + nz.w, topY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;

        // Brass floor plate threshold
        ctx.fillStyle = nz.active ? col : "rgba(224, 180, 92, 0.48)";
        ctx.fillRect(nz.x, nz.y - 4, nz.w, 4);

        // Compact floating booth badge
        ctx.font = "700 9px 'Trebuchet MS', sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = nz.active ? "#a8fff3" : col;
        ctx.fillText(nz.active ? `${nz.label} · FAST LOCK!` : `${nz.label} (NARROW)`, nz.x + nz.w * 0.5, topY - 6);
        ctx.restore();
      }
    }

    // =========================================================================
    // INTERACTIVE ROTATING HAZARD SAW-GEARS (FLIP SPIN ON CONVEYOR REVERSAL)
    // =========================================================================
    _drawHazardGears(ctx, level, metro) {
      if (!level.hazardGears || level.hazardGears.length === 0) return;
      for (const g of level.hazardGears) {
        ctx.save();
        // Danger halo
        const glow = ctx.createRadialGradient(g.cx, g.cy, g.r * 0.4, g.cx, g.cy, g.r + 14);
        glow.addColorStop(0, "rgba(239, 106, 91, 0.36)");
        glow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(g.cx, g.cy, g.r + 14, 0, Math.PI * 2);
        ctx.fill();

        // Sharp rotating toothed cog
        this._drawGear(ctx, g.cx, g.cy, g.r, g.teeth, g.angle, "#a64532");

        ctx.translate(g.cx, g.cy);
        ctx.strokeStyle = "#f2a25b";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, g.r * 0.52, 0, Math.PI * 2);
        ctx.stroke();

        // Glowing central warning hub
        ctx.fillStyle = metro.pulse > 0.35 ? "#ffd0b8" : "#ef6a5b";
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();

        // Tiny spin direction indicator
        ctx.font = "700 10px 'Trebuchet MS', sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#ffe29c";
        ctx.fillText(g.spinDir > 0 ? "↻" : "↺", 0, -g.r - 6);
        ctx.restore();
      }
    }

    // =========================================================================
    // SEPARATE TARGET ACTIVATION PLATES (LEVEL 2: TARGET A & TARGET B)
    // =========================================================================
    _drawTargetPlates(ctx, level, metro) {
      if (!level.targetPlates || level.targetPlates.length === 0) return;
      const rigMap = {};
      for (const r of level.pendulums) rigMap[r.id] = r;

      for (const tp of level.targetPlates) {
        const rig = rigMap[tp.rigId];
        const ready = !rig || rig.isSynced;
        const col = tp.activated ? "#63e6d3" : ready ? (tp.color || "#63e6d3") : "#f5c25b";
        const px = tp.x - tp.w * 0.5;
        const py = tp.y - 12;

        ctx.save();
        if (tp.activated || ready) {
          ctx.shadowColor = col;
          ctx.shadowBlur = tp.activated ? 16 : 10 + metro.pulse * 6;
        }
        ctx.fillStyle = tp.activated ? "rgba(99, 230, 211, 0.35)" : "rgba(5, 18, 28, 0.85)";
        this._roundRect(ctx, px, py, tp.w, 12, 4);
        ctx.fill();
        ctx.shadowBlur = 0;

        if (tp.progress > 0.01 && !tp.activated) {
          ctx.fillStyle = col;
          this._roundRect(ctx, px + 2, py + 2, (tp.w - 4) * tp.progress, 8, 3);
          ctx.fill();
        }
        ctx.strokeStyle = col;
        ctx.lineWidth = 2;
        this._roundRect(ctx, px, py, tp.w, 12, 4);
        ctx.stroke();

        // Compact status badge floating above plate
        const status = tp.activated ? `✓ ${tp.label}` : ready ? `STEP: ${tp.label}` : `LOCKED: ${tp.label}`;
        ctx.font = "700 9.5px 'Trebuchet MS', sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = col;
        ctx.fillText(status, tp.x, py - 8);
        ctx.restore();
      }
    }

    // =========================================================================
    // PLATFORM BOUNDARY BUMPER POSTS
    // =========================================================================
    _drawBoundaries(ctx, level) {
      if (!level.boundaries) return;
      for (const bd of level.boundaries) {
        ctx.save();
        // Sturdy timber post with brass cap & striped caution band
        ctx.fillStyle = "#5c3b1e";
        this._roundRect(ctx, bd.x, bd.y, bd.w, bd.h, 4);
        ctx.fill();
        ctx.strokeStyle = "#261608";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Diagonal amber caution stripe near mid-post
        ctx.fillStyle = "#f5c25b";
        ctx.fillRect(bd.x + 2, bd.y + 18, bd.w - 4, 8);
        ctx.fillRect(bd.x + 2, bd.y + 34, bd.w - 4, 6);

        // Rounded brass finial cap
        ctx.fillStyle = "#f0c869";
        this._roundRect(ctx, bd.x - 2, bd.y - 4, bd.w + 4, 9, 4);
        ctx.fill();
        ctx.strokeStyle = "#261608";
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }
    }

    // =========================================================================
    // STATIONARY CANNON BALLAST OBSTACLES
    // =========================================================================
    _drawObstacles(ctx, level, metro) {
      if (!level.obstacles) return;
      for (const ob of level.obstacles) {
        if (ob.kind === "movingBallast") {
          ctx.save();
          const baseY = ob.y + ob.h;
          const railLeft = ob.minX;
          const railRight = ob.maxX + ob.w;

          // Recessed brass guide rail showing full patrol path
          ctx.fillStyle = "rgba(38, 22, 16, 0.72)";
          ctx.fillRect(railLeft, baseY - 4, railRight - railLeft, 5);
          ctx.strokeStyle = "rgba(242, 118, 91, 0.48)";
          ctx.lineWidth = 1.5;
          ctx.strokeRect(railLeft, baseY - 4, railRight - railLeft, 5);
          // Tiny brass rail end-bumpers
          ctx.fillStyle = "#c99a45";
          ctx.fillRect(railLeft - 3, baseY - 11, 5, 11);
          ctx.fillRect(railRight - 2, baseY - 11, 5, 11);

          // Subtle coral-amber danger glow under rolling cart
          const glowR = 28 + metro.pulse * 8;
          const cx = ob.x + ob.w * 0.5;
          const glow = ctx.createRadialGradient(cx, ob.y + ob.h * 0.45, 4, cx, ob.y + ob.h * 0.45, glowR);
          glow.addColorStop(0, "rgba(242, 106, 91, 0.42)");
          glow.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(cx, ob.y + ob.h * 0.45, glowR, 0, Math.PI * 2);
          ctx.fill();

          // Cast-iron rolling carriage chassis
          ctx.fillStyle = "#3d2b22";
          this._roundRect(ctx, ob.x, baseY - 19, ob.w, 13, 3);
          ctx.fill();
          ctx.strokeStyle = "#f2765b";
          ctx.lineWidth = 1.8;
          ctx.stroke();

          // Heavy iron cannonball sphere seated on carriage
          const br = 12;
          const by = baseY - 22;
          const bGrad = ctx.createRadialGradient(cx - 4, by - 4, 2, cx, by, br);
          bGrad.addColorStop(0, "#8f9aa6");
          bGrad.addColorStop(0.5, "#3a434c");
          bGrad.addColorStop(1, "#13171b");
          ctx.fillStyle = bGrad;
          ctx.beginPath();
          ctx.arc(cx, by, br, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#0d1115";
          ctx.lineWidth = 1.6;
          ctx.stroke();

          // Pulsing coral caution beacon on top of cannonball
          ctx.fillStyle = metro.pulse > 0.3 ? "#ffb09c" : "#ef6a5b";
          ctx.beginPath();
          ctx.arc(cx, by - br + 1, 3.6, 0, Math.PI * 2);
          ctx.fill();

          // Spinning flanged iron wheels
          const wr = 7;
          const wAngle = ob.wheelAngle || 0;
          for (const wx of [ob.x + 9, ob.x + ob.w - 9]) {
            ctx.save();
            ctx.translate(wx, baseY - wr + 1);
            ctx.rotate(wAngle);
            ctx.fillStyle = "#22292f";
            ctx.strokeStyle = "#c99a45";
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(0, 0, wr, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(-wr + 2, 0);
            ctx.lineTo(wr - 2, 0);
            ctx.stroke();
            ctx.restore();
          }

          // Travel direction chevron cue
          ctx.font = "700 10px 'Trebuchet MS', sans-serif";
          ctx.textAlign = "center";
          ctx.fillStyle = "#ffd3c4";
          ctx.fillText(ob.dir > 0 ? "›" : "‹", cx, ob.y - 8);
          ctx.restore();
          continue;
        }

        ctx.save();
        const cx = ob.x + ob.w * 0.5;
        const baseY = ob.y + ob.h;

        // Subtle glowing amber caution underline on deck
        const pulse = 0.32 + Math.sin(metro.totalTime * 4 + ob.x * 0.05) * 0.14;
        ctx.fillStyle = `rgba(245, 194, 91, ${pulse})`;
        ctx.fillRect(ob.x - 6, baseY - 3, ob.w + 12, 4);

        // Sturdy timber & brass ballast cradle
        ctx.fillStyle = "#5c3d22";
        this._roundRect(ctx, ob.x, baseY - 9, ob.w, 9, 3);
        ctx.fill();
        ctx.strokeStyle = "#d4a44d";
        ctx.lineWidth = 1.6;
        ctx.stroke();

        // Stacked pyramid of heavy cast-iron cannonballs (3 base? 2 base + 1 top)
        const r = Math.min(11, ob.w * 0.24);
        const balls = [
          { x: cx - r * 0.95, y: baseY - 9 - r * 0.78 },
          { x: cx + r * 0.95, y: baseY - 9 - r * 0.78 },
          { x: cx, y: baseY - 9 - r * 2.2 },
        ];
        for (const b of balls) {
          const bGrad = ctx.createRadialGradient(b.x - 3, b.y - 3, 2, b.x, b.y, r);
          bGrad.addColorStop(0, "#7c8894");
          bGrad.addColorStop(0.45, "#3a434c");
          bGrad.addColorStop(1, "#161b20");
          ctx.fillStyle = bGrad;
          ctx.beginPath();
          ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#0e1216";
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }

        // Crisp tiny "JUMP" arrow dot cue above obstacle
        ctx.font = "700 8.5px 'Trebuchet MS', sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#ffe29c";
        ctx.fillText("▲", cx, ob.y - 6);
        ctx.restore();
      }
    }

    // =========================================================================
    // WORLD PROPS: FRONT / EMBEDDED MECHANISMS & DECK CLUTTER
    // =========================================================================
    _drawFrontProps(ctx, level, metro) {
      for (const pr of level.props) {
        if (pr.type === "glowCore") {
          // Glowing pressurized energy core caged inside riveted iron bands
          const pulseR = pr.r * (1.85 + metro.pulse * 0.5);
          ctx.save();
          ctx.translate(pr.x, pr.y);
          const halo = ctx.createRadialGradient(0, 0, 3, 0, 0, pulseR);
          halo.addColorStop(0, pr.color);
          halo.addColorStop(0.45, "rgba(255, 162, 72, 0.25)");
          halo.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = pr.color;
          ctx.beginPath();
          ctx.arc(0, 0, pr.r * 0.72, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.globalAlpha = 0.78;
          ctx.beginPath();
          ctx.arc(-pr.r * 0.18, -pr.r * 0.18, pr.r * 0.28, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;

          // Protective iron cage rings
          ctx.strokeStyle = "#36261d";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(0, 0, pr.r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(-pr.r, 0);
          ctx.lineTo(pr.r, 0);
          ctx.moveTo(0, -pr.r);
          ctx.lineTo(0, pr.r);
          ctx.stroke();
          ctx.restore();
        } else if (pr.type === "sparkCoil") {
          // Damaged copper Tesla/engine coil arcing periodically on the beat
          ctx.save();
          ctx.translate(pr.x, pr.y);
          ctx.fillStyle = "#2b1d17";
          ctx.fillRect(-10, -pr.height, 20, pr.height);
          ctx.strokeStyle = "#9c6230";
          ctx.lineWidth = 2.5;
          for (let cy = -12; cy > -pr.height + 14; cy -= 11) {
            ctx.beginPath();
            ctx.moveTo(-12, cy);
            ctx.lineTo(12, cy - 4);
            ctx.stroke();
          }
          // Glowing coil orb tip
          const glowOn = metro.pulse > 0.25 || Math.sin(metro.totalTime * 11 + pr.x) > 0.45;
          ctx.fillStyle = glowOn ? "#8cf5ea" : "#406b72";
          ctx.beginPath();
          ctx.arc(0, -pr.height - 6, 8, 0, Math.PI * 2);
          ctx.fill();
          if (glowOn) {
            const g = ctx.createRadialGradient(0, -pr.height - 6, 2, 0, -pr.height - 6, 30);
            g.addColorStop(0, "rgba(130, 248, 240, 0.72)");
            g.addColorStop(1, "rgba(0,0,0,0)");
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(0, -pr.height - 6, 30, 0, Math.PI * 2);
            ctx.fill();

            // Crackling electric arc flick
            ctx.strokeStyle = "#d9fffc";
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(0, -pr.height - 6);
            ctx.lineTo(Math.sin(metro.totalTime * 42 + pr.x) * 14, -pr.height - 20);
            ctx.lineTo(Math.cos(metro.totalTime * 35 + pr.x) * 20, -pr.height - 30);
            ctx.stroke();
          }
          ctx.restore();
        } else if (pr.type === "porthole") {
          ctx.save();
          ctx.translate(pr.x, pr.y);
          ctx.fillStyle = "#0e3845";
          ctx.beginPath();
          ctx.arc(0, 0, pr.r, 0, Math.PI * 2);
          ctx.fill();
          const pGlow = ctx.createRadialGradient(-4, -4, 2, 0, 0, pr.r);
          pGlow.addColorStop(0, "rgba(122, 245, 232, 0.45)");
          pGlow.addColorStop(1, "rgba(8, 30, 40, 0.1)");
          ctx.fillStyle = pGlow;
          ctx.fill();
          ctx.strokeStyle = "#b88a3b";
          ctx.lineWidth = 5;
          ctx.stroke();
          ctx.fillStyle = "#f2d288";
          for (let b = 0; b < 6; b++) {
            const a = (b * Math.PI) / 3;
            ctx.beginPath();
            ctx.arc(Math.cos(a) * pr.r, Math.sin(a) * pr.r, 2, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        } else if (pr.type === "pipeCluster") {
          ctx.save();
          ctx.fillStyle = "#5c3d22";
          ctx.fillRect(pr.x, pr.y, pr.w, 12);
          ctx.fillStyle = "#8a6230";
          ctx.fillRect(pr.x, pr.y + 1, pr.w, 3);
          ctx.fillStyle = "#362619";
          ctx.fillRect(pr.x + 12, pr.y + 18, pr.w - 24, 9);
          // Pipe flanges
          ctx.fillStyle = "#c99a45";
          for (let fx = pr.x + 28; fx < pr.x + pr.w - 20; fx += 72) {
            ctx.fillRect(fx, pr.y - 3, 7, 18);
            ctx.fillRect(fx, pr.y + 15, 6, 15);
          }
          ctx.restore();
        } else if (pr.type === "gauge") {
          ctx.save();
          ctx.translate(pr.x, pr.y);
          // Brass stand pipe
          ctx.fillStyle = "#6e4e2a";
          ctx.fillRect(-4, 0, 8, 65);
          // Dial face
          ctx.fillStyle = "#f2e5c4";
          ctx.strokeStyle = "#b8893c";
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(0, 0, pr.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Danger arc
          ctx.strokeStyle = "#d95241";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, pr.r - 6, -0.8, 0.35);
          ctx.stroke();
          // Needle twitching on every beat
          const needleA = -1.9 + metro.pulse * 1.45 + Math.sin(metro.totalTime * 2) * 0.25;
          ctx.strokeStyle = "#1f140d";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(needleA) * (pr.r - 6), Math.sin(needleA) * (pr.r - 6));
          ctx.stroke();
          ctx.fillStyle = "#7a531e";
          ctx.beginPath();
          ctx.arc(0, 0, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (pr.type === "mechGear") {
          this._drawGear(
            ctx,
            pr.x,
            pr.y,
            pr.r,
            pr.teeth,
            metro.gearRotation * pr.dir,
            "rgba(204, 150, 68, 0.62)"
          );
          ctx.save();
          ctx.fillStyle = "#2b1d12";
          ctx.beginPath();
          ctx.arc(pr.x, pr.y, pr.r * 0.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (pr.type === "coral") {
          ctx.save();
          ctx.translate(pr.x, pr.y);
          ctx.strokeStyle = pr.color;
          ctx.lineCap = "round";
          ctx.lineWidth = 5;
          const branches = [
            { x: -12, h: 24 },
            { x: -3, h: 32 },
            { x: 7, h: 26 },
            { x: 15, h: 18 },
          ];
          for (const b of branches) {
            ctx.beginPath();
            ctx.moveTo(b.x * 0.4, 0);
            ctx.quadraticCurveTo(b.x * 0.9, -b.h * 0.55, b.x, -b.h);
            ctx.stroke();
          }
          ctx.restore();
        } else if (pr.type === "anchor") {
          ctx.save();
          ctx.translate(pr.x, pr.y);
          ctx.rotate(pr.tilt || 0);
          ctx.strokeStyle = "#5c6670";
          ctx.lineWidth = 6;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(0, -52);
          ctx.lineTo(0, -8);
          ctx.moveTo(-14, -42);
          ctx.lineTo(14, -42);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(0, -24, 18, 0.35, Math.PI - 0.35);
          ctx.stroke();
          ctx.restore();
        } else if (pr.type === "cannon") {
          ctx.save();
          ctx.translate(pr.x, pr.y);
          if (pr.flip) ctx.scale(-1, 1);
          ctx.fillStyle = "#3f2919";
          ctx.fillRect(-28, -22, 56, 18);
          ctx.fillStyle = "#2b323a";
          ctx.beginPath();
          ctx.moveTo(-22, -32);
          ctx.lineTo(36, -28);
          ctx.lineTo(36, -16);
          ctx.lineTo(-22, -14);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = "#5a6875";
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.fillStyle = "#b88a3b";
          ctx.fillRect(30, -30, 5, 15);
          ctx.fillStyle = "#25170e";
          ctx.beginPath();
          ctx.arc(-16, -6, 8, 0, Math.PI * 2);
          ctx.arc(16, -6, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (pr.type === "barrel") {
          ctx.save();
          ctx.translate(pr.x, pr.y);
          ctx.fillStyle = "#5c3b21";
          this._roundRect(ctx, -14, -32, 28, 32, 6);
          ctx.fill();
          ctx.strokeStyle = "#2b1a0e";
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.fillStyle = "#30383e";
          ctx.fillRect(-14, -25, 28, 4);
          ctx.fillRect(-14, -10, 28, 4);
          ctx.restore();
        } else if (pr.type === "lantern") {
          const sway = Math.sin(metro.beatFloat * Math.PI * 0.5 + pr.x * 0.01) * 0.14;
          const isCore = pr.style === "core";
          ctx.save();
          ctx.translate(pr.x, pr.y);
          ctx.rotate(sway);
          ctx.strokeStyle = isCore ? "#7a6650" : "#62533e";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(0, pr.length);
          ctx.stroke();

          const glow = ctx.createRadialGradient(0, pr.length + 12, 4, 0, pr.length + 12, 68 + metro.pulse * 14);
          glow.addColorStop(0, level.theme.lanternGlow);
          glow.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(0, pr.length + 12, 68 + metro.pulse * 14, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#2e2418";
          ctx.fillRect(-9, pr.length, 18, 22);
          ctx.fillStyle = isCore ? "#ffaa5c" : "#ffe296";
          ctx.fillRect(-6, pr.length + 4, 12, 14);
          ctx.fillStyle = "#8c6525";
          ctx.fillRect(-11, pr.length - 3, 22, 4);
          ctx.fillRect(-10, pr.length + 21, 20, 3);
          ctx.restore();
        }
      }
    }

    // =========================================================================
    // PLATFORMS (SOLID TIMBER, BEAMS, & BEAT-PHASING PLANKS)
    // =========================================================================
    _drawPlatforms(ctx, level, metro, reversalWarning = false) {
      const oddActive = metro.isOddBeat();

      const rigMap = {};
      for (const r of level.pendulums) rigMap[r.id] = r;

      for (const p of level.platforms) {
        if (p.kind === "conveyor") {
          const rig = rigMap[p.rigId];
          const synced = rig ? rig.isSynced : true;
          const tooFast = rig ? rig.currentBpm > rig.targetBpm : false;
          const accent = synced ? (p.laneColor || "#63e6d3") : tooFast ? "#ef6a5b" : "#f5c25b";
          const frameFill = synced ? "#1a4d54" : tooFast ? "#542722" : "#5a4220";
          const offset = ((p.beltOffset || 0) % 36 + 36) % 36;

          ctx.save();
          // Lane identifier pill directly above conveyor belt + pre-reversal warning badge
          const isReversed = (p.beltDir || 1) < 0;
          const warnActive = Boolean(reversalWarning);
          if (p.laneLabel || isReversed || warnActive) {
            const topText = warnActive
              ? "⚠ NEXT ACT REVERSES ⇄"
              : isReversed
                ? `${p.laneLabel ? p.laneLabel + " · " : ""}⇄ REVERSED`
                : p.laneLabel;
            ctx.font = "700 9.5px 'Trebuchet MS', sans-serif";
            const lw = ctx.measureText(topText).width + 16;
            const badgeColor = warnActive ? "#ff9b54" : isReversed ? "#ff7e5f" : (p.laneColor || accent);
            ctx.fillStyle = warnActive ? "rgba(62, 24, 14, 0.94)" : "rgba(5, 18, 28, 0.9)";
            ctx.strokeStyle = badgeColor;
            ctx.lineWidth = warnActive ? 2 : 1.4;
            this._roundRect(ctx, p.x + p.w * 0.5 - lw * 0.5, p.y - 26, lw, 18, 5);
            ctx.fill();
            ctx.stroke();
            ctx.textAlign = "center";
            ctx.fillStyle = badgeColor;
            ctx.fillText(topText, p.x + p.w * 0.5, p.y - 14);
          }
          // Support legs extending cleanly down to the seafloor/water
          ctx.fillStyle = "#5c3f22";
          ctx.fillRect(p.x + 28, p.y + p.h, 14, 180);
          ctx.fillRect(p.x + p.w - 42, p.y + p.h, 14, 180);
          ctx.fillStyle = "#8a6230";
          ctx.fillRect(p.x + 26, p.y + p.h, 18, 6);
          ctx.fillRect(p.x + p.w - 44, p.y + p.h, 18, 6);

          // Main conveyor belt housing (pulses amber-coral on pre-reversal warning or flip flash)
          if (warnActive || p.reverseFlash > 0) {
            ctx.shadowColor = "#ff7e5f";
            ctx.shadowBlur = 16 + Math.sin(metro.totalTime * 14) * 8;
          } else if (synced) {
            ctx.shadowColor = p.laneColor || "#63e6d3";
            ctx.shadowBlur = 14 + metro.pulse * 8;
          }
          ctx.fillStyle = frameFill;
          this._roundRect(ctx, p.x, p.y, p.w, p.h, p.h * 0.5);
          ctx.fill();
          ctx.shadowBlur = 0;

          // Clip inner belt track for animated directional chevrons & traveling sheen wave
          ctx.save();
          this._roundRect(ctx, p.x + 6, p.y + 4, p.w - 12, p.h - 8, (p.h - 8) * 0.5);
          ctx.clip();
          ctx.strokeStyle = accent;
          ctx.lineWidth = 3;
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          const dir = p.beltSpeed >= 0 ? 1 : -1;
          for (let sx = p.x - 36 + offset; sx < p.x + p.w + 36; sx += 36) {
            ctx.beginPath();
            ctx.moveTo(sx - dir * 7, p.y + 9);
            ctx.lineTo(sx + dir * 5, p.y + p.h * 0.5);
            ctx.lineTo(sx - dir * 7, p.y + p.h - 9);
            ctx.stroke();
          }
          // Luminous underwater sheen sweeping across synced belt surface
          if (synced) {
            const sheenX = p.x + (((metro.totalTime * 110 * dir) % p.w) + p.w) % p.w;
            const sg = ctx.createLinearGradient(sheenX - 40, 0, sheenX + 40, 0);
            sg.addColorStop(0, "rgba(255,255,255,0)");
            sg.addColorStop(0.5, "rgba(210, 255, 250, 0.28)");
            sg.addColorStop(1, "rgba(255,255,255,0)");
            ctx.fillStyle = sg;
            ctx.fillRect(p.x, p.y, p.w, p.h);
          }
          ctx.restore();

          // Rising underwater bubble puffs from both conveyor roller drums
          ctx.save();
          for (const rx of [p.x + p.h * 0.5, p.x + p.w - p.h * 0.5]) {
            const bp = ((metro.totalTime * 1.4 + rx * 0.01) % 1);
            ctx.strokeStyle = `rgba(180, 250, 245, ${(1 - bp) * 0.55})`;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(rx + Math.sin(metro.totalTime * 5 + rx) * 4, p.y - 4 - bp * 26, 2.2 + bp * 2, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();

          // Outer brass rail outline
          ctx.strokeStyle = warnActive ? "#ff9b54" : isReversed ? "#ff7e5f" : accent;
          ctx.lineWidth = warnActive ? 3 : 2.5;
          this._roundRect(ctx, p.x, p.y, p.w, p.h, p.h * 0.5);
          ctx.stroke();

          // Spinning roller drums at both ends
          const rollerAngle = (p.beltOffset || 0) * 0.18;
          for (const rx of [p.x + p.h * 0.5, p.x + p.w - p.h * 0.5]) {
            ctx.save();
            ctx.translate(rx, p.y + p.h * 0.5);
            ctx.rotate(rollerAngle);
            ctx.fillStyle = "#d9a94e";
            ctx.beginPath();
            ctx.arc(0, 0, p.h * 0.34, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = "#2b1b0a";
            ctx.lineWidth = 1.6;
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(-p.h * 0.28, 0);
            ctx.lineTo(p.h * 0.28, 0);
            ctx.moveTo(0, -p.h * 0.28);
            ctx.lineTo(0, p.h * 0.28);
            ctx.stroke();
            ctx.restore();
          }

          // Clear beginner status label & live cadence comparison bar directly under the belt
          ctx.font = "700 10.5px 'Trebuchet MS', sans-serif";
          ctx.textAlign = "center";
          ctx.fillStyle = accent;
          const holdPct = rig ? Math.round(GM.utils.clamp((rig.syncHold || 0) / GM.CONFIG.PENDULUM.SYNC_HOLD_SECONDS, 0, 1) * 100) : 100;
          const dirArrows = isReversed ? "‹‹‹" : "›››";
          const label = synced
            ? `CADENCE MATCHED · ${level.bpm} BPM ${isReversed ? "(REV) " : ""}${dirArrows}`
            : holdPct > 5
              ? `STABILIZING… ${holdPct}%`
              : tooFast
                ? "SLIGHTLY FAST · SLIDE WEIGHT DOWN"
                : "SLIGHTLY SLOW · SLIDE WEIGHT UP";
          ctx.fillText(label, p.x + p.w * 0.5, p.y + p.h + 18);

          // Compact twin cadence pulse indicators (Target vs Pendulum) directly beneath label
          if (rig) {
            const barY = p.y + p.h + 31;
            const targetBeat = Math.abs(Math.sin(Math.PI * metro.beatFloat * 0.5));
            const rigBeat = Math.abs(Math.sin(Math.PI * rig.phaseAccum * 0.5));
            ctx.fillStyle = "rgba(5, 18, 28, 0.72)";
            this._roundRect(ctx, p.x + p.w * 0.5 - 92, barY - 8, 184, 16, 8);
            ctx.fill();

            ctx.font = "700 8.5px 'Trebuchet MS', sans-serif";
            ctx.textAlign = "right";
            ctx.fillStyle = "#ffe29c";
            ctx.fillText("PLATFORM", p.x + p.w * 0.5 - 26, barY + 3);
            ctx.fillStyle = `rgba(248, 220, 147, ${0.35 + targetBeat * 0.65})`;
            ctx.beginPath();
            ctx.arc(p.x + p.w * 0.5 - 12, barY, 4 + targetBeat * 2.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = synced ? `rgba(99, 230, 211, ${0.45 + rigBeat * 0.55})` : `rgba(245, 194, 91, ${0.35 + rigBeat * 0.65})`;
            ctx.beginPath();
            ctx.arc(p.x + p.w * 0.5 + 12, barY, 4 + rigBeat * 2.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.textAlign = "left";
            ctx.fillStyle = synced ? "#63e6d3" : accent;
            ctx.fillText("WEIGHT", p.x + p.w * 0.5 + 26, barY + 3);
          }
          ctx.restore();
          continue;
        }

        if (p.kind === "moving") {
          const rig = rigMap[p.rigId];
          const synced = rig ? rig.isSynced : true;
          const bpm = rig ? Math.round(rig.currentBpm) : level.bpm;
          const reqBpm = rig ? rig.targetBpm : level.bpm;
          const tooFast = rig ? rig.currentBpm > reqBpm : false;
          const accent = synced ? "#63e6d3" : tooFast ? "#ef6a5b" : "#f5c25b";
          const fillCol = synced ? "#184c52" : tooFast ? "#592622" : "#5c421c";

          ctx.save();
          // Travel span rail guide behind moving platform
          ctx.strokeStyle = synced ? "rgba(99, 230, 211, 0.34)" : "rgba(245, 194, 91, 0.28)";
          ctx.lineWidth = 3;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.moveTo(p.baseX + p.w * 0.5 - p.ampX, p.baseY + p.h * 0.5 - p.ampY);
          ctx.lineTo(p.baseX + p.w * 0.5 + p.ampX, p.baseY + p.h * 0.5 + p.ampY);
          ctx.stroke();
          ctx.setLineDash([]);

          // Vertical suspension rigging ropes to upper carriage pulley
          ctx.strokeStyle = "rgba(182, 152, 98, 0.58)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(p.x + 12, p.y + 4);
          ctx.lineTo(p.x + 12, p.y - 46);
          ctx.moveTo(p.x + p.w - 12, p.y + 4);
          ctx.lineTo(p.x + p.w - 12, p.y - 46);
          ctx.stroke();

          // Platform body with synced glow
          if (synced) {
            ctx.shadowColor = "#63e6d3";
            ctx.shadowBlur = 12 + metro.pulse * 8;
          }
          ctx.fillStyle = fillCol;
          this._roundRect(ctx, p.x, p.y, p.w, p.h, 6);
          ctx.fill();
          ctx.shadowBlur = 0;

          ctx.fillStyle = accent;
          ctx.fillRect(p.x + 2, p.y, p.w - 4, 5);
          ctx.strokeStyle = accent;
          ctx.lineWidth = 2.2;
          this._roundRect(ctx, p.x, p.y, p.w, p.h, 6);
          ctx.stroke();

          // Corner brass pulley rivets
          ctx.fillStyle = "#fff1cf";
          ctx.fillRect(p.x + 7, p.y + 10, 4, 4);
          ctx.fillRect(p.x + p.w - 11, p.y + 10, 4, 4);

          // Live status plaque
          ctx.font = "700 9.5px 'Trebuchet MS', sans-serif";
          ctx.textAlign = "center";
          ctx.fillStyle = "#fff7df";
          ctx.fillText(
            synced ? `SYNC · ${bpm}` : tooFast ? `FAST · ${bpm}` : `SLOW · ${bpm}`,
            p.x + p.w * 0.5,
            p.y + 16
          );
          ctx.restore();
          continue;
        }

        if (p.kind === "phase") {
          const isSolid = p.parity === "odd" ? oddActive : !oddActive;
          const accent = p.parity === "odd" ? "#f5c25b" : "#5fe6d3";
          const fillSolid = p.parity === "odd" ? "#6d4e1f" : "#155159";
          const beatLabel = p.parity === "odd" ? "1·3" : "2·4";

          ctx.save();
          if (isSolid) {
            // Active solid phasing bridge with glowing rim
            ctx.shadowColor = accent;
            ctx.shadowBlur = 12 + metro.pulse * 10;
            ctx.fillStyle = fillSolid;
            this._roundRect(ctx, p.x, p.y, p.w, p.h, 6);
            ctx.fill();
            ctx.shadowBlur = 0;

            ctx.fillStyle = accent;
            ctx.fillRect(p.x + 2, p.y, p.w - 4, 5);

            ctx.strokeStyle = accent;
            ctx.lineWidth = 2;
            this._roundRect(ctx, p.x, p.y, p.w, p.h, 6);
            ctx.stroke();

            // Corner brass rivets
            ctx.fillStyle = "#f9eac2";
            ctx.fillRect(p.x + 6, p.y + 11, 4, 4);
            ctx.fillRect(p.x + p.w - 10, p.y + 11, 4, 4);
          } else {
            // Ghost preview silhouette + countdown progress fill
            const phase = metro.getBeatPhase();
            ctx.fillStyle = "rgba(8, 22, 34, 0.42)";
            ctx.setLineDash([7, 6]);
            ctx.strokeStyle = accent;
            ctx.globalAlpha = 0.55;
            ctx.lineWidth = 2;
            this._roundRect(ctx, p.x, p.y, p.w, p.h, 6);
            ctx.fill();
            ctx.stroke();
            ctx.setLineDash([]);

            // Thin incoming-charge bar on top
            ctx.globalAlpha = 0.72;
            ctx.fillStyle = accent;
            ctx.fillRect(p.x + 4, p.y + 2, (p.w - 8) * phase, 3);
            ctx.globalAlpha = 1;
          }

          // Clear beat badge centered on platform
          ctx.font = "700 10px 'Trebuchet MS', sans-serif";
          ctx.textAlign = "center";
          ctx.fillStyle = isSolid ? "#fff4d6" : accent;
          ctx.globalAlpha = isSolid ? 0.92 : 0.7;
          ctx.fillText(beatLabel, p.x + p.w * 0.5, p.y + 16);
          ctx.restore();
          continue;
        }

        // Solid oak deck / beam (Level 1: bright sunlit honey-oak; Level 2: tarred ironwood)
        const isIronwood = level.theme.deckStyle === "ironwood";
        const isBrightOak = level.theme.deckStyle === "brightOak";
        ctx.save();

        // Diagonal wooden knee-braces / iron gussets supporting elevated platforms
        if (p.kind === "beam" || p.h < 60) {
          ctx.strokeStyle = isIronwood ? "#4d3826" : isBrightOak ? "#87572c" : "#3a2414";
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(p.x + 12, p.y + p.h);
          ctx.lineTo(p.x + 28, p.y + p.h + 22);
          ctx.moveTo(p.x + p.w - 12, p.y + p.h);
          ctx.lineTo(p.x + p.w - 28, p.y + p.h + 22);
          ctx.stroke();
        }

        const woodGrad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + Math.min(p.h, 96));
        if (isIronwood) {
          woodGrad.addColorStop(0, p.kind === "beam" ? "#5c4435" : "#402d24");
          woodGrad.addColorStop(0.26, "#281c18");
          woodGrad.addColorStop(1, "#120c0c");
        } else if (isBrightOak) {
          woodGrad.addColorStop(0, "#d49a57");
          woodGrad.addColorStop(0.22, "#a96e35");
          woodGrad.addColorStop(1, "#5c3919");
        } else {
          woodGrad.addColorStop(0, p.kind === "beam" ? "#96693d" : "#78512f");
          woodGrad.addColorStop(0.28, "#4f341e");
          woodGrad.addColorStop(1, "#22150c");
        }
        ctx.fillStyle = woodGrad;
        this._roundRect(ctx, p.x, p.y, p.w, p.h, 4);
        ctx.fill();

        // Top sunlit deck trim / copper rim (brighter highlight on Target Platform!)
        const isTarget = p.role === "targetDeck";
        ctx.fillStyle = isTarget ? "#63e6d3" : isBrightOak ? "#f2c67c" : isIronwood ? "#b37c3b" : "#b0824d";
        ctx.fillRect(p.x, p.y, p.w, 6);
        ctx.fillStyle = isTarget
          ? "rgba(218, 255, 248, 0.7)"
          : isIronwood
            ? "rgba(255, 198, 112, 0.36)"
            : "rgba(255, 244, 210, 0.48)";
        ctx.fillRect(p.x, p.y, p.w, 2);

        // Wood plank seams & iron bolts
        ctx.strokeStyle = isIronwood ? "rgba(10, 6, 6, 0.7)" : "rgba(18, 10, 5, 0.56)";
        ctx.lineWidth = 1.5;
        for (let sx = p.x + 42; sx < p.x + p.w - 8; sx += 42) {
          ctx.beginPath();
          ctx.moveTo(sx, p.y + 6);
          ctx.lineTo(sx, p.y + p.h);
          ctx.stroke();
        }
        if (p.h > 48) {
          for (let sy = p.y + 34; sy < p.y + p.h - 10; sy += 32) {
            ctx.beginPath();
            ctx.moveTo(p.x, sy);
            ctx.lineTo(p.x + p.w, sy);
            ctx.stroke();
          }
          // Subtle deck-side glowing amber seam & rust/crack damage on Level 2
          if (isIronwood) {
            ctx.fillStyle = `rgba(245, 132, 56, ${0.28 + metro.pulse * 0.3})`;
            ctx.fillRect(p.x + 10, p.y + 32, p.w - 20, 3);
            // Rust patches & jagged structural hull cracks
            ctx.fillStyle = "rgba(128, 52, 26, 0.38)";
            for (let rx = p.x + 32; rx < p.x + p.w - 28; rx += 92) {
              ctx.beginPath();
              ctx.ellipse(rx, p.y + 20, 16, 7, 0.15, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = "rgba(12, 6, 6, 0.72)";
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              ctx.moveTo(rx + 28, p.y + 6);
              ctx.lineTo(rx + 22, p.y + 24);
              ctx.lineTo(rx + 30, p.y + 42);
              ctx.stroke();
            }
          }
        }
        ctx.fillStyle = isIronwood ? "#d6a456" : "#1c1915";
        for (let bx = p.x + 12; bx < p.x + p.w - 10; bx += 42) {
          ctx.beginPath();
          ctx.arc(bx, p.y + 13, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Level 1 organic details: hanging sea-moss fronds & barnacle clusters
        if (!isIronwood && p.w >= 110) {
          ctx.fillStyle = "rgba(44, 142, 118, 0.56)";
          for (let mx = p.x + 26; mx < p.x + p.w - 26; mx += 78) {
            ctx.beginPath();
            ctx.moveTo(mx - 10, p.y + 5);
            ctx.quadraticCurveTo(mx - 6, p.y + 20, mx - 2, p.y + 10);
            ctx.quadraticCurveTo(mx + 4, p.y + 26, mx + 10, p.y + 5);
            ctx.closePath();
            ctx.fill();
          }
          // Barnacle studs along right edge
          ctx.fillStyle = "rgba(182, 204, 198, 0.45)";
          ctx.beginPath();
          ctx.arc(p.x + p.w - 18, p.y + 18, 3.2, 0, Math.PI * 2);
          ctx.arc(p.x + p.w - 12, p.y + 21, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Brass/copper corner brackets on thin beams & ironwood decks
        if (p.kind === "beam" || isIronwood) {
          ctx.fillStyle = isIronwood ? "#c98b3e" : "#c99a45";
          ctx.fillRect(p.x, p.y, 7, Math.min(p.h, 36));
          ctx.fillRect(p.x + p.w - 7, p.y, 7, Math.min(p.h, 36));
        }

        // Outline
        ctx.strokeStyle = isIronwood ? "#0f0909" : "#1a1008";
        ctx.lineWidth = 2;
        this._roundRect(ctx, p.x, p.y, p.w, p.h, 4);
        ctx.stroke();
        ctx.restore();
      }
    }

    // =========================================================================
    // STEAM VENTS
    // =========================================================================
    _drawSteamVents(ctx, level, metro) {
      for (const v of level.steamVents) {
        ctx.save();
        // Brass grate base
        ctx.fillStyle = "#5c4524";
        ctx.fillRect(v.x - 4, v.y - 7, v.w + 8, 9);
        ctx.fillStyle = v.isActive ? "#ff8861" : v.isWarning ? "#f5c25b" : "#22292e";
        ctx.fillRect(v.x + 2, v.y - 5, v.w - 4, 5);

        if (v.isWarning) {
          // Simmering warning column
          const phase = metro.getBeatPhase();
          const warnH = 26 + phase * 30;
          const grad = ctx.createLinearGradient(v.x, v.y - 6, v.x, v.y - 6 - warnH);
          grad.addColorStop(0, "rgba(245, 194, 91, 0.7)");
          grad.addColorStop(1, "rgba(245, 194, 91, 0)");
          ctx.fillStyle = grad;
          ctx.fillRect(v.x + 2, v.y - 6 - warnH, v.w - 4, warnH);

          ctx.font = "700 13px 'Trebuchet MS', sans-serif";
          ctx.textAlign = "center";
          ctx.fillStyle = "#ffe29c";
          ctx.fillText("!", v.x + v.w * 0.5, v.y - 26 - Math.sin(metro.totalTime * 22) * 4);
        } else if (v.isActive) {
          // Active lethal steam jet
          const grad = ctx.createLinearGradient(v.x, v.y - 6, v.x, v.y - 6 - v.height);
          grad.addColorStop(0, "rgba(255, 240, 224, 0.96)");
          grad.addColorStop(0.55, "rgba(242, 118, 91, 0.78)");
          grad.addColorStop(1, "rgba(242, 118, 91, 0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(v.x - 1, v.y - 6);
          ctx.lineTo(v.x + v.w + 1, v.y - 6);
          ctx.lineTo(v.x + v.w + 9, v.y - 6 - v.height);
          ctx.lineTo(v.x - 9, v.y - 6 - v.height);
          ctx.closePath();
          ctx.fill();

          // Billowing puff circles along column
          for (let i = 0; i < 6; i++) {
            const py = v.y - 18 - ((i * 28 + metro.totalTime * 220) % v.height);
            const px = v.x + v.w * 0.5 + Math.sin(metro.totalTime * 18 + i * 2) * 8;
            ctx.fillStyle = "rgba(255, 248, 240, 0.55)";
            ctx.beginPath();
            ctx.arc(px, py, 9 + (i % 3) * 4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }
    }

    // =========================================================================
    // BEAT-DRIVEN SLIDING BULKHEADS
    // =========================================================================
    _drawBulkheads(ctx, level) {
      for (const b of level.bulkheads) {
        ctx.save();
        // Overhead hydraulic piston housing
        ctx.fillStyle = "#1c242c";
        ctx.fillRect(b.x + b.w * 0.5 - 8, b.openY - 90, 16, b.y - (b.openY - 90));
        ctx.strokeStyle = "#5c6c7a";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(b.x + b.w * 0.5 - 8, b.openY - 90, 16, b.y - (b.openY - 90));

        // Heavy steel/brass bulkhead gate
        const gateGrad = ctx.createLinearGradient(b.x, b.y, b.x + b.w, b.y);
        gateGrad.addColorStop(0, "#3b2c1a");
        gateGrad.addColorStop(0.5, "#6b4f2a");
        gateGrad.addColorStop(1, "#2a1f13");
        ctx.fillStyle = gateGrad;
        ctx.fillRect(b.x, b.y, b.w, b.h);

        // Hazard diagonal chevrons near bottom edge
        ctx.save();
        ctx.beginPath();
        ctx.rect(b.x + 2, b.y + b.h - 26, b.w - 4, 24);
        ctx.clip();
        ctx.fillStyle = "#d99d3b";
        for (let sx = -30; sx < b.w + 30; sx += 16) {
          ctx.beginPath();
          ctx.moveTo(b.x + sx, b.y + b.h);
          ctx.lineTo(b.x + sx + 8, b.y + b.h);
          ctx.lineTo(b.x + sx + 20, b.y + b.h - 26);
          ctx.lineTo(b.x + sx + 12, b.y + b.h - 26);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();

        // Brass frame outline
        ctx.strokeStyle = b.isClosed ? "#f2a25b" : "#63e6d3";
        ctx.lineWidth = 2.5;
        ctx.strokeRect(b.x, b.y, b.w, b.h);

        // Small status pips showing closed beats or reversal gate label
        ctx.font = "700 9.5px 'Trebuchet MS', sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = b.reversalGate ? (b.isClosed ? "#ff9b54" : "#63e6d3") : "#f8dc93";
        const label = b.reversalGate
          ? (b.isClosed ? "⇄ BLOCKED" : "⇄ REV GATE")
          : b.closedBeats[0] === 0
            ? "OPEN 3·4"
            : "OPEN 1·2";
        ctx.fillText(label, b.x + b.w * 0.5, b.y + 18);

        ctx.restore();
      }
    }

    // =========================================================================
    // RIGGING-BALLAST LINK CABLES (WINCH -> COUPLED MOVING PLATFORM)
    // =========================================================================
    _drawRiggingLinks(ctx, level, metro) {
      const rigMap = {};
      for (const r of level.pendulums) rigMap[r.id] = r;

      ctx.save();
      for (const plat of level.platforms) {
        if ((plat.kind !== "moving" && plat.kind !== "conveyor") || !plat.rigId) continue;
        const rig = rigMap[plat.rigId];
        if (!rig) continue;

        const x1 = rig.pivotX;
        const y1 = rig.pivotY;
        const x2 = plat.x + plat.w * 0.5;
        const y2 = plat.y + 4;
        const midX = (x1 + x2) * 0.5;
        const midY = Math.min(y1, y2) - 40;
        const synced = rig.isSynced;
        const tooFast = rig.currentBpm > rig.targetBpm;
        const cableColor = synced ? "#63e6d3" : tooFast ? "#ef6a5b" : "#f5c25b";

        // Outer braided cable shadow
        ctx.strokeStyle = "rgba(18, 12, 8, 0.55)";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.quadraticCurveTo(midX, midY, x2, y2);
        ctx.stroke();

        // Pulsing energy conduit dashed line traveling at rig's LIVE BPM speed!
        ctx.strokeStyle = cableColor;
        ctx.globalAlpha = synced ? 0.85 : 0.68;
        ctx.lineWidth = 2.4;
        ctx.setLineDash([10, 10]);
        ctx.lineDashOffset = -rig.phaseAccum * 26;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }

    // =========================================================================
    // SWINGING PENDULUM HAZARDS WITH SLIDABLE BRASS RIGGING WEIGHTS
    // =========================================================================
    _drawPendulums(ctx, level) {
      const PC = GM.CONFIG.PENDULUM;
      for (const p of level.pendulums) {
        const effLen = p.length * (p.weightRatio ?? 1);
        const angle = p.angle ?? Math.atan2(p.bobX - p.pivotX, p.bobY - p.pivotY);
        const isSynced = Boolean(p.isSynced);
        const tooFast = (p.currentBpm ?? p.targetBpm) > p.targetBpm;
        const active = p.isDragging || p.isHovered || p.isFocused;
        const stateColor = isSynced ? "#63e6d3" : tooFast ? "#ef6a5b" : "#f5c25b";

        ctx.save();

        // Live sweep arc at current ballast position
        ctx.strokeStyle = isSynced ? "rgba(99, 230, 211, 0.34)" : tooFast ? "rgba(239, 106, 91, 0.32)" : "rgba(245, 194, 91, 0.3)";
        ctx.lineWidth = active ? 2.5 : 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.arc(
          p.pivotX,
          p.pivotY,
          effLen,
          Math.PI * 0.5 - p.maxAngle,
          Math.PI * 0.5 + p.maxAngle
        );
        ctx.stroke();
        ctx.setLineDash([]);

        // Full-length calibrated brass rigging track (rotates with pendulum arm)
        ctx.save();
        ctx.translate(p.pivotX, p.pivotY);
        ctx.rotate(-angle);

        // Twin tension rigging guide rails flanking the track
        ctx.strokeStyle = active ? "rgba(248, 220, 147, 0.7)" : "rgba(138, 122, 98, 0.55)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-7, 14);
        ctx.lineTo(-7, p.length);
        ctx.moveTo(7, 14);
        ctx.lineTo(7, p.length);
        ctx.stroke();

        // Slotted central iron rod
        ctx.strokeStyle = "#4d4336";
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, p.length + 6);
        ctx.stroke();

        // Inner glowing track groove from MIN_RATIO to MAX_RATIO
        const minY = p.length * PC.MIN_RATIO;
        const maxY = p.length * PC.MAX_RATIO;
        ctx.strokeStyle = isSynced ? "#63e6d3" : active ? "#f8dc93" : "rgba(224, 180, 92, 0.48)";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(0, minY);
        ctx.lineTo(0, maxY);
        ctx.stroke();

        // Calibrated brass notch marks along the rigging track
        for (let r = 0.45; r <= 1.001; r += 0.11) {
          const ny = p.length * Math.min(r, 1);
          ctx.strokeStyle = "rgba(248, 220, 147, 0.45)";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(-9, ny);
          ctx.lineTo(9, ny);
          ctx.stroke();
        }

        // === GHOST PREVIEW NOTCH FOR INCOMING DYNAMIC TEMPO SHIFT ===
        if (typeof p.nextTargetBpmRatio === "number") {
          const nextY = p.length * p.nextTargetBpmRatio;
          ctx.save();
          ctx.setLineDash([4, 3]);
          ctx.strokeStyle = "rgba(162, 245, 238, 0.85)";
          ctx.lineWidth = 2;
          ctx.strokeRect(-16, nextY - 8, 32, 16);
          ctx.setLineDash([]);
          ctx.restore();
        }

        // === GLOWING TARGET TEMPO NOTCH BRACKET ===
        if (typeof p.targetBpmRatio === "number") {
          const targetY = p.length * p.targetBpmRatio;
          if (p.largeTargetNotch) {
            // Extra-large, unmistakable orange-gold synchronization zone for Level 2
            const halfW = 24;
            const halfH = 18;
            ctx.fillStyle = isSynced ? "rgba(99, 230, 211, 0.34)" : "rgba(255, 148, 56, 0.32)";
            this._roundRect(ctx, -halfW, targetY - halfH, halfW * 2, halfH * 2, 7);
            ctx.fill();
            ctx.strokeStyle = isSynced ? "#63e6d3" : "#ff9b42";
            ctx.lineWidth = 3.5;
            this._roundRect(ctx, -halfW, targetY - halfH, halfW * 2, halfH * 2, 7);
            ctx.stroke();

            // Bold outer brass target chevrons pointing directly inward
            ctx.strokeStyle = isSynced ? "#a8fff3" : "#ffe29c";
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.moveTo(-halfW - 10, targetY - 6);
            ctx.lineTo(-halfW - 3, targetY);
            ctx.lineTo(-halfW - 10, targetY + 6);
            ctx.moveTo(halfW + 10, targetY - 6);
            ctx.lineTo(halfW + 3, targetY);
            ctx.lineTo(halfW + 10, targetY + 6);
            ctx.stroke();

            // Crisp side label pointing to the exact target tempo
            ctx.save();
            ctx.translate(halfW + 16, targetY);
            ctx.rotate(angle); // keep text upright while swinging!
            ctx.font = "700 10px 'Trebuchet MS', sans-serif";
            ctx.textAlign = "left";
            ctx.fillStyle = isSynced ? "#63e6d3" : "#ffe29c";
            ctx.fillText(isSynced ? "✓ SYNC" : `TARGET ${p.targetBpm}`, 0, 4);
            ctx.restore();
          } else {
            ctx.fillStyle = isSynced ? "rgba(99, 230, 211, 0.35)" : "rgba(248, 220, 147, 0.25)";
            ctx.fillRect(-16, targetY - 10, 32, 20);
            ctx.strokeStyle = isSynced ? "#63e6d3" : "#ffe29c";
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(-18, targetY - 8);
            ctx.lineTo(-12, targetY - 8);
            ctx.lineTo(-12, targetY + 8);
            ctx.lineTo(-18, targetY + 8);
            ctx.moveTo(18, targetY - 8);
            ctx.lineTo(12, targetY - 8);
            ctx.lineTo(12, targetY + 8);
            ctx.lineTo(18, targetY + 8);
            ctx.stroke();
          }
        }

        // Pulley end-cap at bottom tip of track
        ctx.fillStyle = "#5c4223";
        ctx.strokeStyle = "#c99a45";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, p.length + 4, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Up/Down slide chevron affordances around the weight when hovered/dragging/focused
        if (active) {
          const bobLocalY = p.length * p.weightRatio;
          ctx.strokeStyle = p.isDragging ? "#fff5be" : stateColor;
          ctx.lineWidth = 2.5;
          ctx.lineCap = "round";
          ctx.lineJoin = "round";
          if (p.weightRatio > PC.MIN_RATIO + 0.02) {
            ctx.beginPath();
            ctx.moveTo(-7, bobLocalY - p.radius - 13);
            ctx.lineTo(0, bobLocalY - p.radius - 21);
            ctx.lineTo(7, bobLocalY - p.radius - 13);
            ctx.stroke();
          }
          if (p.weightRatio < PC.MAX_RATIO - 0.02) {
            ctx.beginPath();
            ctx.moveTo(-7, bobLocalY + p.radius + 13);
            ctx.lineTo(0, bobLocalY + p.radius + 21);
            ctx.lineTo(7, bobLocalY + p.radius + 13);
            ctx.stroke();
          }
        }
        ctx.restore();

        // Ceiling winch housing & pivot bolt
        ctx.fillStyle = "#3a2b1b";
        ctx.strokeStyle = isSynced ? "#63e6d3" : "#c99a45";
        ctx.lineWidth = 2;
        this._roundRect(ctx, p.pivotX - 24, p.pivotY - 14, 48, 22, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = stateColor;
        ctx.beginPath();
        ctx.arc(p.pivotX, p.pivotY, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#241608";
        ctx.lineWidth = 1.8;
        ctx.stroke();

        // Always-visible compact BPM readout badge above pivot so tempo target is crystal clear
        const curBpm = Math.round(p.currentBpm ?? p.targetBpm);
        const dirHint = isSynced ? "✓ SYNCED" : tooFast ? "↓ SLOWER" : "↑ FASTER";
        const label = `${curBpm}/${p.targetBpm} BPM · ${dirHint}`;
        ctx.font = "700 10px 'Trebuchet MS', sans-serif";
        const tw = ctx.measureText(label).width + 16;
        ctx.fillStyle = "rgba(5, 18, 28, 0.9)";
        ctx.strokeStyle = stateColor;
        ctx.lineWidth = active || isSynced ? 1.8 : 1.2;
        this._roundRect(ctx, p.pivotX - tw * 0.5, p.pivotY - 38, tw, 18, 5);
        ctx.fill();
        ctx.stroke();
        ctx.textAlign = "center";
        ctx.fillStyle = stateColor;
        ctx.fillText(label, p.pivotX, p.pivotY - 26);

        // Sliding spiked brass ballast counterweight
        ctx.translate(p.bobX, p.bobY);

        // Smooth clockwise stability fill ring while holding target tempo
        const holdFrac = GM.utils.clamp((p.syncHold || 0) / PC.SYNC_HOLD_SECONDS, 0, 1);
        if (holdFrac > 0.02 && !isSynced) {
          ctx.strokeStyle = "#63e6d3";
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(
            0,
            0,
            p.radius + 14,
            -Math.PI * 0.5,
            -Math.PI * 0.5 + Math.PI * 2 * holdFrac
          );
          ctx.stroke();
        }
        if (active || isSynced) {
          ctx.strokeStyle = p.isDragging ? "#fff5be" : stateColor;
          ctx.lineWidth = p.isDragging ? 3 : 2;
          ctx.beginPath();
          ctx.arc(0, 0, p.radius + 11, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = isSynced ? "rgba(99, 230, 211, 0.24)" : tooFast ? "rgba(239, 106, 91, 0.25)" : "rgba(245, 194, 91, 0.24)";
        ctx.beginPath();
        ctx.arc(0, 0, p.radius + 8, 0, Math.PI * 2);
        ctx.fill();

        // Outer spikes
        ctx.fillStyle = stateColor;
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a - 0.18) * (p.radius - 2), Math.sin(a - 0.18) * (p.radius - 2));
          ctx.lineTo(Math.cos(a) * (p.radius + 8), Math.sin(a) * (p.radius + 8));
          ctx.lineTo(Math.cos(a + 0.18) * (p.radius - 2), Math.sin(a + 0.18) * (p.radius - 2));
          ctx.closePath();
          ctx.fill();
        }

        const bobGrad = ctx.createRadialGradient(-6, -6, 3, 0, 0, p.radius);
        bobGrad.addColorStop(0, "#ffe4a3");
        bobGrad.addColorStop(0.6, p.isDragging ? "#d9a23f" : "#b07428");
        bobGrad.addColorStop(1, "#3b230b");
        ctx.fillStyle = bobGrad;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#241508";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Central sliding brass handle grip diamond
        ctx.fillStyle = isSynced ? "#63e6d3" : "#f8dc93";
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-5, -5, 10, 10);
        ctx.strokeStyle = "#241508";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(-5, -5, 10, 10);

        ctx.restore();
      }
    }

    // =========================================================================
    // COLLECTIBLES, CHECKPOINT BELL, & EXTRACTION HATCH
    // =========================================================================
    _drawCoins(ctx, level, metro) {
      for (const c of level.coins) {
        if (c.collected) continue;
        const bob = Math.sin(metro.totalTime * 4 + c.x * 0.05) * 4;
        const spin = Math.max(0.32, Math.abs(Math.cos(metro.totalTime * 3.4 + c.x * 0.04)));

        ctx.save();
        ctx.translate(c.x, c.y + bob);
        ctx.fillStyle = "rgba(248, 220, 147, 0.22)";
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fill();

        ctx.scale(spin, 1);
        ctx.fillStyle = "#f5c453";
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#fff1bd";
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = "#9c6d1b";
        ctx.fillRect(-2, -4, 4, 8);
        ctx.restore();
      }
    }

    _drawRelics(ctx, level, metro) {
      for (const r of level.relics) {
        if (r.collected) continue;
        const bob = Math.sin(metro.totalTime * 3.1 + r.x * 0.03) * 6;
        const glowR = 32 + metro.pulse * 12;

        ctx.save();
        ctx.translate(r.x, r.y + bob);

        const glow = ctx.createRadialGradient(0, 0, 5, 0, 0, glowR);
        glow.addColorStop(0, "rgba(99, 230, 211, 0.65)");
        glow.addColorStop(0.5, "rgba(248, 220, 147, 0.35)");
        glow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, glowR, 0, Math.PI * 2);
        ctx.fill();

        // Rotating brass clockwork relic gear
        this._drawGear(ctx, 0, 0, 18, 8, metro.totalTime * 1.4, "#f7d47c");
        ctx.fillStyle = "#63e6d3";
        ctx.beginPath();
        ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.font = "700 9px 'Trebuchet MS', sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#e6fffb";
        ctx.fillText(r.label, 0, 31);
        ctx.restore();
      }
    }

    _drawCheckpoints(ctx, level, metro) {
      for (const cp of level.checkpoints) {
        ctx.save();
        ctx.translate(cp.x, cp.y);

        // Post
        ctx.fillStyle = "#5c4223";
        ctx.fillRect(-4, -76, 8, 76);
        ctx.fillStyle = "#c99a45";
        ctx.fillRect(-16, -78, 32, 6);

        // Bell
        const swing = cp.activated ? Math.sin(metro.totalTime * 5) * 0.22 : Math.sin(metro.totalTime * 1.8) * 0.05;
        ctx.save();
        ctx.translate(0, -72);
        ctx.rotate(swing);
        if (cp.activated) {
          ctx.shadowColor = "#63e6d3";
          ctx.shadowBlur = 18;
        }
        ctx.fillStyle = cp.activated ? "#63e6d3" : "#d4a34c";
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.quadraticCurveTo(-12, 18, -17, 26);
        ctx.lineTo(17, 26);
        ctx.quadraticCurveTo(12, 18, 10, 0);
        ctx.closePath();
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "#2b1b0a";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();

        ctx.font = "700 10px 'Trebuchet MS', sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = cp.activated ? "#63e6d3" : "#d8bd80";
        ctx.fillText(cp.activated ? "CHECKPOINT" : "BELL", 0, -88);
        ctx.restore();
      }
    }

    _drawGoalHatch(ctx, level, metro, relicsCollected, rigsSynced, syncProgress = 0) {
      const g = level.goal;
      const totalRelics = level.relics.length;
      const totalRigs = level.pendulums.length;
      const isOpen = relicsCollected >= totalRelics && rigsSynced >= totalRigs;
      const gx = g.x;
      const gy = g.y;
      const isAltar = g.style === "chronometerAltar";

      ctx.save();

      // Surface winch chains (Deck I) or vertical energy conduit beam (Deck II)
      if (!isAltar) {
        ctx.strokeStyle = "rgba(180, 152, 98, 0.55)";
        ctx.lineWidth = 3;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(gx - 22, gy - 118);
        ctx.lineTo(gx - 22, 0);
        ctx.moveTo(gx + 22, gy - 118);
        ctx.lineTo(gx + 22, 0);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (isOpen) {
        const beamGrad = ctx.createLinearGradient(gx, gy - 60, gx, 0);
        beamGrad.addColorStop(0, "rgba(255, 224, 140, 0.42)");
        beamGrad.addColorStop(1, "rgba(255, 168, 76, 0)");
        ctx.fillStyle = beamGrad;
        ctx.fillRect(gx - 34, 0, 68, gy - 50);
      }

      // Stepped carved pedestal
      ctx.fillStyle = isAltar ? "#2b1c14" : "#3b2c1a";
      ctx.fillRect(gx - 56, gy - 12, 112, 12);
      ctx.fillStyle = isAltar ? "#8f6230" : "#5e4326";
      ctx.fillRect(gx - 48, gy - 18, 96, 6);

      // Counter-rotating brass astrolabe gear halos behind Grand Chronometer Altar (Deck II)
      if (isAltar) {
        this._drawGear(
          ctx,
          gx,
          gy - 66,
          62,
          14,
          metro.totalTime * 0.55,
          isOpen ? "rgba(248, 220, 147, 0.72)" : "rgba(180, 134, 62, 0.45)"
        );
        this._drawGear(
          ctx,
          gx,
          gy - 66,
          48,
          10,
          -metro.totalTime * 0.85,
          isOpen ? "rgba(245, 166, 66, 0.8)" : "rgba(130, 92, 42, 0.45)"
        );
      }

      // Aura glow when unlocked
      if (isOpen) {
        const glowColor = isAltar ? "rgba(255, 196, 98, 0.78)" : "rgba(99, 230, 211, 0.78)";
        const midColor = isAltar ? "rgba(242, 116, 76, 0.36)" : "rgba(248, 220, 147, 0.34)";
        const glow = ctx.createRadialGradient(gx, gy - 60, 8, gx, gy - 60, 102 + metro.pulse * 18);
        glow.addColorStop(0, glowColor);
        glow.addColorStop(0.55, midColor);
        glow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(gx, gy - 60, 102 + metro.pulse * 18, 0, Math.PI * 2);
        ctx.fill();
      }

      // Main Diving Bell / Sanctum Arch frame
      ctx.fillStyle = isOpen ? (isAltar ? "#3b2316" : "#124247") : "#1f262e";
      ctx.beginPath();
      ctx.arc(gx, gy - 62, 40, Math.PI, 0);
      ctx.lineTo(gx + 40, gy - 18);
      ctx.lineTo(gx - 40, gy - 18);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = isOpen ? "#f8dc93" : "#8a7147";
      ctx.lineWidth = 4.5;
      ctx.stroke();

      // Corner rivet studs along arch
      ctx.fillStyle = "#f2d288";
      for (let i = 0; i <= 6; i++) {
        const a = Math.PI + (i / 6) * Math.PI;
        ctx.beginPath();
        ctx.arc(gx + Math.cos(a) * 40, gy - 62 + Math.sin(a) * 40, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Inner portal iris or relic sockets
      if (isOpen) {
        ctx.fillStyle = isAltar ? "#f5a642" : "#63e6d3";
        ctx.beginPath();
        ctx.arc(gx, gy - 58, 25 + Math.sin(metro.totalTime * 6) * 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff8e0";
        ctx.beginPath();
        ctx.arc(gx, gy - 58, 12, 0, Math.PI * 2);
        ctx.fill();
      } else if (totalRelics === 0) {
        // Level 1 beginner goal shows a clear amber sync padlock circle
        ctx.fillStyle = "#0e1e26";
        ctx.beginPath();
        ctx.arc(gx, gy - 58, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#f5c25b";
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.font = "700 9px 'Trebuchet MS', sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#f8dc93";
        ctx.fillText("84 BPM", gx, gy - 55);
      } else {
        for (let i = 0; i < totalRelics; i++) {
          const sx = gx + (i - 1) * 19;
          const sy = gy - 56;
          ctx.fillStyle = i < relicsCollected ? (isAltar ? "#f5a642" : "#63e6d3") : "#0e141b";
          ctx.beginPath();
          ctx.arc(sx, sy, 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#c99a45";
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }
      }

      // Ornate top Extraction Bell finial
      const bellSwing = isOpen ? Math.sin(metro.totalTime * 4.5) * 0.16 : 0;
      ctx.save();
      ctx.translate(gx, gy - 118);
      ctx.rotate(bellSwing);
      ctx.fillStyle = isOpen ? "#f8dc93" : "#9c7838";
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.quadraticCurveTo(-15, 14, -20, 22);
      ctx.lineTo(20, 22);
      ctx.quadraticCurveTo(15, 14, 12, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#2e1c0a";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      // Stepped brass target activation plate when level requires explicit activation
      if (g.requireActivation) {
        const actProg = GM.utils.clamp(g.activationProgress || 0, 0, 1);
        const plateColor = isOpen ? "#63e6d3" : "#d9a24b";
        ctx.fillStyle = isOpen ? "rgba(99, 230, 211, 0.25)" : "rgba(245, 194, 91, 0.14)";
        this._roundRect(ctx, gx - 50, gy - 12, 100, 12, 4);
        ctx.fill();
        if (actProg > 0.01) {
          ctx.fillStyle = "#63e6d3";
          this._roundRect(ctx, gx - 48, gy - 10, 96 * actProg, 8, 3);
          ctx.fill();
        }
        ctx.strokeStyle = plateColor;
        ctx.lineWidth = 2;
        this._roundRect(ctx, gx - 50, gy - 12, 100, 12, 4);
        ctx.stroke();

        // Compact semicircular diegetic Synchronization Meter mounted above the Target Platform
        const meterY = gy - 152;
        const pct = Math.round(GM.utils.clamp(syncProgress, 0, 1) * 100);
        ctx.save();
        ctx.fillStyle = "rgba(5, 18, 28, 0.88)";
        ctx.strokeStyle = isOpen ? "#63e6d3" : "#c99a45";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(gx, meterY, 34, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Colored sweep arc showing live synchronization %
        const endA = Math.PI + Math.PI * GM.utils.clamp(syncProgress, 0, 1);
        ctx.strokeStyle = isOpen ? "#63e6d3" : syncProgress > 0.6 ? "#f8dc93" : "#f5a642";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(gx, meterY, 26, Math.PI, endA);
        ctx.stroke();

        // Dial needle
        ctx.strokeStyle = "#fff5d6";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(gx, meterY);
        ctx.lineTo(gx + Math.cos(endA) * 24, meterY + Math.sin(endA) * 24);
        ctx.stroke();
        ctx.fillStyle = "#f0c869";
        ctx.beginPath();
        ctx.arc(gx, meterY, 4, 0, Math.PI * 2);
        ctx.fill();

        ctx.font = "700 10px 'Trebuchet MS', sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = isOpen ? "#63e6d3" : "#f8dc93";
        ctx.fillText(`SYNC ${pct}%`, gx, meterY + 13);
        ctx.restore();
      }

      ctx.font = "700 11px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = isOpen ? (isAltar ? "#ffe29c" : "#63e6d3") : "#d8bd80";
      const totalTargets = level.targetPlates ? level.targetPlates.length : 0;
      const lockMsg =
        relicsCollected < totalRelics
          ? `${relicsCollected}/${totalRelics} RELICS`
          : rigsSynced < totalRigs
            ? `LOCKED · SYNC ${rigsSynced}/${totalRigs}`
            : `ACTIVATE TARGETS ${level.targetPlates ? level.targetPlates.filter((t) => t.activated).length : 0}/${totalTargets}`;
      const openMsg = g.requireActivation
        ? (g.activationProgress > 0.05 ? `ACTIVATING ${Math.round(g.activationProgress * 100)}%` : "STEP / [F] TO ACTIVATE")
        : (level.index === 0 ? "ENTER → DECK II" : "RING TO CLEAR!");
      ctx.fillText(isOpen ? openMsg : lockMsg, gx, gy - 126);
      ctx.restore();
    }

    // =========================================================================
    // PLAYER — BRASS CLOCKWORK DIVER
    // =========================================================================
    _drawPlayer(ctx, p, metro, dashReadyRatio) {
      // Afterimages during dash
      for (const img of p.afterimages) {
        ctx.save();
        ctx.globalAlpha = img.alpha * 0.5;
        ctx.fillStyle = img.perfect ? "#f8dc93" : "#63e6d3";
        this._roundRect(ctx, img.x, img.y, p.w, p.h, 8);
        ctx.fill();
        ctx.restore();
      }

      // Blink during damage invulnerability
      if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 16) % 2 === 0) {
        return;
      }

      const cx = p.getCenterX();
      const footY = p.y + p.h;

      ctx.save();
      ctx.translate(cx, footY);
      ctx.scale(p.squashX * p.facing, p.squashY);

      // Forward visor light cone
      const cone = ctx.createRadialGradient(10, -32, 4, 58, -32, 115);
      cone.addColorStop(0, "rgba(130, 245, 232, 0.24)");
      cone.addColorStop(1, "rgba(130, 245, 232, 0)");
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(8, -36);
      ctx.lineTo(130, -76);
      ctx.lineTo(130, 14);
      ctx.lineTo(8, -26);
      ctx.closePath();
      ctx.fill();

      // Animated boots
      const stride = p.onGround && Math.abs(p.vx) > 20 ? Math.sin(p.walkCycle) * 7 : p.onGround ? 0 : 4;
      ctx.fillStyle = "#5c3d1e";
      this._roundRect(ctx, -10 + stride, -9, 10, 9, 3);
      ctx.fill();
      this._roundRect(ctx, 1 - stride, -9, 10, 9, 3);
      ctx.fill();

      // Oxygen brass tank on back
      ctx.fillStyle = "#9c702d";
      this._roundRect(ctx, -16, -30, 8, 19, 3);
      ctx.fill();
      ctx.strokeStyle = "#2b1c0b";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Diving suit torso
      ctx.fillStyle = p.hurtFlash > 0 ? "#ff8878" : "#254e63";
      this._roundRect(ctx, -11, -28, 22, 22, 6);
      ctx.fill();
      ctx.strokeStyle = "#c99a45";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Brass shoulder collar
      ctx.fillStyle = "#e0b45c";
      this._roundRect(ctx, -13, -30, 26, 6, 3);
      ctx.fill();

      // Classic round brass diving helmet
      const helmetGrad = ctx.createRadialGradient(-3, -43, 2, 0, -39, 14);
      helmetGrad.addColorStop(0, "#ffe49e");
      helmetGrad.addColorStop(0.65, "#c9933c");
      helmetGrad.addColorStop(1, "#694516");
      ctx.fillStyle = helmetGrad;
      ctx.beginPath();
      ctx.arc(0, -39, 12.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#2b1b08";
      ctx.lineWidth = 1.8;
      ctx.stroke();

      // Glowing seafoam porthole visor
      ctx.fillStyle = p.dashTimer > 0 && p.dashIsPerfect ? "#fff5be" : "#63e6d3";
      ctx.beginPath();
      ctx.arc(5, -39, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#f8dc93";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.beginPath();
      ctx.arc(3.5, -41, 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();

      // Subtle beat ring around feet when standing in sync window
      const timing = metro.evaluateTiming();
      if (timing === "PERFECT") {
        ctx.save();
        ctx.strokeStyle = "rgba(248, 220, 147, 0.55)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(cx, footY + 2, 18 + metro.pulse * 6, 5, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Small dash cooldown bar under feet while recharging
      if (dashReadyRatio < 0.999) {
        ctx.save();
        ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
        ctx.fillRect(cx - 16, footY + 8, 32, 4);
        ctx.fillStyle = "#63e6d3";
        ctx.fillRect(cx - 16, footY + 8, 32 * dashReadyRatio, 4);
        ctx.restore();
      }
    }

    // =========================================================================
    // PARTICLES, BUBBLES, & ABYSSAL WATER
    // =========================================================================
    _drawParticles(ctx, ps) {
      // Ambient drifting bubbles
      for (const b of ps.ambientBubbles) {
        ctx.save();
        ctx.strokeStyle = `rgba(170, 240, 245, ${b.alpha})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Burst particles
      for (const p of ps.particles) {
        ctx.save();
        ctx.globalAlpha = p.alpha;
        if (p.isBubble) {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Shockwave rings
      for (const r of ps.rings) {
        ctx.save();
        ctx.globalAlpha = r.alpha;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Floating callout text
      ctx.save();
      ctx.textAlign = "center";
      for (const c of ps.callouts) {
        const a = GM.utils.clamp(c.life / c.maxLife, 0, 1);
        ctx.globalAlpha = a;
        ctx.font = `700 ${Math.round(15 * c.scale)}px Georgia, serif`;
        ctx.fillStyle = "#061018";
        ctx.fillText(c.text, c.x + 1, c.y + 1);
        ctx.fillStyle = c.color;
        ctx.fillText(c.text, c.x, c.y);
      }
      ctx.restore();
    }

    _drawAbyssalWater(ctx, level, metro, cam) {
      const surge = Math.sin(metro.beatFloat * Math.PI * 0.5) * 8;
      const y = level.waterLineY + surge;
      const left = cam.x - 40;
      const width = this.W + 80;

      ctx.save();
      const grad = ctx.createLinearGradient(0, y, 0, level.worldHeight + 40);
      grad.addColorStop(0, level.theme.waterColor);
      grad.addColorStop(1, "rgba(2, 6, 12, 0.96)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(left, level.worldHeight + 40);
      for (let x = left; x <= left + width; x += 36) {
        const wave = Math.sin(x * 0.025 + metro.totalTime * 2.6) * 5;
        ctx.lineTo(x, y + wave);
      }
      ctx.lineTo(left + width, level.worldHeight + 40);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = level.theme.waterRim;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let x = left; x <= left + width; x += 36) {
        const wave = Math.sin(x * 0.025 + metro.totalTime * 2.6) * 5;
        if (x === left) ctx.moveTo(x, y + wave);
        else ctx.lineTo(x, y + wave);
      }
      ctx.stroke();
      ctx.restore();
    }

    _drawAtmosphereOverlay(ctx, level, metro) {
      // Vignette with subtle downbeat pulse
      const pulseGlow = metro.downbeatPulse * 0.09;
      const vGrad = ctx.createRadialGradient(
        this.W * 0.5,
        this.H * 0.5,
        this.W * 0.28,
        this.W * 0.5,
        this.H * 0.5,
        this.W * 0.68
      );
      vGrad.addColorStop(0, "rgba(0,0,0,0)");
      vGrad.addColorStop(1, level.theme.fogColor);
      ctx.fillStyle = vGrad;
      ctx.fillRect(0, 0, this.W, this.H);

      if (pulseGlow > 0.005) {
        ctx.save();
        ctx.strokeStyle = level.theme.tintAccent;
        ctx.globalAlpha = pulseGlow;
        ctx.lineWidth = 10;
        ctx.strokeRect(5, 5, this.W - 10, this.H - 10);
        ctx.restore();
      }
    }

    // =========================================================================
    // CANVAS HUD — TITLE, LEVEL, SYNC %, TIMER, ACTIVATIONS, ATTEMPTS, & BUTTONS
    // =========================================================================
    _drawHUD(ctx, game) {
      const level = game.level;
      const totalRigs = level.pendulums.length;
      const allRigsSynced = game.rigsSynced >= totalRigs;
      const syncPct = Math.round(game.getSyncProgress() * 100);
      const timerStr = GM.utils.formatTime(game.elapsedTime);

      ctx.save();

      // -----------------------------------------------------------------------
      // LEFT WING: Game Title, Current Level & Remaining Attempts
      // -----------------------------------------------------------------------
      ctx.fillStyle = "rgba(5, 18, 28, 0.8)";
      ctx.strokeStyle = "rgba(224, 180, 92, 0.52)";
      ctx.lineWidth = 1.5;
      this._roundRect(ctx, 16, 12, 326, 72, 10);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.font = "700 13px Georgia, serif";
      ctx.fillStyle = "#f8dc93";
      ctx.fillText("GALLEON METRONOME", 30, 31);

      ctx.font = "700 10.5px 'Trebuchet MS', sans-serif";
      ctx.fillStyle = "#63e6d3";
      ctx.fillText(`${level.roman} · ${level.name.toUpperCase()}`, 30, 48);

      // Remaining Attempts label + brass heart pips + numeric readout
      ctx.font = "700 9.5px 'Trebuchet MS', sans-serif";
      ctx.fillStyle = "#9db6c2";
      ctx.fillText("ATTEMPTS", 30, 70);

      const maxLives = level.maxLives || GM.CONFIG.PLAYER.MAX_LIVES;
      const heartStep = maxLives > 3 ? 18 : 24;
      for (let i = 0; i < maxLives; i++) {
        const hx = 98 + i * heartStep;
        const hy = 66;
        const filled = i < game.lives;
        ctx.fillStyle = filled ? "#f26a5b" : "rgba(255,255,255,0.12)";
        ctx.strokeStyle = filled ? "#ffd7cc" : "rgba(255,255,255,0.22)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(hx - 3.6, hy - 2.3, 4.6, Math.PI, 0);
        ctx.arc(hx + 3.6, hy - 2.3, 4.6, Math.PI, 0);
        ctx.lineTo(hx, hy + 7.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      ctx.font = "700 10.5px 'Trebuchet MS', sans-serif";
      ctx.fillStyle = game.lives <= 1 ? "#f26a5b" : "#f8dc93";
      ctx.fillText(`${game.lives} / ${maxLives}`, 98 + maxLives * heartStep + 4, 70);

      // Deck distance progress pill on bottom-right edge of left wing
      const prog = GM.utils.clamp(game.player.getCenterX() / level.goal.x, 0, 1);
      ctx.font = "700 8.5px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "right";
      ctx.fillStyle = "#9db6c2";
      ctx.fillText("DECK", 328, 60);
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      this._roundRect(ctx, 232, 64, 96, 7, 3.5);
      ctx.fill();
      ctx.fillStyle = "#f5c453";
      this._roundRect(ctx, 232, 64, Math.max(7, 96 * prog), 7, 3.5);
      ctx.fill();

      // -----------------------------------------------------------------------
      // CENTER MAST: Synchronization Progress Bar + Rigs Count + Relics
      // -----------------------------------------------------------------------
      ctx.fillStyle = "rgba(5, 18, 28, 0.8)";
      ctx.strokeStyle = allRigsSynced ? "rgba(99, 230, 211, 0.72)" : "rgba(224, 180, 92, 0.52)";
      ctx.lineWidth = 1.5;
      this._roundRect(ctx, 356, 12, 568, 72, 10);
      ctx.fill();
      ctx.stroke();

      // Sync Progress section (left 66% of center panel)
      ctx.textAlign = "left";
      ctx.font = "700 10px 'Trebuchet MS', sans-serif";
      ctx.fillStyle = game.tempoWarning ? "#ffe29c" : allRigsSynced ? "#63e6d3" : "#f5c25b";
      const shiftTag = level.dynamicTempo && game.nextTempoBpm
        ? ` · SHIFT ${game.nextTempoBpm} IN ${Math.max(1, Math.ceil(game.tempoTimer))}s`
        : "";
      ctx.fillText(`SYNCHRONIZATION METER · ${level.bpm} BPM${shiftTag}`, 374, 31);

      ctx.textAlign = "right";
      ctx.font = "700 13px Georgia, serif";
      ctx.fillStyle = allRigsSynced ? "#63e6d3" : "#f8dc93";
      ctx.fillText(`${syncPct}%`, 736, 32);

      // Sync progress bar track
      ctx.fillStyle = "rgba(255,255,255,0.1)";
      this._roundRect(ctx, 374, 41, 362, 14, 7);
      ctx.fill();
      const fillW = Math.max(syncPct > 0 ? 14 : 0, (362 * syncPct) / 100);
      if (fillW > 0) {
        const sGrad = ctx.createLinearGradient(374, 0, 736, 0);
        if (allRigsSynced) {
          sGrad.addColorStop(0, "#38d9c8");
          sGrad.addColorStop(1, "#a8fff3");
        } else {
          sGrad.addColorStop(0, "#f5a642");
          sGrad.addColorStop(1, "#f8dc93");
        }
        ctx.fillStyle = sGrad;
        this._roundRect(ctx, 374, 41, fillW, 14, 7);
        ctx.fill();
      }

      // Rig status readout underneath bar
      ctx.textAlign = "left";
      ctx.font = "700 10px 'Trebuchet MS', sans-serif";
      ctx.fillStyle = allRigsSynced ? "#63e6d3" : "#c7dbe4";
      ctx.fillText(
        allRigsSynced
          ? `BALLAST RIGS LOCKED: ${game.rigsSynced} / ${totalRigs}`
          : `BALLAST RIGS SYNCED: ${game.rigsSynced} / ${totalRigs}  (Q/E or Drag Weights)`,
        374,
        72
      );

      // Vertical divider
      ctx.strokeStyle = "rgba(224, 180, 92, 0.28)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(754, 22);
      ctx.lineTo(754, 74);
      ctx.stroke();

      // Relics / Objective section (right side of center panel)
      ctx.textAlign = "center";
      ctx.font = "700 10px 'Trebuchet MS', sans-serif";
      if (level.relics.length === 0) {
        const g = level.goal;
        ctx.fillStyle = allRigsSynced ? "#63e6d3" : "#f8dc93";
        ctx.fillText("VICTORY GOAL", 840, 29);
        ctx.font = "700 9.5px 'Trebuchet MS', sans-serif";
        ctx.fillStyle = allRigsSynced ? "#63e6d3" : "#d9e9f0";
        ctx.fillText(allRigsSynced ? "✓ 1. SYNC 84 BPM" : "○ 1. SYNC 84 BPM", 840, 48);
        ctx.fillStyle = g.activated ? "#63e6d3" : allRigsSynced ? "#ffe29c" : "#9db6c2";
        ctx.fillText(g.activated ? "✓ 2. ACTIVATED!" : "○ 2. ACTIVATE TARGET", 840, 66);
      } else if (level.targetPlates && level.targetPlates.length > 0) {
        const totalTargets = level.targetPlates.length;
        const targetsOk = game.targetsActivated >= totalTargets;
        ctx.fillStyle = targetsOk ? "#63e6d3" : "#f8dc93";
        ctx.fillText(`TARGETS ${game.targetsActivated}/${totalTargets}`, 840, 28);
        for (let i = 0; i < totalTargets; i++) {
          const tp = level.targetPlates[i];
          const tx = 840 + (i === 0 ? -24 : 24);
          ctx.fillStyle = tp.activated ? (tp.color || "#63e6d3") : "rgba(255,255,255,0.12)";
          ctx.strokeStyle = tp.color || "#f8dc93";
          ctx.lineWidth = 1.6;
          this._roundRect(ctx, tx - 16, 35, 32, 16, 4);
          ctx.fill();
          ctx.stroke();
          ctx.font = "700 9px 'Trebuchet MS', sans-serif";
          ctx.fillStyle = tp.activated ? "#0b1a22" : "#e8f3f7";
          ctx.fillText(i === 0 ? "A" : "B", tx, 46);
        }
        ctx.font = "700 9px 'Trebuchet MS', sans-serif";
        ctx.fillStyle = game.targetWindowActive ? "#ff9b54" : game.relicsCollected >= level.relics.length ? "#63e6d3" : "#c7dbe4";
        ctx.fillText(
          game.targetWindowActive
            ? `⏱ ${game.targetWindowTimer.toFixed(1)}s LEFT`
            : `RELICS ${game.relicsCollected}/${level.relics.length}`,
          840,
          69
        );
      } else {
        ctx.fillStyle = "#f8dc93";
        ctx.fillText(`RELICS ${game.relicsCollected}/${level.relics.length}`, 840, 31);
        for (let i = 0; i < level.relics.length; i++) {
          const rx = 840 + (i - 1) * 38;
          const ry = 55;
          const got = level.relics[i].collected;
          this._drawGear(
            ctx,
            rx,
            ry,
            12,
            7,
            got ? game.metronome.totalTime * 1.6 : 0,
            got ? "#63e6d3" : "rgba(224, 180, 92, 0.25)"
          );
        }
      }

      // -----------------------------------------------------------------------
      // RIGHT WING: Timer, Activation Count, Score, & Quick Pause/Restart/Mute
      // -----------------------------------------------------------------------
      ctx.fillStyle = "rgba(5, 18, 28, 0.8)";
      ctx.strokeStyle = "rgba(224, 180, 92, 0.52)";
      ctx.lineWidth = 1.5;
      this._roundRect(ctx, 938, 12, 326, 72, 10);
      ctx.fill();
      ctx.stroke();

      // Timer
      ctx.textAlign = "left";
      ctx.font = "700 9.5px 'Trebuchet MS', sans-serif";
      ctx.fillStyle = "#9db6c2";
      ctx.fillText("TIMER", 954, 29);
      ctx.font = "700 19px Georgia, serif";
      ctx.fillStyle = "#f8dc93";
      ctx.fillText(timerStr, 954, 49);

      // Activation Count + Reversal Countdown Warning
      const untilRev = 3 - (game.deckActivations % 3);
      ctx.font = "700 9.5px 'Trebuchet MS', sans-serif";
      ctx.fillStyle = game.reversalWarning ? "#ff9b54" : "#9db6c2";
      ctx.fillText(game.reversalWarning ? "⚠ REV IN 1!" : `ACT · REV IN ${untilRev}`, 1036, 29);
      ctx.font = "700 19px Georgia, serif";
      ctx.fillStyle = game.reversalWarning ? "#ff8d66" : "#63e6d3";
      ctx.fillText(String(game.deckActivations), 1036, 49);

      // Score & Combo (right aligned top row)
      ctx.textAlign = "right";
      ctx.font = "700 9.5px 'Trebuchet MS', sans-serif";
      ctx.fillStyle = game.combo > 1 ? "#63e6d3" : "#9db6c2";
      ctx.fillText(`SCORE · SYNC ×${game.combo}`, 1250, 29);
      ctx.font = "700 19px Georgia, serif";
      ctx.fillStyle = "#f8dc93";
      ctx.fillText(String(game.score).padStart(5, "0"), 1250, 49);

      // Subtle status readout on bottom left of right wing
      ctx.textAlign = "left";
      ctx.font = "700 9.5px 'Trebuchet MS', sans-serif";
      ctx.fillStyle = "#9db6c2";
      ctx.fillText("P PAUSE · R RESTART · M AUDIO", 954, 70);

      // Clickable icon pills: Pause [II], Restart [↻], Audio [♪]
      const btns = [
        { x: 1152, label: "II", tip: false },
        { x: 1190, label: "↻", tip: false },
        { x: 1228, label: game.audio.muted ? "✕" : "♪", muted: game.audio.muted },
      ];
      ctx.textAlign = "center";
      ctx.font = "700 12px 'Trebuchet MS', sans-serif";
      for (const b of btns) {
        ctx.fillStyle = b.muted ? "rgba(242, 106, 91, 0.28)" : "rgba(20, 48, 66, 0.9)";
        ctx.strokeStyle = b.muted ? "#f26a5b" : "rgba(224, 180, 92, 0.55)";
        ctx.lineWidth = 1.2;
        this._roundRect(ctx, b.x, 53, 32, 23, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = b.muted ? "#ffb3a8" : "#f8dc93";
        ctx.fillText(b.label, b.x + 16, 69);
      }

      ctx.restore();
    }

    _drawRhythmBar(ctx, metro, level) {
      const cx = this.W * 0.5;
      const cy = this.H - 42;
      const halfW = 165;
      const phase = metro.getBeatPhase(); // 0 -> 1
      const beatNum = metro.getBeatNumber(); // 1..4

      ctx.save();

      // Backing plate
      ctx.fillStyle = "rgba(5, 16, 26, 0.78)";
      ctx.strokeStyle = "rgba(224, 180, 92, 0.48)";
      ctx.lineWidth = 1.5;
      this._roundRect(ctx, cx - halfW - 26, cy - 28, (halfW + 26) * 2, 54, 12);
      ctx.fill();
      ctx.stroke();

      // 4 Beat pips (1, 2, 3, 4) across top
      for (let i = 1; i <= 4; i++) {
        const px = cx + (i - 2.5) * 44;
        const py = cy - 15;
        const active = beatNum === i;
        ctx.fillStyle = active
          ? i % 2 === 1
            ? "#f5c25b"
            : "#63e6d3"
          : "rgba(255,255,255,0.16)";
        ctx.beginPath();
        ctx.arc(px, py, active ? 6.5 : 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.font = "700 9px 'Trebuchet MS', sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = active ? "#111b24" : "#8aa3b0";
        ctx.fillText(String(i), px, py + 3);
      }

      // Rail line
      ctx.strokeStyle = "rgba(224, 180, 92, 0.3)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - halfW, cy + 9);
      ctx.lineTo(cx + halfW, cy + 9);
      ctx.stroke();

      // Converging ticks arriving precisely at center when phase hits 1 (or 0)
      const dist = (1 - phase) * halfW;
      const tickColor = dist < halfW * 0.18 ? "#f8dc93" : level.theme.tintAccent;
      ctx.fillStyle = tickColor;
      this._roundRect(ctx, cx - dist - 3.5, cy - 1, 7, 20, 3);
      ctx.fill();
      this._roundRect(ctx, cx + dist - 3.5, cy - 1, 7, 20, 3);
      ctx.fill();

      // Central brass target diamond
      const scale = 1 + metro.pulse * 0.32;
      ctx.translate(cx, cy + 9);
      ctx.scale(scale, scale);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = metro.pulse > 0.35 ? "#f8dc93" : "#1c3445";
      ctx.strokeStyle = "#f8dc93";
      ctx.lineWidth = 2.2;
      ctx.fillRect(-9, -9, 18, 18);
      ctx.strokeRect(-9, -9, 18, 18);

      ctx.restore();
    }

    _drawReversalBanner(ctx, text, color, alpha) {
      ctx.save();
      ctx.globalAlpha = GM.utils.clamp(alpha, 0, 1);
      ctx.font = "700 12px 'Trebuchet MS', sans-serif";
      const w = Math.max(360, ctx.measureText(text).width + 44);
      const x = this.W * 0.5 - w * 0.5;
      const y = 92;
      ctx.fillStyle = "rgba(38, 14, 10, 0.9)";
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      this._roundRect(ctx, x, y, w, 30, 8);
      ctx.fill();
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.fillStyle = color;
      ctx.fillText(text, this.W * 0.5, y + 19);
      ctx.restore();
    }

    _drawVictoryAnimation(ctx, game) {
      const t = game.victoryAnimTimer || game.metronome.totalTime;
      const cx = this.W * 0.5;
      const cy = this.H * 0.5;
      const isLevel2 = game.currentLevelIndex === 1 || game.state === GM.CONFIG.STATES.VICTORY;

      ctx.save();
      if (!isLevel2) {
        // === LEVEL 1 VICTORY: SUNLIT SEAFOAM & GOLD SURFACE BEACON ===
        const rayCount = 12;
        ctx.translate(cx, cy);
        ctx.rotate(t * 0.22);
        for (let i = 0; i < rayCount; i++) {
          const a = (i / rayCount) * Math.PI * 2;
          const rg = ctx.createLinearGradient(0, 0, Math.cos(a) * 620, Math.sin(a) * 620);
          rg.addColorStop(0, "rgba(122, 250, 238, 0.24)");
          rg.addColorStop(0.55, "rgba(248, 220, 147, 0.1)");
          rg.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a - 0.11) * 640, Math.sin(a - 0.11) * 640);
          ctx.lineTo(Math.cos(a + 0.11) * 640, Math.sin(a + 0.11) * 640);
          ctx.closePath();
          ctx.fill();
        }
        // Expanding gentle concentric seafoam rings
        ctx.rotate(-t * 0.22);
        for (let r = 0; r < 3; r++) {
          const prog = (t * 0.55 + r / 3) % 1;
          ctx.strokeStyle = `rgba(99, 230, 211, ${(1 - prog) * 0.48})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, 120 + prog * 360, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else {
        // === LEVEL 2 VICTORY: GRAND CHRONOMETER CORE AWAKENING ===
        // Brilliant vertical golden liberation beam
        const beamW = 240 + Math.sin(t * 2.5) * 32;
        const bg = ctx.createLinearGradient(cx - beamW * 0.5, 0, cx + beamW * 0.5, 0);
        bg.addColorStop(0, "rgba(255, 168, 72, 0)");
        bg.addColorStop(0.5, "rgba(255, 226, 152, 0.28)");
        bg.addColorStop(1, "rgba(255, 168, 72, 0)");
        ctx.fillStyle = bg;
        ctx.fillRect(cx - beamW * 0.5, 0, beamW, this.H);

        // Twin counter-rotating celestial golden astrolabe gear halos
        this._drawGear(ctx, cx, cy, 290, 24, t * 0.24, "rgba(248, 220, 147, 0.22)");
        this._drawGear(ctx, cx, cy, 220, 16, -t * 0.36, "rgba(245, 152, 66, 0.28)");

        // Pulsing crimson-to-gold shockwave rings
        for (let r = 0; r < 3; r++) {
          const prog = (t * 0.48 + r / 3) % 1;
          ctx.strokeStyle = r % 2 === 0
            ? `rgba(255, 224, 142, ${(1 - prog) * 0.58})`
            : `rgba(255, 132, 76, ${(1 - prog) * 0.45})`;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(cx, cy, 90 + prog * 410, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    _drawIntroBanner(ctx, level, timer) {
      const alpha = timer > 2.2 ? (2.8 - timer) / 0.6 : timer < 0.7 ? timer / 0.7 : 1;
      const a = GM.utils.clamp(alpha, 0, 1);

      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = "rgba(4, 16, 26, 0.84)";
      ctx.strokeStyle = "rgba(224, 180, 92, 0.62)";
      ctx.lineWidth = 1.5;
      this._roundRect(ctx, this.W * 0.5 - 240, 118, 480, 82, 12);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.font = "700 12px 'Trebuchet MS', sans-serif";
      ctx.fillStyle = "#63e6d3";
      ctx.fillText(level.roman, this.W * 0.5, 141);
      ctx.font = "700 28px Georgia, serif";
      ctx.fillStyle = "#f8dc93";
      ctx.fillText(level.name, this.W * 0.5, 171);
      ctx.font = "600 12.5px 'Trebuchet MS', sans-serif";
      ctx.fillStyle = "#c3d8e2";
      ctx.fillText(level.subtitle, this.W * 0.5, 190);
      ctx.restore();
    }

    _roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    }
  }

  GM.Renderer = Renderer;
})();
