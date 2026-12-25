window.TLJ = window.TLJ || {};

/**
 * Phase 3 — Local PvPvE Layer:
 *  - AI Rival Squads (BRAVO, CHARLIE, DELTA) with clean ownerId / teamId (WebSocket-ready)
 *  - Armor (AP) damage absorption & respawn timers
 *  - Contested Supply Drop objective scoring
 *  - 6-Skill Tactical Loadout (Adrenaline Dash, Field Medkit, Frag Grenade, Sentry Turret, Thermal Scan, Ballistic Shield)
 *  - Live Tactical Canvas HUD: Scoreboard, Minimap/Radar, Kill Feed, 4-slot Skill Hotbar (Q, E, 3, 4)
 */
TLJ.ArenaPvP = (function () {
  const TEAMS = [
    { id: 0, name: "ALPHA", color: "#38bdf8" },
    { id: 1, name: "BRAVO", color: "#f97316" },
    { id: 2, name: "CHARLIE", color: "#22c55e" },
    { id: 3, name: "DELTA", color: "#c084fc" },
  ];

  const ALL_SKILLS = {
    dash:    { id: "dash",    name: "DASH",    cd: 5,  color: "#38bdf8" },
    medkit:  { id: "medkit",  name: "MEDKIT",  cd: 12, color: "#4ade80" },
    grenade: { id: "grenade", name: "FRAG",    cd: 9,  color: "#f97316" },
    turret:  { id: "turret",  name: "TURRET",  cd: 18, color: "#eab308" },
    scan:    { id: "scan",    name: "SCAN",    cd: 14, color: "#22d3ee" },
    shield:  { id: "shield",  name: "SHIELD",  cd: 10, color: "#818cf8" },
  };

  // Full 6-skill hotbar bound to Q, E, 3, 4, 5, 6
  let hotbar = ["dash", "medkit", "grenade", "turret", "scan", "shield"];
  let skillCds = { dash: 0, medkit: 0, grenade: 0, turret: 0, scan: 0, shield: 0 };

  let rivals = [];
  let grenades = [];
  let turrets = [];
  let arenaPickups = [];
  let pickupRespawnTimer = 0;
  let killFeed = [];
  let scores = [0, 0, 0, 0];
  let scoreAccum = [0, 0, 0, 0];
  let playerAP = 50;
  let playerMaxAP = 50;
  let playerRespawn = 0;
  let scanTimer = 0;
  let matchWinner = null; // null | teamId (first to 100 pts)
  const WIN_SCORE = 100;

  function spawnDefaultPickups() {
    arenaPickups = [
      { type: "health",  x: 680,  y: 660,  amount: 5,  r: 14, collected: false, respawn: 0 },
      { type: "ammo",    x: 1880, y: 660,  amount: 30, r: 14, collected: false, respawn: 0 },
      { type: "shield",  x: 680,  y: 1260, amount: 1,  r: 14, collected: false, respawn: 0 },
      { type: "crusher", x: 1880, y: 1260, amount: 1,  r: 14, collected: false, respawn: 0 },
      { type: "ammo",    x: 1280, y: 620,  amount: 30, r: 14, collected: false, respawn: 0 },
      { type: "health",  x: 1280, y: 1320, amount: 5,  r: 14, collected: false, respawn: 0 },
      { type: "shield",  x: 1000, y: 960,  amount: 1,  r: 14, collected: false, respawn: 0 },
      { type: "crusher", x: 1560, y: 960,  amount: 1,  r: 14, collected: false, respawn: 0 },
    ];
  }

  function reset(map) {
    rivals = [];
    grenades = [];
    turrets = [];
    killFeed = [];
    scores = [0, 0, 0, 0];
    scoreAccum = [0, 0, 0, 0];
    playerAP = 50;
    playerMaxAP = 50;
    playerRespawn = 0;
    scanTimer = 0;
    matchWinner = null;
    pickupRespawnTimer = 0;
    Object.keys(skillCds).forEach((k) => { skillCds[k] = 0; });
    spawnDefaultPickups();

    if (!map || !map.spawnZones) return;
    for (let i = 1; i < map.spawnZones.length; i++) {
      const sz = map.spawnZones[i];
      rivals.push({
        id: `rival_${i}`,
        ownerId: `bot_${i}`,
        teamId: sz.teamId,
        name: `${TEAMS[sz.teamId].name}-1`,
        color: sz.color,
        x: sz.x,
        y: sz.y,
        spawnX: sz.x,
        spawnY: sz.y,
        angle: 0,
        radius: 13,
        hp: 12,
        maxHp: 12,
        ap: 30,
        maxAp: 30,
        speed: 145,
        fireCd: 0.8,
        alive: true,
        respawnTimer: 0,
        hitFlash: 0,
      });
    }
  }

  function addKill(killer, victim, color) {
    killFeed.unshift({ text: `${killer} ✕ ${victim}`, color: color || "#e2e8f0", life: 5.0 });
    if (killFeed.length > 4) killFeed.pop();
  }

  function applyDamageToPlayer(player, rawDmg) {
    if (playerRespawn > 0 || player.hp <= 0) return;
    if (playerAP > 0) {
      const absorbed = Math.min(playerAP, rawDmg * 6);
      playerAP = Math.max(0, playerAP - absorbed);
      rawDmg = Math.max(0.5, rawDmg * 0.5);
    }
    player.hp = Math.max(0, player.hp - rawDmg);
    player.hurtFlash = 0.25;
    if (player.hp <= 0) {
      playerRespawn = 3.0;
      addKill("ARENA", "ALPHA-1", "#ef4444");
    }
  }

  function useSkillSlot(slotIdx, player, weaponSystem, map) {
    if (playerRespawn > 0 || player.hp <= 0) return false;
    const skillId = hotbar[slotIdx];
    const sk = ALL_SKILLS[skillId];
    if (!sk || skillCds[skillId] > 0) return false;

    skillCds[skillId] = sk.cd;
    if (skillId === "dash") {
      const dx = Math.cos(player.angle);
      const dy = Math.sin(player.angle);
      player.x += dx * 120;
      player.y += dy * 120;
      if (TLJ.Maps) TLJ.Maps.resolveCircleWalls(player, player.radius, map);
      weaponSystem.spawnImpact(player.x, player.y, "#38bdf8", 12);
    } else if (skillId === "medkit") {
      player.hp = Math.min(player.maxHp, player.hp + 5);
      playerAP = Math.min(playerMaxAP, playerAP + 15);
      weaponSystem.spawnImpact(player.x, player.y, "#4ade80", 14);
    } else if (skillId === "grenade") {
      grenades.push({
        x: player.x + Math.cos(player.angle) * 18,
        y: player.y + Math.sin(player.angle) * 18,
        vx: Math.cos(player.angle) * 340,
        vy: Math.sin(player.angle) * 340,
        timer: 1.0,
        ownerId: player.ownerId || "player_0",
        teamId: 0,
      });
    } else if (skillId === "turret") {
      turrets.push({
        x: player.x + Math.cos(player.angle) * 28,
        y: player.y + Math.sin(player.angle) * 28,
        angle: player.angle,
        life: 12,
        fireCd: 0.25,
        ownerId: player.ownerId || "player_0",
        teamId: 0,
      });
    } else if (skillId === "scan") {
      scanTimer = 5.0;
    } else if (skillId === "shield") {
      player.shieldActive = true;
      player.shieldTimer = 4.0;
      playerAP = Math.min(playerMaxAP, playerAP + 25);
    }
    if (TLJ.Audio && TLJ.Audio.pickup) TLJ.Audio.pickup("shield");
    return true;
  }

  function update(dt, player, weaponSystem, map) {
    if (!map || matchWinner !== null) return;

    // 0. Update Arena Pickups (Health, Ammo, Shield, Crusher)
    for (let i = 0; i < arenaPickups.length; i++) {
      const pk = arenaPickups[i];
      if (pk.collected) {
        pk.respawn -= dt;
        if (pk.respawn <= 0) pk.collected = false;
        continue;
      }
      if (player.hp > 0 && Math.hypot(player.x - pk.x, player.y - pk.y) <= player.radius + pk.r + 6) {
        pk.collected = true;
        pk.respawn = 14;
        if (pk.type === "health") {
          player.hp = Math.min(player.maxHp, player.hp + pk.amount);
          playerAP = Math.min(playerMaxAP, playerAP + 10);
          weaponSystem.spawnImpact(pk.x, pk.y, "#ef4444", 12);
          if (TLJ.UI && TLJ.UI.showToast) TLJ.UI.showToast("+5 HP / +10 AP", 1400);
        } else if (pk.type === "ammo") {
          player.ammo += pk.amount;
          weaponSystem.spawnImpact(pk.x, pk.y, "#fbbf24", 12);
          if (TLJ.UI && TLJ.UI.showToast) TLJ.UI.showToast(`+${pk.amount} AMMO`, 1400);
        } else if (pk.type === "shield") {
          player.shields = (player.shields || 0) + 1;
          player.shieldActive = true;
          player.shieldTimer = 5.0;
          playerAP = Math.min(playerMaxAP, playerAP + 20);
          weaponSystem.spawnImpact(pk.x, pk.y, "#4ade80", 14);
          if (TLJ.UI && TLJ.UI.showToast) TLJ.UI.showToast("SHIELD PICKUP — ACTIVATED!", 1600);
        } else if (pk.type === "crusher") {
          player.crushers = (player.crushers || 0) + 1;
          if (player.activateCrusher) player.activateCrusher();
          weaponSystem.spawnImpact(pk.x, pk.y, "#c084fc", 16);
          if (TLJ.UI && TLJ.UI.showToast) TLJ.UI.showToast("CRUSHER PICKUP — UNLEASHED!", 1600);
        }
        if (TLJ.Audio && TLJ.Audio.pickup) TLJ.Audio.pickup(pk.type === "health" ? "health" : "ammo");
      }
    }

    // 1. Skill cooldowns & scan timer
    Object.keys(skillCds).forEach((k) => { if (skillCds[k] > 0) skillCds[k] = Math.max(0, skillCds[k] - dt); });
    if (scanTimer > 0) scanTimer = Math.max(0, scanTimer - dt);

    // 2. Player respawn timer (never shoots while dead!)
    if (player.hp <= 0) {
      if (playerRespawn <= 0) playerRespawn = 3.0;
      playerRespawn -= dt;
      if (playerRespawn <= 0) {
        const sp = map.spawnZones[0] || { x: 180, y: 180 };
        player.x = sp.x;
        player.y = sp.y;
        player.hp = player.maxHp;
        playerAP = playerMaxAP;
        player.ammo = Math.max(player.ammo, 80);
        if (weaponSystem) weaponSystem.spawnImpact(player.x, player.y, "#38bdf8", 16);
      }
    }

    // 3. Player bullets hitting AI Rivals
    const zombies = TLJ.ArenaEntities ? TLJ.ArenaEntities.getActiveZombies() : [];
    if (weaponSystem && weaponSystem.bullets) {
      for (let bi = weaponSystem.bullets.length - 1; bi >= 0; bi--) {
        const b = weaponSystem.bullets[bi];
        for (let ri = 0; ri < rivals.length; ri++) {
          const r = rivals[ri];
          if (!r.alive || b.teamId === r.teamId) continue;
          if (Math.hypot(b.x - r.x, b.y - r.y) <= r.radius + b.radius) {
            let dmg = b.damage;
            if (r.ap > 0) {
              const abs = Math.min(r.ap, dmg * 5);
              r.ap = Math.max(0, r.ap - abs);
              dmg *= 0.55;
            }
            r.hp -= dmg;
            r.hitFlash = 0.14;
            weaponSystem.spawnImpact(b.x, b.y, r.color, 6);
            if (r.hp <= 0) {
              r.alive = false;
              r.respawnTimer = 4.5;
              const scorer = b.teamId === 0 ? "ALPHA-1" : TEAMS[b.teamId].name;
              scores[b.teamId] += 10;
              addKill(scorer, r.name, TEAMS[b.teamId].color);
              weaponSystem.spawnImpact(r.x, r.y, r.color, 20);
            }
            weaponSystem.bullets.splice(bi, 1);
            break;
          }
        }
      }
    }

    // 4. Update AI Rival Squads
    for (let i = 0; i < rivals.length; i++) {
      const r = rivals[i];
      if (!r.alive) {
        r.respawnTimer -= dt;
        if (r.respawnTimer <= 0) {
          r.alive = true; r.hp = r.maxHp; r.ap = r.maxAp;
          r.x = r.spawnX; r.y = r.spawnY;
        }
        continue;
      }
      if (r.hitFlash > 0) r.hitFlash -= dt;
      if (r.fireCd > 0) r.fireCd -= dt;

      // Move toward nearest Supply Drop objective
      const obj = map.objectives[i % map.objectives.length] || { x: 1280, y: 960 };
      const odx = obj.x - r.x;
      const ody = obj.y - r.y;
      const od = Math.hypot(odx, ody) || 1;
      if (od > 40) {
        r.x += (odx / od) * r.speed * dt;
        r.y += (ody / od) * r.speed * dt;
      }
      if (TLJ.Maps) TLJ.Maps.resolveCircleWalls(r, r.radius, map);

      // Acquire nearest target (zombie or player within 320px)
      let target = null;
      let bestD = 320;
      if (player.hp > 0 && playerRespawn <= 0) {
        const pd = Math.hypot(player.x - r.x, player.y - r.y);
        if (pd < bestD) { bestD = pd; target = { x: player.x, y: player.y, isPlayer: true }; }
      }
      for (let zi = 0; zi < zombies.length; zi++) {
        const z = zombies[zi];
        const zd = Math.hypot(z.x - r.x, z.y - r.y);
        if (zd < bestD) { bestD = zd; target = { x: z.x, y: z.y, isPlayer: false }; }
      }

      if (target) {
        r.angle = Math.atan2(target.y - r.y, target.x - r.x);
        if (r.fireCd <= 0 && weaponSystem) {
          r.fireCd = 1.15;
          weaponSystem.spawnBullet({
            x: r.x + Math.cos(r.angle) * 14,
            y: r.y + Math.sin(r.angle) * 14,
            angle: r.angle + (Math.random() - 0.5) * 0.14,
            speed: 580,
            damage: 0.9,
            radius: 3.5,
            color: r.color,
            glow: r.color,
            ownerId: r.ownerId,
            teamId: r.teamId,
          });
          if (target.isPlayer && bestD < 260) {
            // Simple direct pressure check for close rivals
          }
        }
      } else {
        r.angle = Math.atan2(ody, odx);
      }
    }

    // 5. Rival bullets hitting player
    if (weaponSystem && weaponSystem.bullets && player.hp > 0 && playerRespawn <= 0) {
      for (let bi = weaponSystem.bullets.length - 1; bi >= 0; bi--) {
        const b = weaponSystem.bullets[bi];
        if (b.teamId === 0) continue;
        if (Math.hypot(b.x - player.x, b.y - player.y) <= player.radius + b.radius) {
          applyDamageToPlayer(player, b.damage);
          weaponSystem.spawnImpact(b.x, b.y, "#ef4444", 5);
          weaponSystem.bullets.splice(bi, 1);
        }
      }
    }

    // 6. Frag Grenades
    for (let i = grenades.length - 1; i >= 0; i--) {
      const g = grenades[i];
      g.timer -= dt;
      g.x += g.vx * dt; g.y += g.vy * dt;
      g.vx *= 0.92; g.vy *= 0.92;
      if (TLJ.Maps && TLJ.Maps.pointInWall(g.x, g.y, map)) { g.vx *= -0.3; g.vy *= -0.3; }
      if (g.timer <= 0) {
        weaponSystem.spawnImpact(g.x, g.y, "#f97316", 26);
        if (TLJ.Audio && TLJ.Audio.explosion) TLJ.Audio.explosion();
        // Damage zombies & rivals within 115px
        for (let zi = 0; zi < zombies.length; zi++) {
          const z = zombies[zi];
          if (Math.hypot(z.x - g.x, z.y - g.y) <= 115) {
            z.hp -= 6; z.hitFlash = 0.2;
            if (z.hp <= 0) { z.active = false; scores[0] += 3; }
          }
        }
        for (let ri = 0; ri < rivals.length; ri++) {
          const r = rivals[ri];
          if (r.alive && Math.hypot(r.x - g.x, r.y - g.y) <= 115) {
            r.hp -= 6; r.hitFlash = 0.2;
            if (r.hp <= 0) {
              r.alive = false; r.respawnTimer = 4.5;
              scores[0] += 10; addKill("ALPHA-1 [FRAG]", r.name, "#38bdf8");
            }
          }
        }
        grenades.splice(i, 1);
      }
    }

    // 7. Sentry Turrets
    for (let i = turrets.length - 1; i >= 0; i--) {
      const t = turrets[i];
      t.life -= dt; t.fireCd -= dt;
      if (t.life <= 0) { turrets.splice(i, 1); continue; }
      let best = null, bd = 300;
      for (let zi = 0; zi < zombies.length; zi++) {
        const z = zombies[zi];
        const d = Math.hypot(z.x - t.x, z.y - t.y);
        if (d < bd) { bd = d; best = z; }
      }
      for (let ri = 0; ri < rivals.length; ri++) {
        const r = rivals[ri];
        if (!r.alive) continue;
        const d = Math.hypot(r.x - t.x, r.y - t.y);
        if (d < bd) { bd = d; best = r; }
      }
      if (best) {
        t.angle = Math.atan2(best.y - t.y, best.x - t.x);
        if (t.fireCd <= 0) {
          t.fireCd = 0.35;
          weaponSystem.spawnBullet({
            x: t.x + Math.cos(t.angle) * 14, y: t.y + Math.sin(t.angle) * 14,
            angle: t.angle, speed: 680, damage: 1, radius: 3, color: "#eab308", glow: "rgba(234,179,8,0.6)",
            ownerId: t.ownerId, teamId: t.teamId,
          });
        }
      }
    }

    // 8. Contested Supply Drop objective scoring (+1 pt/sec inside ring)
    for (let oi = 0; oi < map.objectives.length; oi++) {
      const obj = map.objectives[oi];
      if (player.hp > 0 && Math.hypot(player.x - obj.x, player.y - obj.y) <= obj.radius) {
        scoreAccum[0] += dt;
        if (scoreAccum[0] >= 1) { scoreAccum[0] -= 1; scores[0] += 1; }
      }
      for (let ri = 0; ri < rivals.length; ri++) {
        const r = rivals[ri];
        if (r.alive && Math.hypot(r.x - obj.x, r.y - obj.y) <= obj.radius) {
          scoreAccum[r.teamId] += dt;
          if (scoreAccum[r.teamId] >= 1) { scoreAccum[r.teamId] -= 1; scores[r.teamId] += 1; }
        }
      }
    }

    // 9. Fade kill feed & check match win condition (first squad to WIN_SCORE)
    for (let i = killFeed.length - 1; i >= 0; i--) {
      killFeed[i].life -= dt;
      if (killFeed[i].life <= 0) killFeed.splice(i, 1);
    }
    for (let ti = 0; ti < scores.length; ti++) {
      if (scores[ti] >= WIN_SCORE) { matchWinner = ti; break; }
    }
  }

  function renderWorld(ctx, camera) {
    // 0. Glowing Arena Pickups (Health, Ammo, Shield, Crusher)
    const now = (typeof performance !== "undefined" ? performance.now() : Date.now()) * 0.004;
    for (let i = 0; i < arenaPickups.length; i++) {
      const pk = arenaPickups[i];
      if (pk.collected || !camera.isCircleVisible(pk.x, pk.y, 26, 20)) continue;
      const pulse = 0.65 + 0.35 * Math.sin(now + i);
      const color = pk.type === "health" ? "#ef4444" : pk.type === "ammo" ? "#fbbf24" : pk.type === "shield" ? "#4ade80" : "#c084fc";
      const label = pk.type === "health" ? "+" : pk.type === "ammo" ? "≡" : pk.type === "shield" ? "🛡" : "✦";
      ctx.save();
      ctx.translate(pk.x, pk.y);
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.18 * pulse;
      ctx.beginPath(); ctx.arc(0, 0, pk.r + 10, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#0f172a"; ctx.strokeStyle = color; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, 0, pk.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = color; ctx.font = "800 13px -apple-system, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(label, 0, 0.5);
      ctx.restore();
    }
    // Rivals
    for (let i = 0; i < rivals.length; i++) {
      const r = rivals[i];
      if (!r.alive || !camera.isCircleVisible(r.x, r.y, 28, 30)) continue;
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.strokeStyle = r.color; ctx.lineWidth = 2; ctx.globalAlpha = 0.7;
      ctx.beginPath(); ctx.arc(0, 0, r.radius + 6, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.rotate(r.angle);
      ctx.fillStyle = r.hitFlash > 0 ? "#fff" : "#334155";
      ctx.strokeStyle = "#0b0f17"; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.ellipse(0, 0, 9.5, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = r.color; ctx.fillRect(-3, -11, 5, 4); ctx.fillRect(-3, 7, 5, 4);
      ctx.fillStyle = "#0f172a"; ctx.fillRect(6, -2, 13, 4);
      ctx.fillStyle = "#e8be9e"; ctx.beginPath(); ctx.arc(1, 0, 6.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();

      ctx.fillStyle = "rgba(0,0,0,0.65)";
      ctx.fillRect(r.x - 16, r.y - 24, 32, 4);
      ctx.fillStyle = r.color;
      ctx.fillRect(r.x - 16, r.y - 24, 32 * Math.max(0, r.hp / r.maxHp), 4);
      ctx.font = "800 9px -apple-system, sans-serif";
      ctx.textAlign = "center"; ctx.fillStyle = r.color;
      ctx.fillText(r.name, r.x, r.y - 28);
    }

    // Grenades
    for (let i = 0; i < grenades.length; i++) {
      const g = grenades[i];
      ctx.fillStyle = "#f97316";
      ctx.beginPath(); ctx.arc(g.x, g.y, 5, 0, Math.PI * 2); ctx.fill();
    }

    // Sentry Turrets
    for (let i = 0; i < turrets.length; i++) {
      const t = turrets[i];
      ctx.save(); ctx.translate(t.x, t.y);
      ctx.fillStyle = "#334155"; ctx.strokeStyle = "#eab308"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.rotate(t.angle);
      ctx.fillStyle = "#eab308"; ctx.fillRect(4, -2.5, 13, 5);
      ctx.restore();
    }
  }

  function renderHUD(ctx, viewW, viewH, map, player) {
    // 1. Top-left Tactical Scoreboard, HP Bar, AP Bar & Ammo/Powerups
    ctx.save();
    ctx.fillStyle = "rgba(8, 12, 18, 0.84)";
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(14, 14, 260, 114, 8); ctx.fill(); ctx.stroke();
    ctx.font = "800 10px -apple-system, sans-serif"; ctx.fillStyle = "#94a3b8";
    ctx.fillText(`PVPVE ARENA — FIRST TO ${WIN_SCORE}`, 24, 30);
    for (let i = 0; i < TEAMS.length; i++) {
      ctx.fillStyle = TEAMS[i].color;
      ctx.fillText(`${TEAMS[i].name}: ${scores[i]}`, 24 + (i % 2) * 120, 48 + Math.floor(i / 2) * 14);
    }
    // HP Health Bar
    ctx.fillStyle = "#1e293b"; ctx.fillRect(24, 70, 240, 9);
    ctx.fillStyle = "#ef4444"; ctx.fillRect(24, 70, 240 * Math.max(0, player.hp / Math.max(1, player.maxHp)), 9);
    ctx.fillStyle = "#f8fafc"; ctx.font = "700 8.5px -apple-system, sans-serif";
    ctx.fillText(`HP ${Math.ceil(player.hp)}/${player.maxHp}`, 28, 77.5);
    // AP Armor Bar
    ctx.fillStyle = "#1e293b"; ctx.fillRect(24, 84, 240, 9);
    ctx.fillStyle = "#38bdf8"; ctx.fillRect(24, 84, 240 * (playerAP / playerMaxAP), 9);
    ctx.fillStyle = "#0f172a";
    ctx.fillText(`AP ${Math.ceil(playerAP)}/${playerMaxAP}`, 28, 91.5);
    // Ammo + Shield + Crusher Readout
    ctx.font = "800 10px -apple-system, sans-serif";
    ctx.fillStyle = "#fbbf24"; ctx.fillText(`AMMO: ${player.ammo}`, 24, 114);
    ctx.fillStyle = "#4ade80"; ctx.fillText(`🛡 ${player.shields || 0}`, 132, 114);
    ctx.fillStyle = "#c084fc"; ctx.fillText(`✦ ${player.crushers || 0}`, 196, 114);
    ctx.restore();

    // 2. Top-right Minimap / Radar (160x120)
    const mw = 160, mh = 120, mx = viewW - mw - 14, my = 62;
    const sx = mw / map.worldW, sy = mh / map.worldH;
    ctx.save();
    ctx.fillStyle = "rgba(8, 12, 18, 0.82)";
    ctx.strokeStyle = scanTimer > 0 ? "#22d3ee" : "rgba(255,255,255,0.18)";
    ctx.lineWidth = scanTimer > 0 ? 2 : 1;
    ctx.fillRect(mx, my, mw, mh); ctx.strokeRect(mx, my, mw, mh);
    ctx.fillStyle = "rgba(100,116,139,0.5)";
    for (let i = 0; i < map.buildings.length; i++) {
      const b = map.buildings[i];
      ctx.fillRect(mx + b.x * sx, my + b.y * sy, b.w * sx, b.h * sy);
    }
    for (let i = 0; i < map.objectives.length; i++) {
      const o = map.objectives[i];
      ctx.fillStyle = "#FF3B30";
      ctx.beginPath(); ctx.arc(mx + o.x * sx, my + o.y * sy, 3.2, 0, Math.PI * 2); ctx.fill();
    }
    const zombies = TLJ.ArenaEntities ? TLJ.ArenaEntities.getActiveZombies() : [];
    ctx.fillStyle = scanTimer > 0 ? "#22d3ee" : "rgba(163, 230, 53, 0.8)";
    for (let i = 0; i < zombies.length; i++) {
      ctx.fillRect(mx + zombies[i].x * sx - 1.5, my + zombies[i].y * sy - 1.5, 3, 3);
    }
    for (let i = 0; i < rivals.length; i++) {
      if (!rivals[i].alive) continue;
      ctx.fillStyle = rivals[i].color;
      ctx.beginPath(); ctx.arc(mx + rivals[i].x * sx, my + rivals[i].y * sy, 2.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.arc(mx + player.x * sx, my + player.y * sy, 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // 3. Kill Feed (below minimap)
    ctx.save();
    ctx.font = "700 11px -apple-system, sans-serif";
    ctx.textAlign = "right";
    for (let i = 0; i < killFeed.length; i++) {
      const k = killFeed[i];
      ctx.globalAlpha = Math.min(1, k.life);
      ctx.fillStyle = k.color;
      ctx.fillText(k.text, viewW - 16, my + mh + 18 + i * 16);
    }
    ctx.restore();

    // 4. Bottom-center 6-Slot Tactical Skill Hotbar (Q, E, 3, 4, 5, 6)
    const keys = ["Q", "E", "3", "4", "5", "6"];
    const slotW = 62, slotH = 42, gap = 7;
    const totalW = hotbar.length * slotW + (hotbar.length - 1) * gap;
    const hx = (viewW - totalW) / 2, hy = viewH - slotH - 14;
    ctx.save();
    for (let i = 0; i < hotbar.length; i++) {
      const sk = ALL_SKILLS[hotbar[i]];
      const cd = skillCds[sk.id] || 0;
      const sx0 = hx + i * (slotW + gap);
      ctx.fillStyle = cd > 0 ? "rgba(15, 23, 42, 0.72)" : "rgba(15, 23, 42, 0.9)";
      ctx.strokeStyle = cd > 0 ? "rgba(255,255,255,0.16)" : sk.color;
      ctx.lineWidth = cd > 0 ? 1 : 2;
      ctx.beginPath(); ctx.roundRect(sx0, hy, slotW, slotH, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#94a3b8"; ctx.font = "700 9px -apple-system, sans-serif"; ctx.textAlign = "left";
      ctx.fillText(keys[i], sx0 + 6, hy + 13);
      ctx.fillStyle = cd > 0 ? "#64748b" : "#f8fafc";
      ctx.font = "800 10px -apple-system, sans-serif"; ctx.textAlign = "center";
      ctx.fillText(cd > 0 ? cd.toFixed(1) + "s" : sk.name, sx0 + slotW / 2, hy + 30);
    }
    ctx.restore();

    // 5. Eliminated / Respawn Banner or Match Winner Overlay
    if (matchWinner !== null) {
      const won = matchWinner === 0;
      ctx.save();
      ctx.fillStyle = "rgba(8, 10, 14, 0.8)";
      ctx.fillRect(0, viewH / 2 - 58, viewW, 116);
      ctx.fillStyle = won ? "#4ade80" : TEAMS[matchWinner].color;
      ctx.font = "800 28px -apple-system, sans-serif"; ctx.textAlign = "center";
      ctx.fillText(won ? "VICTORY — SQUAD ALPHA WINS!" : `${TEAMS[matchWinner].name} WINS THE ARENA`, viewW / 2, viewH / 2 - 8);
      ctx.fillStyle = "#e2e8f0"; ctx.font = "700 13px -apple-system, sans-serif";
      ctx.fillText("Press R to Play Again  •  Esc for Menu", viewW / 2, viewH / 2 + 26);
      ctx.restore();
    } else if (player.hp <= 0) {
      ctx.save();
      ctx.fillStyle = "rgba(8, 10, 14, 0.65)";
      ctx.fillRect(0, viewH / 2 - 42, viewW, 84);
      ctx.fillStyle = "#f87171"; ctx.font = "800 22px -apple-system, sans-serif"; ctx.textAlign = "center";
      ctx.fillText(`ELIMINATED — RESPAWNING IN ${Math.max(0, playerRespawn).toFixed(1)}s`, viewW / 2, viewH / 2 + 7);
      ctx.restore();
    }
  }

  return {
    reset,
    update,
    useSkillSlot,
    renderWorld,
    renderHUD,
    getScores: () => scores.slice(),
    getRivals: () => rivals,
    ALL_SKILLS,
  };
})();
