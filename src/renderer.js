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
        { x: 0.16, y: 0.34, r: 95, teeth: 14, dir: 1, speed: 1.0, alpha: 0.13 },
        { x: 0.28, y: 0.56, r: 62, teeth: 10, dir: -1, speed: 1.4, alpha: 0.12 },
        { x: 0.78, y: 0.28, r: 118, teeth: 16, dir: -1, speed: 0.8, alpha: 0.12 },
        { x: 0.88, y: 0.58, r: 74, teeth: 12, dir: 1, speed: 1.2, alpha: 0.11 },
      ];
      return { kelp, gears };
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
      this._drawProps(ctx, level, metro);
      this._drawGoalHatch(ctx, level, metro, game.relicsCollected);
      this._drawCheckpoints(ctx, level, metro);
      this._drawBulkheads(ctx, level, metro);
      this._drawPlatforms(ctx, level, metro);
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

      // Diegetic HUD (only during gameplay / paused / level complete / gameover)
      if (game.state !== GM.CONFIG.STATES.TITLE) {
        this._drawHUD(ctx, game);
        this._drawRhythmBar(ctx, metro, level);
      }

      // Deck intro title ribbon
      if (game.introBannerTimer > 0 && game.state === GM.CONFIG.STATES.PLAYING) {
        this._drawIntroBanner(ctx, level, game.introBannerTimer);
      }

      ctx.restore();
    }

    // =========================================================================
    // BACKGROUND & COLOSSAL GALLEON METRONOME
    // =========================================================================
    _drawBackground(ctx, level, metro, cam) {
      const theme = level.theme;
      const grad = ctx.createLinearGradient(0, 0, 0, this.H);
      grad.addColorStop(0, theme.skyTop);
      grad.addColorStop(0.55, theme.skyMid);
      grad.addColorStop(1, theme.skyBot);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.W, this.H);

      // Sunlight caustic shafts drifting slowly
      ctx.save();
      const t = metro.totalTime;
      for (let i = 0; i < 6; i++) {
        const baseX = (i * 250 + 120) - ((cam.x * 0.1) % 250) + Math.sin(t * 0.4 + i) * 32;
        const w = 95 + (i % 3) * 35;
        const rayGrad = ctx.createLinearGradient(baseX, 0, baseX - 90, this.H * 0.85);
        rayGrad.addColorStop(0, theme.rayColor);
        rayGrad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = rayGrad;
        ctx.beginPath();
        ctx.moveTo(baseX, 0);
        ctx.lineTo(baseX + w, 0);
        ctx.lineTo(baseX + w - 190, this.H);
        ctx.lineTo(baseX - 155, this.H);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Parallax sunken hull ribs
      ctx.save();
      ctx.strokeStyle = "rgba(18, 12, 8, 0.36)";
      ctx.lineWidth = 28;
      const ribSpacing = 220;
      const ribOffset = -(cam.x * 0.22) % ribSpacing;
      for (let rx = ribOffset - ribSpacing; rx < this.W + ribSpacing; rx += ribSpacing) {
        ctx.beginPath();
        ctx.moveTo(rx, -20);
        ctx.quadraticCurveTo(rx + 68, this.H * 0.45, rx + 12, this.H + 20);
        ctx.stroke();
      }
      ctx.restore();

      // Giant background brass clockwork gears rotating strictly on the metronome
      for (const g of this.bgDecor.gears) {
        const gx = g.x * this.W - (cam.x * 0.08) % 120 + 40;
        const gy = g.y * this.H;
        const angle = metro.gearRotation * g.dir * g.speed;
        this._drawGear(ctx, gx, gy, g.r, g.teeth, angle, `rgba(224, 180, 92, ${g.alpha})`);
      }

      // Colossal Galleon Metronome centerpiece anchored behind the action
      this._drawGiantMetronome(ctx, level, metro);

      // Silhouette kelp swaying with the beat
      ctx.save();
      ctx.strokeStyle = level.index === 0 ? "rgba(14, 58, 62, 0.5)" : "rgba(38, 28, 52, 0.52)";
      ctx.lineCap = "round";
      for (const k of this.bgDecor.kelp) {
        const sx = k.x - cam.x * 0.38;
        if (sx < -60 || sx > this.W + 60) continue;
        for (let b = 0; b < k.blades; b++) {
          const sway = Math.sin(metro.beatFloat * 0.8 + k.phase + b) * 18;
          ctx.lineWidth = 6 - b * 1.2;
          ctx.beginPath();
          ctx.moveTo(sx + b * 11, this.H);
          ctx.quadraticCurveTo(
            sx + b * 11 + sway,
            this.H - k.height * 0.55,
            sx + b * 11 + sway * 1.5,
            this.H - k.height + b * 14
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

      // Ornate wooden pyramid housing (semi-translucent so foreground pops)
      ctx.fillStyle = "rgba(18, 22, 30, 0.42)";
      ctx.strokeStyle = "rgba(224, 180, 92, 0.22)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 170, baseY);
      ctx.lineTo(cx - 58, topY);
      ctx.lineTo(cx + 58, topY);
      ctx.lineTo(cx + 170, baseY);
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

    _drawProps(ctx, level, metro) {
      for (const pr of level.props) {
        if (pr.type === "cannon") {
          ctx.save();
          ctx.translate(pr.x, pr.y);
          if (pr.flip) ctx.scale(-1, 1);
          // Carriage
          ctx.fillStyle = "#3f2919";
          ctx.fillRect(-28, -22, 56, 18);
          // Barrel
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
          // Brass muzzle ring
          ctx.fillStyle = "#b88a3b";
          ctx.fillRect(30, -30, 5, 15);
          // Wheels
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
          ctx.save();
          ctx.translate(pr.x, pr.y);
          ctx.rotate(sway);
          ctx.strokeStyle = "#62533e";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(0, pr.length);
          ctx.stroke();

          // Glow halo
          const glow = ctx.createRadialGradient(0, pr.length + 12, 4, 0, pr.length + 12, 62 + metro.pulse * 12);
          glow.addColorStop(0, "rgba(248, 212, 120, 0.42)");
          glow.addColorStop(1, "rgba(248, 212, 120, 0)");
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(0, pr.length + 12, 62 + metro.pulse * 12, 0, Math.PI * 2);
          ctx.fill();

          // Cage
          ctx.fillStyle = "#2e2418";
          ctx.fillRect(-9, pr.length, 18, 22);
          ctx.fillStyle = "#ffe296";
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
    _drawPlatforms(ctx, level, metro) {
      const oddActive = metro.isOddBeat();

      for (const p of level.platforms) {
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

        // Solid oak deck / beam
        ctx.save();
        const woodGrad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + Math.min(p.h, 80));
        woodGrad.addColorStop(0, p.kind === "beam" ? "#8c6137" : "#6b4728");
        woodGrad.addColorStop(0.28, "#4b301b");
        woodGrad.addColorStop(1, "#23160d");
        ctx.fillStyle = woodGrad;
        this._roundRect(ctx, p.x, p.y, p.w, p.h, 4);
        ctx.fill();

        // Top sunlit deck trim / brass edge
        ctx.fillStyle = "#a37847";
        ctx.fillRect(p.x, p.y, p.w, 6);
        ctx.fillStyle = level.index === 0 ? "rgba(99, 230, 211, 0.25)" : "rgba(245, 180, 92, 0.28)";
        ctx.fillRect(p.x, p.y, p.w, 2);

        // Wood plank seams & iron bolts
        ctx.strokeStyle = "rgba(18, 10, 5, 0.58)";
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
        }
        ctx.fillStyle = "#1d1b18";
        for (let bx = p.x + 12; bx < p.x + p.w - 10; bx += 42) {
          ctx.beginPath();
          ctx.arc(bx, p.y + 13, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Subtle brass bracket on ends of thin beams
        if (p.kind === "beam") {
          ctx.fillStyle = "#c99a45";
          ctx.fillRect(p.x, p.y, 7, p.h);
          ctx.fillRect(p.x + p.w - 7, p.y, 7, p.h);
        }

        // Outline
        ctx.strokeStyle = "#1a1008";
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

        // Small status pips showing closed beats
        ctx.font = "700 10px 'Trebuchet MS', sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#f8dc93";
        const label = b.closedBeats[0] === 0 ? "OPEN 3·4" : "OPEN 1·2";
        ctx.fillText(label, b.x + b.w * 0.5, b.y + 18);

        ctx.restore();
      }
    }

    // =========================================================================
    // SWINGING PENDULUM HAZARDS
    // =========================================================================
    _drawPendulums(ctx, level) {
      for (const p of level.pendulums) {
        ctx.save();
        // Faint dashed swing arc guide so players read exact hazard path
        ctx.strokeStyle = "rgba(242, 106, 91, 0.24)";
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.arc(
          p.pivotX,
          p.pivotY,
          p.length,
          Math.PI * 0.5 - p.maxAngle,
          Math.PI * 0.5 + p.maxAngle
        );
        ctx.stroke();
        ctx.setLineDash([]);

        // Chain line from pivot to bob
        ctx.strokeStyle = "#8a7a62";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(p.pivotX, p.pivotY);
        ctx.lineTo(p.bobX, p.bobY);
        ctx.stroke();

        // Ceiling pivot bolt
        ctx.fillStyle = "#c99a45";
        ctx.beginPath();
        ctx.arc(p.pivotX, p.pivotY, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#2b1c0a";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Spiked brass anchor weight
        ctx.translate(p.bobX, p.bobY);
        ctx.fillStyle = "rgba(242, 106, 91, 0.24)";
        ctx.beginPath();
        ctx.arc(0, 0, p.radius + 9, 0, Math.PI * 2);
        ctx.fill();

        // Outer spikes
        ctx.fillStyle = "#ef6a5b";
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
        bobGrad.addColorStop(0, "#ffe09a");
        bobGrad.addColorStop(0.6, "#b07428");
        bobGrad.addColorStop(1, "#3b230b");
        ctx.fillStyle = bobGrad;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#241508";
        ctx.lineWidth = 2;
        ctx.stroke();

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

    _drawGoalHatch(ctx, level, metro, relicsCollected) {
      const g = level.goal;
      const totalRelics = level.relics.length;
      const isOpen = relicsCollected >= totalRelics;
      const gx = g.x;
      const gy = g.y;

      ctx.save();
      // Pedestal
      ctx.fillStyle = "#3b2c1a";
      ctx.fillRect(gx - 48, gy - 12, 96, 12);

      // Ornate diving bell arch
      if (isOpen) {
        const glow = ctx.createRadialGradient(gx, gy - 54, 8, gx, gy - 54, 90 + metro.pulse * 16);
        glow.addColorStop(0, "rgba(99, 230, 211, 0.78)");
        glow.addColorStop(0.55, "rgba(248, 220, 147, 0.35)");
        glow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(gx, gy - 54, 90 + metro.pulse * 16, 0, Math.PI * 2);
        ctx.fill();
      }

      // Arch body
      ctx.fillStyle = isOpen ? "#134247" : "#222933";
      ctx.beginPath();
      ctx.arc(gx, gy - 56, 38, Math.PI, 0);
      ctx.lineTo(gx + 38, gy - 12);
      ctx.lineTo(gx - 38, gy - 12);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = isOpen ? "#f8dc93" : "#87714a";
      ctx.lineWidth = 4;
      ctx.stroke();

      // Inner portal glow or locked bars
      if (isOpen) {
        ctx.fillStyle = "#63e6d3";
        ctx.beginPath();
        ctx.arc(gx, gy - 54, 24 + Math.sin(metro.totalTime * 6) * 2.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#e8fffb";
        ctx.beginPath();
        ctx.arc(gx, gy - 54, 12, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // 3 relic socket pips
        for (let i = 0; i < totalRelics; i++) {
          const sx = gx + (i - 1) * 18;
          const sy = gy - 52;
          ctx.fillStyle = i < relicsCollected ? "#63e6d3" : "#10161d";
          ctx.beginPath();
          ctx.arc(sx, sy, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#c99a45";
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }

      // Top hanging Extraction Bell finial
      ctx.fillStyle = isOpen ? "#f8dc93" : "#9c7838";
      ctx.beginPath();
      ctx.moveTo(gx - 12, gy - 114);
      ctx.lineTo(gx + 12, gy - 114);
      ctx.lineTo(gx + 18, gy - 94);
      ctx.lineTo(gx - 18, gy - 94);
      ctx.closePath();
      ctx.fill();

      ctx.font = "700 11px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = isOpen ? "#63e6d3" : "#d8bd80";
      ctx.fillText(
        isOpen ? (level.index === 0 ? "ENTER → DECK II" : "RING TO CLEAR!") : `${relicsCollected}/${totalRelics} RELICS`,
        gx,
        gy - 124
      );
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
    // CANVAS HUD & RHYTHM BAR
    // =========================================================================
    _drawHUD(ctx, game) {
      const level = game.level;

      // Top-left panel: Deck, BPM & Hull Integrity Hearts
      ctx.save();
      ctx.fillStyle = "rgba(5, 18, 28, 0.72)";
      ctx.strokeStyle = "rgba(224, 180, 92, 0.45)";
      ctx.lineWidth = 1.5;
      this._roundRect(ctx, 18, 16, 248, 66, 10);
      ctx.fill();
      ctx.stroke();

      ctx.font = "700 12px 'Trebuchet MS', sans-serif";
      ctx.fillStyle = "#63e6d3";
      ctx.fillText(`${level.roman} · ${level.bpm} BPM`, 32, 37);

      // Brass integrity hearts
      for (let i = 0; i < GM.CONFIG.PLAYER.MAX_LIVES; i++) {
        const hx = 40 + i * 32;
        const hy = 60;
        const filled = i < game.lives;
        ctx.fillStyle = filled ? "#f26a5b" : "rgba(255,255,255,0.12)";
        ctx.strokeStyle = filled ? "#ffd7cc" : "rgba(255,255,255,0.22)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(hx - 4.5, hy - 3, 6, Math.PI, 0);
        ctx.arc(hx + 4.5, hy - 3, 6, Math.PI, 0);
        ctx.lineTo(hx, hy + 10);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Deck progress mini-bar inside left HUD
      const prog = GM.utils.clamp(game.player.getCenterX() / level.goal.x, 0, 1);
      ctx.fillStyle = "rgba(255,255,255,0.12)";
      this._roundRect(ctx, 146, 56, 104, 8, 4);
      ctx.fill();
      ctx.fillStyle = "#f5c453";
      this._roundRect(ctx, 146, 56, Math.max(8, 104 * prog), 8, 4);
      ctx.fill();
      ctx.font = "700 9px 'Trebuchet MS', sans-serif";
      ctx.fillStyle = "#a9c4cf";
      ctx.fillText("PROGRESS", 146, 51);

      // Top-center panel: 3 Relics status
      ctx.fillStyle = "rgba(5, 18, 28, 0.72)";
      ctx.strokeStyle = "rgba(224, 180, 92, 0.45)";
      this._roundRect(ctx, this.W * 0.5 - 92, 16, 184, 52, 10);
      ctx.fill();
      ctx.stroke();
      ctx.font = "700 10px 'Trebuchet MS', sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#f8dc93";
      ctx.fillText("CHRONOMETER RELICS", this.W * 0.5, 32);
      for (let i = 0; i < level.relics.length; i++) {
        const rx = this.W * 0.5 + (i - 1) * 34;
        const ry = 50;
        const got = level.relics[i].collected;
        this._drawGear(
          ctx,
          rx,
          ry,
          10,
          7,
          got ? game.metronome.totalTime * 1.6 : 0,
          got ? "#63e6d3" : "rgba(224, 180, 92, 0.25)"
        );
      }

      // Top-right panel: Score, Combo, Mute hint
      ctx.textAlign = "right";
      ctx.fillStyle = "rgba(5, 18, 28, 0.72)";
      ctx.strokeStyle = "rgba(224, 180, 92, 0.45)";
      this._roundRect(ctx, this.W - 236, 16, 218, 66, 10);
      ctx.fill();
      ctx.stroke();

      ctx.font = "700 24px Georgia, serif";
      ctx.fillStyle = "#f8dc93";
      ctx.fillText(String(game.score).padStart(5, "0"), this.W - 32, 46);

      ctx.font = "700 11px 'Trebuchet MS', sans-serif";
      ctx.fillStyle = game.combo > 1 ? "#63e6d3" : "#9db6c2";
      const comboText = game.combo > 1 ? `SYNC ×${game.combo}` : "SYNC ×1";
      ctx.fillText(`${comboText}  ·  ${game.audio.muted ? "MUTED [M]" : "AUDIO [M]"}`, this.W - 32, 68);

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
