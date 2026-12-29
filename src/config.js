(function () {
  "use strict";

  window.GM = window.GM || {};

  GM.CONFIG = {
    LOGICAL_WIDTH: 1280,
    LOGICAL_HEIGHT: 720,
    FIXED_DT: 1 / 120,
    MAX_FRAME_DT: 0.05,
    STORAGE_KEY: "galleon_metronome_best_v1",

    // Player physics tuned for generous, snappy platforming
    PLAYER: {
      WIDTH: 28,
      HEIGHT: 44,
      GRAVITY: 1550,
      MAX_FALL: 820,
      RUN_SPEED: 290,
      GROUND_ACCEL: 2600,
      GROUND_DECEL: 2400,
      AIR_ACCEL: 1750,
      AIR_DECEL: 900,
      JUMP_VELOCITY: -620,
      JUMP_CUT: 0.5,
      COYOTE_TIME: 0.12,
      JUMP_BUFFER: 0.13,

      DASH_SPEED: 560,
      DASH_DURATION: 0.16,
      SYNC_DASH_SPEED: 675,
      SYNC_DASH_DURATION: 0.19,
      DASH_COOLDOWN: 0.42,

      MAX_LIVES: 3,
      INVULN_TIME: 1.35,
    },

    // Timing windows around the beat peak (0 or 1), in seconds
    TIMING: {
      PERFECT_WINDOW: 0.115,
      GOOD_WINDOW: 0.215,
    },

    // Slidable pendulum weight rigging-ballast metronome tuning
    PENDULUM: {
      MIN_RATIO: 0.42,
      MAX_RATIO: 1.0,
      KEY_SLIDE_SPEED: 0.78, // ratio units per second while holding Q/E
      WHEEL_STEP: 0.065,
      SPRING_SPEED: 14, // smooth damped glide toward targetRatio
      SNAP_TOLERANCE: 0.026, // gentle magnetic detent onto target BPM notch
      BPM_TOLERANCE: 6, // +/- BPM window considered aligned with required tempo
      RELEASE_HYSTERESIS: 9.5, // slightly wider exit window to prevent flicker
      SYNC_HOLD_SECONDS: 0.38, // brief calm hold to lock synchronization smoothly
      PHASE_LOCK_RATE: 1.4, // gentle gradual phase lock (no sudden snap)
      RATCHET_COOLDOWN: 0.065, // smooth oiled track sound pacing
      CONVEYOR_EASE: 5.5, // smooth velocity ramping for conveyor belt
      GRAB_RADIUS: 44, // forgiving pointer hit radius on weight
      ROD_GRAB_DIST: 26, // hit distance along pendulum rod track
      FOCUS_MAX_DIST: 760, // generous distance for keyboard Q/E auto-targeting
    },

    COLORS: {
      brass: "#e0b45c",
      brassBright: "#f8dc93",
      brassDark: "#7a531e",
      seafoam: "#63e6d3",
      cyanGlow: "#38d9c8",
      danger: "#f26a5b",
      amber: "#f5a642",
      woodTop: "#7c5634",
      woodMid: "#4d331f",
      woodDark: "#2d1d12",
    },

    STATES: {
      TITLE: "TITLE",
      PLAYING: "PLAYING",
      PAUSED: "PAUSED",
      RESTART: "RESTART",
      LEVEL_COMPLETE: "LEVEL_COMPLETE",
      GAME_OVER: "GAME_OVER",
      VICTORY: "VICTORY",
    },
  };
})();
