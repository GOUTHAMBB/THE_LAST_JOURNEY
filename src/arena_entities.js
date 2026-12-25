window.TLJ = window.TLJ || {};

/**
 * Phase 2 — PvP Arena Entities:
 *  - 3 Distinct Zombie Classes (Sprinter, Brute, Toxic Spitter) with object pooling
 *  - Acid AoE cover-denial pools
 *  - Human Survivor team visuals (armband, outline, nameplate)
 *  - Non-blocking Video Overlay hook (ready for future assets/videos/*.mp4|webm)
 */
TLJ.ArenaEntities = (function () {
  const MAX_ZOMBIES = 28;
  const MAX_ACID_POOLS = 16;
  const MAX_SPITS = 20;

  const zombiePool = [];
  const acidPools = [];
  const spitPool = [];
  let spawnTimer = 1.2;
  let nextId = 1;

  for (let i = 0; i < MAX_ZOMBIES; i++) {
    zombiePool.push({
      active: false, id: 0, kind: "sprinter",
      x: 0, y: 0, vx: 0, vy: 0, angle: 0,
      radius: 13, hp: 2, maxHp: 2, speed: 140,
      armorMult: 1, flankSign: 1,
      attackCd: 0, hitFlash: 0, animTime: 0,
      // Brute charge state
      chargeState: "idle", chargeTimer: 0, chargeAngle: 0,
    });
  }
  for (let i = 0; i < MAX_ACID_POOLS; i++) {
    acidPools.push({ active: false, x: 0, y: 0, r: 46, life: 0, maxLife: 5.5, dmgTick: 0 });
  }
  for (let i = 0; i < MAX_SPITS; i++) {
    spitPool.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, life: 0 });
  }

  function reset() {
    for (let i = 0; i < zombiePool.length; i++) zombiePool[i].active = false;
    for (let i = 0; i < acidPools.length; i++) acidPools[i].active = false;
    for (let i = 0; i < spitPool.length; i++) spitPool[i].active = false;
    spawnTimer = 1.0;
  }

  function getActiveZombies() {
    const list = [];
    for (let i = 0; i < zombiePool.length; i++) {
      if (zombiePool[i].active) list.push(zombiePool[i]);
    }
    return list;
  }

  function spawnZombie(kind, x, y) {
    let slot = null;
    for (let i = 0; i < zombiePool.length; i++) {
      if (!zombiePool[i].active) { slot = zombiePool[i]; break; }
    }
    if (!slot) return null;

    slot.active = true;
    slot.id = nextId++;
    slot.kind = kind;
    slot.x = x;
    slot.y = y;
    slot.vx = 0;
    slot.vy = 0;
    slot.angle = 0;
    slot.flankSign = Math.random() > 0.5 ? 1 : -1;
    slot.attackCd = 0.6;
    slot.hitFlash = 0;
    slot.animTime = Math.random() * 6;
    slot.chargeState = "idle";
    slot.chargeTimer = 0;

    if (kind === "sprinter") {
      slot.radius = 12;
      slot.hp = slot.maxHp = 2;
      slot.speed = 152;
      slot.armorMult = 1.0;
    } else if (kind === "brute") {
      slot.radius = 22;
      slot.hp = slot.maxHp = 10;
      slot.speed = 76;
      slot.armorMult = 0.5; // 50% armored body resistance
    } else {
      // spitter
      slot.radius = 14;
      slot.hp = slot.maxHp = 4;
      slot.speed = 92;
      slot.armorMult = 1.0;
    }
    return slot;
  }

  function spawnInitialWave(map) {
    reset();
    if (!map || !map.zombieSpawns || map.zombieSpawns.length === 0) return;
    // Place an immediate readable mix near the central intersection so players test all 3 classes right away
    spawnZombie("sprinter", 1220, 620);
    spawnZombie("sprinter", 1360, 620);
    spawnZombie("brute", 1280, 1180);
    spawnZombie("spitter", 1500, 740);
    spawnZombie("spitter", 1040, 1120);
    spawnZombie("sprinter", 920, 920);
  }

  function spawnAcidPool(x, y, radius = 48) {
    for (let i = 0; i < acidPools.length; i++) {
      const p = acidPools[i];
      if (!p.active) {
        p.active = true;
        p.x = x; p.y = y; p.r = radius;
        p.maxLife = 5.5; p.life = 5.5; p.dmgTick = 0.2;
        return;
      }
    }
  }

  function update(dt, player, weaponSystem, map) {
    if (!map) return;

    // 1. Dynamic perimeter spawning (keeps ~10 active zombies)
    const activeCount = zombiePool.reduce((n, z) => n + (z.active ? 1 : 0), 0);
    spawnTimer -= dt;
    if (spawnTimer <= 0 && activeCount < 12 && map.zombieSpawns && map.zombieSpawns.length > 0) {
      spawnTimer = 4.2;
      const node = map.zombieSpawns[Math.floor(Math.random() * map.zombieSpawns.length)];
      const roll = Math.random();
      const kind = roll < 0.5 ? "sprinter" : roll < 0.78 ? "spitter" : "brute";
      spawnZombie(kind, node.x, node.y);
    }

    // 2. Check player bullets against active arena zombies
    if (weaponSystem && weaponSystem.bullets) {
      for (let bi = weaponSystem.bullets.length - 1; bi >= 0; bi--) {
        const b = weaponSystem.bullets[bi];
        let removed = false;
        for (let zi = 0; zi < zombiePool.length; zi++) {
          const z = zombiePool[zi];
          if (!z.active) continue;
          const d = Math.hypot(b.x - z.x, b.y - z.y);
          if (d <= z.radius + b.radius) {
            const dmg = b.damage * z.armorMult;
            z.hp -= dmg;
            z.hitFlash = 0.14;
            // Brute armor sparks visibly in pale blue-silver
            const sparkColor = z.kind === "brute" ? "#cbd5e1" : z.kind === "spitter" ? "#a3e635" : "#ef4444";
            weaponSystem.spawnImpact(b.x, b.y, sparkColor, z.kind === "brute" ? 7 : 5);
            if (z.hp <= 0) {
              z.active = false;
              weaponSystem.spawnImpact(z.x, z.y, sparkColor, 16);
              if (TLJ.Audio && TLJ.Audio.zombieDeath) TLJ.Audio.zombieDeath();
            } else if (TLJ.Audio && TLJ.Audio.impact) {
              TLJ.Audio.impact();
            }
            if (!b.pierce) {
              weaponSystem.bullets.splice(bi, 1);
              removed = true;
              break;
            }
          }
        }
        if (removed) continue;
      }
    }

    // 3. Update zombie behaviors
    for (let i = 0; i < zombiePool.length; i++) {
      const z = zombiePool[i];
      if (!z.active) continue;
      z.animTime += dt;
      if (z.hitFlash > 0) z.hitFlash -= dt;
      if (z.attackCd > 0) z.attackCd -= dt;

      const dx = player.x - z.x;
      const dy = player.y - z.y;
      const dist = Math.hypot(dx, dy) || 1;
      const baseAngle = Math.atan2(dy, dx);

      if (z.kind === "sprinter") {
        // Flanking pathfinding offset when mid-range
        const flankOffset = dist > 70 && dist < 340 ? z.flankSign * 0.42 : 0;
        z.angle = baseAngle + flankOffset;
        z.x += Math.cos(z.angle) * z.speed * dt;
        z.y += Math.sin(z.angle) * z.speed * dt;
      } else if (z.kind === "brute") {
        if (z.chargeState === "windup") {
          z.chargeTimer -= dt;
          if (z.chargeTimer <= 0) {
            z.chargeState = "charging";
            z.chargeTimer = 0.55;
          }
        } else if (z.chargeState === "charging") {
          z.chargeTimer -= dt;
          z.x += Math.cos(z.chargeAngle) * 320 * dt;
          z.y += Math.sin(z.chargeAngle) * 320 * dt;
          if (z.chargeTimer <= 0) {
            z.chargeState = "idle";
            z.attackCd = 3.2;
          }
        } else {
          z.angle = baseAngle;
          z.x += Math.cos(z.angle) * z.speed * dt;
          z.y += Math.sin(z.angle) * z.speed * dt;
          if (dist < 240 && z.attackCd <= 0) {
            z.chargeState = "windup";
            z.chargeTimer = 0.65;
            z.chargeAngle = baseAngle;
          }
        }
      } else {
        // Toxic Spitter: holds mid-range (~220-300px) and lobs acid pools
        z.angle = baseAngle;
        if (dist > 290) {
          z.x += Math.cos(baseAngle) * z.speed * dt;
          z.y += Math.sin(baseAngle) * z.speed * dt;
        } else if (dist < 160) {
          z.x -= Math.cos(baseAngle) * z.speed * 0.7 * dt;
          z.y -= Math.sin(baseAngle) * z.speed * 0.7 * dt;
        }
        if (dist <= 340 && z.attackCd <= 0) {
          z.attackCd = 3.4;
          for (let si = 0; si < spitPool.length; si++) {
            const s = spitPool[si];
            if (!s.active) {
              s.active = true;
              s.x = z.x; s.y = z.y;
              const spd = 280;
              s.vx = (dx / dist) * spd;
              s.vy = (dy / dist) * spd;
              s.tx = player.x; s.ty = player.y;
              s.life = Math.min(1.2, dist / spd);
              break;
            }
          }
        }
      }

      if (TLJ.Maps) TLJ.Maps.resolveCircleWalls(z, z.radius, map);

      // Melee contact damage to player
      const cd = Math.hypot(player.x - z.x, player.y - z.y);
      if (cd < z.radius + player.radius && z.attackCd <= 0) {
        if (z.kind !== "spitter") {
          const dmg = z.kind === "brute" ? 2 : 1;
          if (player.takeDamage) player.takeDamage(dmg, z.angle);
          z.attackCd = z.kind === "brute" ? 1.1 : 0.9;
        }
      }
    }

    // 4. Update spitter projectiles
    for (let i = 0; i < spitPool.length; i++) {
      const s = spitPool[i];
      if (!s.active) continue;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      if (s.life <= 0 || (TLJ.Maps && TLJ.Maps.pointInWall(s.x, s.y, map))) {
        s.active = false;
        spawnAcidPool(s.x, s.y, 48);
      }
    }

    // 5. Update temporary AoE acid pools
    for (let i = 0; i < acidPools.length; i++) {
      const p = acidPools[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.dmgTick -= dt;
      if (p.dmgTick <= 0 && Math.hypot(player.x - p.x, player.y - p.y) < p.r + player.radius * 0.6) {
        p.dmgTick = 1.0;
        if (player.takeDamage) player.takeDamage(1, 0);
      }
    }
  }

  function render(ctx, camera, time) {
    // 1. Acid AoE pools (under characters)
    for (let i = 0; i < acidPools.length; i++) {
      const p = acidPools[i];
      if (!p.active || !camera.isCircleVisible(p.x, p.y, p.r, 20)) continue;
      const a = Math.min(1, p.life / 1.4) * 0.52;
      ctx.save();
      const g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.r);
      g.addColorStop(0, `rgba(132, 204, 22, ${a})`);
      g.addColorStop(0.75, `rgba(77, 124, 15, ${a * 0.7})`);
      g.addColorStop(1, "rgba(77, 124, 15, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      // Bubbling toxic specks
      ctx.fillStyle = `rgba(217, 249, 157, ${a * 0.9})`;
      for (let b = 0; b < 4; b++) {
        const ang = time * 1.4 + b * 1.57;
        const br = p.r * 0.45 * (0.6 + 0.4 * Math.sin(time * 3 + b));
        ctx.beginPath();
        ctx.arc(p.x + Math.cos(ang) * br, p.y + Math.sin(ang) * br, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 2. Spitter glob projectiles
    for (let i = 0; i < spitPool.length; i++) {
      const s = spitPool[i];
      if (!s.active || !camera.isCircleVisible(s.x, s.y, 12, 20)) continue;
      ctx.fillStyle = "#a3e635";
      ctx.beginPath();
      ctx.arc(s.x, s.y, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. 3 Distinct Zombie Classes
    for (let i = 0; i < zombiePool.length; i++) {
      const z = zombiePool[i];
      if (!z.active || !camera.isCircleVisible(z.x, z.y, z.radius + 20, 40)) continue;
      const stride = Math.sin(z.animTime * (z.kind === "sprinter" ? 13 : 6)) * 3.5;

      ctx.save();
      ctx.translate(z.x, z.y);

      // Brute charge telegraph lane
      if (z.kind === "brute" && z.chargeState === "windup") {
        ctx.save();
        ctx.rotate(z.chargeAngle);
        ctx.fillStyle = "rgba(239, 68, 68, 0.22)";
        ctx.fillRect(0, -18, 175, 36);
        ctx.strokeStyle = "rgba(248, 113, 113, 0.7)";
        ctx.lineWidth = 2;
        ctx.strokeRect(0, -18, 175, 36);
        ctx.restore();
      }

      // Shadow
      ctx.fillStyle = "rgba(0, 0, 0, 0.42)";
      ctx.beginPath();
      ctx.ellipse(0, 5, z.radius * 1.05, z.radius * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(z.angle);
      if (z.kind === "sprinter") {
        // Lean fast flanking body + reaching claws
        ctx.strokeStyle = "#dc2626";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(2, -7); ctx.lineTo(15 + stride, -9);
        ctx.moveTo(2, 7); ctx.lineTo(15 - stride, 9);
        ctx.stroke();
        ctx.fillStyle = z.hitFlash > 0 ? "#fff" : "#991b1b";
        ctx.strokeStyle = "#0b0f17";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, 0, 10, 8, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#fca5a5";
        ctx.beginPath(); ctx.arc(4, 0, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (z.kind === "brute") {
        // Massive armored hulk with bolted steel shoulder plates
        ctx.fillStyle = z.hitFlash > 0 ? "#fff" : "#3f3f46";
        ctx.strokeStyle = "#0b0f17";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(0, 0, 19, 22, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#71717a";
        ctx.fillRect(-10, -24, 18, 8); ctx.strokeRect(-10, -24, 18, 8);
        ctx.fillRect(-10, 16, 18, 8); ctx.strokeRect(-10, 16, 18, 8);
        ctx.fillStyle = "#f97316";
        ctx.beginPath(); ctx.arc(9, -6, 3, 0, Math.PI * 2); ctx.arc(9, 6, 3, 0, Math.PI * 2); ctx.fill();
      } else {
        // Toxic Spitter with glowing lime acid sac
        ctx.fillStyle = z.hitFlash > 0 ? "#fff" : "#365314";
        ctx.strokeStyle = "#0b0f17";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(0, 0, 12, 13, 0, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#a3e635";
        ctx.beginPath(); ctx.arc(-6, -5, 5.5, 0, Math.PI * 2); ctx.arc(-6, 5, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#d9f99d";
        ctx.beginPath(); ctx.arc(7, 0, 4.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();

      // Tiny overhead HP bar (when damaged or Brute)
      if (z.hp < z.maxHp || z.kind === "brute") {
        const bw = z.kind === "brute" ? 38 : 24;
        ctx.fillStyle = "rgba(0,0,0,0.65)";
        ctx.fillRect(z.x - bw / 2, z.y - z.radius - 10, bw, 4);
        ctx.fillStyle = z.kind === "spitter" ? "#a3e635" : z.kind === "brute" ? "#f97316" : "#ef4444";
        ctx.fillRect(z.x - bw / 2, z.y - z.radius - 10, bw * Math.max(0, z.hp / z.maxHp), 4);
      }
    }
  }

  /**
   * Renders team ring, armband accent, and nameplate around a human survivor
   * (used for the local player in PvP Arena and future rival squads in Phase 3).
   */
  function renderSurvivorBadge(ctx, entity, teamColor = "#38bdf8", label = "ALPHA-1") {
    ctx.save();
    ctx.translate(entity.x, entity.y);
    ctx.strokeStyle = teamColor;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, entity.radius + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 0.9;
    ctx.font = "800 9px -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = teamColor;
    ctx.fillText(label, 0, -entity.radius - 12);
    ctx.restore();
  }

  return {
    reset,
    spawnZombie,
    spawnInitialWave,
    getActiveZombies,
    update,
    render,
    renderSurvivorBadge,
  };
})();

/**
 * Reusable non-blocking Video Overlay hook for future assets/videos/*.mp4|.webm clips.
 * Does NOT freeze game physics when used in PvP Arena mode.
 */
TLJ.VideoOverlay = (function () {
  let overlayEl = null;
  let videoEl = null;

  function play(src, opts = {}) {
    if (!src || typeof document === "undefined") {
      if (opts.onEnd) opts.onEnd();
      return;
    }
    if (!overlayEl) {
      overlayEl = document.createElement("div");
      overlayEl.style.cssText = "position:fixed;inset:0;z-index:5000;background:rgba(5,7,12,0.92);display:flex;align-items:center;justify-content:center;flex-direction:column;gap:12px;";
      videoEl = document.createElement("video");
      videoEl.style.cssText = "max-width:92vw;max-height:78vh;border-radius:10px;border:1px solid rgba(255,255,255,0.18);";
      videoEl.playsInline = true;
      const controls = document.createElement("div");
      controls.style.cssText = "display:flex;gap:10px;";
      const muteBtn = document.createElement("button");
      muteBtn.textContent = "MUTE / UNMUTE";
      muteBtn.className = "btn secondary small";
      muteBtn.onclick = () => { videoEl.muted = !videoEl.muted; };
      const skipBtn = document.createElement("button");
      skipBtn.textContent = "SKIP →";
      skipBtn.className = "btn primary small";
      skipBtn.onclick = () => stop(opts.onEnd);
      controls.appendChild(muteBtn);
      controls.appendChild(skipBtn);
      overlayEl.appendChild(videoEl);
      overlayEl.appendChild(controls);
      document.body.appendChild(overlayEl);
    }
    videoEl.src = src;
    videoEl.muted = !!opts.muted;
    videoEl.onended = () => stop(opts.onEnd);
    videoEl.onerror = () => stop(opts.onEnd); // Graceful skip if file not added yet
    overlayEl.style.display = "flex";
    videoEl.play().catch(() => stop(opts.onEnd));
  }

  function stop(cb) {
    if (videoEl) { videoEl.pause(); videoEl.removeAttribute("src"); }
    if (overlayEl) overlayEl.style.display = "none";
    if (cb) cb();
  }

  return { play, stop };
})();
