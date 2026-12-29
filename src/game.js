(function () {
  "use strict";

  window.GM = window.GM || {};

  class Game {
    constructor(canvas, ui) {
      this.canvas = canvas;
      this.ui = ui;
      this.input = new GM.InputManager(canvas);
      this.audio = new GM.AudioEngine();
      this.draggingPendulum = null;
      this.focusedPendulumId = null;
      this.metronome = new GM.Metronome(84);
      this.particles = new GM.ParticleSystem();
      this.renderer = new GM.Renderer(canvas);
      this.camera = new GM.Camera(GM.CONFIG.LOGICAL_WIDTH, GM.CONFIG.LOGICAL_HEIGHT);

      this.state = GM.CONFIG.STATES.TITLE;
      this.currentLevelIndex = 0;
      this.level = GM.createLevel(0);
      this.player = new GM.Player(this.level.spawn.x, this.level.spawn.y);
      this.activeSpawn = { x: this.level.spawn.x, y: this.level.spawn.y };

      this.lives = GM.CONFIG.PLAYER.MAX_LIVES;
      this.score = 0;
      this.deckScore = 0;
      this.combo = 1;
      this.perfectSyncs = 0;
      this.deckPerfectSyncs = 0;
      this.relicsCollected = 0;
      this.rigsSynced = 0;
      this.targetsActivated = 0;
      this.coinsCollected = 0;
      this.elapsedTime = 0;
      this.totalElapsedTime = 0;
      this.activations = 0;
      this.deckActivations = 0;
      this.reversalWarning = false;
      this.reversalFlashTimer = 0;
      this.reversalCount = 0;
      this.tempoIndex = 0;
      this.tempoTimer = 0;
      this.tempoWarning = false;
      this.tempoFlashTimer = 0;
      this.tempoPhaseLabel = "";
      this.nextTempoBpm = null;
      this.targetWindowTimer = 0;
      this.targetWindowActive = false;
      this.victoryAnimTimer = 0;
      this._ambientBubbleTimer = 2.0;
      this._lastCountdownPingSec = -1;
      this._tempoWarnPlayed = false;
      this.transitionAlpha = 0; // smooth fade-in curtain after level load / switch
      this.hurtVignette = 0;
      this.syncVignette = 0;
      this.bestScore = this._loadBestScore();
      this.introBannerTimer = 0;

      this._accumulator = 0;
      this._lastTime = 0;
      this._rafId = null;

      this.metronome.onBeat((beatCount, beatInMeasure) => this._handleBeat(beatCount, beatInMeasure));
      this._prepareAmbientScene();
      this.renderer.resize();
      this._syncUI();
    }

    _loadBestScore() {
      try {
        const raw = localStorage.getItem(GM.CONFIG.STORAGE_KEY);
        const parsed = parseInt(raw, 10);
        return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
      } catch (e) {
        return 0;
      }
    }

    _saveBestScore(val) {
      if (val > this.bestScore) {
        this.bestScore = val;
        try {
          localStorage.setItem(GM.CONFIG.STORAGE_KEY, String(this.bestScore));
        } catch (e) {
          // ignore storage errors
        }
      }
    }

    _prepareAmbientScene() {
      this.level = GM.createLevel(0);
      this.metronome.setBpm(this.level.bpm);
      this.metronome.reset();
      this.player.reset(this.level.spawn.x, this.level.spawn.y);
      this.particles.initAmbientBubbles(this.level.worldWidth, this.level.worldHeight);
      this.camera.reset(this.level.spawn.x + 260, this.level.spawn.y, this.level.worldWidth, this.level.worldHeight);
      this._updateBeatMechanisms(0);
    }

    startLoop() {
      this._lastTime = performance.now();
      const frame = (now) => {
        const rawDt = (now - this._lastTime) / 1000;
        this._lastTime = now;
        const clampedDt = Math.min(rawDt, GM.CONFIG.MAX_FRAME_DT);

        this._tick(clampedDt);
        this.transitionAlpha = Math.max(0, this.transitionAlpha - clampedDt * 2.2);
        this.hurtVignette = Math.max(0, this.hurtVignette - clampedDt * 2.8);
        this.syncVignette = Math.max(0, this.syncVignette - clampedDt * 2.0);
        this.renderer.render(this);
        this.input.endFrame();

        this._rafId = requestAnimationFrame(frame);
      };
      this._rafId = requestAnimationFrame(frame);
    }

    // =========================================================================
    // STATE TRANSITIONS
    // =========================================================================
    startNewGame(levelIndex = 0) {
      this.audio.unlock();
      this.score = 0;
      this.perfectSyncs = 0;
      this.totalElapsedTime = 0;
      this.activations = 0;
      this.loadLevel(levelIndex, true);
    }

    loadLevel(levelIndex, resetTotals = false) {
      this.audio.unlock();
      this.currentLevelIndex = GM.utils.clamp(levelIndex, 0, GM.LEVEL_COUNT - 1);
      this.level = GM.createLevel(this.currentLevelIndex);
      this.activeSpawn = { x: this.level.spawn.x, y: this.level.spawn.y };
      this.player.reset(this.activeSpawn.x, this.activeSpawn.y);
      this.draggingPendulum = null;
      this.focusedPendulumId = null;
      this.lives = this.level.maxLives || GM.CONFIG.PLAYER.MAX_LIVES;
      this.deckScore = 0;
      this.deckPerfectSyncs = 0;
      this.combo = 1;
      this.relicsCollected = 0;
      this.rigsSynced = 0;
      this.targetsActivated = 0;
      this.coinsCollected = 0;
      this.elapsedTime = 0;
      this.deckActivations = 0;
      this.reversalWarning = false;
      this.reversalFlashTimer = 0;
      this.reversalCount = 0;
      this.tempoIndex = 0;
      if (this.level.dynamicTempo && this.level.tempoSchedule && this.level.tempoSchedule.length > 1) {
        this.tempoTimer = this.level.tempoShiftInterval || 18;
        this.tempoPhaseLabel = this.level.tempoSchedule[0].label;
        this.nextTempoBpm = this.level.tempoSchedule[1].bpm;
      } else {
        this.tempoTimer = 0;
        this.tempoPhaseLabel = "";
        this.nextTempoBpm = null;
      }
      this.tempoWarning = false;
      this.tempoFlashTimer = 0;
      this.targetWindowTimer = 0;
      this.targetWindowActive = false;
      if (resetTotals && this.currentLevelIndex === 0) {
        this.score = 0;
        this.perfectSyncs = 0;
        this.totalElapsedTime = 0;
        this.activations = 0;
      }

      this.metronome.setBpm(this.level.bpm);
      this.metronome.reset();
      this.particles.clear();
      this.particles.initAmbientBubbles(this.level.worldWidth, this.level.worldHeight);
      this.camera.reset(this.activeSpawn.x, this.activeSpawn.y, this.level.worldWidth, this.level.worldHeight);
      this.introBannerTimer = 2.8;
      this.victoryAnimTimer = 0;
      this._lastCountdownPingSec = -1;
      this.transitionAlpha = 0.92; // smooth abyssal fade-in transition
      this.hurtVignette = 0;
      this.syncVignette = 0;
      this._updateBeatMechanisms(0);

      this.state = GM.CONFIG.STATES.PLAYING;
      this._syncUI();
    }

    restartCurrentLevel() {
      this.audio.unlock();
      // Remove current deck's points before resetting deck
      this.score = Math.max(0, this.score - this.deckScore);
      this.perfectSyncs = Math.max(0, this.perfectSyncs - this.deckPerfectSyncs);
      this.activations = Math.max(0, this.activations - this.deckActivations);
      this.totalElapsedTime = Math.max(0, this.totalElapsedTime - this.elapsedTime);
      this.loadLevel(this.currentLevelIndex, false);
    }

    openRestartScreen() {
      if (this.state === GM.CONFIG.STATES.PLAYING || this.state === GM.CONFIG.STATES.PAUSED) {
        this.state = GM.CONFIG.STATES.RESTART;
        this._syncUI();
      }
    }

    cancelRestartScreen() {
      if (this.state === GM.CONFIG.STATES.RESTART) {
        this.state = GM.CONFIG.STATES.PLAYING;
        this._syncUI();
      }
    }

    getSyncProgress() {
      const rigs = this.level.pendulums;
      if (!rigs || rigs.length === 0) return 1;
      let sum = 0;
      for (const r of rigs) {
        if (r.isSynced) {
          sum += 1;
        } else {
          const maxRange = Math.max(1, r.bpmMax - r.bpmMin);
          const err = Math.abs((r.currentBpm ?? r.bpmMin) - r.targetBpm);
          sum += GM.utils.clamp(1 - err / (maxRange * 0.6), 0, 0.96);
        }
      }
      return GM.utils.clamp(sum / rigs.length, 0, 1);
    }

    _registerActivation() {
      if (this.state !== GM.CONFIG.STATES.PLAYING) return;
      this.activations++;
      this.deckActivations++;

      const mod = this.deckActivations % 3;
      if (mod === 2) {
        // Right BEFORE every third activation: trigger clear warning indicators!
        this.reversalWarning = true;
        this.audio.playReversalWarning();
        this.particles.spawnCallout(
          this.player.getCenterX(),
          this.player.y - 34,
          "⚠ NEXT ACT: CONVEYOR REVERSAL!",
          "#ff9b54",
          1.08
        );
      } else if (mod === 0) {
        // Every 3rd activation: reverse adjacent conveyor lane directions!
        this.reversalWarning = false;
        this._triggerAdjacentConveyorReversal();
      } else {
        this.reversalWarning = false;
      }
    }

    _updateDynamicTempo(dt) {
      const sched = this.level.tempoSchedule;
      if (!this.level.dynamicTempo || !sched || sched.length < 2) {
        this.tempoWarning = false;
        return;
      }

      const warnSecs = this.level.tempoWarnSeconds || 4.0;
      this.tempoTimer -= dt;
      const nextIdx = (this.tempoIndex + 1) % sched.length;
      this.nextTempoBpm = sched[nextIdx].bpm;
      const wasWarn = this.tempoWarning;
      this.tempoWarning = this.tempoTimer <= warnSecs && this.tempoTimer > 0;
      if (this.tempoWarning && !wasWarn && this.state === GM.CONFIG.STATES.PLAYING) {
        this.audio.playTempoWarnPing();
      }

      // Update preview ghost notch ratios while telegraphing incoming tempo change
      for (const p of this.level.pendulums) {
        p.nextTargetBpmRatio = this.tempoWarning
          ? GM.utils.bpmToBallastRatio(this.nextTempoBpm, p.bpmMin, p.bpmMax)
          : null;
      }

      if (this.tempoTimer <= 0) {
        const oldBpm = this.level.bpm;
        this.tempoIndex = nextIdx;
        const entry = sched[this.tempoIndex];
        this.level.bpm = entry.bpm;
        this.tempoPhaseLabel = entry.label;
        this.tempoTimer = this.level.tempoShiftInterval || 18;
        this.tempoWarning = false;
        this.tempoFlashTimer = 2.0;

        // Smoothly preserve beat phase while updating master ship tempo
        this.metronome.setBpm(entry.bpm);
        this.audio.playTempoShift(entry.bpm, oldBpm);
        this.camera.shake(3.5);

        // Update every pendulum rig's target tempo notch so players must readjust weights!
        const newNext = sched[(this.tempoIndex + 1) % sched.length];
        this.nextTempoBpm = newNext.bpm;
        for (const p of this.level.pendulums) {
          p.targetBpm = entry.bpm;
          p.targetBpmRatio = GM.utils.bpmToBallastRatio(entry.bpm, p.bpmMin, p.bpmMax);
          p.nextTargetBpmRatio = null;
          // If weight is now outside the new tolerance, gracefully release sync for re-tuning
          if (Math.abs(p.currentBpm - p.targetBpm) > (this.level.bpmTolerance || GM.CONFIG.PENDULUM.BPM_TOLERANCE)) {
            p.isSynced = false;
            p.syncHold = 0;
          }
        }

        this.particles.spawnCallout(
          this.player.getCenterX(),
          this.player.y - 44,
          `♪ TEMPO SHIFT: ${entry.bpm} BPM (${entry.label})`,
          "#ffe29c",
          1.14
        );
      }
    }

    _triggerAdjacentConveyorReversal() {
      const conveyors = this.level.platforms.filter((p) => p.kind === "conveyor");
      if (conveyors.length === 0) return;

      // Find nearest conveyor lane to the player, then flip it & its adjacent linked lanes
      const px = this.player.getCenterX();
      let nearest = conveyors[0];
      let bestDist = Infinity;
      for (const c of conveyors) {
        const d = Math.abs(px - (c.x + c.w * 0.5));
        if (d < bestDist) {
          bestDist = d;
          nearest = c;
        }
      }

      const flipIds = new Set(nearest.adjacentConveyorIds || [nearest.id]);
      flipIds.add(nearest.id);

      for (const c of conveyors) {
        if (!flipIds.has(c.id)) continue;
        c.beltDir = -(c.beltDir || 1);
        c.reverseFlash = 1.2;
        this.particles.spawnRing(c.x + c.w * 0.5, c.y + c.h * 0.5, "#ff7e5f", 96);
        this.particles.spawnBurst(c.x + c.w * 0.5, c.y + c.h * 0.5, 16, {
          color: c.beltDir > 0 ? "#63e6d3" : "#ff8d66",
          minSpeed: 55,
          maxSpeed: 185,
          life: 0.55,
        });
      }

      // Combine conveyor reversals with hazard gears, flip bulkheads & moving lifts!
      for (const g of this.level.hazardGears || []) {
        g.spinDir = -g.spinDir;
        this.particles.spawnBurst(g.cx, g.cy, 8, { color: "#ff9b54", minSpeed: 40, maxSpeed: 140, life: 0.35 });
      }
      for (const b of this.level.bulkheads || []) {
        if (b.reversalGate) {
          b.isClosed = !b.isClosed;
          this.particles.spawnCallout(
            b.x + b.w * 0.5,
            b.y - 12,
            b.isClosed ? "⇄ GATE BLOCKED" : "⇄ GATE OPEN",
            b.isClosed ? "#ff8d66" : "#63e6d3",
            0.94
          );
        }
      }
      for (const plat of this.level.platforms) {
        if (plat.kind === "moving" && plat.flipOnReversal) {
          plat.motionDir = -(plat.motionDir || 1);
        }
      }

      this.reversalCount++;
      this.reversalFlashTimer = 1.4;
      this.audio.playReversalFlip();
      this.camera.shake(6);
      this.particles.spawnCallout(
        this.player.getCenterX(),
        this.player.y - 36,
        "⇄ CONVEYORS REVERSED!",
        "#ff8d66",
        1.18
      );
    }

    nextLevel() {
      if (this.currentLevelIndex + 1 < GM.LEVEL_COUNT) {
        this.loadLevel(this.currentLevelIndex + 1, false);
      } else {
        this.startNewGame(0);
      }
    }

    togglePause() {
      if (this.state === GM.CONFIG.STATES.PLAYING) {
        this.state = GM.CONFIG.STATES.PAUSED;
        this._syncUI();
      } else if (this.state === GM.CONFIG.STATES.PAUSED) {
        this.state = GM.CONFIG.STATES.PLAYING;
        this._syncUI();
      }
    }

    goToTitle() {
      this.state = GM.CONFIG.STATES.TITLE;
      this._prepareAmbientScene();
      this._syncUI();
    }

    toggleMute() {
      this.audio.unlock();
      this.audio.toggleMute();
    }

    dashReadyRatio() {
      const cd = GM.CONFIG.PLAYER.DASH_COOLDOWN;
      return GM.utils.clamp(1 - this.player.dashCooldown / cd, 0, 1);
    }

    // =========================================================================
    // MAIN TICK & FIXED TIMESTEP PHYSICS
    // =========================================================================
    _tick(dt) {
      if (this.input.wasMutePressed()) {
        this.toggleMute();
      }

      if (this.state === GM.CONFIG.STATES.PLAYING || this.state === GM.CONFIG.STATES.PAUSED) {
        if (this.input.wasPausePressed()) {
          this.togglePause();
        }
      } else if (this.state === GM.CONFIG.STATES.RESTART && this.input.wasPausePressed()) {
        this.cancelRestartScreen();
        return;
      }

      if (this.input.wasRestartPressed()) {
        // Shift+R triggers instant zero-modal deck restart!
        if (this.input.isDown(["ShiftLeft", "ShiftRight"]) &&
          (this.state === GM.CONFIG.STATES.PLAYING || this.state === GM.CONFIG.STATES.PAUSED || this.state === GM.CONFIG.STATES.RESTART)) {
          this.restartCurrentLevel();
          return;
        }
        if (this.state === GM.CONFIG.STATES.PLAYING || this.state === GM.CONFIG.STATES.PAUSED) {
          this.openRestartScreen();
          return;
        }
        if (this.state === GM.CONFIG.STATES.GAME_OVER) {
          this.restartCurrentLevel();
          return;
        }
      }

      // Live animated metronome background on title/victory/level-complete
      if (this.state === GM.CONFIG.STATES.TITLE || this.state === GM.CONFIG.STATES.VICTORY || this.state === GM.CONFIG.STATES.LEVEL_COMPLETE) {
        if (this.state === GM.CONFIG.STATES.VICTORY || this.state === GM.CONFIG.STATES.LEVEL_COMPLETE) {
          this.victoryAnimTimer += dt;
          // Emit ongoing celebratory particles unique to each level!
          if (Math.random() < Math.min(1, dt * 8)) {
            const gx = this.level.goal.x;
            const gy = this.level.goal.y - 54;
            if (this.currentLevelIndex === 0) {
              // Level 1: golden sunlit bubbles ascending to ocean surface
              this.particles.spawnBurst(gx + (Math.random() - 0.5) * 90, gy, 1, {
                color: Math.random() < 0.5 ? "#63e6d3" : "#ffe29c",
                minSpeed: 30,
                maxSpeed: 95,
                upwardBias: 150,
                isBubble: Math.random() < 0.65,
                life: 1.1,
              });
            } else {
              // Level 2: golden-crimson clockwork spark shower
              this.particles.spawnBurst(gx + (Math.random() - 0.5) * 140, gy - 40, 2, {
                color: Math.random() < 0.5 ? "#ffe29c" : "#ff9b54",
                minSpeed: 60,
                maxSpeed: 210,
                upwardBias: 80,
                life: 0.95,
              });
            }
          }
        }
        this.metronome.update(dt);
        this._updateBeatMechanisms(dt);
        this.particles.update(dt, this.level.worldHeight);
        return;
      }

      if (this.state !== GM.CONFIG.STATES.PLAYING) {
        return;
      }

      if (this.introBannerTimer > 0) {
        this.introBannerTimer = Math.max(0, this.introBannerTimer - dt);
      }

      // Buffer edge-triggered inputs BEFORE fixed substeps
      if (this.input.wasJumpPressed()) {
        this.player.jumpBufferTimer = GM.CONFIG.PLAYER.JUMP_BUFFER;
      }
      if (this.input.wasDashPressed() && this.player.dashCooldown <= 0 && !this.player.isDashing()) {
        // Right-click aims Beat Dash toward cursor horizontal side
        let dirOverride = null;
        if (this.input.rightJustPressed && this.input.pointerInside) {
          const worldPX = this.input.pointerX + this.camera.x;
          dirOverride = worldPX >= this.player.getCenterX() ? 1 : -1;
        }
        this._triggerDash(dirOverride);
      }
      if (this.input.wasJumpReleased() && this.player.vy < -180 && !this.player.isDashing()) {
        this.player.vy *= GM.CONFIG.PLAYER.JUMP_CUT;
      }

      // Responsive Mouse & Keyboard control for sliding pendulum weights along rigging tracks
      this._updatePendulumControls(dt);

      // Fixed-timestep simulation for consistent jumps at any refresh rate
      this._accumulator += dt;
      while (this._accumulator >= GM.CONFIG.FIXED_DT) {
        this._fixedUpdate(GM.CONFIG.FIXED_DT);
        this._accumulator -= GM.CONFIG.FIXED_DT;
        if (this.state !== GM.CONFIG.STATES.PLAYING) break;
      }
    }

    _fixedUpdate(dt) {
      this.elapsedTime += dt;
      this.totalElapsedTime += dt;
      if (this.reversalFlashTimer > 0) {
        this.reversalFlashTimer = Math.max(0, this.reversalFlashTimer - dt);
      }
      if (this.tempoFlashTimer > 0) {
        this.tempoFlashTimer = Math.max(0, this.tempoFlashTimer - dt);
      }
      this._updateDynamicTempo(dt);
      this.metronome.update(dt);
      this._ambientBubbleTimer -= dt;
      if (this._ambientBubbleTimer <= 0) {
        this._ambientBubbleTimer = 2.8 + Math.random() * 3.2;
        this.audio.playBubblePop();
      }
      this._updateBeatMechanisms(dt);
      this._updatePlayer(dt);
      this._checkCollectiblesAndGoal(dt);
      this._checkHazards();
      this.particles.update(dt, this.level.worldHeight);
      this.camera.update(dt, this.player, this.level.worldWidth, this.level.worldHeight);
    }

    _handleBeat(beatCount, beatInMeasure) {
      if (this.state !== GM.CONFIG.STATES.PLAYING) return;

      this.audio.playTick(beatInMeasure, this.level.index);
      if (beatInMeasure === 0) {
        this.camera.pulse(0.011);
      }

      // Trigger subtle steam hiss if any active vent is near camera
      for (const v of this.level.steamVents) {
        if (v.activeBeats.includes(beatInMeasure)) {
          if (Math.abs(v.x - this.player.getCenterX()) < 680) {
            this.audio.playSteam();
          }
          this.particles.spawnBurst(v.x + v.w * 0.5, v.y - 10, 6, {
            color: "#ffe8d6",
            minSpeed: 30,
            maxSpeed: 120,
            upwardBias: 150,
            life: 0.45,
          });
        }
      }
    }

    _updateBeatMechanisms(dt) {
      const beatInMeasure = this.metronome.getBeatInMeasure();

      // Steam vents
      for (const v of this.level.steamVents) {
        v.isActive = v.activeBeats.includes(beatInMeasure);
        v.isWarning = !v.isActive && v.warnBeats.includes(beatInMeasure);
      }

      // Narrow interaction zone occupancy check (updated BEFORE rig hold-to-sync rate)
      const pCx = this.player.getCenterX();
      const pBot = this.player.y + this.player.h;
      for (const nz of this.level.narrowZones || []) {
        nz.active =
          pCx >= nz.x &&
          pCx <= nz.x + nz.w &&
          pBot >= nz.y - nz.h &&
          pBot <= nz.y + 18;
      }

      // Swinging ballast rigs driven by their LIVE individual BPM tempo!
      const PC = GM.CONFIG.PENDULUM;
      const damp = dt > 0 ? 1 - Math.exp(-PC.SPRING_SPEED * dt) : 1;
      const rigById = {};
      let syncedCount = 0;

      for (const p of this.level.pendulums) {
        rigById[p.id] = p;

        // Smooth damped spring interpolation toward targetRatio
        p.weightRatio = GM.utils.lerp(p.weightRatio, p.targetRatio, damp);
        if (Math.abs(p.weightRatio - p.targetRatio) < 0.001) {
          p.weightRatio = p.targetRatio;
        }

        // Compute live BPM from ballast position (higher weight = faster BPM)
        p.currentBpm = GM.utils.ballastRatioToBpm(p.weightRatio, p.bpmMin, p.bpmMax);
        const diffBpm = Math.abs(p.currentBpm - p.targetBpm);
        const wasSynced = p.isSynced;

        // Calm hold-to-sync stability window with hysteresis (supports per-level bpmTolerance!)
        const inZoneForRig = (this.level.narrowZones || []).some(
          (nz) => nz.rigId === p.id && nz.active
        );
        const tol = this.level.bpmTolerance || PC.BPM_TOLERANCE;
        const holdRate = inZoneForRig ? 1.85 : 1.0;
        p.syncHold = p.syncHold || 0;
        const withinLock = wasSynced
          ? diffBpm <= Math.max(PC.RELEASE_HYSTERESIS, tol + 3)
          : diffBpm <= tol;

        if (withinLock) {
          p.syncHold = Math.min(PC.SYNC_HOLD_SECONDS, p.syncHold + dt * holdRate);
          if (p.syncHold >= PC.SYNC_HOLD_SECONDS) {
            p.isSynced = true;
          }
        } else {
          p.syncHold = Math.max(0, p.syncHold - dt * 1.8);
          if (p.syncHold <= 0.05) {
            p.isSynced = false;
          }
        }
        if (p.isSynced) syncedCount++;

        // Advance pendulum phase at its live BPM (gentle gradual phase alignment when synced!)
        if (p.isSynced) {
          const targetPhase = this.metronome.beatFloat + p.phaseOffset;
          const phaseErr = targetPhase - p.phaseAccum;
          // Wrap correction lightly so there's never a sudden backward jump
          const gentlePull = GM.utils.clamp(phaseErr, -0.5, 0.5) * Math.min(1, dt * PC.PHASE_LOCK_RATE);
          p.phaseAccum += (p.currentBpm / 60) * dt + gentlePull;
        } else {
          p.phaseAccum += (p.currentBpm / 60) * dt;
        }

        const angle = Math.cos(Math.PI * p.phaseAccum) * p.maxAngle;
        p.angle = angle;

        const effectiveLength = p.length * p.weightRatio;
        p.bobX = p.pivotX + Math.sin(angle) * effectiveLength;
        p.bobY = p.pivotY + Math.cos(angle) * effectiveLength;

        // Smoothly paced mechanical brass ratchet clicks while sliding
        p.ratchetCooldown = Math.max(0, (p.ratchetCooldown || 0) - dt);
        const notch = Math.round(p.weightRatio * 10);
        if (notch !== p.lastRatchetNotch) {
          p.lastRatchetNotch = notch;
          if (this.state === GM.CONFIG.STATES.PLAYING && p.ratchetCooldown <= 0) {
            p.ratchetCooldown = PC.RATCHET_COOLDOWN;
            this.audio.playRatchet(p.weightRatio);
            this.particles.spawnBurst(p.bobX, p.bobY, 3, {
              color: "#f8dc93",
              minSpeed: 24,
              maxSpeed: 76,
              life: 0.28,
              minSize: 1.4,
              maxSize: 2.6,
            });
          }
        }

        // Gentle calm celebration when rig settles into stable sync
        if (this.state === GM.CONFIG.STATES.PLAYING && p.isSynced && !wasSynced) {
          this._registerActivation();
          this.syncVignette = 0.65;
          this.audio.playTunedChime();
          this.particles.spawnRing(p.bobX, p.bobY, "#63e6d3", 76);
          if (!p.syncAwarded) {
            p.syncAwarded = true;
            const bonus = 200;
            this._addScore(bonus);
            this.particles.spawnCallout(p.bobX, p.bobY - 28, `TEMPO SYNCED! +${bonus}`, "#63e6d3", 1.12);
          } else {
            const resyncBonus = this.level.dynamicTempo ? 150 : 0;
            if (resyncBonus > 0) this._addScore(resyncBonus);
            this.particles.spawnCallout(
              p.bobX,
              p.bobY - 28,
              resyncBonus > 0 ? `RE-SYNCED ${p.targetBpm} BPM! +${resyncBonus}` : `${p.targetBpm} BPM LOCKED`,
              "#63e6d3",
              1.02
            );
          }
        }
      }

      this.rigsSynced = syncedCount;
      const plates = this.level.targetPlates || [];
      this.targetsActivated = plates.filter((tp) => tp.activated).length;
      const platesReady = plates.length === 0 || this.targetsActivated >= plates.length;
      this.level.goal.open =
        this.relicsCollected >= this.level.relics.length &&
        this.rigsSynced >= this.level.pendulums.length &&
        platesReady;

      // Update moving rigging platforms & smooth proportional conveyor lanes
      const beltEase = dt > 0 ? 1 - Math.exp(-PC.CONVEYOR_EASE * dt) : 1;
      for (const plat of this.level.platforms) {
        if (plat.kind === "conveyor") {
          const rig = rigById[plat.rigId];
          let targetSpeed = 118;
          if (rig) {
            // Smooth continuous monotonic mapping — NO sudden jumps or reversals!
            // 58 BPM -> ~20 px/s gentle drift, 84 BPM -> 118 px/s steady cadence, 128 BPM -> ~168 px/s
            const minSpd = plat.minSlowSpeed ?? 20;
            const syncSpd = plat.syncSlowSpeed ?? 118;
            const maxSpd = plat.maxSlowSpeed ?? 168;
            const bpm = rig.currentBpm;
            const req = rig.targetBpm;
            if (bpm <= req) {
              const t = GM.utils.clamp((bpm - rig.bpmMin) / Math.max(1, req - rig.bpmMin), 0, 1);
              targetSpeed = GM.utils.lerp(minSpd, syncSpd, t);
            } else {
              const t = GM.utils.clamp((bpm - req) / Math.max(1, rig.bpmMax - req), 0, 1);
              targetSpeed = GM.utils.lerp(syncSpd, maxSpd, t);
            }
          }
          const dir = plat.beltDir || 1;
          plat.targetBeltSpeed = targetSpeed * dir;
          if (plat.reverseFlash > 0) plat.reverseFlash = Math.max(0, plat.reverseFlash - dt);
          plat.beltSpeed = GM.utils.lerp(plat.beltSpeed, plat.targetBeltSpeed, beltEase);
          plat.beltOffset = (plat.beltOffset + plat.beltSpeed * dt) % 36;
          plat.dx = plat.beltSpeed * dt;
          plat.dy = 0;
          continue;
        }
        if (plat.kind !== "moving") continue;
        plat.prevX = plat.x;
        plat.prevY = plat.y;
        const rig = rigById[plat.rigId];
        const phase = rig ? rig.phaseAccum + plat.phaseOffset : this.metronome.beatFloat + plat.phaseOffset;
        const mDir = plat.motionDir || 1;
        const wave = Math.sin(Math.PI * 0.5 * phase * mDir);
        plat.x = plat.baseX + plat.ampX * wave;
        plat.y = plat.baseY + plat.ampY * wave;
        plat.dx = plat.x - plat.prevX;
        plat.dy = plat.y - plat.prevY;
      }

      // Sliding hydraulic bulkheads (beat-driven + reversal-linked gates, faster on Level 2!)
      const speedMult = this.level.mechSpeedMult || 1.0;
      for (const b of this.level.bulkheads) {
        const wasClosed = b.isClosed;
        if (!b.reversalGate) {
          b.isClosed = b.closedBeats.includes(beatInMeasure);
        }
        if (b.isClosed && !wasClosed && this.state === GM.CONFIG.STATES.PLAYING && Math.abs(b.x - this.player.getCenterX()) < 620) {
          this.audio.playBulkheadThud();
        }
        const targetY = b.isClosed ? b.closedY : b.openY;
        const speed = (b.isClosed ? 680 : 520) * speedMult;
        b.y = GM.utils.approach(b.y, targetY, speed * dt);
      }

      // Interactive rotating hazard saw-gears (spin reverses with conveyor reversals!)
      for (const g of this.level.hazardGears || []) {
        g.angle += g.spinDir * g.spinSpeed * dt;
      }

      // Moving cannon ballast carts with beat-driven speed surges!
      for (const ob of this.level.obstacles || []) {
        if (ob.kind !== "movingBallast") continue;
        const prevX = ob.x;
        const surge = ob.surgeAmp ? 1 + ob.surgeAmp * this.metronome.pulse : 1;
        ob.x += ob.dir * ob.speed * surge * dt;
        if (ob.x <= ob.minX) {
          ob.x = ob.minX;
          ob.dir = 1;
        } else if (ob.x >= ob.maxX) {
          ob.x = ob.maxX;
          ob.dir = -1;
        }
        ob.wheelAngle = (ob.wheelAngle || 0) + (ob.x - prevX) / 9;
      }
    }

    _projectRatioOntoRod(p, worldX, worldY) {
      const PC = GM.CONFIG.PENDULUM;
      const ux = Math.sin(p.angle);
      const uy = Math.cos(p.angle);
      const along = (worldX - p.pivotX) * ux + (worldY - p.pivotY) * uy;
      return GM.utils.clamp(along / p.length, PC.MIN_RATIO, PC.MAX_RATIO);
    }

    _distToPendulumTrack(p, worldX, worldY) {
      const ux = Math.sin(p.angle);
      const uy = Math.cos(p.angle);
      const endX = p.pivotX + ux * p.length;
      const endY = p.pivotY + uy * p.length;
      const dx = endX - p.pivotX;
      const dy = endY - p.pivotY;
      const lenSq = dx * dx + dy * dy;
      const t = lenSq > 0 ? GM.utils.clamp(((worldX - p.pivotX) * dx + (worldY - p.pivotY) * dy) / lenSq, 0.35, 1.03) : 1;
      const cx = p.pivotX + dx * t;
      const cy = p.pivotY + dy * t;
      return Math.hypot(worldX - cx, worldY - cy);
    }

    _findPendulumUnderPointer(worldX, worldY) {
      const PC = GM.CONFIG.PENDULUM;
      let best = null;
      let bestScore = Infinity;
      for (const p of this.level.pendulums) {
        const bobDist = Math.hypot(worldX - p.bobX, worldY - p.bobY);
        const rodDist = this._distToPendulumTrack(p, worldX, worldY);
        if (bobDist <= PC.GRAB_RADIUS || rodDist <= PC.ROD_GRAB_DIST) {
          const score = Math.min(bobDist, rodDist * 1.4);
          if (score < bestScore) {
            bestScore = score;
            best = p;
          }
        }
      }
      return best;
    }

    _updatePendulumControls(dt) {
      const PC = GM.CONFIG.PENDULUM;
      const worldX = this.input.pointerX + this.camera.x;
      const worldY = this.input.pointerY + this.camera.y;

      // Clear hover/focus flags each frame
      for (const p of this.level.pendulums) {
        p.isHovered = false;
        p.isDragging = false;
        p.isFocused = false;
      }

      // Check HUD top-right quick buttons: Pause [II], Restart [↻], Audio [♪]
      // Panel spans x: 938..1264, y: 12..84
      const pxHUD = this.input.pointerX;
      const pyHUD = this.input.pointerY;
      const inBtnRow = this.input.pointerInside && pyHUD >= 50 && pyHUD <= 78;
      const overPauseBtn = inBtnRow && pxHUD >= 1152 && pxHUD <= 1184;
      const overRestartBtn = inBtnRow && pxHUD >= 1190 && pxHUD <= 1222;
      const overMuteBtn = inBtnRow && pxHUD >= 1228 && pxHUD <= 1260;

      if (this.input.pointerJustPressed) {
        if (overPauseBtn) {
          this.togglePause();
          this.input.setCursor("pointer");
          return;
        }
        if (overRestartBtn) {
          this.openRestartScreen();
          this.input.setCursor("pointer");
          return;
        }
        if (overMuteBtn) {
          this.toggleMute();
          this.input.setCursor("pointer");
          return;
        }
      }

      // Hover hit test
      const hovered = this.input.pointerInside ? this._findPendulumUnderPointer(worldX, worldY) : null;
      if (hovered) hovered.isHovered = true;

      // Pointer drag start / move / release
      if (this.input.pointerJustPressed && hovered) {
        this.draggingPendulum = hovered;
        this.focusedPendulumId = hovered.id;
        this._registerActivation();
        this.audio.unlock();
      }
      if (this.input.pointerJustReleased || !this.input.pointerDown) {
        this.draggingPendulum = null;
      }

      if (this.draggingPendulum) {
        const dp = this.draggingPendulum;
        dp.isDragging = true;
        let nextRatio = this._projectRatioOntoRod(dp, worldX, worldY);
        // Gentle magnetic detent snap when close to required tempo notch
        if (Math.abs(nextRatio - dp.targetBpmRatio) <= PC.SNAP_TOLERANCE) {
          nextRatio = dp.targetBpmRatio;
        }
        dp.targetRatio = nextRatio;
        this.input.setCursor("grabbing");
      } else if (hovered) {
        this.input.setCursor("grab");
      } else if (overPauseBtn || overRestartBtn || overMuteBtn) {
        this.input.setCursor("pointer");
      } else {
        this.input.setCursor("default");
      }

      // Collect nearby pendulums for smooth Keyboard Q/E & Tab selection
      const px = this.player.getCenterX();
      const nearby = this.level.pendulums
        .filter((p) => Math.abs(p.pivotX - px) <= PC.FOCUS_MAX_DIST)
        .sort((a, b) => Math.abs(a.pivotX - px) - Math.abs(b.pivotX - px));

      if (this.input.wasCyclePendulumPressed() && nearby.length > 0) {
        const curIdx = nearby.findIndex((p) => p.id === this.focusedPendulumId);
        const nextIdx = (curIdx + 1) % nearby.length;
        this.focusedPendulumId = nearby[nextIdx].id;
        this.audio.playRatchet(nearby[nextIdx].weightRatio);
      }

      let activeTarget = null;
      if (this.draggingPendulum) {
        activeTarget = this.draggingPendulum;
      } else if (hovered) {
        activeTarget = hovered;
      } else if (this.focusedPendulumId) {
        activeTarget = nearby.find((p) => p.id === this.focusedPendulumId) || null;
      }
      if (!activeTarget && nearby.length > 0) {
        activeTarget = nearby[0];
        this.focusedPendulumId = activeTarget.id;
      }

      if (activeTarget) {
        activeTarget.isFocused = true;

        // Keyboard Q (up / faster) & E (down / slower)
        const slideAxis = this.input.getSlideAxis();
        if (slideAxis !== 0 && !activeTarget.isDragging) {
          let nextRatio = GM.utils.clamp(
            activeTarget.targetRatio + slideAxis * PC.KEY_SLIDE_SPEED * dt,
            PC.MIN_RATIO,
            PC.MAX_RATIO
          );
          activeTarget.targetRatio = nextRatio;
        }

        // Mouse wheel smooth notch nudge
        if (this.input.wheelDelta !== 0) {
          let nextRatio = GM.utils.clamp(
            activeTarget.targetRatio + this.input.wheelDelta * PC.WHEEL_STEP,
            PC.MIN_RATIO,
            PC.MAX_RATIO
          );
          if (Math.abs(nextRatio - activeTarget.targetBpmRatio) <= PC.SNAP_TOLERANCE) {
            nextRatio = activeTarget.targetBpmRatio;
          }
          activeTarget.targetRatio = nextRatio;
        }
      }
    }

    _triggerDash(dirOverride = null) {
      const P = GM.CONFIG.PLAYER;
      const p = this.player;
      const timing = this.metronome.evaluateTiming();
      const moveAxis = this.input.getMoveAxis();
      p.dashDir = dirOverride !== null ? dirOverride : moveAxis !== 0 ? moveAxis : p.facing;
      p.facing = p.dashDir;
      p.dashCooldown = P.DASH_COOLDOWN;
      this._registerActivation();

      if (timing === "PERFECT") {
        p.dashTimer = P.SYNC_DASH_DURATION;
        p.dashIsPerfect = true;
        p.vx = p.dashDir * P.SYNC_DASH_SPEED;
        p.vy = 0;
        this.combo = Math.min(8, this.combo + 1);
        this.perfectSyncs++;
        this.deckPerfectSyncs++;
        const bonus = 100 * this.combo;
        this._addScore(bonus);
        this.audio.playDash(true);
        this.camera.shake(4.5);
        this.camera.pulse(0.016);
        this.particles.spawnRing(p.getCenterX(), p.getCenterY(), "#f8dc93", 78);
        this.particles.spawnBurst(p.getCenterX(), p.getCenterY(), 14, {
          color: "#f8dc93",
          minSpeed: 80,
          maxSpeed: 240,
          life: 0.45,
        });
        this.particles.spawnCallout(p.getCenterX(), p.y - 12, `PERFECT! +${bonus}`, "#f8dc93", 1.12);
      } else {
        p.dashTimer = P.DASH_DURATION;
        p.dashIsPerfect = false;
        p.vx = p.dashDir * P.DASH_SPEED;
        p.vy = 0;
        if (timing === "GOOD") {
          const bonus = 35;
          this._addScore(bonus);
          this.particles.spawnCallout(p.getCenterX(), p.y - 10, `GOOD +${bonus}`, "#63e6d3", 0.96);
        } else {
          this.combo = 1;
        }
        this.audio.playDash(false);
        this.particles.spawnBurst(p.getCenterX(), p.getCenterY(), 8, {
          color: "#63e6d3",
          minSpeed: 60,
          maxSpeed: 150,
          isBubble: true,
          life: 0.42,
        });
      }
    }

    _updatePlayer(dt) {
      const P = GM.CONFIG.PLAYER;
      const p = this.player;

      if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
      if (p.bumperCooldown > 0) p.bumperCooldown = Math.max(0, p.bumperCooldown - dt);
      if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
      if (p.jumpBufferTimer > 0) p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);

      const moveAxis = this.input.getMoveAxis();
      if (moveAxis !== 0 && !p.isDashing()) {
        p.facing = moveAxis;
      }

      if (p.dashTimer > 0) {
        p.dashTimer -= dt;
        p.vy = 0;
        p.vx = p.dashDir * (p.dashIsPerfect ? P.SYNC_DASH_SPEED : P.DASH_SPEED);
        if (p.dashTimer <= 0) {
          p.vx *= 0.56;
          p.dashIsPerfect = false;
        }
      } else {
        // Horizontal run acceleration
        const accel = p.onGround ? P.GROUND_ACCEL : P.AIR_ACCEL;
        const decel = p.onGround ? P.GROUND_DECEL : P.AIR_DECEL;
        if (moveAxis !== 0) {
          p.vx = GM.utils.approach(p.vx, moveAxis * P.RUN_SPEED, accel * dt);
        } else {
          p.vx = GM.utils.approach(p.vx, 0, decel * dt);
        }

        // Gravity
        p.vy = Math.min(P.MAX_FALL, p.vy + P.GRAVITY * dt);
      }

      // Coyote time tracking
      if (p.onGround) {
        p.coyoteTimer = P.COYOTE_TIME;
      } else if (p.coyoteTimer > 0) {
        p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
      }

      // Execute buffered jump if allowed
      if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0) {
        const timing = this.metronome.evaluateTiming();
        p.vy = P.JUMP_VELOCITY;
        p.onGround = false;
        p.ridingPlatform = null;
        p.coyoteTimer = 0;
        p.jumpBufferTimer = 0;
        p.triggerJumpSquash();
        this.audio.playJump(timing);

        if (timing === "PERFECT") {
          this.combo = Math.min(8, this.combo + 1);
          this.perfectSyncs++;
          this.deckPerfectSyncs++;
          const bonus = 50 * this.combo;
          this._addScore(bonus);
          this.particles.spawnRing(p.getCenterX(), p.y + p.h, "#f8dc93", 48);
          this.particles.spawnCallout(p.getCenterX(), p.y - 8, `SYNC +${bonus}`, "#f8dc93", 0.95);
        }
        this.particles.spawnBurst(p.getCenterX(), p.y + p.h, 6, {
          color: "#a8f0eb",
          minSpeed: 30,
          maxSpeed: 100,
          upwardBias: 30,
          isBubble: true,
          life: 0.38,
        });
      }

      // Carry player smoothly with moving rigging platform BEFORE own velocity
      const prevBottomBeforeCarry = p.y + p.h;
      if (p.ridingPlatform) {
        p.x += p.ridingPlatform.dx;
        p.y += p.ridingPlatform.dy;
        p.ridingPlatform = null;
      }

      // Move X & resolve solid wall / bulkhead / world horizontal boundaries
      p.x += p.vx * dt;
      const hWall = GM.utils.clampRectToWorld(p, this.level.worldWidth, this.level.worldHeight, 8);
      if (hWall === "left" || hWall === "right") p.vx = 0;
      this._resolveHorizontalCollisions(prevBottomBeforeCarry);

      // Move Y & resolve deck, beam, phasing, moving platform, & bulkhead collisions
      const prevBottom = p.y + p.h;
      const prevTop = p.y;
      const wasOnGround = p.onGround;
      const impactVy = p.vy;
      p.y += p.vy * dt;
      if (p.y < 8) {
        p.y = 8;
        if (p.vy < 0) p.vy = 0;
      }
      p.onGround = false;
      this._resolveVerticalCollisions(prevBottom, prevTop);

      // Re-clamp horizontal bounds in case a closing bulkhead pushed the player
      GM.utils.clampRectToWorld(p, this.level.worldWidth, this.level.worldHeight, 8);

      if (!wasOnGround && p.onGround && impactVy > 190) {
        p.triggerLandSquash(impactVy);
        this.particles.spawnBurst(p.getCenterX(), p.y + p.h, 5, {
          color: "#c8d9df",
          minSpeed: 20,
          maxSpeed: 80,
          upwardBias: 20,
          life: 0.28,
        });
      }

      p.updateVisuals(dt);
    }

    _resolveHorizontalCollisions(prevBottom) {
      const p = this.player;
      const solidRects = this._getSolidColliders();
      for (const r of solidRects) {
        if (!GM.utils.aabbOverlap(p, r)) continue;

        // Smooth ledge step-up forgiveness when grazing top edge (<= 8px) of a solid deck
        if (
          r.isDeck &&
          p.vy >= -40 &&
          typeof prevBottom === "number" &&
          prevBottom <= r.y + 8
        ) {
          p.y = r.y - p.h;
          p.vy = 0;
          p.onGround = true;
          continue;
        }

        const pushLeft = p.getCenterX() < r.x + r.w * 0.5;
        if (p.vx > 0 && p.x < r.x) {
          p.x = r.x - p.w;
          p.vx = r.isObstacle ? -140 : 0;
        } else if (p.vx < 0 && p.x + p.w > r.x + r.w) {
          p.x = r.x + r.w;
          p.vx = r.isObstacle ? 140 : 0;
        } else {
          // Closing bulkhead or corner push — cleanly eject to nearest clear side
          p.x = pushLeft ? r.x - p.w : r.x + r.w;
          p.vx = r.isObstacle ? (pushLeft ? -140 : 140) : 0;
          if (r.isBulkhead && r.isClosed && !p.isInvulnerable()) {
            const nx = pushLeft ? -1 : 1;
            this._damagePlayer(false, "CRUSHED!", { vx: nx * 240, vy: -220 });
          }
        }

        // Gentle teaching feedback when bumping a stationary cannon ballast obstacle
        if (r.isObstacle && p.bumperCooldown <= 0) {
          p.bumperCooldown = 0.28;
          this.audio.playBumperClink();
          this.particles.spawnBurst(
            pushLeft ? r.x : r.x + r.w,
            r.y + r.h * 0.5,
            6,
            { color: "#f5c25b", minSpeed: 35, maxSpeed: 105, life: 0.3 }
          );
          if (!r.ref.hintShown) {
            r.ref.hintShown = true;
            this.particles.spawnCallout(r.x + r.w * 0.5, r.y - 16, "HOP OVER BALLAST!", "#f8dc93", 0.96);
          }
        }
      }
    }

    _resolveVerticalCollisions(prevBottom, prevTop) {
      const p = this.player;
      const oddActive = this.metronome.isOddBeat();

      // Solid timber decks, beams, phasing planks, moving rigging platforms, & conveyor lanes
      for (const plat of this.level.platforms) {
        if (plat.kind === "conveyor") {
          if (
            p.vy >= 0 &&
            p.x + p.w > plat.x + 2 &&
            p.x < plat.x + plat.w - 2 &&
            prevBottom <= plat.y + 16 &&
            p.y + p.h >= plat.y
          ) {
            p.y = plat.y - p.h;
            p.vy = 0;
            p.onGround = true;
            p.ridingPlatform = plat;
          }
          continue;
        }

        if (plat.kind === "moving") {
          if (
            p.vy >= 0 &&
            p.x + p.w > plat.x + 2 &&
            p.x < plat.x + plat.w - 2 &&
            prevBottom <= plat.y + 14 + Math.abs(plat.dy) &&
            p.y + p.h >= plat.y
          ) {
            p.y = plat.y - p.h;
            p.vy = 0;
            p.onGround = true;
            p.ridingPlatform = plat;
          }
          continue;
        }

        if (plat.kind === "phase") {
          const isSolid = plat.parity === "odd" ? oddActive : !oddActive;
          if (!isSolid) continue;
          // Phasing planks are forgiving one-way platforms from above
          if (
            p.vy >= 0 &&
            p.x + p.w > plat.x + 2 &&
            p.x < plat.x + plat.w - 2 &&
            prevBottom <= plat.y + 12 &&
            p.y + p.h >= plat.y
          ) {
            p.y = plat.y - p.h;
            p.vy = 0;
            p.onGround = true;
          }
          continue;
        }

        if (GM.utils.aabbOverlap(p, plat)) {
          if (p.vy >= 0 && prevBottom <= plat.y + 18) {
            p.y = plat.y - p.h;
            p.vy = 0;
            p.onGround = true;
          } else if (p.vy < 0 && plat.kind === "solid" && prevTop >= plat.y + plat.h - 18) {
            p.y = plat.y + plat.h;
            p.vy = 0;
          }
        }
      }

      // Solid hydraulic bulkheads: top stand, bottom head-bump & downward slam ejection
      for (const b of this.level.bulkheads) {
        if (!GM.utils.aabbOverlap(p, b)) continue;
        if (p.vy >= 0 && prevBottom <= b.y + 14) {
          p.y = b.y - p.h;
          p.vy = 0;
          p.onGround = true;
        } else if (p.vy < 0 && prevTop >= b.y + b.h - 18) {
          p.y = b.y + b.h;
          p.vy = 0;
        } else {
          // Slammed downward while player is inside — eject sideways safely
          const pushLeft = p.getCenterX() < b.x + b.w * 0.5;
          p.x = pushLeft ? b.x - p.w : b.x + b.w;
          p.vx = 0;
          if (b.isClosed && !p.isInvulnerable()) {
            this._damagePlayer(false, "CRUSHED!", { vx: (pushLeft ? -1 : 1) * 240, vy: -220 });
          }
        }
      }

      // Stationary cannon ballast stacks & platform boundary bumper posts (standable on top!)
      for (const ob of this.level.obstacles || []) {
        if (ob.kind === "movingBallast") {
          // Skillful bounce when hopping onto the top of a rolling cannon ballast cart
          if (
            p.vy >= 0 &&
            p.x + p.w > ob.x + 4 &&
            p.x < ob.x + ob.w - 4 &&
            prevBottom <= ob.y + 12 &&
            p.y + p.h >= ob.y
          ) {
            p.y = ob.y - p.h;
            p.vy = -420;
            p.onGround = false;
            this.audio.playBumperClink();
            this.particles.spawnBurst(p.getCenterX(), ob.y, 7, { color: "#f8dc93", minSpeed: 40, maxSpeed: 130, life: 0.3 });
          }
          continue;
        }
        if (
          p.vy >= 0 &&
          p.x + p.w > ob.x + 2 &&
          p.x < ob.x + ob.w - 2 &&
          prevBottom <= ob.y + 14 &&
          p.y + p.h >= ob.y
        ) {
          p.y = ob.y - p.h;
          p.vy = 0;
          p.onGround = true;
        }
      }
      for (const bd of this.level.boundaries || []) {
        if (
          p.vy >= 0 &&
          p.x + p.w > bd.x + 2 &&
          p.x < bd.x + bd.w - 2 &&
          prevBottom <= bd.y + 14 &&
          p.y + p.h >= bd.y
        ) {
          p.y = bd.y - p.h;
          p.vy = 0;
          p.onGround = true;
        }
      }
    }

    _getSolidColliders() {
      const list = [];
      for (const plat of this.level.platforms) {
        if (plat.kind === "solid") {
          list.push({ x: plat.x, y: plat.y, w: plat.w, h: plat.h, isDeck: true, isBulkhead: false, isObstacle: false });
        }
      }
      for (const b of this.level.bulkheads) {
        list.push({ x: b.x, y: b.y, w: b.w, h: b.h, isDeck: false, isBulkhead: true, isClosed: b.isClosed, isObstacle: false });
      }
      for (const ob of this.level.obstacles || []) {
        if (ob.kind === "movingBallast") continue; // handled as dynamic hazard / bounce top
        list.push({ x: ob.x, y: ob.y, w: ob.w, h: ob.h, isDeck: false, isBulkhead: false, isObstacle: true, ref: ob });
      }
      for (const bd of this.level.boundaries || []) {
        list.push({ x: bd.x, y: bd.y, w: bd.w, h: bd.h, isDeck: false, isBulkhead: false, isObstacle: false });
      }
      return list;
    }

    // =========================================================================
    // COLLECTIBLES, CHECKPOINTS, HAZARDS, & GOAL
    // =========================================================================
    _checkCollectiblesAndGoal(dt = 0) {
      const p = this.player;
      const cx = p.getCenterX();
      const cy = p.getCenterY();

      // Doubloons
      for (const c of this.level.coins) {
        if (c.collected) continue;
        const dx = cx - c.x;
        const dy = cy - c.y;
        if (dx * dx + dy * dy <= 28 * 28) {
          c.collected = true;
          this.coinsCollected++;
          const pts = 100 * this.combo;
          this._addScore(pts);
          this.audio.playCoin();
          this.particles.spawnBurst(c.x, c.y, 10, { color: "#f7d47c", minSpeed: 50, maxSpeed: 150 });
          this.particles.spawnCallout(c.x, c.y - 10, `+${pts}`, "#f7d47c", 0.92);
        }
      }

      // Chronometer Relics (3 required to unlock the Extraction Bell)
      for (const r of this.level.relics) {
        if (r.collected) continue;
        const dx = cx - r.x;
        const dy = cy - r.y;
        if (dx * dx + dy * dy <= 34 * 34) {
          r.collected = true;
          this.relicsCollected++;
          this._registerActivation();
          this._addScore(400);
          this.audio.playRelic();
          this.camera.shake(4);
          this.particles.spawnRing(r.x, r.y, "#63e6d3", 86);
          this.particles.spawnBurst(r.x, r.y, 20, { color: "#63e6d3", minSpeed: 70, maxSpeed: 230 });
          this.particles.spawnCallout(r.x, r.y - 18, `${r.label} FOUND!`, "#63e6d3", 1.18);
          if (this.relicsCollected >= this.level.relics.length && this.rigsSynced >= this.level.pendulums.length) {
            this.level.goal.open = true;
            this.particles.spawnCallout(cx, p.y - 36, "EXTRACTION BELL UNLOCKED!", "#f8dc93", 1.2);
          } else if (this.relicsCollected >= this.level.relics.length) {
            this.particles.spawnCallout(cx, p.y - 36, "SYNC ALL BALLAST RIGS!", "#f5c25b", 1.12);
          }
        }
      }

      // Checkpoints
      for (const cp of this.level.checkpoints) {
        if (cp.activated) continue;
        if (Math.abs(cx - cp.x) < 38 && Math.abs(p.y + p.h - cp.y) < 70) {
          cp.activated = true;
          this._registerActivation();
          this.activeSpawn = { x: cp.x - p.w * 0.5, y: cp.y - p.h - 4 };
          this.audio.playCheckpoint();
          this.particles.spawnRing(cp.x, cp.y - 54, "#63e6d3", 76);
          this.particles.spawnCallout(cp.x, cp.y - 98, "CHECKPOINT!", "#63e6d3", 1.08);
        }
      }

      // Independent Target Platform Plates (e.g. Level 2: TARGET A & TARGET B)
      const plates = this.level.targetPlates || [];
      if (plates.length > 0) {
        const rigById = {};
        for (const r of this.level.pendulums) rigById[r.id] = r;
        let doneCount = 0;
        for (const tp of plates) {
          if (tp.activated) {
            doneCount++;
            continue;
          }
          const linkedRig = rigById[tp.rigId];
          const rigOk = !linkedRig || linkedRig.isSynced;
          const onPlate = Math.abs(cx - tp.x) <= tp.w * 0.5 + 10 && Math.abs(p.y + p.h - tp.y) <= 22;
          if (onPlate) {
            if (rigOk) {
              const instant = this.input.isDown(["KeyF", "Enter"]);
              tp.progress = instant ? 1 : GM.utils.clamp((tp.progress || 0) + (dt > 0 ? dt : 0.016) / 0.4, 0, 1);
              if (tp.progress >= 1) {
                tp.activated = true;
                doneCount++;
                this._registerActivation();
                this._addScore(250);
                this.audio.playTunedChime();
                this.particles.spawnRing(tp.x, tp.y - 12, tp.color || "#63e6d3", 92);
                this.particles.spawnBurst(tp.x, tp.y - 10, 18, { color: tp.color || "#f8dc93", minSpeed: 60, maxSpeed: 210, upwardBias: 90 });
                this.particles.spawnCallout(tp.x, tp.y - 44, `${tp.label} ACTIVATED! +250`, tp.color || "#63e6d3", 1.14);
              }
            } else if (!tp.warnShown) {
              tp.warnShown = true;
              this.particles.spawnCallout(tp.x, tp.y - 42, `SYNC ${tp.label} LANE TO ${this.level.bpm} BPM!`, "#f5c25b", 1.0);
            }
          } else {
            tp.progress = Math.max(0, (tp.progress || 0) - (dt > 0 ? dt : 0.016) * 2.0);
            if (Math.abs(cx - tp.x) > tp.w) tp.warnShown = false;
          }
        }
        this.targetsActivated = doneCount;

        // Dual-Target Synchronization Time Limit!
        const winDur = this.level.targetSyncWindow || 0;
        if (winDur > 0 && plates.length >= 2) {
          if (doneCount === 1) {
            if (!this.targetWindowActive) {
              this.targetWindowActive = true;
              this.targetWindowTimer = winDur;
              this.particles.spawnCallout(
                this.player.getCenterX(),
                this.player.y - 46,
                `⏱ ${Math.round(winDur)}s TO ACTIVATE SECOND TARGET!`,
                "#ff9b54",
                1.14
              );
            } else {
              this.targetWindowTimer -= dt > 0 ? dt : 0;
              // Audible countdown sonar pings on final 6 seconds
              const secNow = Math.ceil(this.targetWindowTimer);
              if (secNow <= 6 && secNow > 0 && secNow !== this._lastCountdownPingSec) {
                this._lastCountdownPingSec = secNow;
                this.audio.playCountdownPing(secNow <= 3);
              }
              if (this.targetWindowTimer <= 0) {
                // Window expired — reset both plates & cost 1 attempt!
                this.targetWindowActive = false;
                this.targetWindowTimer = 0;
                for (const tp of plates) {
                  tp.activated = false;
                  tp.progress = 0;
                  tp.warnShown = false;
                }
                this.targetsActivated = 0;
                this.level.goal.open = false;
                this._damagePlayer(false, "⏱ SYNC WINDOW EXPIRED!", { vx: 0, vy: -260 });
              }
            }
          } else if (doneCount >= plates.length || doneCount === 0) {
            this.targetWindowActive = false;
            this.targetWindowTimer = 0;
          }
        }
      }

      // Goal Extraction Bell Hatch / Target Platform Activation Plate
      const g = this.level.goal;
      const platesReady = plates.length === 0 || this.targetsActivated >= plates.length;
      const reqsMet =
        this.relicsCollected >= this.level.relics.length &&
        this.rigsSynced >= this.level.pendulums.length &&
        platesReady;
      const onGoalZone =
        Math.abs(cx - g.x) < 46 &&
        p.y + p.h >= g.y - 110 &&
        p.y <= g.y + 12;

      if (g.requireActivation) {
        if (onGoalZone) {
          if (reqsMet && !g.activated) {
            const instant = this.input.isDown(["KeyF", "Enter"]);
            const stepDt = dt > 0 ? dt : 0.016;
            g.activationProgress = instant
              ? 1
              : GM.utils.clamp((g.activationProgress || 0) + stepDt / 0.45, 0, 1);

            if (g.activationProgress >= 1) {
              g.activated = true;
              this._registerActivation();
              this._addScore(300);
              this.particles.spawnRing(g.x, g.y - 18, "#63e6d3", 120);
              this.particles.spawnBurst(g.x, g.y - 14, 24, {
                color: "#f8dc93",
                minSpeed: 80,
                maxSpeed: 260,
                upwardBias: 110,
                life: 0.75,
              });
              this.particles.spawnCallout(g.x, g.y - 130, "TARGET ACTIVATED! +300", "#63e6d3", 1.22);
              this._completeLevel();
            }
          } else if (!reqsMet && !g.warnShown) {
            g.warnShown = true;
            this.particles.spawnCallout(g.x, g.y - 122, `SYNC TO ${this.level.bpm} BPM FIRST!`, "#f5c25b", 1.05);
          }
        } else {
          // Smoothly unwind if player steps off before finishing activation
          g.activationProgress = Math.max(0, (g.activationProgress || 0) - (dt > 0 ? dt : 0.016) * 2.2);
          if (Math.abs(cx - g.x) > 90) g.warnShown = false;
        }
      } else if (reqsMet && onGoalZone) {
        this._completeLevel();
      }
    }

    _checkHazards() {
      const p = this.player;

      // Falling into the abyssal water always damages & respawns at checkpoint
      if (p.y > this.level.worldHeight + 18) {
        this._damagePlayer(true, "LOST TO THE ABYSS!");
        return;
      }

      // Pendulum counterweight collisions using exact circle-vs-rect MTV separation
      for (const pend of this.level.pendulums) {
        const hitRadius = pend.isSynced ? pend.radius : pend.radius - 2;
        const mtv = GM.utils.circleRectMTV(pend.bobX, pend.bobY, hitRadius, p.x, p.y, p.w, p.h);
        if (!mtv) continue;

        // Always separate player cleanly outside the weight boundary so zero overlap occurs
        p.x += mtv.nx * (mtv.penetration + 0.5);
        p.y += mtv.ny * (mtv.penetration + 0.5);
        // Prevent downward bob push from embedding feet into a deck floor
        for (const plat of this.level.platforms) {
          if (plat.kind === "solid" && GM.utils.aabbOverlap(p, plat)) {
            p.y = plat.y - p.h;
            p.onGround = true;
          }
        }
        GM.utils.clampRectToWorld(p, this.level.worldWidth, this.level.worldHeight, 8);
        p.ridingPlatform = null;

        if (pend.isSynced) {
          // Synced brass weight acts as a safe, springy bumper (no damage!)
          p.vx = mtv.nx * 240;
          p.vy = Math.min(p.vy, mtv.ny * 190 - 90);
          if (p.bumperCooldown <= 0) {
            p.bumperCooldown = 0.22;
            this.audio.playBumperClink();
            this.particles.spawnBurst(
              pend.bobX + mtv.nx * pend.radius,
              pend.bobY + mtv.ny * pend.radius,
              6,
              { color: "#63e6d3", minSpeed: 40, maxSpeed: 120, life: 0.3 }
            );
          }
          continue;
        }

        if (!p.isInvulnerable()) {
          const knockVx = mtv.nx * 290;
          const knockVy = Math.min(-260, mtv.ny * 260);
          this._damagePlayer(false, "STRUCK!", { vx: knockVx, vy: knockVy });
          return;
        }
      }

      if (p.isInvulnerable()) return;

      // Active steam jets (slightly forgiving inner hitbox)
      for (const v of this.level.steamVents) {
        if (!v.isActive) continue;
        const jet = { x: v.x + 5, y: v.y - v.height + 6, w: Math.max(8, v.w - 10), h: v.height - 6 };
        if (GM.utils.aabbOverlap(p, jet)) {
          const side = p.getCenterX() < v.x + v.w * 0.5 ? -1 : 1;
          this._damagePlayer(false, "SCALDED!", { vx: side * 200, vy: -390 });
          return;
        }
      }

      // Moving cannon ballast carts (forgiving inner hitbox + directional knockback)
      for (const ob of this.level.obstacles || []) {
        if (ob.kind !== "movingBallast") continue;
        const hb = { x: ob.x + 5, y: ob.y + 6, w: ob.w - 10, h: ob.h - 6 };
        if (GM.utils.aabbOverlap(p, hb)) {
          const side = p.getCenterX() < ob.x + ob.w * 0.5 ? -1 : 1;
          p.x = side < 0 ? ob.x - p.w - 1 : ob.x + ob.w + 1;
          this._damagePlayer(false, "BALLAST IMPACT!", { vx: side * 260, vy: -310 });
          return;
        }
      }

      // Interactive rotating hazard saw-gears (exact circle-vs-rect MTV separation!)
      for (const g of this.level.hazardGears || []) {
        const mtv = GM.utils.circleRectMTV(g.cx, g.cy, g.r - 3, p.x, p.y, p.w, p.h);
        if (!mtv) continue;
        p.x += mtv.nx * (mtv.penetration + 0.5);
        p.y += mtv.ny * (mtv.penetration + 0.5);
        GM.utils.clampRectToWorld(p, this.level.worldWidth, this.level.worldHeight, 8);
        this._damagePlayer(false, "GEAR STRIKE!", {
          vx: mtv.nx * 290,
          vy: Math.min(-260, mtv.ny * 260),
        });
        return;
      }
    }

    _damagePlayer(respawnAtCheckpoint, message, knockback = null) {
      const p = this.player;
      p.ridingPlatform = null;
      this.lives = Math.max(0, this.lives - 1);
      this.combo = 1;
      this.audio.playHurt();
      this.hurtVignette = 0.85;
      this.camera.shake(10);
      this.particles.spawnBurst(p.getCenterX(), p.getCenterY(), 18, {
        color: "#f26a5b",
        minSpeed: 70,
        maxSpeed: 240,
      });
      this.particles.spawnCallout(p.getCenterX(), p.y - 16, message, "#f26a5b", 1.12);

      if (this.lives <= 0) {
        this._saveBestScore(this.score);
        this.state = GM.CONFIG.STATES.GAME_OVER;
        this._syncUI();
        return;
      }

      if (respawnAtCheckpoint) {
        p.reset(this.activeSpawn.x, this.activeSpawn.y);
        p.invulnTimer = GM.CONFIG.PLAYER.INVULN_TIME + 0.35;
      } else {
        p.invulnTimer = GM.CONFIG.PLAYER.INVULN_TIME;
        p.hurtFlash = 1;
        p.vy = knockback ? knockback.vy : -340;
        p.vx = knockback ? knockback.vx : -p.facing * 210;
      }
    }

    _completeLevel() {
      const lifeBonus = this.lives * 300;
      this._addScore(lifeBonus);
      this._saveBestScore(this.score);
      this.victoryAnimTimer = 0.01;
      this.audio.playLevelComplete(this.currentLevelIndex);
      this.particles.spawnRing(this.level.goal.x, this.level.goal.y - 54, "#f8dc93", 145);

      if (this.currentLevelIndex === 0) {
        // Level 1 triumph: sunlit seafoam & gold rising bubble celebration
        this.particles.spawnBurst(this.level.goal.x, this.level.goal.y - 54, 28, {
          color: "#63e6d3",
          minSpeed: 50,
          maxSpeed: 210,
          upwardBias: 170,
          isBubble: true,
          life: 1.2,
        });
      } else {
        // Level 2 triumph: monumental golden-amber Chronometer burst
        this.particles.spawnRing(this.level.goal.x, this.level.goal.y - 62, "#ff9b54", 210);
        this.particles.spawnBurst(this.level.goal.x, this.level.goal.y - 62, 42, {
          color: "#ffe29c",
          minSpeed: 90,
          maxSpeed: 310,
          upwardBias: 100,
          life: 1.35,
        });
      }

      if (this.currentLevelIndex + 1 < GM.LEVEL_COUNT) {
        this.state = GM.CONFIG.STATES.LEVEL_COMPLETE;
      } else {
        this.state = GM.CONFIG.STATES.VICTORY;
      }
      this._syncUI();
    }

    _addScore(pts) {
      this.score += pts;
      this.deckScore += pts;
    }

    _syncUI() {
      if (this.ui && this.ui.onStateChange) {
        this.ui.onStateChange(this);
      }
    }
  }

  GM.Game = Game;
})();
