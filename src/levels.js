(function () {
  "use strict";

  window.GM = window.GM || {};

  function buildDoubloonArc(startX, startY, endX, endY, count, arcHeight) {
    const coins = [];
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0.5 : i / (count - 1);
      const x = startX + (endX - startX) * t;
      const y = startY + (endY - startY) * t - Math.sin(Math.PI * t) * arcHeight;
      coins.push({ x: Math.round(x), y: Math.round(y), collected: false });
    }
    return coins;
  }

  /**
   * Level definitions are factory functions so resetting a level always produces clean state.
   */
  const LEVEL_FACTORIES = [
    // =========================================================================
    // LEVEL 1: SUNLIT SHIP DECK (84 BPM — simple, bright, beginner-friendly)
    // One wooden ship deck, one pendulum mechanism, one conveyor lane,
    // and one target platform.
    // =========================================================================
    function createLevel1() {
      const platforms = [
        // 1. Bright starting wooden ship deck
        { x: 40, y: 530, w: 470, h: 190, kind: "solid", role: "startDeck" },
        // 2. Single animated conveyor lane coupled to pendulum mechanism l1_p1
        {
          id: "c_l1_1",
          rigId: "l1_p1",
          x: 530,
          y: 530,
          w: 350,
          h: 32,
          kind: "conveyor",
          beltDir: 1,
          adjacentConveyorIds: ["c_l1_1"],
          beltSpeed: 28,
          beltOffset: 0,
          targetBeltSpeed: 28,
        },
        // 3. Single target platform with Extraction Bell
        { x: 900, y: 505, w: 340, h: 215, kind: "solid", role: "targetDeck" },
      ];

      // Zero harsh hazards on beginner Level 1; introduce simple stationary cannon ballast & edge boundaries
      const steamVents = [];
      const bulkheads = [];
      const hazardGears = [];
      const narrowZones = [];

      // Stationary iron cannon ballast stacks resting on deck cradles (jump cleanly over!)
      const obstacles = [
        { id: "ob_l1_1", x: 270, y: 498, w: 48, h: 32, kind: "cannonBallast", label: "BALLAST" },
        { id: "ob_l1_2", x: 948, y: 475, w: 44, h: 30, kind: "cannonBallast", label: "BALLAST" },
      ];

      // Physical platform boundary bumper posts preventing accidental walk-offs on outer edges
      const boundaries = [
        { x: 40, y: 468, w: 18, h: 62, side: "left" },
        { x: 1222, y: 443, w: 18, h: 62, side: "right" },
      ];

      // ONE pendulum ballast mechanism controlling the conveyor lane tempo
      const pendulums = [
        {
          id: "l1_p1",
          pivotX: 405,
          pivotY: 195,
          length: 280,
          radius: 22,
          maxAngle: 0.38,
          phaseOffset: 0,
          bpmMin: 58,
          bpmMax: 128,
          targetBpm: 84,
          targetBpmRatio: GM.utils.bpmToBallastRatio(84, 58, 128),
          weightRatio: 0.94,
          targetRatio: 0.94,
          currentBpm: 65,
          phaseAccum: 0,
          angle: 0,
          bobX: 405,
          bobY: 458,
          lastRatchetNotch: 9,
          ratchetCooldown: 0,
          syncHold: 0,
          isSynced: false,
          syncAwarded: false,
          isHovered: false,
          isDragging: false,
          isFocused: false,
        },
      ];

      // No hidden relics required on Level 1 — just sync the pendulum & reach the Target Platform!
      const relics = [];

      const coins = [
        // Guiding arc over the first stationary cannon ballast
        { x: 294, y: 444, collected: false },
        // Guiding arc along the conveyor lane
        ...buildDoubloonArc(590, 476, 820, 476, 3, 28),
        // Guiding coin perched over the target platform ballast
        { x: 970, y: 424, collected: false },
      ];

      const checkpoints = [];

      // Clean, uncluttered sunlit galleon props
      const props = [
        { type: "mast", x: 220, y: 530, height: 420, sail: true },
        { type: "ropeSpan", x1: 220, y1: 185, x2: 405, y2: 195, sag: 28, kind: "hemp" },
        { type: "ropeSpan", x1: 405, y1: 195, x2: 1070, y2: 350, sag: 56, kind: "hemp" },
        { type: "railing", x: 64, y: 530, w: 130, style: "wood" },
        { type: "railing", x: 1126, y: 505, w: 92, style: "wood" },
        { type: "shipWheel", x: 145, y: 530, r: 36 },
        { type: "porthole", x: 165, y: 605, r: 22 },
        { type: "porthole", x: 380, y: 605, r: 22 },
        { type: "porthole", x: 1070, y: 585, r: 24 },
        { type: "coral", x: 920, y: 505, color: "#58e0c9" },
        { type: "lantern", x: 1070, y: 205, length: 92, style: "brass" },
      ];

      return {
        index: 0,
        id: 1,
        roman: "LEVEL 1",
        name: "Sunlit Ship Deck",
        subtitle: "84 BPM · Sync the pendulum to run the conveyor to the Target Platform!",
        bpm: 84,
        worldWidth: 1280,
        worldHeight: 720,
        waterLineY: 688,
        spawn: { x: 105, y: 470 },
        goal: {
          x: 1070,
          y: 505,
          w: 76,
          h: 106,
          open: false,
          style: "divingBell",
          requireActivation: true,
          activationProgress: 0,
          activated: false,
          warnShown: false,
        },
        theme: {
          skyTop: "#1a849e",
          skyMid: "#115e77",
          skyBot: "#083044",
          rayColor: "rgba(218, 255, 248, 0.22)",
          tintAccent: "#63e6d3",
          brassGlow: "#ffe29c",
          waterColor: "rgba(12, 82, 102, 0.72)",
          waterRim: "rgba(165, 252, 245, 0.78)",
          fogColor: "rgba(8, 42, 56, 0.2)",
          deckStyle: "brightOak",
          ambientKind: "fish",
          ridgeColor: "rgba(10, 62, 78, 0.42)",
          hullRibColor: "rgba(92, 62, 34, 0.24)",
          particleColor: "rgba(220, 255, 250, 0.65)",
          lanternGlow: "rgba(255, 232, 152, 0.48)",
        },
        platforms,
        steamVents,
        pendulums,
        bulkheads,
        hazardGears,
        narrowZones,
        obstacles,
        boundaries,
        relics,
        coins,
        checkpoints,
        props,
        hints: [
          { x: 180, y: 422, text: "A / D MOVE  ·  SPACE JUMP" },
          { x: 294, y: 392, text: "HOP OVER BALLAST" },
          { x: 405, y: 128, text: "SLIDE WEIGHT TO MATCH 84 BPM" },
          { x: 705, y: 416, text: "CONVEYOR CADENCE" },
          { x: 1070, y: 325, text: "TARGET PLATFORM" },
        ],
      };
    },

    // =========================================================================
    // LEVEL 2: DAMAGED ENGINE DECK (112 BPM — focused, clean dual-lane design)
    // Only 2 conveyor platforms, 2 pendulum weights, 2 large target plates,
    // decorative rusty gears in background, slower predictable belts,
    // every-3rd-activation conveyor reversal with warnings, and zero extra clutter.
    // =========================================================================
    function createLevel2() {
      const platforms = [
        // Starting ironwood engine deck
        { x: 40, y: 540, w: 380, h: 220, kind: "solid" },
        // === CONVEYOR PLATFORM 1 (LANE A · PORT) — coupled to Pendulum Weight l2_p1 ===
        {
          id: "c_l2_1",
          rigId: "l2_p1",
          laneLabel: "LANE A · PORT",
          laneColor: "#f5a642",
          x: 445,
          y: 540,
          w: 290,
          h: 32,
          kind: "conveyor",
          beltDir: 1,
          adjacentConveyorIds: ["c_l2_1", "c_l2_2"],
          beltSpeed: 28,
          beltOffset: 0,
          targetBeltSpeed: 28,
          maxSlowSpeed: 72,
          syncSlowSpeed: 54,
          minSlowSpeed: 20,
        },
        // === TARGET PLATFORM A ===
        { x: 760, y: 520, w: 220, h: 240, kind: "solid", role: "targetDeck", targetId: "tp_a" },
        // === CONVEYOR PLATFORM 2 (LANE B · STARBOARD) — coupled to Pendulum Weight l2_p2 ===
        {
          id: "c_l2_2",
          rigId: "l2_p2",
          laneLabel: "LANE B · STARBOARD",
          laneColor: "#ff8d4d",
          x: 1005,
          y: 520,
          w: 290,
          h: 32,
          kind: "conveyor",
          beltDir: 1,
          adjacentConveyorIds: ["c_l2_1", "c_l2_2"],
          beltSpeed: 28,
          beltOffset: 0,
          targetBeltSpeed: 28,
          maxSlowSpeed: 72,
          syncSlowSpeed: 54,
          minSlowSpeed: 20,
        },
        // === TARGET PLATFORM B & Grand Chronometer Altar ===
        { x: 1320, y: 505, w: 280, h: 255, kind: "solid", role: "targetDeck", targetId: "tp_b" },
      ];

      // Extra obstacles & hazards removed — gears remain strictly as background decoration
      const bulkheads = [];
      const hazardGears = [];
      const narrowZones = [];
      const obstacles = [];
      const steamVents = [];
      const relics = [];
      const coins = [];

      // Safe outer platform boundaries
      const boundaries = [
        { x: 40, y: 478, w: 18, h: 62, side: "left" },
        { x: 1582, y: 443, w: 18, h: 62, side: "right" },
      ];

      // ONLY 2 pendulum weights — large, easy-to-identify orange synchronization target zones
      const pendulums = [
        {
          id: "l2_p1",
          pivotX: 310,
          pivotY: 175,
          length: 280,
          radius: 24,
          maxAngle: 0.36,
          phaseOffset: 0,
          bpmMin: 68,
          bpmMax: 148,
          targetBpm: 112,
          targetBpmRatio: GM.utils.bpmToBallastRatio(112, 68, 148),
          weightRatio: GM.utils.bpmToBallastRatio(92, 68, 148),
          targetRatio: GM.utils.bpmToBallastRatio(92, 68, 148),
          currentBpm: 92,
          phaseAccum: 0,
          angle: 0,
          bobX: 310,
          bobY: 425,
          lastRatchetNotch: 8,
          ratchetCooldown: 0,
          syncHold: 0,
          largeTargetNotch: true,
          isSynced: false,
          syncAwarded: false,
          isHovered: false,
          isDragging: false,
          isFocused: false,
        },
        {
          id: "l2_p2",
          pivotX: 1150,
          pivotY: 165,
          length: 268,
          radius: 24,
          maxAngle: 0.36,
          phaseOffset: 1,
          bpmMin: 68,
          bpmMax: 148,
          targetBpm: 112,
          targetBpmRatio: GM.utils.bpmToBallastRatio(112, 68, 148),
          weightRatio: GM.utils.bpmToBallastRatio(130, 68, 148),
          targetRatio: GM.utils.bpmToBallastRatio(130, 68, 148),
          currentBpm: 130,
          phaseAccum: 0,
          angle: 0,
          bobX: 1150,
          bobY: 365,
          lastRatchetNotch: 6,
          ratchetCooldown: 0,
          syncHold: 0,
          largeTargetNotch: true,
          isSynced: false,
          syncAwarded: false,
          isHovered: false,
          isDragging: false,
          isFocused: false,
        },
      ];

      // Large, unmistakable Target Activation Plates
      const targetPlates = [
        {
          id: "tp_a",
          label: "TARGET A",
          rigId: "l2_p1",
          x: 870,
          y: 520,
          w: 118,
          color: "#f5a642",
          activated: false,
          progress: 0,
          warnShown: false,
        },
        {
          id: "tp_b",
          label: "TARGET B",
          rigId: "l2_p2",
          x: 1395,
          y: 505,
          w: 118,
          color: "#ff8d4d",
          activated: false,
          progress: 0,
          warnShown: false,
        },
      ];

      const checkpoints = [
        { x: 800, y: 520, activated: false, ringPulse: 0 },
      ];

      // Underwater engine-room orange mechanical background — gears strictly decorative!
      const props = [
        { type: "boilerSilo", x: 165, y: 540, w: 98, h: 260 },
        { type: "boilerSilo", x: 870, y: 520, w: 108, h: 270 },
        { type: "boilerSilo", x: 1495, y: 505, w: 108, h: 265 },

        // Decorative background rusty & bronze engine gears (zero collision!)
        { type: "rustGear", x: 140, y: 265, r: 74, teeth: 12, dir: 1, speed: 0.32 },
        { type: "rustGear", x: 600, y: 235, r: 86, teeth: 14, dir: -1, speed: 0.25 },
        { type: "rustGear", x: 1000, y: 215, r: 72, teeth: 12, dir: 1, speed: 0.3 },
        { type: "rustGear", x: 1395, y: 255, r: 66, teeth: 10, dir: -1, speed: 0.28 },
        { type: "rustGear", x: 750, y: 615, r: 58, teeth: 12, dir: 0, speed: 0 }, // jammed decorative gear
        { type: "mechGear", x: 275, y: 615, r: 48, teeth: 10, dir: 1 },
        { type: "mechGear", x: 935, y: 605, r: 54, teeth: 12, dir: -1 },
        { type: "mechGear", x: 1495, y: 595, r: 58, teeth: 14, dir: 1 },

        // Orange-amber mechanical pipes, gauges & glowing cores
        { type: "pipeCluster", x: 60, y: 595, w: 330 },
        { type: "pipeCluster", x: 775, y: 575, w: 190 },
        { type: "pipeCluster", x: 1335, y: 560, w: 230 },
        { type: "gauge", x: 118, y: 475, r: 22 },
        { type: "gauge", x: 952, y: 455, r: 22 },
        { type: "glowCore", x: 220, y: 455, r: 20, color: "#ff9b42" },
        { type: "glowCore", x: 870, y: 412, r: 20, color: "#f5a642" },
        { type: "glowCore", x: 1495, y: 392, r: 22, color: "#ff7e42" },

        // Dangling broken chains/ropes & warm orange engine lanterns
        { type: "brokenRope", x: 520, y: 80, length: 195, kind: "chain" },
        { type: "brokenRope", x: 1255, y: 75, length: 185, kind: "chain" },
        { type: "ropeSpan", x1: 165, y1: 130, x2: 870, y2: 145, sag: 52, kind: "cable" },
        { type: "ropeSpan", x1: 870, y1: 145, x2: 1495, y2: 135, sag: 48, kind: "cable" },
        { type: "railing", x: 64, y: 540, w: 110, style: "iron" },
        { type: "lantern", x: 590, y: 125, length: 92, style: "core" },
        { type: "lantern", x: 1150, y: 105, length: 60, style: "core" },
        { type: "lantern", x: 1495, y: 120, length: 92, style: "core" },
      ];

      return {
        index: 1,
        id: 2,
        roman: "LEVEL 2",
        name: "Damaged Engine Deck",
        subtitle: "112 BPM · Sync both orange pendulums & watch for 3rd-act reversals",
        bpm: 112,
        dynamicTempo: true,
        maxLives: 5,
        bpmTolerance: 14,
        tempoSchedule: [
          { bpm: 112, label: "ENGINE STEADY" },
          { bpm: 104, label: "PRESSURE DROP" },
          { bpm: 118, label: "WARM SURGE" },
          { bpm: 108, label: "COUNTER-TIDE" },
        ],
        tempoShiftInterval: 45,
        tempoWarnSeconds: 6.0,
        targetSyncWindow: 60.0,
        mechSpeedMult: 0.78,
        worldWidth: 1600,
        worldHeight: 760,
        waterLineY: 716,
        spawn: { x: 92, y: 480 },
        goal: { x: 1505, y: 505, w: 78, h: 110, open: false, style: "chronometerAltar" },
        theme: {
          skyTop: "#0c0814",
          skyMid: "#22131f",
          skyBot: "#060408",
          rayColor: "rgba(255, 132, 58, 0.14)",
          tintAccent: "#f5a642",
          brassGlow: "#ffe29c",
          waterColor: "rgba(28, 12, 20, 0.88)",
          waterRim: "rgba(255, 136, 62, 0.76)",
          fogColor: "rgba(12, 6, 12, 0.44)",
          deckStyle: "ironwood",
          ambientKind: "embers",
          ridgeColor: "rgba(14, 8, 16, 0.82)",
          hullRibColor: "rgba(56, 26, 14, 0.6)",
          particleColor: "rgba(255, 158, 82, 0.75)",
          lanternGlow: "rgba(255, 134, 58, 0.56)",
        },
        platforms,
        steamVents,
        pendulums,
        bulkheads,
        hazardGears,
        narrowZones,
        obstacles,
        boundaries,
        targetPlates,
        relics,
        coins,
        checkpoints,
        props,
        hints: [
          { x: 310, y: 118, text: "SLIDE WEIGHT TO ORANGE TARGET (112 BPM)" },
          { x: 590, y: 472, text: "LANE A · REVERSES EVERY 3RD ACT" },
          { x: 870, y: 446, text: "ACTIVATE TARGET A" },
          { x: 1150, y: 108, text: "SLIDE WEIGHT TO MATCH LANE B" },
          { x: 1395, y: 432, text: "ACTIVATE TARGET B → CLEAR!" },
        ],
      };
    },
  ];

  GM.LEVEL_COUNT = LEVEL_FACTORIES.length;
  GM.createLevel = function (index) {
    const safeIdx = GM.utils.clamp(index, 0, LEVEL_FACTORIES.length - 1);
    return LEVEL_FACTORIES[safeIdx]();
  };
})();
