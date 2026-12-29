(function (global) {
  "use strict";

  /**
   * 5 level definitions for Toxic Zone (960x540 arena, 50px top HUD).
   * Each level stores:
   * - name, start, exit, timeLimit
   * - walls, toxicZones, canisters, hazards, safePockets
   */
  const LEVELS = [
    {
      id: 1,
      name: "TUTORIAL CHAMBER",
      start: { x: 80, y: 295 },
      exit: { x: 880, y: 295, r: 24 },
      timeLimit: 90,
      maxFilter: 100,
      baseDrain: 0,
      walls: [
        { x: 210, y: 90, w: 36, h: 165 },
        { x: 210, y: 340, w: 36, h: 165 },
        { x: 470, y: 185, w: 40, h: 220 },
        { x: 720, y: 90, w: 36, h: 160 },
        { x: 720, y: 340, w: 36, h: 165 }
      ],
      toxicZones: [
        { x: 355, y: 295, r: 52, intensity: 12 },
        { x: 615, y: 295, r: 52, intensity: 12 }
      ],
      canisters: [
        { x: 490, y: 130, amount: 35 },
        { x: 615, y: 425, amount: 35 }
      ],
      hazards: [],
      safePockets: []
    },
    {
      id: 2,
      name: "CROSSWIND YARD",
      start: { x: 75, y: 295 },
      exit: { x: 885, y: 295, r: 24 },
      timeLimit: 90,
      maxFilter: 100,
      baseDrain: 0,
      walls: [
        { x: 200, y: 90, w: 36, h: 155 },
        { x: 200, y: 345, w: 36, h: 155 },
        { x: 460, y: 175, w: 40, h: 190 },
        { x: 720, y: 90, w: 36, h: 155 },
        { x: 720, y: 345, w: 36, h: 155 }
      ],
      toxicZones: [
        { x: 315, y: 120, w: 115, h: 90, intensity: 12 },
        { x: 565, y: 385, r: 55, intensity: 12 }
      ],
      canisters: [
        { x: 350, y: 455, amount: 35 },
        { x: 480, y: 115, amount: 35 },
        { x: 800, y: 450, amount: 35 }
      ],
      hazards: [
        {
          type: "cloud",
          x: 335, y: 295, r: 46, intensity: 20,
          patrol: { ax: 335, ay: 145, bx: 335, by: 455, speed: 0.75, phase: 0 }
        },
        {
          type: "cloud",
          x: 580, y: 140, r: 46, intensity: 20,
          patrol: { ax: 390, ay: 140, bx: 685, by: 140, speed: 0.85, phase: 1.2 }
        },
        {
          type: "cloud",
          x: 645, y: 295, r: 48, intensity: 20,
          patrol: { ax: 645, ay: 145, bx: 645, by: 455, speed: 0.8, phase: 2.3 }
        }
      ],
      safePockets: [
        { x: 145, y: 295, r: 34, recharge: 0 },
        { x: 480, y: 445, r: 34, recharge: 0 }
      ]
    },
    {
      id: 3,
      name: "VENT CORRIDOR",
      start: { x: 75, y: 295 },
      exit: { x: 885, y: 295, r: 24 },
      timeLimit: 90,
      maxFilter: 100,
      baseDrain: 0,
      walls: [
        { x: 185, y: 155, w: 220, h: 32 },
        { x: 185, y: 395, w: 220, h: 32 },
        { x: 485, y: 155, w: 220, h: 32 },
        { x: 485, y: 395, w: 220, h: 32 },
        { x: 300, y: 245, w: 32, h: 95 },
        { x: 580, y: 245, w: 32, h: 95 }
      ],
      toxicZones: [],
      canisters: [
        { x: 295, y: 112, amount: 35 },
        { x: 445, y: 215, amount: 35 },
        { x: 615, y: 465, amount: 35 }
      ],
      hazards: [
        { type: "vent", x: 235, y: 295, r: 42, phase: 0 },
        { type: "vent", x: 380, y: 115, r: 40, phase: 1.1 },
        { type: "vent", x: 445, y: 295, r: 42, phase: 2.2 },
        { type: "vent", x: 540, y: 465, r: 40, phase: 3.3 },
        { type: "vent", x: 695, y: 295, r: 42, phase: 4.4 }
      ],
      safePockets: [
        { x: 130, y: 295, r: 32, recharge: 0 }
      ]
    },
    {
      id: 4,
      name: "BARREL WAREHOUSE",
      start: { x: 75, y: 295 },
      exit: { x: 885, y: 295, r: 24 },
      timeLimit: 100,
      maxFilter: 100,
      baseDrain: 0,
      walls: [
        { x: 210, y: 110, w: 36, h: 140 },
        { x: 210, y: 340, w: 36, h: 140 },
        { x: 465, y: 185, w: 40, h: 200 },
        { x: 710, y: 110, w: 36, h: 140 },
        { x: 710, y: 340, w: 36, h: 140 }
      ],
      toxicZones: [
        { x: 325, y: 115, w: 115, h: 90, intensity: 12 },
        { x: 585, y: 405, r: 58, intensity: 12 }
      ],
      canisters: [
        { x: 145, y: 130, amount: 35 },
        { x: 355, y: 465, amount: 35 },
        { x: 485, y: 115, amount: 35 },
        { x: 805, y: 455, amount: 35 }
      ],
      hazards: [
        {
          type: "barrel",
          x: 315, y: 295, r: 17,
          patrol: { ax: 315, ay: 225, bx: 315, by: 455, speed: 1.25, phase: 0 }
        },
        {
          type: "barrel",
          x: 410, y: 295, r: 17,
          patrol: { ax: 410, ay: 455, bx: 410, by: 225, speed: 1.25, phase: 0.7 }
        },
        {
          type: "barrel",
          x: 590, y: 140, r: 17,
          patrol: { ax: 525, ay: 140, bx: 675, by: 140, speed: 1.4, phase: 0.3 }
        },
        {
          type: "barrel",
          x: 635, y: 295, r: 17,
          patrol: { ax: 635, ay: 190, bx: 635, by: 360, speed: 1.35, phase: 1.5 }
        }
      ],
      safePockets: [
        { x: 145, y: 295, r: 32, recharge: 0 }
      ]
    },
    {
      id: 5,
      name: "CORE REACTOR",
      start: { x: 75, y: 295 },
      exit: { x: 885, y: 460, r: 24 },
      timeLimit: 120,
      maxFilter: 100,
      baseDrain: 0,
      walls: [
        { x: 200, y: 90, w: 34, h: 155 },
        { x: 200, y: 345, w: 34, h: 155 },
        { x: 440, y: 175, w: 36, h: 195 },
        { x: 675, y: 90, w: 34, h: 160 },
        { x: 675, y: 340, w: 34, h: 160 }
      ],
      toxicZones: [
        { x: 310, y: 115, w: 105, h: 85, intensity: 12 },
        { x: 560, y: 385, r: 52, intensity: 12 }
      ],
      canisters: [
        { x: 140, y: 460, amount: 35 },
        { x: 335, y: 465, amount: 35 },
        { x: 458, y: 115, amount: 35 },
        { x: 600, y: 115, amount: 35 },
        { x: 805, y: 140, amount: 35 }
      ],
      hazards: [
        {
          type: "cloud",
          x: 330, y: 295, r: 44, intensity: 20,
          patrol: { ax: 290, ay: 250, bx: 390, by: 365, speed: 0.8, phase: 0 }
        },
        {
          type: "cloud",
          x: 785, y: 270, r: 44, intensity: 20,
          patrol: { ax: 745, ay: 215, bx: 845, by: 345, speed: 0.85, phase: 1.4 }
        },
        {
          type: "vent",
          x: 565, y: 215, r: 40, phase: 0
        },
        {
          type: "vent",
          x: 760, y: 445, r: 40, phase: 2.2
        },
        {
          type: "barrel",
          x: 395, y: 430, r: 17,
          patrol: { ax: 265, ay: 430, bx: 415, by: 430, speed: 1.2, phase: 0 }
        },
        {
          type: "barrel",
          x: 615, y: 295, r: 17,
          patrol: { ax: 515, ay: 295, bx: 645, by: 295, speed: 1.3, phase: 1.1 }
        }
      ],
      safePockets: [
        { x: 140, y: 295, r: 32, recharge: 0 },
        { x: 460, y: 445, r: 32, recharge: 0 }
      ],
      accessCard: { x: 140, y: 115 }
    }
  ];

  function cloneArray(items) {
    if (!Array.isArray(items)) return [];
    return items.map(function (item) {
      return Object.assign({}, item, {
        patrol: item.patrol ? Object.assign({}, item.patrol) : undefined,
        pulse: item.pulse ? Object.assign({}, item.pulse) : undefined
      });
    });
  }

  function isInsideAnyWall(x, y, r, walls) {
    for (let i = 0; i < walls.length; i++) {
      const w = walls[i];
      const cx = Math.max(w.x, Math.min(x, w.x + w.w));
      const cy = Math.max(w.y, Math.min(y, w.y + w.h));
      if (Math.hypot(x - cx, y - cy) < r) return true;
    }
    return false;
  }

  /**
   * Returns a fresh, deep-copied level object with all runtime state reset.
   */
  function loadLevel(index) {
    const template = LEVELS[index];
    if (!template) return null;

    const walls = cloneArray(template.walls);
    const canisters = cloneArray(template.canisters)
      .filter(function (c) {
        return !isInsideAnyWall(c.x, c.y, 12, walls);
      })
      .map(function (c) {
        c.collected = false;
        return c;
      });

    const accessCard = template.accessCard
      ? { x: template.accessCard.x, y: template.accessCard.y, collected: false }
      : null;

    return {
      id: template.id,
      name: template.name,
      start: { x: template.start.x, y: template.start.y },
      exit: { x: template.exit.x, y: template.exit.y, r: template.exit.r },
      exitLocked: Boolean(accessCard),
      accessCard: accessCard,
      timeLimit: template.timeLimit,
      maxFilter: template.maxFilter,
      baseDrain: template.baseDrain,
      walls: walls,
      toxicZones: cloneArray(template.toxicZones),
      canisters: canisters,
      hazards: cloneArray(template.hazards),
      safePockets: cloneArray(template.safePockets)
    };
  }

  global.LEVELS = LEVELS;
  global.loadLevel = loadLevel;
})(window);
