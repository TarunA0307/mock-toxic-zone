(function (global) {
  "use strict";

  /**
   * 5 hand-crafted survival levels in 960x540 coordinate space.
   * - baseDrain: ambient filter drain per second everywhere outside clean-air pockets
   * - toxicZones:
   *     static: { x, y, r, intensity }
   *     drifting: optional patrol { ax, ay, bx, by, speed, phase }
   *     pulsing: optional pulse { minScale, maxScale, speed, phase }
   * - safePockets: clean-air scrubber vents { x, y, r, recharge }
   * - canisters: filter cartridges { x, y, amount }
   * - walls: solid AABB obstacles { x, y, w, h }
   */
  global.TOXIC_LEVELS = [
    {
      id: 1,
      name: "SECTOR 01 // PERIMETER BREACH",
      subtitle: "Cross the outer yard. Collect filter canisters and reach the airlock.",
      maxFilter: 100,
      baseDrain: 2.2,
      spawn: { x: 70, y: 290 },
      exit: { x: 890, y: 290, r: 24 },
      walls: [
        { x: 210, y: 80, w: 32, h: 170 },
        { x: 210, y: 330, w: 32, h: 170 },
        { x: 460, y: 170, w: 34, h: 240 },
        { x: 690, y: 80, w: 32, h: 165 },
        { x: 690, y: 335, w: 32, h: 165 }
      ],
      toxicZones: [
        { x: 345, y: 175, r: 78, intensity: 11 },
        { x: 345, y: 405, r: 82, intensity: 12 },
        { x: 585, y: 290, r: 92, intensity: 13 },
        { x: 790, y: 185, r: 65, intensity: 10 }
      ],
      safePockets: [
        { x: 130, y: 290, r: 42, recharge: 8 }
      ],
      canisters: [
        { x: 345, y: 290, amount: 30 },
        { x: 585, y: 125, amount: 35 },
        { x: 790, y: 410, amount: 30 }
      ]
    },
    {
      id: 2,
      name: "SECTOR 02 // RUINED CONDUIT",
      subtitle: "Navigate the containment maze. Heavy spores linger near choke points.",
      maxFilter: 100,
      baseDrain: 2.8,
      spawn: { x: 68, y: 120 },
      exit: { x: 890, y: 455, r: 24 },
      walls: [
        { x: 160, y: 60, w: 28, h: 310 },
        { x: 160, y: 440, w: 28, h: 80 },
        { x: 320, y: 160, w: 28, h: 360 },
        { x: 480, y: 60, w: 28, h: 310 },
        { x: 640, y: 170, w: 28, h: 350 },
        { x: 780, y: 60, w: 28, h: 290 }
      ],
      toxicZones: [
        { x: 245, y: 390, r: 72, intensity: 13 },
        { x: 405, y: 150, r: 75, intensity: 14 },
        { x: 405, y: 340, r: 68, intensity: 12 },
        { x: 560, y: 410, r: 78, intensity: 14 },
        { x: 715, y: 165, r: 70, intensity: 13 },
        { x: 850, y: 320, r: 62, intensity: 12 }
      ],
      safePockets: [
        { x: 245, y: 120, r: 36, recharge: 10 },
        { x: 560, y: 135, r: 36, recharge: 10 }
      ],
      canisters: [
        { x: 100, y: 465, amount: 30 },
        { x: 405, y: 470, amount: 35 },
        { x: 560, y: 270, amount: 30 },
        { x: 715, y: 465, amount: 35 }
      ]
    },
    {
      id: 3,
      name: "SECTOR 03 // VENTURI JUNCTION",
      subtitle: "Drifting gas clouds sweep the floor. Use scrubber vents to recover.",
      maxFilter: 100,
      baseDrain: 3.2,
      spawn: { x: 70, y: 460 },
      exit: { x: 890, y: 115, r: 24 },
      walls: [
        { x: 200, y: 230, w: 180, h: 28 },
        { x: 200, y: 258, w: 28, h: 150 },
        { x: 470, y: 110, w: 28, h: 180 },
        { x: 470, y: 360, w: 28, h: 160 },
        { x: 640, y: 230, w: 180, h: 28 },
        { x: 792, y: 258, w: 28, h: 150 }
      ],
      toxicZones: [
        {
          x: 310, y: 150, r: 72, intensity: 15,
          patrol: { ax: 240, ay: 140, bx: 410, by: 140, speed: 0.55, phase: 0 }
        },
        {
          x: 350, y: 410, r: 74, intensity: 15,
          patrol: { ax: 280, ay: 430, bx: 420, by: 330, speed: 0.65, phase: 1.4 }
        },
        {
          x: 565, y: 290, r: 80, intensity: 16,
          patrol: { ax: 565, ay: 145, bx: 565, by: 445, speed: 0.5, phase: 0.7 }
        },
        { x: 715, y: 360, r: 72, intensity: 14 },
        { x: 810, y: 165, r: 58, intensity: 13 }
      ],
      safePockets: [
        { x: 295, y: 315, r: 38, recharge: 12 },
        { x: 695, y: 150, r: 38, recharge: 12 }
      ],
      canisters: [
        { x: 110, y: 140, amount: 35 },
        { x: 390, y: 290, amount: 30 },
        { x: 565, y: 105, amount: 35 },
        { x: 720, y: 465, amount: 35 }
      ]
    },
    {
      id: 4,
      name: "SECTOR 04 // REACTOR SPILLWAY",
      subtitle: "Pulsing coolant vents surge with toxic vapor. Time your crossings.",
      maxFilter: 95,
      baseDrain: 3.6,
      spawn: { x: 68, y: 290 },
      exit: { x: 892, y: 290, r: 24 },
      walls: [
        { x: 165, y: 140, w: 28, h: 110 },
        { x: 165, y: 330, w: 28, h: 110 },
        { x: 335, y: 60, w: 28, h: 170 },
        { x: 335, y: 350, w: 28, h: 170 },
        { x: 520, y: 185, w: 32, h: 210 },
        { x: 695, y: 60, w: 28, h: 165 },
        { x: 695, y: 355, w: 28, h: 165 }
      ],
      toxicZones: [
        {
          x: 255, y: 290, r: 76, intensity: 17,
          pulse: { minScale: 0.65, maxScale: 1.28, speed: 1.35, phase: 0 }
        },
        {
          x: 430, y: 155, r: 72, intensity: 16,
          pulse: { minScale: 0.7, maxScale: 1.25, speed: 1.5, phase: 1.5 }
        },
        {
          x: 430, y: 425, r: 72, intensity: 16,
          pulse: { minScale: 0.7, maxScale: 1.25, speed: 1.5, phase: 3.1 }
        },
        {
          x: 615, y: 290, r: 84, intensity: 18,
          patrol: { ax: 615, ay: 145, bx: 615, by: 435, speed: 0.65, phase: 0.5 }
        },
        {
          x: 800, y: 290, r: 74, intensity: 17,
          pulse: { minScale: 0.6, maxScale: 1.3, speed: 1.6, phase: 0.9 }
        }
      ],
      safePockets: [
        { x: 255, y: 115, r: 34, recharge: 13 },
        { x: 435, y: 290, r: 34, recharge: 13 },
        { x: 795, y: 115, r: 34, recharge: 13 }
      ],
      canisters: [
        { x: 110, y: 105, amount: 30 },
        { x: 255, y: 465, amount: 35 },
        { x: 615, y: 100, amount: 35 },
        { x: 795, y: 465, amount: 35 }
      ]
    },
    {
      id: 5,
      name: "SECTOR 05 // CORE EVACUATION",
      subtitle: "Final lockdown. Push through the core leak to reach the last airlock.",
      maxFilter: 90,
      baseDrain: 4.0,
      spawn: { x: 65, y: 115 },
      exit: { x: 895, y: 455, r: 24 },
      walls: [
        { x: 155, y: 60, w: 26, h: 250 },
        { x: 155, y: 385, w: 26, h: 135 },
        { x: 305, y: 185, w: 26, h: 270 },
        { x: 455, y: 60, w: 26, h: 240 },
        { x: 455, y: 370, w: 26, h: 150 },
        { x: 615, y: 145, w: 26, h: 270 },
        { x: 765, y: 60, w: 26, h: 230 },
        { x: 765, y: 360, w: 26, h: 160 }
      ],
      toxicZones: [
        {
          x: 235, y: 210, r: 70, intensity: 17,
          patrol: { ax: 235, ay: 125, bx: 235, by: 360, speed: 0.7, phase: 0 }
        },
        {
          x: 385, y: 330, r: 74, intensity: 18,
          pulse: { minScale: 0.65, maxScale: 1.25, speed: 1.5, phase: 0.6 }
        },
        {
          x: 535, y: 180, r: 74, intensity: 18,
          patrol: { ax: 535, ay: 110, bx: 535, by: 420, speed: 0.75, phase: 1.8 }
        },
        {
          x: 690, y: 310, r: 76, intensity: 19,
          pulse: { minScale: 0.65, maxScale: 1.28, speed: 1.65, phase: 2.1 }
        },
        {
          x: 840, y: 265, r: 72, intensity: 18,
          patrol: { ax: 840, ay: 145, bx: 840, by: 390, speed: 0.75, phase: 0.9 }
        }
      ],
      safePockets: [
        { x: 235, y: 465, r: 34, recharge: 14 },
        { x: 535, y: 465, r: 34, recharge: 14 },
        { x: 690, y: 110, r: 34, recharge: 14 }
      ],
      canisters: [
        { x: 95, y: 465, amount: 35 },
        { x: 385, y: 110, amount: 35 },
        { x: 535, y: 310, amount: 35 },
        { x: 690, y: 465, amount: 35 },
        { x: 850, y: 105, amount: 35 }
      ]
    }
  ];
})(window);
