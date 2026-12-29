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
      name: "SECTOR 03 // JUNCTION",
      start: { x: 75, y: 450 },
      exit: { x: 885, y: 130, r: 24 },
      timeLimit: 55,
      maxFilter: 100,
      baseDrain: 0,
      walls: [
        { x: 300, y: 260, w: 180, h: 36 },
        { x: 520, y: 140, w: 36, h: 220 }
      ],
      toxicZones: [
        { x: 240, y: 170, r: 70, intensity: 13 },
        { x: 680, y: 340, r: 80, intensity: 14 }
      ],
      canisters: [
        { x: 140, y: 140, amount: 35 },
        { x: 440, y: 430, amount: 35 },
        { x: 750, y: 450, amount: 35 }
      ],
      hazards: [
        {
          type: "vent",
          x: 680, y: 180, r: 44, intensity: 14,
          pulse: { minScale: 0.7, maxScale: 1.25, speed: 1.4, phase: 0 }
        }
      ],
      safePockets: [
        { x: 390, y: 180, r: 34, recharge: 11 }
      ]
    },
    {
      id: 4,
      name: "SECTOR 04 // SPILLWAY",
      start: { x: 75, y: 295 },
      exit: { x: 885, y: 295, r: 24 },
      timeLimit: 60,
      maxFilter: 100,
      baseDrain: 0,
      walls: [
        { x: 260, y: 120, w: 36, h: 190 },
        { x: 480, y: 250, w: 36, h: 220 },
        { x: 700, y: 110, w: 36, h: 190 }
      ],
      toxicZones: [
        { x: 380, y: 220, r: 75, intensity: 15 },
        { x: 600, y: 360, r: 75, intensity: 15 }
      ],
      canisters: [
        { x: 170, y: 130, amount: 35 },
        { x: 380, y: 440, amount: 35 },
        { x: 600, y: 130, amount: 35 },
        { x: 800, y: 440, amount: 35 }
      ],
      hazards: [
        {
          type: "cloud",
          x: 380, y: 320, r: 42, intensity: 14,
          patrol: { ax: 330, ay: 320, bx: 440, by: 320, speed: 0.85, phase: 0 }
        },
        {
          type: "vent",
          x: 790, y: 295, r: 46, intensity: 15,
          pulse: { minScale: 0.65, maxScale: 1.25, speed: 1.5, phase: 1.0 }
        }
      ],
      safePockets: [
        { x: 590, y: 240, r: 34, recharge: 12 }
      ]
    },
    {
      id: 5,
      name: "SECTOR 05 // REACTOR CORE",
      start: { x: 75, y: 130 },
      exit: { x: 885, y: 450, r: 24 },
      timeLimit: 65,
      maxFilter: 100,
      baseDrain: 0,
      walls: [
        { x: 230, y: 90, w: 34, h: 240 },
        { x: 440, y: 220, w: 34, h: 250 },
        { x: 660, y: 90, w: 34, h: 240 }
      ],
      toxicZones: [
        { x: 340, y: 295, r: 78, intensity: 16 },
        { x: 550, y: 210, r: 78, intensity: 16 },
        { x: 770, y: 340, r: 75, intensity: 16 }
      ],
      canisters: [
        { x: 140, y: 450, amount: 35 },
        { x: 340, y: 130, amount: 35 },
        { x: 550, y: 450, amount: 35 },
        { x: 770, y: 140, amount: 35 }
      ],
      hazards: [
        {
          type: "cloud",
          x: 340, y: 410, r: 44, intensity: 15,
          patrol: { ax: 290, ay: 410, bx: 400, by: 410, speed: 0.9, phase: 0 }
        },
        {
          type: "vent",
          x: 550, y: 330, r: 46, intensity: 16,
          pulse: { minScale: 0.65, maxScale: 1.28, speed: 1.6, phase: 0.8 }
        }
      ],
      safePockets: [
        { x: 150, y: 280, r: 34, recharge: 13 },
        { x: 650, y: 450, r: 34, recharge: 13 }
      ]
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

    return {
      id: template.id,
      name: template.name,
      start: { x: template.start.x, y: template.start.y },
      exit: { x: template.exit.x, y: template.exit.y, r: template.exit.r },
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
