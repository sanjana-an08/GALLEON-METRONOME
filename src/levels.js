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
    // LEVEL 2: THE CAPTAIN'S CHRONOMETER CORE (112 BPM — thrilling finale!)
    // =========================================================================
    function createLevel2() {
      const platforms = [
        // Starting bulkhead foyer
        { x: 0, y: 580, w: 340, h: 240, kind: "solid" },
        // Bulkhead bridge deck + upper damaged maintenance catwalk
        { x: 410, y: 560, w: 360, h: 260, kind: "solid" },
        { x: 445, y: 455, w: 88, h: 20, kind: "beam" },
        // Ascending phasing steps
        { x: 840, y: 510, w: 105, h: 24, kind: "phase", parity: "odd" },
        { x: 1015, y: 455, w: 105, h: 24, kind: "phase", parity: "even" },
        // Relic 1 upper perch
        { x: 1185, y: 380, w: 125, h: 24, kind: "beam" },
        // Lower recovery deck + climb step + mid phasing catwalk
        { x: 1180, y: 550, w: 285, h: 270, kind: "solid" },
        { x: 1205, y: 465, w: 80, h: 20, kind: "beam" },
        { x: 1335, y: 430, w: 94, h: 22, kind: "phase", parity: "odd" },
        // Twin Pendulum Gallery
        { x: 1535, y: 520, w: 470, h: 300, kind: "solid" },
        // === CONVEYOR LANE A (PORT) — coupled to Pendulum Rig l2_p1 ===
        {
          id: "c_l2_1",
          rigId: "l2_p1",
          laneLabel: "LANE A · PORT",
          laneColor: "#63e6d3",
          x: 1585,
          y: 420,
          w: 310,
          h: 28,
          kind: "conveyor",
          beltDir: 1,
          adjacentConveyorIds: ["c_l2_1", "c_l2_2"],
          beltSpeed: 32,
          beltOffset: 0,
          targetBeltSpeed: 32,
        },
        // === SEPARATE TARGET PLATFORM A (PORT) ===
        { x: 1920, y: 420, w: 140, h: 24, kind: "solid", role: "targetDeck", targetId: "tp_a" },
        // Clockwork shaft approach
        { x: 2080, y: 480, w: 170, h: 340, kind: "solid" },
        // Moving carriage driven by Pendulum Rig l2_p2
        {
          id: "m_l2_mid",
          rigId: "l2_p2",
          x: 2305,
          y: 425,
          baseX: 2305,
          baseY: 425,
          prevX: 2305,
          prevY: 425,
          dx: 0,
          dy: 0,
          w: 112,
          h: 22,
          ampX: 20,
          ampY: 22,
          phaseOffset: 1,
          kind: "moving",
        },
        // Upper Bulkhead chamber
        { x: 2495, y: 425, w: 225, h: 395, kind: "solid" },
        // Relic 2 high beat platform
        { x: 2790, y: 365, w: 110, h: 24, kind: "phase", parity: "odd" },
        // Final pendulum deck
        { x: 2970, y: 430, w: 170, h: 390, kind: "solid" },
        // === CONVEYOR LANE B (STARBOARD) — coupled to Pendulum Rig l2_p3 ===
        {
          id: "c_l2_2",
          rigId: "l2_p3",
          laneLabel: "LANE B · STARBOARD",
          laneColor: "#f5a642",
          x: 3060,
          y: 385,
          w: 300,
          h: 28,
          kind: "conveyor",
          beltDir: 1,
          adjacentConveyorIds: ["c_l2_1", "c_l2_2"],
          beltSpeed: 34,
          beltOffset: 0,
          targetBeltSpeed: 34,
        },
        // === SEPARATE TARGET PLATFORM B (STARBOARD) & Grand Chronometer Altar ===
        { x: 3380, y: 390, w: 280, h: 430, kind: "solid", role: "targetDeck", targetId: "tp_b" },
        // Extra horizontal moving maintenance lift (reverses phase on conveyor reversal!)
        {
          id: "m_l2_upper",
          rigId: "l2_p2",
          x: 2145,
          y: 365,
          baseX: 2145,
          baseY: 365,
          prevX: 2145,
          prevY: 365,
          dx: 0,
          dy: 0,
          w: 96,
          h: 20,
          ampX: 46,
          ampY: 0,
          phaseOffset: 0.5,
          flipOnReversal: true,
          motionDir: 1,
          kind: "moving",
        },
      ];

      const bulkheads = [
        // Closed briefly on beat 1 only (open beats 2,3,4 — smooth & forgiving!)
        {
          x: 555,
          closedY: 405,
          openY: 255,
          y: 405,
          w: 46,
          h: 155,
          closedBeats: [0],
          isClosed: false,
          openRatio: 1,
        },
        // Closed briefly on beat 3 only (open beats 1,2,4!)
        {
          x: 2580,
          closedY: 270,
          openY: 120,
          y: 120,
          w: 46,
          h: 155,
          closedBeats: [2],
          isClosed: false,
          openRatio: 1,
        },
        // Reversal-linked temporary blocked pathway (toggles open/closed on every 3rd activation!)
        {
          id: "bh_rev_1",
          x: 2990,
          closedY: 315,
          openY: 165,
          y: 165,
          w: 42,
          h: 115,
          closedBeats: [],
          reversalGate: true,
          isClosed: false,
          openRatio: 1,
        },
      ];

      // Interactive rotating hazard saw-gears (moderate, readable speed)
      const hazardGears = [
        { id: "hg_l2_1", cx: 1365, cy: 522, r: 24, teeth: 10, angle: 0, spinDir: 1, spinSpeed: 1.9 },
        { id: "hg_l2_2", cx: 1510, cy: 482, r: 23, teeth: 10, angle: 0, spinDir: -1, spinSpeed: 2.1 },
        { id: "hg_l2_3", cx: 2742, cy: 405, r: 23, teeth: 10, angle: 0, spinDir: 1, spinSpeed: 2.2 },
      ];

      // Narrow interaction zones (precision calibration booths for Lanes A & B)
      const narrowZones = [
        { id: "nz_a", label: "ZONE A", rigId: "l2_p1", x: 1625, y: 520, w: 78, h: 106, color: "#63e6d3", active: false },
        { id: "nz_b", label: "ZONE B", rigId: "l2_p3", x: 3045, y: 430, w: 78, h: 106, color: "#f5a642", active: false },
      ];

      const obstacles = [
        // Stationary intro ballast on starting foyer
        { id: "ob_l2_1", x: 255, y: 548, w: 46, h: 32, kind: "cannonBallast", label: "BALLAST" },
        // Moving Cannon Ballast Carts — calmer, predictable patrols with mild beat surge
        {
          id: "mb_l2_1",
          x: 440,
          y: 526,
          w: 44,
          h: 34,
          minX: 422,
          maxX: 618,
          speed: 92,
          surgeAmp: 0.15,
          dir: 1,
          wheelAngle: 0,
          kind: "movingBallast",
          label: "BALLAST",
        },
        {
          id: "mb_l2_2",
          x: 1620,
          y: 486,
          w: 46,
          h: 34,
          minX: 1550,
          maxX: 1938,
          speed: 105,
          surgeAmp: 0.18,
          dir: 1,
          wheelAngle: 0,
          kind: "movingBallast",
          label: "BALLAST",
        },
        {
          id: "mb_l2_3",
          x: 2515,
          y: 391,
          w: 44,
          h: 34,
          minX: 2505,
          maxX: 2595,
          speed: 84,
          surgeAmp: 0.15,
          dir: -1,
          wheelAngle: 0,
          kind: "movingBallast",
          label: "BALLAST",
        },
        // 4th rolling ballast guarding Target Platform B & Grand Chronometer Altar
        {
          id: "mb_l2_4",
          x: 3425,
          y: 356,
          w: 44,
          h: 34,
          minX: 3395,
          maxX: 3585,
          speed: 86,
          surgeAmp: 0.15,
          dir: 1,
          wheelAngle: 0,
          kind: "movingBallast",
          label: "BALLAST",
        },
      ];

      const boundaries = [
        { x: 0, y: 518, w: 18, h: 62, side: "left" },
        { x: 3642, y: 328, w: 18, h: 62, side: "right" },
      ];

      const steamVents = [
        { x: 695, y: 560, w: 34, height: 150, activeBeats: [1], warnBeats: [0], isActive: false, isWarning: false },
        { x: 2665, y: 425, w: 34, height: 145, activeBeats: [3], warnBeats: [2], isActive: false, isWarning: false },
      ];

      const pendulums = [
        // Twin Rig 1 — starts gently slow (~88 BPM), slide UP to 112 BPM!
        {
          id: "l2_p1",
          pivotX: 1680,
          pivotY: 195,
          length: 280,
          radius: 22,
          maxAngle: 0.54,
          phaseOffset: 0,
          bpmMin: 68,
          bpmMax: 148,
          targetBpm: 112,
          targetBpmRatio: GM.utils.bpmToBallastRatio(112, 68, 148),
          weightRatio: GM.utils.bpmToBallastRatio(88, 68, 148),
          targetRatio: GM.utils.bpmToBallastRatio(88, 68, 148),
          currentBpm: 88,
          phaseAccum: 0,
          angle: 0,
          bobX: 1680,
          bobY: 458,
          lastRatchetNotch: 8,
          isSynced: false,
          syncAwarded: false,
          isHovered: false,
          isDragging: false,
          isFocused: false,
        },
        // Twin Rig 2 — starts gently fast (~132 BPM), slide DOWN to 112 BPM!
        {
          id: "l2_p2",
          pivotX: 1855,
          pivotY: 195,
          length: 280,
          radius: 22,
          maxAngle: 0.54,
          phaseOffset: 1, // exact opposite phase
          bpmMin: 68,
          bpmMax: 148,
          targetBpm: 112,
          targetBpmRatio: GM.utils.bpmToBallastRatio(112, 68, 148),
          weightRatio: GM.utils.bpmToBallastRatio(132, 68, 148),
          targetRatio: GM.utils.bpmToBallastRatio(132, 68, 148),
          currentBpm: 132,
          phaseAccum: 0,
          angle: 0,
          bobX: 1855,
          bobY: 318,
          lastRatchetNotch: 5,
          isSynced: false,
          syncAwarded: false,
          isHovered: false,
          isDragging: false,
          isFocused: false,
        },
        // Finale Rig 3 — starts gently slow (~90 BPM), slide UP to 112 BPM!
        {
          id: "l2_p3",
          pivotX: 3055,
          pivotY: 130,
          length: 260,
          radius: 22,
          maxAngle: 0.48,
          phaseOffset: 0,
          bpmMin: 68,
          bpmMax: 148,
          targetBpm: 112,
          targetBpmRatio: GM.utils.bpmToBallastRatio(112, 68, 148),
          weightRatio: GM.utils.bpmToBallastRatio(90, 68, 148),
          targetRatio: GM.utils.bpmToBallastRatio(90, 68, 148),
          currentBpm: 90,
          phaseAccum: 0,
          angle: 0,
          bobX: 3055,
          bobY: 369,
          lastRatchetNotch: 8,
          isSynced: false,
          syncAwarded: false,
          isHovered: false,
          isDragging: false,
          isFocused: false,
        },
      ];

      const targetPlates = [
        {
          id: "tp_a",
          label: "TARGET A",
          rigId: "l2_p1",
          x: 1990,
          y: 420,
          w: 82,
          color: "#63e6d3",
          activated: false,
          progress: 0,
          warnShown: false,
        },
        {
          id: "tp_b",
          label: "TARGET B",
          rigId: "l2_p3",
          x: 3445,
          y: 390,
          w: 82,
          color: "#f5a642",
          activated: false,
          progress: 0,
          warnShown: false,
        },
      ];

      const relics = [
        { x: 1248, y: 336, collected: false, label: "CORE I" },
        { x: 2845, y: 321, collected: false, label: "CORE II" },
        { x: 3210, y: 332, collected: false, label: "CORE III" },
      ];

      const coins = [
        ...buildDoubloonArc(180, 520, 290, 520, 3, 24),
        { x: 470, y: 500, collected: false },
        { x: 640, y: 500, collected: false },
        { x: 892, y: 458, collected: false },
        { x: 1067, y: 400, collected: false },
        ...buildDoubloonArc(1330, 495, 1430, 495, 2, 0),
        ...buildDoubloonArc(1600, 455, 1900, 455, 3, 20),
        { x: 2372, y: 370, collected: false },
        { x: 2535, y: 365, collected: false },
        { x: 3440, y: 330, collected: false },
      ];

      const checkpoints = [
        { x: 1960, y: 520, activated: false, ringPulse: 0 },
        { x: 2642, y: 425, activated: false, ringPulse: 0 },
      ];

      const props = [
        // Heavy engine-room iron chains, tension cables & conduit spans
        { type: "boilerSilo", x: 240, y: 580, w: 92, h: 250 },
        { type: "boilerSilo", x: 1380, y: 550, w: 100, h: 270 },
        { type: "boilerSilo", x: 2150, y: 480, w: 88, h: 240 },
        { type: "boilerSilo", x: 3420, y: 390, w: 108, h: 240 },

        { type: "ropeSpan", x1: 80, y1: 110, x2: 560, y2: 240, sag: 46, kind: "chain" },
        { type: "ropeSpan", x1: 590, y1: 165, x2: 1248, y2: 145, sag: 64, kind: "cable" },
        { type: "ropeSpan", x1: 1410, y1: 135, x2: 1960, y2: 195, sag: 56, kind: "chain" },
        { type: "ropeSpan", x1: 2180, y1: 120, x2: 2845, y2: 155, sag: 60, kind: "cable" },
        { type: "ropeSpan", x1: 2920, y1: 130, x2: 3525, y2: 180, sag: 48, kind: "chain" },

        // Heavy riveted iron railings
        { type: "railing", x: 18, y: 580, w: 140, style: "iron" },
        { type: "railing", x: 425, y: 560, w: 105, style: "iron" },
        { type: "railing", x: 2090, y: 480, w: 145, style: "iron" },
        { type: "railing", x: 3395, y: 390, w: 92, style: "iron" },

        // Metallic clockwork mechanisms: brass pressure gauges, pipes & spinning gears
        { type: "pipeCluster", x: 50, y: 635, w: 260 },
        { type: "pipeCluster", x: 1580, y: 575, w: 380 },
        { type: "pipeCluster", x: 2520, y: 485, w: 180 },
        { type: "pipeCluster", x: 3420, y: 455, w: 210 },

        { type: "gauge", x: 195, y: 515, r: 22 },
        { type: "gauge", x: 1320, y: 485, r: 24 },
        { type: "gauge", x: 2190, y: 415, r: 22 },
        { type: "gauge", x: 3005, y: 365, r: 22 },

        // Rusty corroded engine gears (rotating slow / jammed)
        { type: "rustGear", x: 145, y: 295, r: 68, teeth: 12, dir: 1, speed: 0.45 },
        { type: "rustGear", x: 890, y: 240, r: 54, teeth: 10, dir: -1, speed: 0.32 },
        { type: "rustGear", x: 1520, y: 265, r: 82, teeth: 14, dir: 1, speed: 0.25 },
        { type: "rustGear", x: 2360, y: 210, r: 62, teeth: 10, dir: -1, speed: 0.5 },
        { type: "rustGear", x: 2910, y: 560, r: 74, teeth: 12, dir: 0, speed: 0 }, // jammed crooked wreck gear!
        { type: "rustGear", x: 3320, y: 235, r: 58, teeth: 11, dir: 1, speed: 0.4 },

        // Snapped / broken ropes dangling and swaying from splintered beams
        { type: "brokenRope", x: 345, y: 120, length: 225, kind: "hemp" },
        { type: "brokenRope", x: 740, y: 95, length: 260, kind: "chain" },
        { type: "brokenRope", x: 1140, y: 105, length: 190, kind: "hemp" },
        { type: "brokenRope", x: 1605, y: 80, length: 185, kind: "hemp" },
        { type: "brokenRope", x: 2270, y: 75, length: 210, kind: "chain" },
        { type: "brokenRope", x: 2745, y: 85, length: 175, kind: "hemp" },
        { type: "brokenRope", x: 3175, y: 70, length: 195, kind: "chain" },

        // Glowing pressurized engine cores & arcing spark coils
        { type: "glowCore", x: 295, y: 492, r: 20, color: "#63e6d3" },
        { type: "glowCore", x: 1425, y: 458, r: 22, color: "#f5a642" },
        { type: "glowCore", x: 2195, y: 392, r: 20, color: "#63e6d3" },
        { type: "glowCore", x: 3475, y: 302, r: 22, color: "#ff7e5f" },

        { type: "sparkCoil", x: 725, y: 560, height: 84 },
        { type: "sparkCoil", x: 1555, y: 520, height: 78 },
        { type: "sparkCoil", x: 2515, y: 425, height: 76 },
        { type: "sparkCoil", x: 3395, y: 390, height: 72 },

        { type: "mechGear", x: 455, y: 625, r: 44, teeth: 10, dir: 1 },
        { type: "mechGear", x: 530, y: 645, r: 28, teeth: 8, dir: -1 },
        { type: "mechGear", x: 1245, y: 630, r: 52, teeth: 12, dir: -1 },
        { type: "mechGear", x: 1765, y: 605, r: 58, teeth: 14, dir: 1 },
        { type: "mechGear", x: 2600, y: 515, r: 42, teeth: 10, dir: -1 },
        { type: "mechGear", x: 3525, y: 495, r: 62, teeth: 14, dir: 1 },

        { type: "cannon", x: 120, y: 580, flip: false },
        { type: "lantern", x: 470, y: 205, length: 95, style: "core" },
        { type: "barrel", x: 1370, y: 550 },
        { type: "lantern", x: 1768, y: 92, length: 92, style: "core" },
        { type: "barrel", x: 2135, y: 480 },
        { type: "lantern", x: 2540, y: 118, length: 88, style: "core" },
        { type: "anchor", x: 2990, y: 430, tilt: 0.22 },
        { type: "lantern", x: 3440, y: 112, length: 94, style: "core" },
      ];

      return {
        index: 1,
        id: 2,
        roman: "LEVEL 2",
        name: "Damaged Engine Deck",
        subtitle: "112 BPM · Dynamic tempos — re-tune weights as the engine shifts!",
        bpm: 112,
        dynamicTempo: true,
        maxLives: 5,
        bpmTolerance: 9,
        tempoSchedule: [
          { bpm: 112, label: "ENGINE STEADY" },
          { bpm: 100, label: "PRESSURE DROP" },
          { bpm: 120, label: "OVERDRIVE" },
          { bpm: 104, label: "COUNTER-TIDE" },
        ],
        tempoShiftInterval: 26,
        tempoWarnSeconds: 4.5,
        targetSyncWindow: 40.0,
        mechSpeedMult: 0.92,
        worldWidth: 3660,
        worldHeight: 800,
        waterLineY: 742,
        spawn: { x: 78, y: 520 },
        goal: { x: 3525, y: 390, w: 78, h: 110, open: false, style: "chronometerAltar" },
        theme: {
          skyTop: "#0a0714",
          skyMid: "#1e1222",
          skyBot: "#050408",
          rayColor: "rgba(255, 118, 62, 0.12)",
          tintAccent: "#f5a642",
          brassGlow: "#ffe29c",
          waterColor: "rgba(26, 10, 22, 0.88)",
          waterRim: "rgba(255, 122, 62, 0.72)",
          fogColor: "rgba(12, 5, 14, 0.48)",
          deckStyle: "ironwood",
          ambientKind: "embers",
          ridgeColor: "rgba(12, 7, 18, 0.82)",
          hullRibColor: "rgba(48, 22, 14, 0.62)",
          particleColor: "rgba(255, 152, 82, 0.72)",
          lanternGlow: "rgba(255, 126, 62, 0.52)",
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
          { x: 578, y: 355, text: "BULKHEAD LIFTS ON BEATS 3 & 4" },
          { x: 1740, y: 120, text: "SYNC LANE A & B TO 112 BPM (TAB · Q/E · DRAG)" },
          { x: 1990, y: 365, text: "ACTIVATE TARGET A" },
          { x: 2600, y: 210, text: "OPEN ON BEATS 1 & 2" },
          { x: 3210, y: 268, text: "SYNC LANE B → TARGET B" },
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
