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
        // Phasing plank 1 (EVEN beats: 2 & 4)
        { x: 790, y: 500, w: 130, h: 24, kind: "phase", parity: "even" },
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
        // Final phasing step for Relic 3
        { x: 2835, y: 430, w: 110, h: 24, kind: "phase", parity: "even" },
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
        {
          pivotX: 2665,
          pivotY: 165,
          length: 262,
          radius: 22,
          maxAngle: 0.56,
          phaseOffset: 0,
          bobX: 2665,
          bobY: 427,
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
        { type: "cannon", x: 180, y: 580, flip: false },
        { type: "barrel", x: 360, y: 580 },
        { type: "lantern", x: 630, y: 340, length: 90 },
        { type: "cannon", x: 1195, y: 520, flip: true },
        { type: "lantern", x: 1575, y: 265, length: 85 },
        { type: "barrel", x: 1920, y: 460 },
        { type: "lantern", x: 2240, y: 230, length: 78 },
        { type: "barrel", x: 3035, y: 450 },
        { type: "lantern", x: 3175, y: 205, length: 88 },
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
        goal: { x: 3175, y: 450, w: 72, h: 98, open: false },
        theme: {
          skyTop: "#051929",
          skyMid: "#0b354a",
          skyBot: "#04121d",
          rayColor: "rgba(99, 230, 211, 0.08)",
          tintAccent: "#63e6d3",
          brassGlow: "#f5ca72",
          waterColor: "rgba(8, 36, 52, 0.78)",
          waterRim: "rgba(99, 230, 211, 0.55)",
          fogColor: "rgba(6, 26, 39, 0.36)",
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
          { x: 855, y: 400, text: "SOLID ON BEATS 2 & 4" },
          { x: 1055, y: 345, text: "SHIFT / J : BEAT DASH" },
          { x: 1575, y: 350, text: "STEP WITH THE TICK-TOCK" },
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
        // Clockwork shaft approach
        { x: 2080, y: 480, w: 170, h: 340, kind: "solid" },
        { x: 2320, y: 425, w: 105, h: 24, kind: "phase", parity: "even" },
        // Upper Bulkhead chamber
        { x: 2495, y: 425, w: 225, h: 395, kind: "solid" },
        // Relic 2 high beat platform
        { x: 2790, y: 365, w: 110, h: 24, kind: "phase", parity: "odd" },
        // Final pendulum deck
        { x: 2970, y: 430, w: 170, h: 390, kind: "solid" },
        // Relic 3 final beat step
        { x: 3205, y: 375, w: 105, h: 24, kind: "phase", parity: "even" },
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
        {
          pivotX: 1680,
          pivotY: 195,
          length: 280,
          radius: 22,
          maxAngle: 0.54,
          phaseOffset: 0,
          bobX: 1680,
          bobY: 475,
        },
        {
          pivotX: 1855,
          pivotY: 195,
          length: 280,
          radius: 22,
          maxAngle: 0.54,
          phaseOffset: 1, // exact opposite phase
          bobX: 1855,
          bobY: 475,
        },
        {
          pivotX: 3055,
          pivotY: 130,
          length: 260,
          radius: 22,
          maxAngle: 0.48,
          phaseOffset: 0,
          bobX: 3055,
          bobY: 390,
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
        { type: "cannon", x: 120, y: 580, flip: false },
        { type: "lantern", x: 470, y: 340, length: 82 },
        { type: "barrel", x: 1370, y: 550 },
        { type: "lantern", x: 1768, y: 120, length: 88 },
        { type: "barrel", x: 2135, y: 480 },
        { type: "lantern", x: 2540, y: 155, length: 78 },
        { type: "barrel", x: 3415, y: 390 },
        { type: "lantern", x: 3525, y: 140, length: 88 },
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
        goal: { x: 3525, y: 390, w: 72, h: 98, open: false },
        theme: {
          skyTop: "#130d1e",
          skyMid: "#1e273c",
          skyBot: "#080912",
          rayColor: "rgba(245, 180, 92, 0.08)",
          tintAccent: "#f5a642",
          brassGlow: "#ffe29c",
          waterColor: "rgba(22, 16, 36, 0.8)",
          waterRim: "rgba(245, 166, 66, 0.56)",
          fogColor: "rgba(18, 12, 28, 0.36)",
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
          { x: 1768, y: 310, text: "TWIN SWING — DASH ON BEAT" },
          { x: 2600, y: 210, text: "OPEN ON BEATS 1 & 2" },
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
