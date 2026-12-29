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
    // LEVEL 1: THE FLOODED GUN DECK (84 BPM — welcoming tempo)
    // =========================================================================
    function createLevel1() {
      const platforms = [
        // Starting quarterdeck
        { x: 0, y: 580, w: 460, h: 200, kind: "solid" },
        // Step deck
        { x: 540, y: 540, w: 180, h: 36, kind: "solid" },
        // Coupled Rigging-Ballast Moving Platform 1 (driven by rig l1_p1)
        {
          id: "m_l1_1",
          rigId: "l1_p1",
          x: 790,
          y: 500,
          baseX: 790,
          baseY: 500,
          prevX: 790,
          prevY: 500,
          dx: 0,
          dy: 0,
          w: 130,
          h: 24,
          ampX: 0,
          ampY: 36,
          phaseOffset: 0,
          kind: "moving",
        },
        // Cannon rest deck
        { x: 990, y: 520, w: 270, h: 260, kind: "solid" },
        // Elevated beam for Relic 1
        { x: 1140, y: 430, w: 100, h: 22, kind: "beam" },
        // Twin beat bridge (alternating odd / even / odd)
        { x: 1330, y: 490, w: 120, h: 24, kind: "phase", parity: "odd" },
        { x: 1515, y: 455, w: 120, h: 24, kind: "phase", parity: "even" },
        { x: 1700, y: 430, w: 120, h: 24, kind: "phase", parity: "odd" },
        // Mid-ship checkpoint deck
        { x: 1885, y: 460, w: 220, h: 320, kind: "solid" },
        // Lower recovery deck
        { x: 2175, y: 540, w: 320, h: 240, kind: "solid" },
        // Upper rigging path for Relic 2 (reachable from either deck!)
        { x: 2185, y: 445, w: 120, h: 22, kind: "beam" },
        { x: 2350, y: 360, w: 120, h: 22, kind: "beam" },
        // Pendulum deck
        { x: 2565, y: 470, w: 200, h: 310, kind: "solid" },
        // Final Moving Rigging Platform for Relic 3 (driven by rig l1_p2)
        {
          id: "m_l1_2",
          rigId: "l1_p2",
          x: 2835,
          y: 430,
          baseX: 2835,
          baseY: 430,
          prevX: 2835,
          prevY: 430,
          dx: 0,
          dy: 0,
          w: 112,
          h: 24,
          ampX: 20,
          ampY: 22,
          phaseOffset: 0.5,
          kind: "moving",
        },
        // Goal Quarterdeck
        { x: 3015, y: 450, w: 300, h: 330, kind: "solid" },
      ];

      const steamVents = [
        // Beat 1 erupt, Beat 4 warn (0-indexed: activeBeat=0, warnBeat=3)
        { x: 1055, y: 520, w: 34, height: 150, activeBeats: [0], warnBeats: [3], isActive: false, isWarning: false },
        // Beat 3 erupt, Beat 2 warn
        { x: 2335, y: 540, w: 34, height: 150, activeBeats: [2], warnBeats: [1], isActive: false, isWarning: false },
      ];

      const pendulums = [
        // Opening Ballast Rig on Deck B — starts TOO SLOW (63 BPM), slide UP to 84 BPM!
        {
          id: "l1_p1",
          pivotX: 630,
          pivotY: 185,
          length: 320,
          radius: 22,
          maxAngle: 0.48,
          phaseOffset: 0,
          bpmMin: 58,
          bpmMax: 128,
          targetBpm: 84,
          targetBpmRatio: GM.utils.bpmToBallastRatio(84, 58, 128),
          weightRatio: 0.96,
          targetRatio: 0.96,
          currentBpm: 63,
          phaseAccum: 0,
          angle: 0,
          bobX: 630,
          bobY: 492,
          lastRatchetNotch: 10,
          isSynced: false,
          syncAwarded: false,
          isHovered: false,
          isDragging: false,
          isFocused: false,
        },
        // Finale Ballast Rig on Deck H — starts TOO FAST (118 BPM), slide DOWN to 84 BPM!
        {
          id: "l1_p2",
          pivotX: 2665,
          pivotY: 165,
          length: 262,
          radius: 22,
          maxAngle: 0.56,
          phaseOffset: 0,
          bpmMin: 58,
          bpmMax: 128,
          targetBpm: 84,
          targetBpmRatio: GM.utils.bpmToBallastRatio(84, 58, 128),
          weightRatio: 0.5,
          targetRatio: 0.5,
          currentBpm: 118,
          phaseAccum: 0,
          angle: 0,
          bobX: 2665,
          bobY: 296,
          lastRatchetNotch: 5,
          isSynced: false,
          syncAwarded: false,
          isHovered: false,
          isDragging: false,
          isFocused: false,
        },
      ];

      const bulkheads = [];

      const relics = [
        { x: 1190, y: 386, collected: false, label: "GEAR I" },
        { x: 2410, y: 316, collected: false, label: "GEAR II" },
        { x: 2890, y: 386, collected: false, label: "GEAR III" },
      ];

      const coins = [
        ...buildDoubloonArc(260, 520, 410, 520, 3, 28),
        ...buildDoubloonArc(565, 485, 695, 485, 3, 30),
        { x: 855, y: 446, collected: false },
        ...buildDoubloonArc(1390, 425, 1760, 370, 3, 45),
        { x: 2245, y: 392, collected: false },
        ...buildDoubloonArc(2600, 410, 2730, 410, 2, 0),
        { x: 3060, y: 392, collected: false },
      ];

      const checkpoints = [
        { x: 1995, y: 460, activated: false, ringPulse: 0 },
      ];

      const props = [
        // Background rigging ropes & masts
        { type: "mast", x: 310, y: 580, height: 520, sail: true },
        { type: "mast", x: 1480, y: 760, height: 680, sail: true },
        { type: "mast", x: 2620, y: 760, height: 650, sail: false },
        { type: "ropeSpan", x1: 310, y1: 180, x2: 720, y2: 530, sag: 42, kind: "hemp" },
        { type: "ropeSpan", x1: 310, y1: 230, x2: 1120, y2: 260, sag: 65, kind: "hemp" },
        { type: "ropeSpan", x1: 1480, y1: 150, x2: 1995, y2: 390, sag: 48, kind: "hemp" },
        { type: "ropeSpan", x1: 1480, y1: 210, x2: 2620, y2: 220, sag: 78, kind: "hemp" },
        { type: "ropeSpan", x1: 2620, y1: 170, x2: 3175, y2: 325, sag: 52, kind: "hemp" },

        // Wooden deck railings with sagging ropes
        { type: "railing", x: 20, y: 580, w: 140, style: "wood" },
        { type: "railing", x: 280, y: 580, w: 150, style: "wood" },
        { type: "railing", x: 1895, y: 460, w: 80, style: "wood" },
        { type: "railing", x: 3030, y: 450, w: 95, style: "wood" },

        // Deck metallic mechanisms & pulleys
        { type: "shipWheel", x: 410, y: 580, r: 42 },
        { type: "pulley", x: 855, y: 120, length: 240 },
        { type: "pulley", x: 1620, y: 90, length: 190 },
        { type: "porthole", x: 1090, y: 590, r: 22 },
        { type: "porthole", x: 1200, y: 590, r: 22 },
        { type: "porthole", x: 1995, y: 535, r: 24 },
        { type: "porthole", x: 2320, y: 615, r: 22 },
        { type: "porthole", x: 3175, y: 530, r: 26 },

        // Cannons, barrels, anchors & lanterns
        { type: "cannon", x: 195, y: 580, flip: false },
        { type: "barrel", x: 360, y: 580 },
        { type: "coral", x: 420, y: 580, color: "#4ed9c2" },
        { type: "lantern", x: 630, y: 245, length: 110, style: "brass" },
        { type: "anchor", x: 745, y: 540, tilt: -0.25 },
        { type: "cannon", x: 1195, y: 520, flip: true },
        { type: "coral", x: 1018, y: 520, color: "#e88a6d" },
        { type: "lantern", x: 1575, y: 205, length: 98, style: "brass" },
        { type: "barrel", x: 1920, y: 460 },
        { type: "lantern", x: 2240, y: 175, length: 95, style: "brass" },
        { type: "coral", x: 2455, y: 540, color: "#58e0c9" },
        { type: "barrel", x: 3045, y: 450 },
        { type: "lantern", x: 3255, y: 190, length: 105, style: "brass" },
      ];

      return {
        index: 0,
        id: 1,
        roman: "DECK I",
        name: "The Flooded Gun Deck",
        subtitle: "84 BPM · Find the rhythm & gather 3 Relics",
        bpm: 84,
        worldWidth: 3315,
        worldHeight: 760,
        waterLineY: 722,
        spawn: { x: 96, y: 520 },
        goal: { x: 3175, y: 450, w: 76, h: 106, open: false, style: "divingBell" },
        theme: {
          skyTop: "#093347",
          skyMid: "#0d4a5e",
          skyBot: "#031520",
          rayColor: "rgba(122, 245, 232, 0.13)",
          tintAccent: "#63e6d3",
          brassGlow: "#f5ca72",
          waterColor: "rgba(6, 46, 62, 0.8)",
          waterRim: "rgba(122, 245, 232, 0.68)",
          fogColor: "rgba(4, 24, 34, 0.34)",
          deckStyle: "oak",
          ambientKind: "fish",
          ridgeColor: "rgba(5, 28, 39, 0.62)",
          hullRibColor: "rgba(38, 25, 16, 0.42)",
          particleColor: "rgba(162, 250, 242, 0.55)",
          lanternGlow: "rgba(255, 224, 138, 0.46)",
        },
        platforms,
        steamVents,
        pendulums,
        bulkheads,
        relics,
        coins,
        checkpoints,
        props,
        hints: [
          { x: 220, y: 468, text: "A / D MOVE  ·  SPACE JUMP" },
          { x: 630, y: 126, text: "SLIDE WEIGHT TO 84 BPM TO SYNC BRIDGE →" },
          { x: 1055, y: 345, text: "SHIFT / J / R-CLICK : BEAT DASH" },
          { x: 1575, y: 350, text: "STEP WITH THE TICK-TOCK" },
          { x: 2665, y: 108, text: "LOWER WEIGHT TO 84 BPM ↓" },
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
        // Bulkhead bridge deck
        { x: 410, y: 560, w: 360, h: 260, kind: "solid" },
        // Ascending phasing steps
        { x: 840, y: 510, w: 105, h: 24, kind: "phase", parity: "odd" },
        { x: 1015, y: 455, w: 105, h: 24, kind: "phase", parity: "even" },
        // Relic 1 upper perch
        { x: 1185, y: 380, w: 125, h: 24, kind: "beam" },
        // Lower recovery deck + climb step
        { x: 1180, y: 550, w: 285, h: 270, kind: "solid" },
        { x: 1205, y: 465, w: 80, h: 20, kind: "beam" },
        // Twin Pendulum Gallery
        { x: 1535, y: 520, w: 470, h: 300, kind: "solid" },
        // Coupled Rigging Carriages driven by l2_p1 and l2_p2
        {
          id: "m_l2_1",
          rigId: "l2_p1",
          x: 1595,
          y: 410,
          baseX: 1595,
          baseY: 410,
          prevX: 1595,
          prevY: 410,
          dx: 0,
          dy: 0,
          w: 102,
          h: 22,
          ampX: 0,
          ampY: 24,
          phaseOffset: 0,
          kind: "moving",
        },
        {
          id: "m_l2_2",
          rigId: "l2_p2",
          x: 1815,
          y: 410,
          baseX: 1815,
          baseY: 410,
          prevX: 1815,
          prevY: 410,
          dx: 0,
          dy: 0,
          w: 102,
          h: 22,
          ampX: 32,
          ampY: 0,
          phaseOffset: 1,
          kind: "moving",
        },
        // Clockwork shaft approach
        { x: 2080, y: 480, w: 170, h: 340, kind: "solid" },
        { x: 2320, y: 425, w: 105, h: 24, kind: "phase", parity: "even" },
        // Upper Bulkhead chamber
        { x: 2495, y: 425, w: 225, h: 395, kind: "solid" },
        // Relic 2 high beat platform
        { x: 2790, y: 365, w: 110, h: 24, kind: "phase", parity: "odd" },
        // Final pendulum deck
        { x: 2970, y: 430, w: 170, h: 390, kind: "solid" },
        // Relic 3 final moving rigging carriage (driven by rig l2_p3)
        {
          id: "m_l2_3",
          rigId: "l2_p3",
          x: 3205,
          y: 375,
          baseX: 3205,
          baseY: 375,
          prevX: 3205,
          prevY: 375,
          dx: 0,
          dy: 0,
          w: 108,
          h: 24,
          ampX: 18,
          ampY: 22,
          phaseOffset: 0,
          kind: "moving",
        },
        // Grand Chronometer Altar
        { x: 3380, y: 390, w: 280, h: 430, kind: "solid" },
      ];

      const bulkheads = [
        // Closed on beats 1,2 (0,1), open/retracted on beats 3,4 (2,3)
        {
          x: 555,
          closedY: 405,
          openY: 255,
          y: 405,
          w: 46,
          h: 155,
          closedBeats: [0, 1],
          isClosed: true,
          openRatio: 0,
        },
        // Open on beats 1,2 (0,1), closed on beats 3,4 (2,3)
        {
          x: 2580,
          closedY: 270,
          openY: 120,
          y: 120,
          w: 46,
          h: 155,
          closedBeats: [2, 3],
          isClosed: false,
          openRatio: 1,
        },
      ];

      const steamVents = [
        { x: 695, y: 560, w: 34, height: 150, activeBeats: [1], warnBeats: [0], isActive: false, isWarning: false },
        { x: 2665, y: 425, w: 34, height: 145, activeBeats: [3], warnBeats: [2], isActive: false, isWarning: false },
      ];

      const pendulums = [
        // Twin Rig 1 — starts TOO SLOW (76 BPM), slide UP to 112 BPM!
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
          weightRatio: 0.94,
          targetRatio: 0.94,
          currentBpm: 76,
          phaseAccum: 0,
          angle: 0,
          bobX: 1680,
          bobY: 458,
          lastRatchetNotch: 9,
          isSynced: false,
          syncAwarded: false,
          isHovered: false,
          isDragging: false,
          isFocused: false,
        },
        // Twin Rig 2 — starts TOO FAST (145 BPM), slide DOWN to 112 BPM!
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
          weightRatio: 0.44,
          targetRatio: 0.44,
          currentBpm: 145,
          phaseAccum: 0,
          angle: 0,
          bobX: 1855,
          bobY: 318,
          lastRatchetNotch: 4,
          isSynced: false,
          syncAwarded: false,
          isHovered: false,
          isDragging: false,
          isFocused: false,
        },
        // Finale Rig 3 — starts TOO SLOW (79 BPM), slide UP to 112 BPM!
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
          weightRatio: 0.92,
          targetRatio: 0.92,
          currentBpm: 79,
          phaseAccum: 0,
          angle: 0,
          bobX: 3055,
          bobY: 369,
          lastRatchetNotch: 9,
          isSynced: false,
          syncAwarded: false,
          isHovered: false,
          isDragging: false,
          isFocused: false,
        },
      ];

      const relics = [
        { x: 1248, y: 336, collected: false, label: "CORE I" },
        { x: 2845, y: 321, collected: false, label: "CORE II" },
        { x: 3258, y: 331, collected: false, label: "CORE III" },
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
        roman: "DECK II",
        name: "The Chronometer Core",
        subtitle: "112 BPM · Outrun the bulkheads & twin pendulums",
        bpm: 112,
        worldWidth: 3660,
        worldHeight: 800,
        waterLineY: 742,
        spawn: { x: 78, y: 520 },
        goal: { x: 3525, y: 390, w: 78, h: 110, open: false, style: "chronometerAltar" },
        theme: {
          skyTop: "#150a22",
          skyMid: "#2c172e",
          skyBot: "#08060f",
          rayColor: "rgba(248, 152, 72, 0.12)",
          tintAccent: "#f5a642",
          brassGlow: "#ffe29c",
          waterColor: "rgba(38, 14, 34, 0.84)",
          waterRim: "rgba(245, 134, 66, 0.72)",
          fogColor: "rgba(20, 8, 22, 0.4)",
          deckStyle: "ironwood",
          ambientKind: "embers",
          ridgeColor: "rgba(18, 9, 26, 0.74)",
          hullRibColor: "rgba(42, 22, 16, 0.56)",
          particleColor: "rgba(255, 190, 108, 0.7)",
          lanternGlow: "rgba(255, 138, 76, 0.48)",
        },
        platforms,
        steamVents,
        pendulums,
        bulkheads,
        relics,
        coins,
        checkpoints,
        props,
        hints: [
          { x: 578, y: 355, text: "BULKHEAD LIFTS ON BEATS 3 & 4" },
          { x: 1768, y: 120, text: "SYNC BOTH RIGS TO 112 BPM (TAB · Q/E · DRAG)" },
          { x: 2600, y: 210, text: "OPEN ON BEATS 1 & 2" },
          { x: 3055, y: 74, text: "SYNC TO 112 BPM TO UNLOCK ALTAR" },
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
