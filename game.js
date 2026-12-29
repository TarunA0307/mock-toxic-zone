(function () {
  "use strict";

  const CANVAS_WIDTH = 960;
  const CANVAS_HEIGHT = 540;
  const HUD_HEIGHT = 54;
  const PLAYER_RADIUS = 12;
  const PLAYER_SPEED = 175;
  const SPRINT_MULTIPLIER = 1.45;
  const SPRINT_FILTER_MULT = 1.35;
  const MAX_HEALTH = 100;

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const levels = window.TOXIC_LEVELS || [];

  const keys = Object.create(null);

  const state = {
    mode: "TITLE", // TITLE | PLAYING | LEVEL_COMPLETE | GAME_OVER | VICTORY
    levelIndex: 0,
    levelTime: 0,
    totalTime: 0,
    score: 0,
    lastTime: 0,
    player: {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      angle: 0,
      filter: 100,
      maxFilter: 100,
      health: MAX_HEALTH,
      sprinting: false,
      inSafePocket: false,
      exposure: 0
    },
    canisters: [],
    particles: [],
    floatingTexts: [],
    ambientSpores: []
  };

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

  function loadLevel(index) {
    const lvl = levels[index];
    if (!lvl) {
      state.mode = "VICTORY";
      return;
    }

    state.levelIndex = index;
    state.levelTime = 0;
    state.particles = [];
    state.floatingTexts = [];

    state.player.x = lvl.spawn.x;
    state.player.y = lvl.spawn.y;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.angle = 0;
    state.player.maxFilter = lvl.maxFilter;
    state.player.filter = lvl.maxFilter;
    state.player.health = MAX_HEALTH;
    state.player.sprinting = false;
    state.player.inSafePocket = false;
    state.player.exposure = 0;

    state.canisters = lvl.canisters.map(function (c) {
      return { x: c.x, y: c.y, amount: c.amount, collected: false };
    });

    initAmbientSpores();
  }

  function startGame() {
    state.totalTime = 0;
    state.score = 0;
    loadLevel(0);
    state.mode = "PLAYING";
  }

  function nextLevel() {
    if (state.levelIndex + 1 < levels.length) {
      loadLevel(state.levelIndex + 1);
      state.mode = "PLAYING";
    } else {
      state.mode = "VICTORY";
    }
  }

  function retryLevel() {
    loadLevel(state.levelIndex);
    state.mode = "PLAYING";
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

  function getZoneState(zone, t) {
    let zx = zone.x;
    let zy = zone.y;
    let zr = zone.r;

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
      zr = zone.r * scale;
    }

    return { x: zx, y: zy, r: zr, intensity: zone.intensity };
  }

  function resolveWallCollisions(player, walls) {
    player.x = clamp(player.x, PLAYER_RADIUS + 8, CANVAS_WIDTH - PLAYER_RADIUS - 8);
    player.y = clamp(player.y, HUD_HEIGHT + PLAYER_RADIUS + 6, CANVAS_HEIGHT - PLAYER_RADIUS - 8);

    for (let i = 0; i < walls.length; i++) {
      const w = walls[i];
      const closestX = clamp(player.x, w.x, w.x + w.w);
      const closestY = clamp(player.y, w.y, w.y + w.h);
      const dx = player.x - closestX;
      const dy = player.y - closestY;
      const d2 = dx * dx + dy * dy;

      if (d2 < PLAYER_RADIUS * PLAYER_RADIUS) {
        const d = Math.sqrt(d2);
        if (d > 0.0001) {
          const overlap = PLAYER_RADIUS - d;
          player.x += (dx / d) * overlap;
          player.y += (dy / d) * overlap;
        } else {
          // Fallback if center is inside rect
          const leftPen = player.x - w.x;
          const rightPen = w.x + w.w - player.x;
          const topPen = player.y - w.y;
          const bottomPen = w.y + w.h - player.y;
          const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
          if (minPen === leftPen) player.x = w.x - PLAYER_RADIUS;
          else if (minPen === rightPen) player.x = w.x + w.w + PLAYER_RADIUS;
          else if (minPen === topPen) player.y = w.y - PLAYER_RADIUS;
          else player.y = w.y + w.h + PLAYER_RADIUS;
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
    const lvl = levels[state.levelIndex];
    const p = state.player;
    state.levelTime += dt;
    state.totalTime += dt;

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

    p.sprinting = moving && (keys["ShiftLeft"] || keys["ShiftRight"]);
    const speed = PLAYER_SPEED * (p.sprinting ? SPRINT_MULTIPLIER : 1);

    p.vx = ix * speed;
    p.vy = iy * speed;
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    resolveWallCollisions(p, lvl.walls);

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

    // Calculate toxic exposure
    let zoneDrain = 0;
    for (let i = 0; i < lvl.toxicZones.length; i++) {
      const z = getZoneState(lvl.toxicZones[i], state.levelTime);
      const d = dist(p.x, p.y, z.x, z.y);
      if (d < z.r + PLAYER_RADIUS * 0.6) {
        const proximity = clamp(1 - d / (z.r + PLAYER_RADIUS * 0.6), 0.25, 1);
        zoneDrain += z.intensity * proximity;
      }
    }

    const sprintMult = p.sprinting ? SPRINT_FILTER_MULT : 1;
    if (p.inSafePocket && zoneDrain === 0) {
      p.exposure = 0;
      p.filter = Math.min(p.maxFilter, p.filter + pocketRecharge * dt);
    } else {
      const rawDrain = (lvl.baseDrain + zoneDrain) * sprintMult;
      const netDrain = p.inSafePocket ? Math.max(0, rawDrain - pocketRecharge) : rawDrain;
      p.exposure = netDrain;
      if (p.filter > 0) {
        p.filter = Math.max(0, p.filter - netDrain * dt);
      } else {
        // Filter depleted: toxic air damages health directly
        const hpDamage = (10 + zoneDrain * 1.45) * dt;
        p.health = Math.max(0, p.health - hpDamage);
      }
    }

    // Collect canisters
    for (let i = 0; i < state.canisters.length; i++) {
      const c = state.canisters[i];
      if (!c.collected && dist(p.x, p.y, c.x, c.y) <= PLAYER_RADIUS + 13) {
        c.collected = true;
        const gained = Math.round(Math.min(p.maxFilter - p.filter, c.amount));
        p.filter = Math.min(p.maxFilter, p.filter + c.amount);
        state.score += 100;
        spawnBurst(c.x, c.y, "#52f29b", 14);
        addFloatingText(c.x, c.y - 10, "+" + (gained > 0 ? gained : c.amount) + " FILTER", "#6ff7ae");
      }
    }

    // Check death
    if (p.health <= 0) {
      spawnBurst(p.x, p.y, "#ff5566", 24);
      state.mode = "GAME_OVER";
      return;
    }

    // Check exit airlock
    if (dist(p.x, p.y, lvl.exit.x, lvl.exit.y) <= lvl.exit.r + PLAYER_RADIUS * 0.4) {
      const filterBonus = Math.round(p.filter * 5);
      const hpBonus = Math.round(p.health * 2);
      state.score += 250 + filterBonus + hpBonus;
      spawnBurst(lvl.exit.x, lvl.exit.y, "#5ce1e6", 22);
      if (state.levelIndex + 1 >= levels.length) {
        state.mode = "VICTORY";
      } else {
        state.mode = "LEVEL_COMPLETE";
      }
    }

    updateParticles(dt);
  }

  function update(dt) {
    if (state.mode === "PLAYING") {
      updatePlaying(dt);
    } else {
      updateParticles(dt);
    }
  }

  // --- Rendering ---
  function drawBackgroundGrid() {
    ctx.fillStyle = "#0a0f11";
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Subtle industrial grid
    ctx.strokeStyle = "rgba(65, 110, 92, 0.08)";
    ctx.lineWidth = 1;
    const step = 40;
    ctx.beginPath();
    for (let x = 0; x <= CANVAS_WIDTH; x += step) {
      ctx.moveTo(x, HUD_HEIGHT);
      ctx.lineTo(x, CANVAS_HEIGHT);
    }
    for (let y = HUD_HEIGHT; y <= CANVAS_HEIGHT; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_WIDTH, y);
    }
    ctx.stroke();

    // Arena border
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

  function drawToxicZones(lvl) {
    for (let i = 0; i < lvl.toxicZones.length; i++) {
      const z = getZoneState(lvl.toxicZones[i], state.levelTime);
      const grad = ctx.createRadialGradient(z.x, z.y, z.r * 0.1, z.x, z.y, z.r);
      grad.addColorStop(0, "rgba(132, 255, 68, 0.42)");
      grad.addColorStop(0.55, "rgba(78, 204, 48, 0.24)");
      grad.addColorStop(1, "rgba(42, 130, 28, 0)");

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
      ctx.fill();

      // Hazard ring
      ctx.strokeStyle = "rgba(135, 255, 80, 0.28)";
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.r * 0.92, 0, Math.PI * 2);
      ctx.stroke();

      // Inner swirling core indicator
      const spin = state.levelTime * 1.4 + i;
      ctx.strokeStyle = "rgba(180, 255, 110, 0.32)";
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.r * 0.45, spin, spin + Math.PI * 1.15);
      ctx.stroke();
    }
  }

  function drawWalls(lvl) {
    for (let i = 0; i < lvl.walls.length; i++) {
      const w = lvl.walls[i];
      ctx.fillStyle = "#1a2428";
      ctx.fillRect(w.x, w.y, w.w, w.h);

      ctx.strokeStyle = "#33474f";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(w.x + 0.5, w.y + 0.5, w.w - 1, w.h - 1);

      // Top highlight
      ctx.fillStyle = "rgba(140, 185, 175, 0.08)";
      ctx.fillRect(w.x + 2, w.y + 2, w.w - 4, 4);
    }
  }

  function drawCanisters() {
    for (let i = 0; i < state.canisters.length; i++) {
      const c = state.canisters[i];
      if (c.collected) continue;

      const bob = Math.sin(state.levelTime * 4 + i) * 2.5;
      const cy = c.y + bob;

      // Glow
      ctx.fillStyle = "rgba(82, 242, 155, 0.18)";
      ctx.beginPath();
      ctx.arc(c.x, cy, 15, 0, Math.PI * 2);
      ctx.fill();

      // Canister body
      ctx.fillStyle = "#1c382c";
      ctx.strokeStyle = "#52f29b";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(c.x - 7, cy - 10, 14, 20, 3);
      ctx.fill();
      ctx.stroke();

      // Cap & stripe
      ctx.fillStyle = "#52f29b";
      ctx.fillRect(c.x - 4, cy - 12, 8, 3);
      ctx.fillRect(c.x - 5, cy - 2, 10, 4);
    }
  }

  function drawExit(lvl) {
    const ex = lvl.exit;
    const pulse = 1 + 0.08 * Math.sin(state.levelTime * 4.5);

    const grad = ctx.createRadialGradient(ex.x, ex.y, 4, ex.x, ex.y, ex.r * 1.45);
    grad.addColorStop(0, "rgba(92, 225, 230, 0.45)");
    grad.addColorStop(1, "rgba(92, 225, 230, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(ex.x, ex.y, ex.r * 1.45, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#5ce1e6";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(ex.x, ex.y, ex.r * pulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#10282e";
    ctx.beginPath();
    ctx.arc(ex.x, ex.y, ex.r * 0.68, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#a8f7fa";
    ctx.font = "bold 10px monospace";
    ctx.textAlign = "center";
    ctx.fillText("EXIT", ex.x, ex.y + 3);
  }

  function drawPlayer() {
    const p = state.player;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);

    // Subtle flashlight / visor cone
    const coneGrad = ctx.createRadialGradient(6, 0, 2, 24, 0, 72);
    coneGrad.addColorStop(0, "rgba(215, 255, 235, 0.16)");
    coneGrad.addColorStop(1, "rgba(215, 255, 235, 0)");
    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(4, 0);
    ctx.arc(4, 0, 72, -0.42, 0.42);
    ctx.closePath();
    ctx.fill();

    // Filter backpack indicator
    const filterRatio = p.filter / p.maxFilter;
    ctx.fillStyle = filterRatio > 0.45 ? "#48db76" : filterRatio > 0.2 ? "#f5b041" : "#ff4d5a";
    ctx.fillRect(-13, -6, 5, 12);

    // Suit body
    ctx.fillStyle = "#cfd8dc";
    ctx.strokeStyle = "#263238";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, PLAYER_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Respirator visor
    ctx.fillStyle = p.filter > 0 ? "#4dd0e1" : "#ff5252";
    ctx.beginPath();
    ctx.arc(5, 0, 5, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.fill();

    ctx.restore();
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

    ctx.fillStyle = "#e6f2ed";
    ctx.font = "bold 10px monospace";
    ctx.textAlign = "left";
    ctx.fillText(label, x + 6, y + h - 4);
  }

  function drawHUD(lvl) {
    const p = state.player;
    ctx.fillStyle = "rgba(9, 13, 15, 0.94)";
    ctx.fillRect(0, 0, CANVAS_WIDTH, HUD_HEIGHT);
    ctx.strokeStyle = "#1f332c";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, HUD_HEIGHT);
    ctx.lineTo(CANVAS_WIDTH, HUD_HEIGHT);
    ctx.stroke();

    // Filter bar
    const fRatio = p.filter / p.maxFilter;
    const fColor = fRatio > 0.45 ? "#48db76" : fRatio > 0.2 ? "#f5b041" : "#ff4d5a";
    drawBar(16, 10, 190, 15, fRatio, fColor, "FILTER " + Math.ceil(p.filter) + "/" + p.maxFilter);

    // Health bar
    const hRatio = p.health / MAX_HEALTH;
    const hColor = hRatio > 0.45 ? "#5ce1e6" : "#ff4d5a";
    drawBar(16, 30, 190, 15, hRatio, hColor, "SUIT HP " + Math.ceil(p.health) + "%");

    // Center level title
    ctx.fillStyle = "#d9ece3";
    ctx.font = "bold 13px monospace";
    ctx.textAlign = "center";
    ctx.fillText(lvl.name, CANVAS_WIDTH / 2, 22);

    ctx.fillStyle = p.inSafePocket ? "#6de8f0" : p.exposure > 8 ? "#a6ff6e" : "#7e998e";
    ctx.font = "11px monospace";
    const statusText = p.inSafePocket
      ? "O2 SCRUBBER ACTIVE (RECHARGING)"
      : "TOXICITY: " + p.exposure.toFixed(1) + "/s" + (p.sprinting ? " [SPRINT]" : "");
    ctx.fillText(statusText, CANVAS_WIDTH / 2, 40);

    // Right stats & controls
    const remainingCanisters = state.canisters.filter(function (c) {
      return !c.collected;
    }).length;
    ctx.textAlign = "right";
    ctx.fillStyle = "#bfe0d1";
    ctx.font = "bold 12px monospace";
    ctx.fillText(
      "LVL " + (state.levelIndex + 1) + "/" + levels.length + "  |  CANISTERS: " + remainingCanisters,
      CANVAS_WIDTH - 16,
      22
    );
    ctx.fillStyle = "#7a948a";
    ctx.font = "11px monospace";
    ctx.fillText("WASD/Arrows: Move  |  Shift: Sprint  |  R: Retry", CANVAS_WIDTH - 16, 40);
  }

  function drawOverlay(title, subtitle, promptText, accentColor) {
    ctx.fillStyle = "rgba(5, 8, 10, 0.78)";
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(CANVAS_WIDTH / 2 - 270, CANVAS_HEIGHT / 2 - 125, 540, 250);

    ctx.fillStyle = "rgba(12, 18, 21, 0.92)";
    ctx.fillRect(CANVAS_WIDTH / 2 - 270, CANVAS_HEIGHT / 2 - 125, 540, 250);

    ctx.textAlign = "center";
    ctx.fillStyle = accentColor;
    ctx.font = "bold 34px monospace";
    ctx.fillText(title, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 48);

    ctx.fillStyle = "#d4e6de";
    ctx.font = "14px monospace";
    ctx.fillText(subtitle, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 2);

    ctx.fillStyle = "#88a398";
    ctx.font = "12px monospace";
    ctx.fillText("Cross 5 contaminated sectors before your respirator filter fails.", CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 34);

    ctx.fillStyle = accentColor;
    ctx.font = "bold 15px monospace";
    ctx.fillText(promptText, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 86);
  }

  function render() {
    if (state.mode === "TITLE") {
      drawBackgroundGrid();
      drawParticlesAndText();
      drawOverlay(
        "TOXIC ZONE",
        "2D Top-Down Respirator Survival",
        "PRESS SPACE OR CLICK TO ENTER SECTOR 01",
        "#52f29b"
      );
      return;
    }

    const lvl = levels[state.levelIndex];
    drawBackgroundGrid();
    drawSafePockets(lvl);
    drawToxicZones(lvl);
    drawExit(lvl);
    drawWalls(lvl);
    drawCanisters();
    drawPlayer();
    drawParticlesAndText();
    drawDangerVignette();
    drawHUD(lvl);

    if (state.mode === "LEVEL_COMPLETE") {
      drawOverlay(
        "AIRLOCK REACHED",
        "Sector " + (state.levelIndex + 1) + " Cleared in " + state.levelTime.toFixed(1) + "s  |  Score: " + state.score,
        "PRESS SPACE OR CLICK FOR NEXT SECTOR",
        "#5ce1e6"
      );
    } else if (state.mode === "GAME_OVER") {
      drawOverlay(
        "RESPIRATOR FAILURE",
        "Toxic exposure overwhelmed your suit in Sector " + (state.levelIndex + 1) + ".",
        "PRESS R, SPACE, OR CLICK TO RETRY SECTOR",
        "#ff5566"
      );
    } else if (state.mode === "VICTORY") {
      drawOverlay(
        "EXTRACTION COMPLETE",
        "All 5 Sectors Cleared! Time: " + state.totalTime.toFixed(1) + "s  |  Score: " + state.score,
        "PRESS SPACE OR CLICK TO PLAY AGAIN",
        "#52f29b"
      );
    }
  }

  function handleActionTrigger() {
    if (state.mode === "TITLE" || state.mode === "VICTORY") {
      startGame();
    } else if (state.mode === "LEVEL_COMPLETE") {
      nextLevel();
    } else if (state.mode === "GAME_OVER") {
      retryLevel();
    }
  }

  window.addEventListener("keydown", function (e) {
    keys[e.code] = true;

    if (e.code === "Space" || e.code === "Enter") {
      if (state.mode !== "PLAYING") {
        e.preventDefault();
        handleActionTrigger();
      }
    } else if (e.code === "KeyR") {
      if (state.mode === "PLAYING" || state.mode === "GAME_OVER") {
        retryLevel();
      }
    }
  });

  window.addEventListener("keyup", function (e) {
    keys[e.code] = false;
  });

  canvas.addEventListener("click", function () {
    if (state.mode !== "PLAYING") {
      handleActionTrigger();
    }
  });

  function loop(now) {
    if (!state.lastTime) {
      state.lastTime = now;
    }
    const dt = Math.min((now - state.lastTime) / 1000, 0.05);
    state.lastTime = now;

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  initAmbientSpores();
  requestAnimationFrame(loop);
})();
