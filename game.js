(function () {
  "use strict";

  const CANVAS_WIDTH = 960;
  const CANVAS_HEIGHT = 540;
  const HUD_HEIGHT = 50;
  const PLAYER_RADIUS = 14;
  const PLAYER_SPEED = 200;
  const CAREFUL_WALK_MULTIPLIER = 0.5;
  const FILTER_DRAIN_PER_SEC = 12;
  const CLOUD_DRAIN_PER_SEC = 20;
  const EXPOSURE_COUNTDOWN_MAX = 3;
  const MAX_HEALTH = 100;

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const levels = window.LEVELS || [];
  const createFreshLevel = window.loadLevel;

  const STATES = {
    MENU: "menu",
    HOWTO: "howto",
    PLAYING: "playing",
    PAUSED: "paused",
    LEVEL_COMPLETED: "levelcompleated",
    GAME_OVER: "game over",
    WIN: "win"
  };

  const TUTORIAL_HINTS = [
    "Move with WASD or Arrow Keys",
    "Hold Shift for careful walking",
    "Enter the gas and watch the filter",
    "Collect a canister",
    "Reach the exit"
  ];

  const keys = Object.create(null);
  const mouse = { x: -1, y: -1 };

  const state = {
    levelIndex: 0,
    currentLevel: null,
    levelTime: 0,
    timeLeft: 0,
    totalTime: 0,
    score: 0,
    levelStartScore: 0,
    lastTimeBonus: 0,
    lastFilterBonus: 0,
    tutorialStep: 0,
    tutorialMoveDist: 0,
    lastTime: 0,
    muted: false,
    lowFilterBeepTimer: 0,
    gameOverReason: "",
    player: {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      angle: 0,
      filter: 100,
      maxFilter: 100,
      health: MAX_HEALTH,
      careful: false,
      inSafePocket: false,
      inToxicZone: false,
      inCloud: false,
      exposure: 0,
      exposureActive: false,
      exposureTimer: EXPOSURE_COUNTDOWN_MAX,
      invulnTimer: 0
    },
    canisters: [],
    particles: [],
    floatingTexts: [],
    ambientSpores: []
  };

  // --- Reusable Clickable Canvas Button Helper ---
  function getCanvasMousePos(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width > 0 ? canvas.width / rect.width : 1;
    const scaleY = rect.height > 0 ? canvas.height / rect.height : 1;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY
    };
  }

  function createButton(opts) {
    return {
      x: opts.x,
      y: opts.y,
      w: opts.w,
      h: opts.h,
      label: opts.label,
      accent: opts.accent || "#52f29b",
      font: opts.font || "bold 14px monospace",
      onClick: opts.onClick
    };
  }

  function isPointInButton(px, py, btn) {
    return px >= btn.x && px <= btn.x + btn.w && py >= btn.y && py <= btn.y + btn.h;
  }

  function drawButton(btn, mousePos) {
    const hovered = isPointInButton(mousePos.x, mousePos.y, btn);

    ctx.save();
    ctx.fillStyle = hovered ? "rgba(32, 54, 48, 0.96)" : "rgba(15, 24, 27, 0.92)";
    ctx.strokeStyle = hovered ? "#eafff5" : btn.accent;
    ctx.lineWidth = hovered ? 2.2 : 1.6;

    ctx.beginPath();
    ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = hovered ? "#ffffff" : btn.accent;
    ctx.font = btn.font;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(btn.label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1);
    ctx.restore();
  }

  function drawButtons(buttons, mousePos) {
    for (let i = 0; i < buttons.length; i++) {
      drawButton(buttons[i], mousePos);
    }
  }

  function handleButtonsClick(buttons, mousePos) {
    for (let i = 0; i < buttons.length; i++) {
      if (isPointInButton(mousePos.x, mousePos.y, buttons[i])) {
        if (typeof buttons[i].onClick === "function") {
          buttons[i].onClick();
        }
        return true;
      }
    }
    return false;
  }

  function updateCursorForButtons(buttons, mousePos) {
    let hovered = false;
    for (let i = 0; i < buttons.length; i++) {
      if (isPointInButton(mousePos.x, mousePos.y, buttons[i])) {
        hovered = true;
        break;
      }
    }
    canvas.style.cursor = hovered ? "pointer" : "default";
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function dist(ax, ay, bx, by) {
    return Math.hypot(bx - ax, by - ay);
  }

  function initAmbientSpores() {
    state.ambientSpores = [];
    for (let i = 0; i < 42; i++) {
      state.ambientSpores.push({
        x: Math.random() * CANVAS_WIDTH,
        y: HUD_HEIGHT + Math.random() * (CANVAS_HEIGHT - HUD_HEIGHT),
        r: 1 + Math.random() * 2,
        vx: -10 + Math.random() * 20,
        vy: -14 + Math.random() * 10,
        alpha: 0.15 + Math.random() * 0.35
      });
    }
  }

  // --- Web Audio API Sound Effects (unlocked on first click) ---
  let audioCtx = null;
  let audioUnlocked = false;

  function unlockAudio() {
    if (audioUnlocked && audioCtx) {
      if (audioCtx.state === "suspended" && typeof audioCtx.resume === "function") {
        audioCtx.resume();
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    audioCtx = new AudioCtx();
    if (audioCtx.state === "suspended" && typeof audioCtx.resume === "function") {
      audioCtx.resume();
    }
    audioUnlocked = true;
  }

  function playTone(startFreq, endFreq, duration, type, volume, delay) {
    if (!audioCtx || state.muted) return;
    const now = audioCtx.currentTime + (delay || 0);
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(startFreq, now);
    if (endFreq && endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(volume || 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  function playSound(kind) {
    if (state.muted || !audioUnlocked || !audioCtx) return;
    if (kind === "canister") {
      playTone(520, 680, 0.08, "sine", 0.12, 0);
      playTone(760, 960, 0.12, "triangle", 0.12, 0.06);
    } else if (kind === "barrel") {
      playTone(170, 65, 0.18, "sawtooth", 0.15, 0);
    } else if (kind === "lowFilter") {
      playTone(880, 880, 0.09, "square", 0.07, 0);
    } else if (kind === "levelComplete") {
      playTone(440, 440, 0.1, "triangle", 0.12, 0);
      playTone(554, 554, 0.1, "triangle", 0.12, 0.09);
      playTone(659, 659, 0.18, "triangle", 0.14, 0.18);
    } else if (kind === "gameOver") {
      playTone(300, 240, 0.14, "sawtooth", 0.12, 0);
      playTone(220, 160, 0.16, "sawtooth", 0.12, 0.13);
      playTone(150, 95, 0.24, "sawtooth", 0.12, 0.28);
    }
  }

  function clearKeys() {
    for (const code in keys) {
      keys[code] = false;
    }
  }

  function loadLevel(index) {
    const lvl = typeof createFreshLevel === "function" ? createFreshLevel(index) : null;
    if (!lvl) {
      clearKeys();
      stateManager.setState(STATES.WIN);
      return;
    }

    clearKeys();
    state.levelIndex = index;
    state.currentLevel = lvl;
    state.levelTime = 0;
    state.timeLeft = lvl.timeLimit || 0;
    state.lowFilterBeepTimer = 0;
    state.gameOverReason = "";
    state.tutorialStep = 0;
    state.tutorialMoveDist = 0;
    state.particles = [];
    state.floatingTexts = [];

    state.player.x = lvl.start.x;
    state.player.y = lvl.start.y;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.angle = 0;
    state.player.maxFilter = lvl.maxFilter;
    state.player.filter = lvl.maxFilter;
    state.player.health = MAX_HEALTH;
    state.player.careful = false;
    state.player.inSafePocket = false;
    state.player.inToxicZone = false;
    state.player.inCloud = false;
    state.player.exposure = 0;
    state.player.exposureActive = false;
    state.player.exposureTimer = EXPOSURE_COUNTDOWN_MAX;
    state.player.invulnTimer = 0;

    state.canisters = lvl.canisters;

    initAmbientSpores();
  }

  function startGame() {
    state.totalTime = 0;
    state.score = 0;
    state.levelStartScore = 0;
    state.lastTimeBonus = 0;
    state.lastFilterBonus = 0;
    loadLevel(0);
    stateManager.setState(STATES.PLAYING);
  }

  function nextLevel() {
    if (state.levelIndex + 1 < levels.length) {
      state.levelStartScore = state.score;
      loadLevel(state.levelIndex + 1);
      stateManager.setState(STATES.PLAYING);
    } else {
      stateManager.setState(STATES.WIN);
    }
  }

  function retryLevel() {
    state.score = state.levelStartScore;
    loadLevel(state.levelIndex);
    stateManager.setState(STATES.PLAYING);
  }

  function spawnBurst(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 30 + Math.random() * 90;
      state.particles.push({
        x: x,
        y: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        r: 2 + Math.random() * 2.5,
        color: color
      });
    }
  }

  function addFloatingText(x, y, text, color) {
    state.floatingTexts.push({
      x: x,
      y: y,
      text: text,
      color: color,
      life: 1.0,
      maxLife: 1.0
    });
  }

  function isRectZone(zone) {
    return typeof zone.w === "number" && typeof zone.h === "number";
  }

  function getVentState(vent, t) {
    const onDuration = 3.0;
    const offDuration = 2.5;
    const totalCycle = onDuration + offDuration; // 5.5s
    const warnBeforeOn = 1.0;
    const cyclePos = (t + (vent.phase || 0)) % totalCycle;
    const isOn = cyclePos < onDuration;
    const isWarning = !isOn && cyclePos >= totalCycle - warnBeforeOn;
    return { isOn: isOn, isWarning: isWarning, cyclePos: cyclePos };
  }

  function isPointInZone(px, py, zone) {
    if (isRectZone(zone)) {
      return px >= zone.x && px <= zone.x + zone.w && py >= zone.y && py <= zone.y + zone.h;
    }
    return dist(px, py, zone.x, zone.y) <= zone.r;
  }

  function getZoneState(zone, t) {
    let zx = zone.x;
    let zy = zone.y;
    let zr = zone.r;
    let zw = zone.w;
    let zh = zone.h;

    if (zone.patrol) {
      const p = zone.patrol;
      const wave = 0.5 - 0.5 * Math.cos(t * p.speed + (p.phase || 0));
      zx = p.ax + (p.bx - p.ax) * wave;
      zy = p.ay + (p.by - p.ay) * wave;
    }

    if (zone.pulse) {
      const pu = zone.pulse;
      const wave = 0.5 + 0.5 * Math.sin(t * pu.speed + (pu.phase || 0));
      const scale = pu.minScale + (pu.maxScale - pu.minScale) * wave;
      if (isRectZone(zone)) {
        zw = zone.w * scale;
        zh = zone.h * scale;
        zx = zone.x + (zone.w - zw) / 2;
        zy = zone.y + (zone.h - zh) / 2;
      } else {
        zr = zone.r * scale;
      }
    }

    return { x: zx, y: zy, r: zr, w: zw, h: zh, intensity: zone.intensity };
  }

  function circleIntersectsRect(cx, cy, r, rect) {
    const closestX = clamp(cx, rect.x, rect.x + rect.w);
    const closestY = clamp(cy, rect.y, rect.y + rect.h);
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy < r * r;
  }

  function movePlayerWithWalls(player, dx, dy, walls) {
    // Separate X collision check
    player.x = clamp(player.x + dx, PLAYER_RADIUS + 6, CANVAS_WIDTH - PLAYER_RADIUS - 6);
    for (let i = 0; i < walls.length; i++) {
      const w = walls[i];
      if (circleIntersectsRect(player.x, player.y, PLAYER_RADIUS, w)) {
        if (dx > 0) {
          player.x = w.x - PLAYER_RADIUS;
        } else if (dx < 0) {
          player.x = w.x + w.w + PLAYER_RADIUS;
        } else {
          const leftDist = Math.abs(player.x - w.x);
          const rightDist = Math.abs(w.x + w.w - player.x);
          player.x = leftDist < rightDist ? w.x - PLAYER_RADIUS : w.x + w.w + PLAYER_RADIUS;
        }
      }
    }

    // Separate Y collision check
    player.y = clamp(player.y + dy, HUD_HEIGHT + PLAYER_RADIUS + 4, CANVAS_HEIGHT - PLAYER_RADIUS - 6);
    for (let i = 0; i < walls.length; i++) {
      const w = walls[i];
      if (circleIntersectsRect(player.x, player.y, PLAYER_RADIUS, w)) {
        if (dy > 0) {
          player.y = w.y - PLAYER_RADIUS;
        } else if (dy < 0) {
          player.y = w.y + w.h + PLAYER_RADIUS;
        } else {
          const topDist = Math.abs(player.y - w.y);
          const bottomDist = Math.abs(w.y + w.h - player.y);
          player.y = topDist < bottomDist ? w.y - PLAYER_RADIUS : w.y + w.h + PLAYER_RADIUS;
        }
      }
    }
  }

  function updateParticles(dt) {
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
      if (p.life <= 0) {
        state.particles.splice(i, 1);
      }
    }

    for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
      const ft = state.floatingTexts[i];
      ft.y -= 28 * dt;
      ft.life -= dt;
      if (ft.life <= 0) {
        state.floatingTexts.splice(i, 1);
      }
    }

    for (let i = 0; i < state.ambientSpores.length; i++) {
      const s = state.ambientSpores[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.x < 0) s.x = CANVAS_WIDTH;
      if (s.x > CANVAS_WIDTH) s.x = 0;
      if (s.y < HUD_HEIGHT) s.y = CANVAS_HEIGHT;
      if (s.y > CANVAS_HEIGHT) s.y = HUD_HEIGHT;
    }
  }

  function updatePlaying(dt) {
    const lvl = state.currentLevel;
    const p = state.player;
    state.levelTime += dt;
    state.totalTime += dt;
    state.timeLeft = Math.max(0, state.timeLeft - dt);

    if (state.timeLeft <= 0) {
      clearKeys();
      playSound("gameOver");
      state.gameOverReason = "Time up";
      stateManager.setState(STATES.GAME_OVER);
      return;
    }

    // Input vector
    let ix = 0;
    let iy = 0;
    if (keys["KeyW"] || keys["ArrowUp"]) iy -= 1;
    if (keys["KeyS"] || keys["ArrowDown"]) iy += 1;
    if (keys["KeyA"] || keys["ArrowLeft"]) ix -= 1;
    if (keys["KeyD"] || keys["ArrowRight"]) ix += 1;

    const moving = ix !== 0 || iy !== 0;
    if (moving) {
      const len = Math.hypot(ix, iy);
      ix /= len;
      iy /= len;
      p.angle = Math.atan2(iy, ix);
    }

    p.careful = moving && (keys["ShiftLeft"] || keys["ShiftRight"]);
    const speed = PLAYER_SPEED * (p.careful ? CAREFUL_WALK_MULTIPLIER : 1);

    p.vx = ix * speed;
    p.vy = iy * speed;
    movePlayerWithWalls(p, p.vx * dt, p.vy * dt, lvl.walls);

    // Check safe scrubber pockets
    p.inSafePocket = false;
    let pocketRecharge = 0;
    for (let i = 0; i < lvl.safePockets.length; i++) {
      const sp = lvl.safePockets[i];
      if (dist(p.x, p.y, sp.x, sp.y) <= sp.r) {
        p.inSafePocket = true;
        pocketRecharge = Math.max(pocketRecharge, sp.recharge);
      }
    }

    // Detect accurately whether player center is inside any toxic zone or hazard
    // Use the highest drain rate when areas overlap (12%/s static zone, 20%/s drifting cloud)
    p.inToxicZone = false;
    p.inCloud = false;
    let maxDrainRate = 0;

    for (let i = 0; i < lvl.toxicZones.length; i++) {
      const z = getZoneState(lvl.toxicZones[i], state.levelTime);
      if (isPointInZone(p.x, p.y, z)) {
        p.inToxicZone = true;
        maxDrainRate = Math.max(maxDrainRate, FILTER_DRAIN_PER_SEC);
      }
    }
    if (p.invulnTimer > 0) {
      p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    }

    if (lvl.hazards) {
      for (let i = 0; i < lvl.hazards.length; i++) {
        const rawH = lvl.hazards[i];
        const h = getZoneState(rawH, state.levelTime);
        if (rawH.type === "barrel") {
          const bDist = dist(p.x, p.y, h.x, h.y);
          if (p.invulnTimer <= 0 && bDist <= h.r + PLAYER_RADIUS) {
            p.filter = Math.max(0, p.filter - 15);
            p.invulnTimer = 1.0;

            // Push player back safely without entering walls
            let nx = p.x - h.x;
            let ny = p.y - h.y;
            const len = Math.hypot(nx, ny);
            if (len > 0.001) {
              nx /= len;
              ny /= len;
            } else {
              nx = -1;
              ny = 0;
            }
            for (let step = 0; step < 4; step++) {
              movePlayerWithWalls(p, nx * 10, ny * 10, lvl.walls);
            }

            spawnBurst(p.x, p.y, "#ff9f1c", 14);
            addFloatingText(p.x, p.y - 14, "-15%", "#ffb347");
            playSound("barrel");
          }
        } else if (rawH.type === "vent") {
          const vs = getVentState(rawH, state.levelTime);
          if (vs.isOn && isPointInZone(p.x, p.y, h)) {
            p.inToxicZone = true;
            maxDrainRate = Math.max(maxDrainRate, FILTER_DRAIN_PER_SEC);
          }
        } else if (isPointInZone(p.x, p.y, h)) {
          p.inToxicZone = true;
          if (rawH.type === "cloud") {
            p.inCloud = true;
            maxDrainRate = Math.max(maxDrainRate, CLOUD_DRAIN_PER_SEC);
          } else {
            maxDrainRate = Math.max(maxDrainRate, FILTER_DRAIN_PER_SEC);
          }
        }
      }
    }

    // Filter drains at maxDrainRate only when inside a toxic zone/cloud; unchanged in clean air
    if (p.inToxicZone) {
      p.exposure = maxDrainRate;
      if (p.filter > 0) {
        p.filter = Math.max(0, p.filter - maxDrainRate * dt);
        p.exposureActive = false;
        p.exposureTimer = EXPOSURE_COUNTDOWN_MAX;
      } else {
        // Filter is 0 inside a toxic area: 3-second exposure countdown
        p.exposureActive = true;
        p.exposureTimer = Math.max(0, p.exposureTimer - dt);
        if (p.exposureTimer <= 0) {
          clearKeys();
          playSound("gameOver");
          spawnBurst(p.x, p.y, "#ff5566", 24);
          state.gameOverReason = "Filter exhausted";
          stateManager.setState(STATES.GAME_OVER);
          return;
        }
      }
    } else {
      p.exposure = 0;
      p.exposureActive = false;
      p.exposureTimer = EXPOSURE_COUNTDOWN_MAX;
    }

    // Low filter beep once per second
    if (p.filter <= 25) {
      state.lowFilterBeepTimer += dt;
      if (state.lowFilterBeepTimer >= 1.0) {
        state.lowFilterBeepTimer -= 1.0;
        playSound("lowFilter");
      }
    } else {
      state.lowFilterBeepTimer = 0;
    }

    // Tutorial progression on Level 1 (advance each hint only after player does the action)
    if (state.levelIndex === 0) {
      if (state.tutorialStep === 0 && moving) {
        state.tutorialMoveDist += Math.hypot(p.vx * dt, p.vy * dt);
        if (state.tutorialMoveDist >= 30) {
          state.tutorialStep = 1;
        }
      } else if (state.tutorialStep === 1 && p.careful) {
        state.tutorialStep = 2;
      } else if (state.tutorialStep === 2 && p.inToxicZone) {
        state.tutorialStep = 3;
      }
    }

    // Collect canisters (+35% filter max 100, +100 score, floating +35, remove canister)
    for (let i = state.canisters.length - 1; i >= 0; i--) {
      const c = state.canisters[i];
      if (dist(p.x, p.y, c.x, c.y) <= PLAYER_RADIUS + 13) {
        const gain = c.amount || 35;
        p.filter = Math.min(p.maxFilter, p.filter + gain);
        state.score += 100;
        playSound("canister");
        spawnBurst(c.x, c.y, "#4da6ff", 14);
        addFloatingText(c.x, c.y - 12, "+" + gain, "#7ec8ff");
        state.canisters.splice(i, 1);
        if (state.levelIndex === 0 && state.tutorialStep === 3) {
          state.tutorialStep = 4;
        }
      }
    }

    // Collect access card (unlocks Level 5 exit)
    if (lvl.accessCard && !lvl.accessCard.collected) {
      if (dist(p.x, p.y, lvl.accessCard.x, lvl.accessCard.y) <= PLAYER_RADIUS + 14) {
        lvl.accessCard.collected = true;
        lvl.exitLocked = false;
        state.score += 150;
        spawnBurst(lvl.accessCard.x, lvl.accessCard.y, "#f4d03f", 18);
        addFloatingText(lvl.accessCard.x, lvl.accessCard.y - 14, "ACCESS CARD", "#ffe680");
      }
    }

    // Check death
    if (p.health <= 0) {
      playSound("gameOver");
      spawnBurst(p.x, p.y, "#ff5566", 24);
      state.gameOverReason = "Toxic exposure overwhelmed your suit in Sector " + (state.levelIndex + 1) + ".";
      stateManager.setState(STATES.GAME_OVER);
      return;
    }

    // Check airlock collision (only completes level if exit is unlocked)
    if (!lvl.exitLocked && dist(p.x, p.y, lvl.exit.x, lvl.exit.y) <= lvl.exit.r + PLAYER_RADIUS) {
      const timeBonus = Math.round(state.timeLeft * 10);
      const filterBonus = Math.round(p.filter * 5);
      state.lastTimeBonus = timeBonus;
      state.lastFilterBonus = filterBonus;
      state.score += timeBonus + filterBonus;
      playSound("levelComplete");
      spawnBurst(lvl.exit.x, lvl.exit.y, "#38ef7d", 24);
      clearKeys();
      if (state.levelIndex + 1 >= levels.length) {
        stateManager.setState(STATES.WIN);
      } else {
        stateManager.setState(STATES.LEVEL_COMPLETED);
      }
    }

    updateParticles(dt);
  }

  // --- Rendering ---
  let floorCache = null;

  function buildFloorCache() {
    if (typeof document.createElement !== "function") return null;
    const off = document.createElement("canvas");
    off.width = CANVAS_WIDTH;
    off.height = CANVAS_HEIGHT;
    const octx = off.getContext("2d");
    if (!octx) return null;

    octx.fillStyle = "#0a0f11";
    octx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    const tile = 40;
    for (let y = HUD_HEIGHT; y < CANVAS_HEIGHT; y += tile) {
      const row = Math.floor((y - HUD_HEIGHT) / tile);
      for (let x = 0; x < CANVAS_WIDTH; x += tile) {
        const col = Math.floor(x / tile);
        octx.fillStyle = (row + col) % 2 === 0 ? "#0c1215" : "#0f171b";
        octx.fillRect(x, y, tile, tile);

        // Subtle lab tile bevel
        octx.strokeStyle = "rgba(75, 125, 112, 0.14)";
        octx.lineWidth = 1;
        octx.strokeRect(x + 0.5, y + 0.5, tile - 1, tile - 1);

        // Corner tile rivet
        octx.fillStyle = "rgba(95, 145, 132, 0.18)";
        octx.fillRect(x + 2, y + 2, 2, 2);
      }
    }

    // Arena border
    octx.strokeStyle = "#1f332c";
    octx.lineWidth = 2;
    octx.strokeRect(4, HUD_HEIGHT + 2, CANVAS_WIDTH - 8, CANVAS_HEIGHT - HUD_HEIGHT - 6);
    return off;
  }

  function drawBackgroundGrid() {
    if (!floorCache) {
      floorCache = buildFloorCache();
    }
    if (floorCache) {
      ctx.drawImage(floorCache, 0, 0);
      return;
    }

    ctx.fillStyle = "#0a0f11";
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    ctx.strokeStyle = "#1f332c";
    ctx.lineWidth = 2;
    ctx.strokeRect(4, HUD_HEIGHT + 2, CANVAS_WIDTH - 8, CANVAS_HEIGHT - HUD_HEIGHT - 6);
  }

  function drawSafePockets(lvl) {
    for (let i = 0; i < lvl.safePockets.length; i++) {
      const sp = lvl.safePockets[i];
      const pulse = 0.88 + 0.12 * Math.sin(state.levelTime * 3.2 + i);

      const grad = ctx.createRadialGradient(sp.x, sp.y, 4, sp.x, sp.y, sp.r);
      grad.addColorStop(0, "rgba(72, 219, 251, 0.28)");
      grad.addColorStop(0.7, "rgba(56, 178, 212, 0.12)");
      grad.addColorStop(1, "rgba(56, 178, 212, 0)");

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(92, 225, 230, 0.55)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Vent icon
      ctx.fillStyle = "#7be8f0";
      ctx.font = "bold 10px monospace";
      ctx.textAlign = "center";
      ctx.fillText("O2 VENT", sp.x, sp.y + 3);
    }
  }

  function drawRisingBubbles(boundsX, boundsY, boundsW, boundsH, seed) {
    const bubbleCount = 12;
    for (let b = 0; b < bubbleCount; b++) {
      const hash = ((seed + 1) * 37 + b * 73) % 100;
      const fracX = (hash + 0.5) / 100;
      const speed = 11 + (b % 4) * 3.5;
      const phase = ((b * 0.37 + seed * 0.19) % 1) * boundsH;
      const yOffset = (state.levelTime * speed + phase) % boundsH;
      const progress = yOffset / boundsH;
      const fade = Math.sin(progress * Math.PI);
      const bx = boundsX + fracX * boundsW + Math.sin(state.levelTime * 1.4 + b) * 4.5;
      const by = boundsY + boundsH - yOffset;
      const br = 1.8 + (b % 3) * 1.05;

      ctx.fillStyle = "rgba(165, 255, 120, " + (0.36 * fade).toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "rgba(220, 255, 195, " + (0.48 * fade).toFixed(3) + ")";
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }
  }

  function drawToxicZones(lvl) {
    for (let i = 0; i < lvl.toxicZones.length; i++) {
      const z = getZoneState(lvl.toxicZones[i], state.levelTime);
      const isRect = isRectZone(z);

      ctx.save();
      ctx.beginPath();
      if (isRect) {
        ctx.rect(z.x, z.y, z.w, z.h);
        ctx.fillStyle = "rgba(64, 214, 72, 0.22)";
      } else {
        ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
        const grad = ctx.createRadialGradient(z.x, z.y, z.r * 0.1, z.x, z.y, z.r);
        grad.addColorStop(0, "rgba(110, 245, 75, 0.32)");
        grad.addColorStop(0.65, "rgba(64, 214, 72, 0.22)");
        grad.addColorStop(1, "rgba(42, 160, 48, 0.14)");
        ctx.fillStyle = grad;
      }
      ctx.fill();

      // Clip rising bubble particles inside the zone
      ctx.clip();
      if (isRect) {
        drawRisingBubbles(z.x, z.y, z.w, z.h, i);
      } else {
        drawRisingBubbles(z.x - z.r, z.y - z.r, z.r * 2, z.r * 2, i);
      }
      ctx.restore();

      // Dashed warning border
      ctx.save();
      ctx.strokeStyle = "rgba(135, 255, 85, 0.72)";
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 5]);
      ctx.lineDashOffset = -state.levelTime * 14;
      ctx.beginPath();
      if (isRect) {
        ctx.rect(z.x + 1, z.y + 1, z.w - 2, z.h - 2);
      } else {
        ctx.arc(z.x, z.y, z.r - 1, 0, Math.PI * 2);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawWalls(lvl) {
    for (let i = 0; i < lvl.walls.length; i++) {
      const w = lvl.walls[i];

      // Concrete base block
      ctx.fillStyle = "#6c7278";
      ctx.fillRect(w.x, w.y, w.w, w.h);

      // Top & left concrete bevel highlight
      ctx.fillStyle = "#8a9198";
      ctx.fillRect(w.x, w.y, w.w, 4);
      ctx.fillRect(w.x, w.y, 4, w.h);

      // Bottom & right concrete shadow
      ctx.fillStyle = "#484d52";
      ctx.fillRect(w.x, w.y + w.h - 4, w.w, 4);
      ctx.fillRect(w.x + w.w - 4, w.y, 4, w.h);

      // Concrete block seams
      ctx.strokeStyle = "rgba(50, 54, 58, 0.55)";
      ctx.lineWidth = 1;
      for (let sy = w.y + 36; sy < w.y + w.h - 8; sy += 36) {
        ctx.beginPath();
        ctx.moveTo(w.x + 3, sy);
        ctx.lineTo(w.x + w.w - 3, sy);
        ctx.stroke();
      }

      // Outer concrete border
      ctx.strokeStyle = "#3a3e42";
      ctx.lineWidth = 2;
      ctx.strokeRect(w.x + 1, w.y + 1, w.w - 2, w.h - 2);
    }
  }

  function drawCanisters() {
    for (let i = 0; i < state.canisters.length; i++) {
      const c = state.canisters[i];

      const bob = Math.sin(state.levelTime * 3.2 + i) * 3;
      const cy = c.y + bob;

      // Soft radial blue glow
      const glowPulse = 0.85 + 0.15 * Math.sin(state.levelTime * 3.5 + i);
      const glow = ctx.createRadialGradient(c.x, cy, 2, c.x, cy, 22);
      glow.addColorStop(0, "rgba(77, 166, 255, " + (0.38 * glowPulse).toFixed(3) + ")");
      glow.addColorStop(1, "rgba(77, 166, 255, 0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(c.x, cy, 22, 0, Math.PI * 2);
      ctx.fill();

      // Blue cylinder body
      ctx.fillStyle = "#1e6fd9";
      ctx.fillRect(c.x - 7, cy - 8, 14, 16);

      // Vertical specular highlight
      ctx.fillStyle = "#66b3ff";
      ctx.fillRect(c.x - 4, cy - 7, 3, 14);

      // Bottom cylinder ellipse
      ctx.fillStyle = "#1654a8";
      ctx.beginPath();
      ctx.ellipse(c.x, cy + 8, 7, 3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cylinder outline
      ctx.strokeStyle = "#0e3b75";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(c.x - 7, cy - 8);
      ctx.lineTo(c.x - 7, cy + 8);
      ctx.ellipse(c.x, cy + 8, 7, 3, 0, Math.PI, 0, true);
      ctx.lineTo(c.x + 7, cy - 8);
      ctx.stroke();

      // Top cylinder cap ellipse
      ctx.fillStyle = "#4da6ff";
      ctx.strokeStyle = "#9ad0ff";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(c.x, cy - 8, 7, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Top valve nozzle
      ctx.fillStyle = "#cbe4ff";
      ctx.fillRect(c.x - 2.5, cy - 11.5, 5, 3);
    }
  }

  function drawAccessCard(lvl) {
    if (!lvl.accessCard || lvl.accessCard.collected) return;
    const card = lvl.accessCard;
    const bob = Math.sin(state.levelTime * 3.5) * 3;
    const cy = card.y + bob;

    // Gold glow
    ctx.fillStyle = "rgba(244, 208, 63, 0.24)";
    ctx.beginPath();
    ctx.arc(card.x, cy, 18, 0, Math.PI * 2);
    ctx.fill();

    // Keycard body
    ctx.fillStyle = "#d4a017";
    ctx.strokeStyle = "#ffe680";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(card.x - 11, cy - 8, 22, 16, 3);
    ctx.fill();
    ctx.stroke();

    // Magnetic stripe & chip
    ctx.fillStyle = "#2b240b";
    ctx.fillRect(card.x - 10, cy - 4, 20, 3);
    ctx.fillStyle = "#fff3b0";
    ctx.fillRect(card.x - 7, cy + 1, 5, 4);

    ctx.fillStyle = "#ffe680";
    ctx.font = "bold 9px monospace";
    ctx.textAlign = "center";
    ctx.fillText("CARD", card.x, cy - 12);
  }

  function drawExit(lvl) {
    const ex = lvl.exit;
    const locked = Boolean(lvl.exitLocked);
    const pulse = 1 + 0.08 * Math.sin(state.levelTime * 4.5);
    const spin = state.levelTime * 1.6;

    const rgb = locked ? "255, 77, 90" : "56, 239, 125";
    const mainColor = locked ? "#ff4d5a" : "#38ef7d";
    const segColor = locked ? "#ff99a2" : "#8effb8";
    const innerFill = locked ? "#2b0e14" : "#0e2b1b";
    const textColor = locked ? "#ffb3b8" : "#a3ffca";

    // Soft outer glowing aura (red when locked, green when unlocked)
    const glowR = ex.r * (2.05 + 0.1 * Math.sin(state.levelTime * 3.5));
    const grad = ctx.createRadialGradient(ex.x, ex.y, 4, ex.x, ex.y, glowR);
    grad.addColorStop(0, "rgba(" + rgb + ", 0.62)");
    grad.addColorStop(0.5, "rgba(" + rgb + ", 0.24)");
    grad.addColorStop(1, "rgba(" + rgb + ", 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(ex.x, ex.y, glowR, 0, Math.PI * 2);
    ctx.fill();

    // Pulsing airlock outer ring
    ctx.strokeStyle = mainColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(ex.x, ex.y, ex.r * pulse, 0, Math.PI * 2);
    ctx.stroke();

    // Rotating airlock seal segments
    ctx.strokeStyle = segColor;
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const a = spin + (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.arc(ex.x, ex.y, ex.r * 0.84, a, a + 0.45);
      ctx.stroke();
    }

    // Inner airlock hatch
    ctx.fillStyle = innerFill;
    ctx.beginPath();
    ctx.arc(ex.x, ex.y, ex.r * 0.66, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = textColor;
    ctx.font = "bold 10px monospace";
    ctx.textAlign = "center";
    ctx.fillText(locked ? "LOCKED" : "EXIT", ex.x, ex.y + 3);

    if (locked) {
      ctx.fillStyle = "#ff858f";
      ctx.font = "bold 10px monospace";
      ctx.fillText("NEED ACCESS CARD", ex.x, ex.y - ex.r - 10);
    }
  }

  function drawPlayer() {
    const p = state.player;
    ctx.save();
    if (p.invulnTimer > 0 && Math.floor(state.levelTime * 16) % 2 === 0) {
      ctx.globalAlpha = 0.3;
    }
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);

    // Subtle flashlight / visor cone
    const coneGrad = ctx.createRadialGradient(6, 0, 2, 26, 0, 76);
    coneGrad.addColorStop(0, "rgba(255, 248, 195, 0.16)");
    coneGrad.addColorStop(1, "rgba(255, 248, 195, 0)");
    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(4, 0);
    ctx.arc(4, 0, 76, -0.42, 0.42);
    ctx.closePath();
    ctx.fill();

    // Hazmat air/filter backpack
    ctx.fillStyle = "#343b3e";
    ctx.strokeStyle = "#1b2022";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-14, -7, 7, 14, 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = p.filter > 50 ? "#48db76" : p.filter > 25 ? "#f4d03f" : "#ff4d5a";
    ctx.fillRect(-13, -5, 3, 10);

    // Soft ground drop shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.36)";
    ctx.beginPath();
    ctx.ellipse(-1, 3, 12, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Shaded yellow hazmat shoulders / torso (~28px wide)
    const torsoGrad = ctx.createRadialGradient(-3, -4, 2, -1, 0, 14);
    torsoGrad.addColorStop(0, "#ffe970");
    torsoGrad.addColorStop(0.6, "#e6be25");
    torsoGrad.addColorStop(1, "#9e7a08");
    ctx.fillStyle = torsoGrad;
    ctx.strokeStyle = "#2b240b";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(-1, 0, 10, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Gloved hands
    ctx.fillStyle = "#2a3236";
    ctx.beginPath();
    ctx.arc(8, -8, 3.2, 0, Math.PI * 2);
    ctx.arc(8, 8, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Shaded yellow hazmat hood / helmet
    const hoodGrad = ctx.createRadialGradient(-1, -3, 1.5, 1, 0, 10);
    hoodGrad.addColorStop(0, "#fff29c");
    hoodGrad.addColorStop(0.65, "#f5cc2e");
    hoodGrad.addColorStop(1, "#b38c0e");
    ctx.fillStyle = hoodGrad;
    ctx.strokeStyle = "#2b240b";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(1, 0, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Directional respirator mask & shaded visor facing movement direction
    ctx.fillStyle = "#1c262b";
    ctx.beginPath();
    ctx.arc(5, 0, 6.2, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.fill();

    const visorGrad = ctx.createLinearGradient(3, -4, 9, 4);
    if (p.filter > 0) {
      visorGrad.addColorStop(0, "#8cf2ff");
      visorGrad.addColorStop(1, "#249eb0");
    } else {
      visorGrad.addColorStop(0, "#ff8a93");
      visorGrad.addColorStop(1, "#d92b3a");
    }
    ctx.fillStyle = visorGrad;
    ctx.beginPath();
    ctx.arc(5.5, 0, 4.6, -Math.PI * 0.38, Math.PI * 0.38);
    ctx.fill();

    // Specular visor highlight
    ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(5.2, -0.5, 3.2, -Math.PI * 0.32, Math.PI * 0.05);
    ctx.stroke();

    ctx.restore();

    // Small CONTAMINATED label above player when center is inside a toxic zone
    if (p.inToxicZone) {
      const labelY = p.y - PLAYER_RADIUS - 11;
      ctx.save();
      ctx.font = "bold 10px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const textW = 82;
      ctx.fillStyle = p.inCloud ? "rgba(28, 12, 36, 0.88)" : "rgba(12, 26, 14, 0.86)";
      ctx.strokeStyle = p.inCloud ? "#d98eff" : "#7aff66";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(p.x - textW / 2, labelY - 7, textW, 14, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = p.inCloud ? "#f0c4ff" : "#a3ff8a";
      ctx.fillText("CONTAMINATED", p.x, labelY + 0.5);
      ctx.restore();
    }
  }

  function drawParticlesAndText() {
    for (let i = 0; i < state.ambientSpores.length; i++) {
      const s = state.ambientSpores[i];
      ctx.fillStyle = "rgba(155, 235, 120, " + s.alpha + ")";
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    for (let i = 0; i < state.particles.length; i++) {
      const pt = state.particles[i];
      ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (let i = 0; i < state.floatingTexts.length; i++) {
      const ft = state.floatingTexts[i];
      ctx.globalAlpha = clamp(ft.life / ft.maxLife, 0, 1);
      ctx.fillStyle = ft.color;
      ctx.font = "bold 12px monospace";
      ctx.textAlign = "center";
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawDangerVignette() {
    const p = state.player;

    // Screen-edge tint while inside a toxic zone or purple gas cloud
    if (p.inToxicZone) {
      const tintPulse = 0.22 + 0.08 * Math.sin(state.levelTime * 5);
      const rgb = p.inCloud ? "178, 72, 245" : "72, 235, 85";
      const tintGrad = ctx.createRadialGradient(
        CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2, CANVAS_HEIGHT * 0.28,
        CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2, CANVAS_WIDTH * 0.6
      );
      tintGrad.addColorStop(0, "rgba(" + rgb + ", 0)");
      tintGrad.addColorStop(1, "rgba(" + rgb + ", " + tintPulse + ")");
      ctx.fillStyle = tintGrad;
      ctx.fillRect(0, HUD_HEIGHT, CANVAS_WIDTH, CANVAS_HEIGHT - HUD_HEIGHT);
    }

    // Flashing red warning when filter reaches 0 inside a toxic area
    if (p.exposureActive) {
      const flash = 0.5 + 0.5 * Math.sin(state.levelTime * 14);
      const alpha = 0.18 + 0.28 * flash;

      const grad = ctx.createRadialGradient(
        CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2, CANVAS_HEIGHT * 0.24,
        CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2, CANVAS_WIDTH * 0.62
      );
      grad.addColorStop(0, "rgba(255, 35, 55, 0)");
      grad.addColorStop(1, "rgba(255, 35, 55, " + alpha + ")");
      ctx.fillStyle = grad;
      ctx.fillRect(0, HUD_HEIGHT, CANVAS_WIDTH, CANVAS_HEIGHT - HUD_HEIGHT);

      // Flashing red warning banner
      ctx.save();
      ctx.fillStyle = flash > 0.35 ? "rgba(180, 20, 35, 0.9)" : "rgba(110, 15, 25, 0.75)";
      ctx.strokeStyle = "#ff5566";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(CANVAS_WIDTH / 2 - 175, HUD_HEIGHT + 12, 350, 30, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 14px monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        "WARNING: FILTER 0% — EXPOSURE " + p.exposureTimer.toFixed(1) + "s",
        CANVAS_WIDTH / 2,
        HUD_HEIGHT + 27
      );
      ctx.restore();
      return;
    }

    if (p.filter > 20 && p.health > 40) return;

    const severity = p.filter <= 0 ? 0.36 : 0.16;
    const pulse = 0.65 + 0.35 * Math.sin(state.levelTime * 7);
    const alpha = severity * pulse;

    const grad = ctx.createRadialGradient(
      CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2, CANVAS_HEIGHT * 0.28,
      CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2, CANVAS_WIDTH * 0.6
    );
    grad.addColorStop(0, "rgba(255, 45, 65, 0)");
    grad.addColorStop(1, "rgba(255, 45, 65, " + alpha + ")");
    ctx.fillStyle = grad;
    ctx.fillRect(0, HUD_HEIGHT, CANVAS_WIDTH, CANVAS_HEIGHT - HUD_HEIGHT);
  }

  function drawBar(x, y, w, h, ratio, fillColor, label) {
    ctx.fillStyle = "#121a1d";
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = fillColor;
    ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * clamp(ratio, 0, 1)), h - 2);
    ctx.strokeStyle = "#2c4046";
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);

    ctx.font = "bold 10px monospace";
    ctx.textAlign = "left";
    ctx.fillStyle = "rgba(0, 0, 0, 0.75)";
    ctx.fillText(label, x + 7, y + h - 3);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(label, x + 6, y + h - 4);
  }

  function drawHUD(lvl) {
    const p = state.player;
    ctx.fillStyle = "rgba(9, 13, 15, 0.96)";
    ctx.fillRect(0, 0, CANVAS_WIDTH, HUD_HEIGHT);
    ctx.strokeStyle = "#1f332c";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, HUD_HEIGHT);
    ctx.lineTo(CANVAS_WIDTH, HUD_HEIGHT);
    ctx.stroke();

    // Left Zone (x: 14..210): Filter bar with percentage + Score
    const fRatio = p.filter / p.maxFilter;
    const fPct = fRatio * 100;
    const fColor = fPct > 50 ? "#48db76" : fPct > 25 ? "#f4d03f" : "#ff4d5a";
    drawBar(14, 8, 196, 16, fRatio, fColor, "FILTER " + Math.ceil(p.filter) + "%");

    ctx.textAlign = "left";
    ctx.fillStyle = "#bfe0d1";
    ctx.font = "bold 12px monospace";
    ctx.fillText("SCORE: " + state.score, 14, 40, 100);

    if (lvl.accessCard) {
      const hasCard = lvl.accessCard.collected;
      ctx.fillStyle = hasCard ? "#52f29b" : "#ff6b78";
      ctx.font = "bold 11px monospace";
      ctx.fillText(hasCard ? "CARD: OK" : "CARD: NEEDED", 118, 40, 96);
    }

    // Center Zone (x: 225..615): Level number out of 5 + Level name
    ctx.textAlign = "center";
    ctx.fillStyle = "#e6f5ee";
    ctx.font = "bold 13px monospace";
    ctx.fillText(
      "LEVEL " + (state.levelIndex + 1) + "/" + levels.length + "  •  " + lvl.name,
      420,
      29,
      380
    );

    // Right Zone (x: 625..786): Time left + Canisters remaining (clear of Pause/Restart buttons)
    const timeLeft = state.timeLeft;
    ctx.textAlign = "right";
    ctx.fillStyle = timeLeft <= 10 ? "#ff6b78" : "#d9ece3";
    ctx.font = "bold 12px monospace";
    ctx.fillText("TIME LEFT: " + timeLeft.toFixed(1) + "s", 786, 20, 160);

    ctx.fillStyle = "#7ec8ff";
    ctx.font = "11px monospace";
    ctx.fillText("CANISTERS: " + state.canisters.length, 786, 39, 160);
  }

  function drawHazards(lvl) {
    if (!lvl.hazards) return;
    for (let i = 0; i < lvl.hazards.length; i++) {
      const rawH = lvl.hazards[i];
      const h = getZoneState(rawH, state.levelTime);
      const isCloud = rawH.type === "cloud";

      if (isCloud) {
        // Subtle patrol path track for drifting clouds
        if (rawH.patrol) {
          ctx.save();
          ctx.strokeStyle = "rgba(185, 110, 255, 0.18)";
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 6]);
          ctx.beginPath();
          ctx.moveTo(rawH.patrol.ax, rawH.patrol.ay);
          ctx.lineTo(rawH.patrol.bx, rawH.patrol.by);
          ctx.stroke();
          ctx.restore();
        }

        // Purple drifting gas cloud fill
        const grad = ctx.createRadialGradient(h.x, h.y, h.r * 0.12, h.x, h.y, h.r);
        grad.addColorStop(0, "rgba(190, 90, 255, 0.44)");
        grad.addColorStop(0.6, "rgba(148, 52, 230, 0.28)");
        grad.addColorStop(1, "rgba(105, 28, 180, 0.12)");

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
        ctx.fill();

        // Swirling purple gas wisps inside cloud
        const spin = state.levelTime * 1.8 + i;
        ctx.strokeStyle = "rgba(225, 165, 255, 0.45)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.r * 0.52, spin, spin + Math.PI * 1.1);
        ctx.stroke();

        // Dashed purple warning border
        ctx.save();
        ctx.strokeStyle = "rgba(215, 135, 255, 0.8)";
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.lineDashOffset = -state.levelTime * 16;
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.r - 1, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (rawH.type === "vent") {
        const vs = getVentState(rawH, state.levelTime);

        // Floor vent metallic grate
        ctx.fillStyle = "#1a2024";
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.r * 0.55, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "#3b464d";
        ctx.lineWidth = 1.5;
        for (let gy = -10; gy <= 10; gy += 6) {
          ctx.beginPath();
          ctx.moveTo(h.x - h.r * 0.38, h.y + gy);
          ctx.lineTo(h.x + h.r * 0.38, h.y + gy);
          ctx.stroke();
        }

        if (vs.isOn) {
          // Active toxic gas vent
          const grad = ctx.createRadialGradient(h.x, h.y, 4, h.x, h.y, h.r);
          grad.addColorStop(0, "rgba(110, 245, 75, 0.44)");
          grad.addColorStop(0.65, "rgba(64, 214, 72, 0.25)");
          grad.addColorStop(1, "rgba(42, 160, 48, 0.1)");

          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
          ctx.fill();

          ctx.save();
          ctx.strokeStyle = "rgba(135, 255, 85, 0.8)";
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.arc(h.x, h.y, h.r - 1, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        } else if (vs.isWarning) {
          // Flashing orange 1 second before turning on
          const flash = 0.4 + 0.6 * Math.abs(Math.sin(state.levelTime * 16));
          ctx.fillStyle = "rgba(255, 159, 28, " + (0.28 * flash) + ")";
          ctx.beginPath();
          ctx.arc(h.x, h.y, h.r * 0.85, 0, Math.PI * 2);
          ctx.fill();

          ctx.strokeStyle = "rgba(255, 165, 35, " + flash + ")";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(h.x, h.y, h.r * 0.65, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          // Dormant vent
          ctx.strokeStyle = "#364147";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(h.x, h.y, h.r * 0.55, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (rawH.type === "barrel") {
        // Patrol track
        if (rawH.patrol) {
          ctx.save();
          ctx.strokeStyle = "rgba(255, 165, 50, 0.18)";
          ctx.lineWidth = 1.5;
          ctx.setLineDash([3, 5]);
          ctx.beginPath();
          ctx.moveTo(rawH.patrol.ax, rawH.patrol.ay);
          ctx.lineTo(rawH.patrol.bx, rawH.patrol.by);
          ctx.stroke();
          ctx.restore();
        }

        // Green toxic leak puddle beneath barrel
        const leakPulse = 1 + 0.08 * Math.sin(state.levelTime * 5 + i);
        ctx.fillStyle = "rgba(105, 240, 72, 0.28)";
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.r * 1.25 * leakPulse, 0, Math.PI * 2);
        ctx.fill();

        // Hazard barrel drum
        ctx.fillStyle = "#d97b1e";
        ctx.strokeStyle = "#2b1906";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.r * 0.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Top hazard rim & toxic bio-ring
        ctx.strokeStyle = "#f7c948";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.r * 0.55, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = "#7aff66";
        ctx.beginPath();
        ctx.arc(h.x, h.y, 4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const grad = ctx.createRadialGradient(h.x, h.y, 3, h.x, h.y, h.r);
        grad.addColorStop(0, "rgba(245, 190, 55, 0.45)");
        grad.addColorStop(0.65, "rgba(180, 220, 45, 0.22)");
        grad.addColorStop(1, "rgba(140, 180, 30, 0)");

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "rgba(245, 190, 55, 0.45)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(h.x, h.y, h.r * 0.85, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }

  function drawTutorialHint() {
    if (state.levelIndex !== 0 || stateManager.current !== STATES.PLAYING) return;
    const hint = TUTORIAL_HINTS[state.tutorialStep];
    if (!hint) return;

    ctx.save();
    ctx.font = "bold 13px monospace";
    const textW = Math.max(240, ctx.measureText(hint).width + 34);
    const boxX = CANVAS_WIDTH / 2 - textW / 2;
    const boxY = CANVAS_HEIGHT - 38;

    ctx.fillStyle = "rgba(10, 18, 22, 0.9)";
    ctx.strokeStyle = "#5ce1e6";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, textW, 28, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#d9f7fa";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(hint, CANVAS_WIDTH / 2, boxY + 14.5);
    ctx.restore();
  }

  function drawWorld(lvl) {
    drawBackgroundGrid();
    drawSafePockets(lvl);
    drawToxicZones(lvl);
    drawHazards(lvl);
    drawExit(lvl);
    drawWalls(lvl);
    drawCanisters();
    drawAccessCard(lvl);
    drawPlayer();
    drawParticlesAndText();
    drawDangerVignette();
    drawHUD(lvl);
    drawTutorialHint();
  }

  function drawModalPanel(title, subtitle, detail, accentColor, boxW, boxH) {
    const w = boxW || 560;
    const h = boxH || 270;
    const bx = CANVAS_WIDTH / 2 - w / 2;
    const by = CANVAS_HEIGHT / 2 - h / 2;

    ctx.fillStyle = "rgba(5, 8, 10, 0.78)";
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    ctx.fillStyle = "rgba(12, 18, 21, 0.94)";
    ctx.fillRect(bx, by, w, h);

    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, w, h);

    ctx.textAlign = "center";
    ctx.fillStyle = accentColor;
    ctx.font = "bold 32px monospace";
    ctx.fillText(title, CANVAS_WIDTH / 2, by + 56);

    if (subtitle) {
      ctx.fillStyle = "#d4e6de";
      ctx.font = "14px monospace";
      ctx.fillText(subtitle, CANVAS_WIDTH / 2, by + 96);
    }

    if (detail) {
      ctx.fillStyle = "#88a398";
      ctx.font = "12px monospace";
      ctx.fillText(detail, CANVAS_WIDTH / 2, by + 126);
    }
  }

  // --- State Manager & Per-State Update/Draw ---
  const stateHandlers = {
    [STATES.MENU]: {
      buttons: [
        createButton({
          x: CANVAS_WIDTH / 2 - 115,
          y: CANVAS_HEIGHT / 2 + 12,
          w: 230,
          h: 42,
          label: "START",
          accent: "#52f29b",
          onClick: startGame
        }),
        createButton({
          x: CANVAS_WIDTH / 2 - 115,
          y: CANVAS_HEIGHT / 2 + 66,
          w: 230,
          h: 40,
          label: "HOW TO PLAY",
          accent: "#5ce1e6",
          onClick: function () {
            stateManager.setState(STATES.HOWTO);
          }
        })
      ],
      update: function (dt) {
        state.levelTime += dt;
        updateParticles(dt);
      },
      draw: function () {
        const previewLvl = state.currentLevel || levels[0];
        if (previewLvl) {
          drawBackgroundGrid();
          drawSafePockets(previewLvl);
          drawToxicZones(previewLvl);
          drawHazards(previewLvl);
          drawExit(previewLvl);
          drawWalls(previewLvl);
          drawCanisters();
        } else {
          drawBackgroundGrid();
        }
        drawParticlesAndText();
        drawModalPanel(
          "TOXIC ZONE",
          "2D Top-Down Respirator Survival",
          "Cross 5 contaminated sectors before your respirator filter fails.",
          "#52f29b",
          560,
          310
        );
        drawButtons(this.buttons, mouse);

        ctx.save();
        ctx.textAlign = "center";
        ctx.font = "bold 12px monospace";
        ctx.fillStyle = state.muted ? "#ff6b78" : "#7ec8ff";
        ctx.fillText(
          state.muted ? "SOUND: MUTED  (Press M to Unmute)" : "SOUND: ON  (Press M to Mute)",
          CANVAS_WIDTH / 2,
          CANVAS_HEIGHT / 2 + 132
        );
        ctx.restore();
      }
    },

    [STATES.HOWTO]: {
      buttons: [
        createButton({
          x: CANVAS_WIDTH / 2 - 210,
          y: CANVAS_HEIGHT / 2 + 108,
          w: 195,
          h: 40,
          label: "BACK TO MENU",
          accent: "#5ce1e6",
          onClick: function () {
            stateManager.setState(STATES.MENU);
          }
        }),
        createButton({
          x: CANVAS_WIDTH / 2 + 15,
          y: CANVAS_HEIGHT / 2 + 108,
          w: 195,
          h: 40,
          label: "START",
          accent: "#52f29b",
          onClick: startGame
        })
      ],
      update: function (dt) {
        state.levelTime += dt;
        updateParticles(dt);
      },
      draw: function () {
        const previewLvl = state.currentLevel || levels[0];
        if (previewLvl) {
          drawBackgroundGrid();
          drawSafePockets(previewLvl);
          drawToxicZones(previewLvl);
          drawHazards(previewLvl);
          drawExit(previewLvl);
          drawWalls(previewLvl);
          drawCanisters();
        } else {
          drawBackgroundGrid();
        }
        drawParticlesAndText();
        drawModalPanel("HOW TO PLAY", "", "", "#5ce1e6", 620, 340);

        const lines = [
          "• Move with WASD or Arrow Keys.",
          "• Hold Shift for careful walking (slower, steadier movement).",
          "• Toxic areas drain your filter; once empty, suit health drops.",
          "• Collect canisters to refill your filter capacity.",
          "• Reach the green exit airlock to clear each sector.",
          "• Press P to pause and R to restart the current sector."
        ];

        ctx.textAlign = "left";
        ctx.font = "13px monospace";
        const startX = CANVAS_WIDTH / 2 - 268;
        let y = CANVAS_HEIGHT / 2 - 64;
        for (let i = 0; i < lines.length; i++) {
          ctx.fillStyle = i === 4 ? "#a3ffca" : "#d4e6de";
          ctx.fillText(lines[i], startX, y);
          y += 27;
        }

        drawButtons(this.buttons, mouse);
      }
    },

    [STATES.PLAYING]: {
      buttons: [
        createButton({
          x: 800,
          y: 10,
          w: 68,
          h: 30,
          label: "PAUSE",
          accent: "#5ce1e6",
          font: "bold 11px monospace",
          onClick: function () {
            clearKeys();
            stateManager.setState(STATES.PAUSED);
          }
        }),
        createButton({
          x: 876,
          y: 10,
          w: 72,
          h: 30,
          label: "RESTART",
          accent: "#f5b041",
          font: "bold 11px monospace",
          onClick: retryLevel
        })
      ],
      update: function (dt) {
        updatePlaying(dt);
      },
      draw: function () {
        const lvl = state.currentLevel;
        drawWorld(lvl);
        drawButtons(this.buttons, mouse);
      }
    },

    [STATES.PAUSED]: {
      buttons: [
        createButton({
          x: CANVAS_WIDTH / 2 - 110,
          y: CANVAS_HEIGHT / 2 - 6,
          w: 220,
          h: 38,
          label: "RESUME",
          accent: "#52f29b",
          onClick: function () {
            stateManager.setState(STATES.PLAYING);
          }
        }),
        createButton({
          x: CANVAS_WIDTH / 2 - 110,
          y: CANVAS_HEIGHT / 2 + 42,
          w: 220,
          h: 38,
          label: "RESTART LEVEL",
          accent: "#f5b041",
          onClick: retryLevel
        }),
        createButton({
          x: CANVAS_WIDTH / 2 - 110,
          y: CANVAS_HEIGHT / 2 + 90,
          w: 220,
          h: 38,
          label: "MAIN MENU",
          accent: "#5ce1e6",
          onClick: function () {
            stateManager.setState(STATES.MENU);
          }
        })
      ],
      update: function () {
        // Frozen while paused
      },
      draw: function () {
        const lvl = state.currentLevel;
        drawWorld(lvl);
        drawModalPanel(
          "MISSION PAUSED",
          lvl.name,
          "Press P or Esc to resume",
          "#5ce1e6",
          460,
          300
        );
        drawButtons(this.buttons, mouse);
      }
    },

    [STATES.LEVEL_COMPLETED]: {
      buttons: [
        createButton({
          x: CANVAS_WIDTH / 2 - 205,
          y: CANVAS_HEIGHT / 2 + 54,
          w: 195,
          h: 42,
          label: "NEXT LEVEL",
          accent: "#38ef7d",
          onClick: nextLevel
        }),
        createButton({
          x: CANVAS_WIDTH / 2 + 10,
          y: CANVAS_HEIGHT / 2 + 54,
          w: 195,
          h: 42,
          label: "MAIN MENU",
          accent: "#88a398",
          onClick: function () {
            stateManager.setState(STATES.MENU);
          }
        })
      ],
      update: function (dt) {
        updateParticles(dt);
      },
      draw: function () {
        const lvl = state.currentLevel;
        drawWorld(lvl);
        drawModalPanel(
          "LEVEL COMPLETE",
          "Time Bonus: +" + state.lastTimeBonus + "   |   Filter Bonus: +" + state.lastFilterBonus,
          "Total Score: " + state.score,
          "#38ef7d",
          560,
          260
        );
        drawButtons(this.buttons, mouse);
      }
    },

    [STATES.GAME_OVER]: {
      buttons: [
        createButton({
          x: CANVAS_WIDTH / 2 - 205,
          y: CANVAS_HEIGHT / 2 + 54,
          w: 195,
          h: 42,
          label: "RETRY LEVEL",
          accent: "#ff5566",
          onClick: retryLevel
        }),
        createButton({
          x: CANVAS_WIDTH / 2 + 10,
          y: CANVAS_HEIGHT / 2 + 54,
          w: 195,
          h: 42,
          label: "MAIN MENU",
          accent: "#5ce1e6",
          onClick: function () {
            stateManager.setState(STATES.MENU);
          }
        })
      ],
      update: function (dt) {
        updateParticles(dt);
      },
      draw: function () {
        const lvl = state.currentLevel;
        drawWorld(lvl);
        drawModalPanel(
          "GAME OVER",
          state.gameOverReason || "Filter exhausted",
          "Leave toxic areas before the 3s exposure countdown hits zero.",
          "#ff5566",
          560,
          260
        );
        drawButtons(this.buttons, mouse);
      }
    },

    [STATES.WIN]: {
      buttons: [
        createButton({
          x: CANVAS_WIDTH / 2 - 205,
          y: CANVAS_HEIGHT / 2 + 54,
          w: 195,
          h: 42,
          label: "PLAY AGAIN",
          accent: "#52f29b",
          onClick: startGame
        }),
        createButton({
          x: CANVAS_WIDTH / 2 + 10,
          y: CANVAS_HEIGHT / 2 + 54,
          w: 195,
          h: 42,
          label: "MAIN MENU",
          accent: "#5ce1e6",
          onClick: function () {
            stateManager.setState(STATES.MENU);
          }
        })
      ],
      update: function (dt) {
        updateParticles(dt);
      },
      draw: function () {
        const lvl = state.currentLevel;
        drawWorld(lvl);
        drawModalPanel(
          "VICTORY",
          "Final Score: " + state.score + "   |   Total Time Played: " + state.totalTime.toFixed(1) + "s",
          "All 5 levels cleared! You survived the Toxic Zone.",
          "#52f29b",
          560,
          260
        );
        drawButtons(this.buttons, mouse);
      }
    }
  };

  const stateManager = {
    current: STATES.MENU,
    setState: function (nextState) {
      if (!stateHandlers[nextState]) {
        return;
      }
      const prev = this.current;
      this.current = nextState;
      if (nextState === STATES.MENU && prev !== STATES.HOWTO && prev !== STATES.MENU) {
        loadLevel(0);
      }
      updateCursorForButtons(this.getButtons(), mouse);
    },
    getButtons: function () {
      const handler = stateHandlers[this.current];
      return handler && handler.buttons ? handler.buttons : [];
    },
    update: function (dt) {
      const handler = stateHandlers[this.current];
      if (handler && typeof handler.update === "function") {
        handler.update(dt);
      }
    },
    draw: function () {
      const handler = stateHandlers[this.current];
      if (handler && typeof handler.draw === "function") {
        handler.draw();
      }
    }
  };

  window.addEventListener("keydown", function (e) {
    if (
      e.code === "ArrowUp" ||
      e.code === "ArrowDown" ||
      e.code === "ArrowLeft" ||
      e.code === "ArrowRight" ||
      e.code === "Space"
    ) {
      e.preventDefault();
    }

    keys[e.code] = true;

    if (e.code === "Escape" || e.code === "KeyP") {
      if (stateManager.current === STATES.PLAYING) {
        clearKeys();
        stateManager.setState(STATES.PAUSED);
      } else if (stateManager.current === STATES.PAUSED) {
        stateManager.setState(STATES.PLAYING);
      }
    } else if (e.code === "KeyM") {
      state.muted = !state.muted;
    } else if (e.code === "KeyR") {
      if (stateManager.current === STATES.PLAYING || stateManager.current === STATES.PAUSED || stateManager.current === STATES.GAME_OVER) {
        retryLevel();
      }
    } else if (e.code === "Space" || e.code === "Enter") {
      if (stateManager.current === STATES.MENU || stateManager.current === STATES.WIN) {
        e.preventDefault();
        startGame();
      } else if (stateManager.current === STATES.LEVEL_COMPLETED) {
        e.preventDefault();
        nextLevel();
      } else if (stateManager.current === STATES.GAME_OVER) {
        e.preventDefault();
        retryLevel();
      }
    }
  });

  window.addEventListener("keyup", function (e) {
    keys[e.code] = false;
  });

  function autoPauseOnFocusLoss() {
    clearKeys();
    if (stateManager.current === STATES.PLAYING) {
      stateManager.setState(STATES.PAUSED);
    }
  }

  window.addEventListener("blur", autoPauseOnFocusLoss);
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      autoPauseOnFocusLoss();
    }
  });

  canvas.addEventListener("mousemove", function (e) {
    const pos = getCanvasMousePos(e);
    mouse.x = pos.x;
    mouse.y = pos.y;
    updateCursorForButtons(stateManager.getButtons(), mouse);
  });

  canvas.addEventListener("mouseleave", function () {
    mouse.x = -1;
    mouse.y = -1;
    canvas.style.cursor = "default";
  });

  canvas.addEventListener("click", function (e) {
    unlockAudio();
    const pos = getCanvasMousePos(e);
    mouse.x = pos.x;
    mouse.y = pos.y;
    handleButtonsClick(stateManager.getButtons(), mouse);
  });

  function loop(now) {
    if (!state.lastTime) {
      state.lastTime = now;
    }
    const dt = Math.min((now - state.lastTime) / 1000, 0.05);
    state.lastTime = now;

    stateManager.update(dt);
    stateManager.draw();
    requestAnimationFrame(loop);
  }

  loadLevel(0);
  stateManager.setState(STATES.MENU);
  requestAnimationFrame(loop);
})();
