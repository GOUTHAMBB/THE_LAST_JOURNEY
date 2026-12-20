window.TLJ = window.TLJ || {};

TLJ.Enemies = (function () {
  let nextEnemyId = 1;
  const deathAnims = [];

  function resetEffects() {
    deathAnims.length = 0;
  }

  function createEnemy(type, x, y, stage, bossConfig = null) {
    const speedScale = 1 + Math.min(0.65, (stage - 1) * 0.012);

    if (type === "green") {
      return {
        id: nextEnemyId++,
        type: "green",
        x, y,
        homeX: x, homeY: y,
        radius: 10,
        speed: 68 * speedScale,
        hp: 1, maxHp: 1,
        shield: 0, maxShield: 0,
        damage: 1,
        hitFlash: 0, attackCooldown: 0,
        // Hidden detection zone (NEVER rendered visually!)
        state: "idle",
        detectionRadius: 180,
        loseSightTimer: 0,
        patrolPhase: Math.random() * Math.PI * 2,
        dead: false,
        color: "#22c55e",
      };
    }

    if (type === "blue") {
      return {
        id: nextEnemyId++,
        type: "blue",
        x, y,
        homeX: x, homeY: y,
        radius: 11.5,
        speed: 86 * speedScale,
        hp: 2, maxHp: 2,
        shield: 0, maxShield: 0,
        damage: 1,
        hitFlash: 0, attackCooldown: 0,
        state: "idle",
        detectionRadius: 240,
        loseSightTimer: 0,
        patrolPhase: Math.random() * Math.PI * 2,
        dead: false,
        color: "#3b82f6",
      };
    }

    if (type === "orange") {
      return {
        id: nextEnemyId++,
        type: "orange",
        x, y,
        homeX: x, homeY: y,
        radius: 12.5,
        speed: 62 * speedScale,
        hp: 1, maxHp: 1,
        shield: 2, maxShield: 2,
        damage: 1,
        hitFlash: 0, attackCooldown: 0,
        state: "idle",
        detectionRadius: 200,
        loseSightTimer: 0,
        patrolPhase: Math.random() * Math.PI * 2,
        dead: false,
        color: "#f97316",
      };
    }

    // Ranged / Shooter Zombie
    if (type === "ranged") {
      const isElite = stage >= 20;
      return {
        id: nextEnemyId++,
        type: "ranged",
        x, y,
        homeX: x, homeY: y,
        radius: isElite ? 12.5 : 11,
        speed: (isElite ? 82 : 72) * speedScale,
        hp: isElite ? 3 : 2,
        maxHp: isElite ? 3 : 2,
        shield: 0, maxShield: 0,
        damage: 1,
        projDamage: stage >= 30 ? 2 : 1,
        hitFlash: 0,
        attackCooldown: 0,
        shootCooldown: 1.6 + Math.random() * 1.1,
        shootInterval: stage >= 30 ? 2.2 : 2.8,
        telegraphTimer: 0,
        telegraphAngle: 0,
        aimX: x,
        aimY: y,
        state: "idle",
        detectionRadius: isElite ? 360 : 320,
        loseSightTimer: 0,
        patrolPhase: Math.random() * Math.PI * 2,
        dead: false,
        color: isElite ? "#6d28d9" : "#7e22ce",
        isElite,
      };
    }

    const cfg = bossConfig || {
      hp: 12,
      speed: 78,
      radius: 26,
      shade: "#ef4444",
      isMajor: false,
      isFinal: false,
      hasAoe: false,
      name: "BOSS",
    };

    return {
      id: nextEnemyId++,
      type: "red",
      isBoss: true,
      bossType: cfg.bossType || "brute",
      isMajor: !!cfg.isMajor,
      isFinal: !!cfg.isFinal,
      hasAoe: !!cfg.hasAoe,
      phase: 1,
      name: cfg.name,
      title: cfg.title || "Mutated Threat",
      themeColor: cfg.themeColor || cfg.shade,
      x, y,
      homeX: x, homeY: y,
      radius: Math.min(32, cfg.radius),
      speed: cfg.speed,
      hp: cfg.hp,
      maxHp: cfg.hp,
      shield: 0, maxShield: 0,
      damage: cfg.isFinal ? 4 : cfg.isMajor ? 3 : 2,
      hitFlash: 0,
      attackCooldown: 0,
      // Transformation state: normal zombie (~2.2s) -> transforming (~2.4s) -> active
      transformState: "zombie",
      transformTimer: 2.2,
      transformDuration: 2.4,
      transformProgress: 0,
      phantomHidden: false,
      phantomHideTimer: 0,
      abilityTimer: 3.0,
      state: "alert",
      detectionRadius: 9999,
      loseSightTimer: 0,
      patrolPhase: 0,
      dead: false,
      color: cfg.shade,
      aoeTimer: cfg.hasAoe ? 3.5 : 999,
      aoeInterval: cfg.aoeInterval || (cfg.isFinal ? 4.0 : 5.2),
      aoeWarning: false,
      aoeCharge: 0,
      aoeDuration: cfg.isFinal ? 1.1 : 1.35,
      aoeRadius: cfg.aoeRadius || (cfg.isFinal ? 150 : 120),
      burstTimer: cfg.isFinal ? 4.8 : 999,
      radialTimer: cfg.isFinal ? 3.6 : 999,
    };
  }

  function damageEnemy(enemy, amount) {
    if (enemy.dead) return false;
    // Prevent exploiting boss transformation or Phantom disappearance
    if (enemy.isBoss && (enemy.transformState !== "active" || enemy.phantomHidden)) return false;
    enemy.hitFlash = 0.14;
    // Taking damage immediately alerts dormant zombies!
    enemy.state = "alert";
    enemy.loseSightTimer = 0;
    let remaining = amount;
    if (enemy.shield > 0) {
      const absorbed = Math.min(enemy.shield, remaining);
      enemy.shield -= absorbed;
      remaining -= absorbed;
    }
    if (remaining > 0) {
      enemy.hp = Math.max(0, enemy.hp - remaining);
    }
    if (enemy.hp <= 0.001) {
      enemy.hp = 0;
      enemy.dead = true;
      return true;
    }
    return false;
  }

  function updateEnemies(
    dt,
    enemies,
    player,
    weaponSystem,
    width,
    height,
    map,
    flowField,
    companions,
    enemyProjectiles,
    onCompanionDeath,
    onBossTransformed
  ) {
    let killsThisFrame = 0;

    if (TLJ.Bosses && TLJ.Bosses.updateToxicZones) {
      TLJ.Bosses.updateToxicZones(dt, player);
    }

    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.dead) continue;

      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.attackCooldown > 0) e.attackCooldown -= dt;

      // Drive dramatic zombie -> boss transformation ONLY after >= 50% of stage zombies are hunted
      if (e.isBoss && e.transformState !== "active") {
        if (!e.stageInitialCount) {
          e.stageInitialCount = Math.max(2, enemies.length);
        }
        e.animTime = (e.animTime || 0) + dt;
        const huntedHalf = enemies.length <= Math.max(1, Math.ceil(e.stageInitialCount * 0.5));
        const dToPlayer = Math.hypot(player.x - e.x, player.y - e.y);
        if (e.transformState === "zombie" && !huntedHalf && dToPlayer > 95) {
          // Disguised injured human flees from hero, leaves a subtle blood trail, never attacks
          e.transformTimer = Math.max(0.8, e.transformTimer);
          const fdx = e.x - player.x;
          const fdy = e.y - player.y;
          const fd = Math.hypot(fdx, fdy) || 1;
          if (fd < 340) {
            e.angle = Math.atan2(fdy, fdx);
            e.x += (fdx / fd) * 68 * dt;
            e.y += (fdy / fd) * 68 * dt;
            if (map && TLJ.Maps) TLJ.Maps.resolveCircleWalls(e, 11, map);
          }
          // Update blood trail droplets
          if (!e.bloodTrail) e.bloodTrail = [];
          if (!e.bloodDropTimer) e.bloodDropTimer = 0;
          e.bloodDropTimer -= dt;
          if (e.bloodDropTimer <= 0 && fd < 360) {
            e.bloodDropTimer = 0.38;
            e.bloodTrail.push({ x: e.x + (Math.random() - 0.5) * 6, y: e.y + (Math.random() - 0.5) * 6, r: 2 + Math.random() * 1.8, life: 4.5 });
            if (e.bloodTrail.length > 20) e.bloodTrail.shift();
          }
          for (let bt = e.bloodTrail.length - 1; bt >= 0; bt--) {
            e.bloodTrail[bt].life -= dt;
            if (e.bloodTrail[bt].life <= 0) e.bloodTrail.splice(bt, 1);
          }
          continue;
        } else {
          const ready = TLJ.Bosses.updateTransformation(dt, e, weaponSystem, onBossTransformed);
          if (!ready) continue;
        }
      }

      const dx = player.x - e.x;
      const dy = player.y - e.y;
      const dist = Math.hypot(dx, dy) || 1;
      let moveX = dx / dist;
      let moveY = dy / dist;

      const hasLOS = !map || TLJ.Maps.hasLineOfSight(e.x, e.y, player.x, player.y, map);

      // Hidden detection zone check (does NOT trigger through solid walls!)
      // Bosses automatically alert when they are the final threat remaining so they never hide in a corner.
      if (e.isBoss && enemies.length === 1) {
        e.state = "alert";
      }
      if (e.state === "idle") {
        if (dist <= e.detectionRadius && hasLOS) {
          e.state = "alert";
          e.loseSightTimer = 0;
        } else {
          // Subtle idle breathing/patrol drift around spawn point
          e.patrolPhase += dt * 1.1;
          const hx = Number.isFinite(e.homeX) ? e.homeX : e.x;
          const hy = Number.isFinite(e.homeY) ? e.homeY : e.y;
          const targetX = hx + Math.cos(e.patrolPhase) * 14;
          const targetY = hy + Math.sin(e.patrolPhase * 0.8) * 10;
          e.x += (targetX - e.x) * dt * 1.2;
          e.y += (targetY - e.y) * dt * 1.2;
          if (map && TLJ.Maps) TLJ.Maps.resolveCircleWalls(e, e.radius, map);

      // Boss stuck recovery: if blocked/not moving for >0.55s, turn around & steer away cleanly
      if (e.isBoss && e.transformState === "active" && e.state === "alert") {
        if (e.unstuckTimer && e.unstuckTimer > 0) {
          e.unstuckTimer -= dt;
          e.x += Math.cos(e.unstuckAngle) * e.speed * 1.15 * dt;
          e.y += Math.sin(e.unstuckAngle) * e.speed * 1.15 * dt;
          if (map && TLJ.Maps) TLJ.Maps.resolveCircleWalls(e, e.radius, map);
        } else {
          if (typeof e.stuckCheckX !== "number") {
            e.stuckCheckX = e.x; e.stuckCheckY = e.y; e.stuckTimer = 0;
          }
          if (Math.hypot(e.x - e.stuckCheckX, e.y - e.stuckCheckY) < 4) {
            e.stuckTimer = (e.stuckTimer || 0) + dt;
            if (e.stuckTimer >= 0.55) {
              // Pick a perpendicular/reverse turn direction away from the obstacle
              e.unstuckAngle = Math.atan2(player.y - e.y, player.x - e.x) + (Math.random() > 0.5 ? Math.PI * 0.72 : -Math.PI * 0.72);
              e.unstuckTimer = 0.65;
              e.stuckTimer = 0;
            }
          } else {
            e.stuckCheckX = e.x; e.stuckCheckY = e.y; e.stuckTimer = 0;
          }
        }
      }
          continue;
        }
      } else if (!e.isBoss) {
        if (hasLOS || dist <= e.detectionRadius) {
          e.loseSightTimer = 0;
        } else if (dist > e.detectionRadius * 1.65) {
          e.loseSightTimer += dt;
          if (e.loseSightTimer >= 4.0) {
            e.state = "idle";
            e.homeX = e.x;
            e.homeY = e.y;
            e.telegraphTimer = 0;
            continue;
          }
        }
      }

      if (e.type === "ranged") {
        // Ranged shooter AI: keeps distance, retreats if player rushes close, telegraphs predicted shot
        if (e.telegraphTimer > 0) {
          e.telegraphTimer -= dt;
          moveX = 0;
          moveY = 0;
          if (e.telegraphTimer <= 0 && enemyProjectiles) {
            // Fire dodgeable purple projectile toward predicted position
            enemyProjectiles.push({
              x: e.x + Math.cos(e.telegraphAngle) * (e.radius + 4),
              y: e.y + Math.sin(e.telegraphAngle) * (e.radius + 4),
              vx: Math.cos(e.telegraphAngle) * (e.isElite ? 330 : 275),
              vy: Math.sin(e.telegraphAngle) * (e.isElite ? 330 : 275),
              radius: e.isElite ? 5.5 : 4.5,
              damage: e.projDamage,
              life: 2.6,
              color: "#c084fc",
            });
            TLJ.Audio.enemyShoot();
            e.shootCooldown = e.shootInterval;
          }
        } else {
          if (hasLOS && dist < 210) {
            // Retreat from player to maintain firing distance
            moveX = -dx / dist;
            moveY = -dy / dist;
          } else if (hasLOS && dist <= 390) {
            // Hold / slight strafe
            moveX = -dy / dist * 0.45;
            moveY = dx / dist * 0.45;
          } else if (map && flowField && !hasLOS) {
            const flow = TLJ.Maps.getFlowDirection(e.x, e.y, flowField, map);
            if (flow) { moveX = flow.x; moveY = flow.y; }
          }

          e.shootCooldown -= dt;
          if (e.shootCooldown <= 0 && hasLOS && dist <= 460) {
            e.telegraphTimer = 0.65;
            e.telegraphAngle = Math.atan2(player.y - e.y, player.x - e.x);
            e.aimX = player.x;
            e.aimY = player.y;
          }
        }
      } else {
        // Melee / Boss pursuit using BFS flow field around rigid walls
        if (map && flowField && !hasLOS) {
          const flow = TLJ.Maps.getFlowDirection(e.x, e.y, flowField, map);
          if (flow) { moveX = flow.x; moveY = flow.y; }
        }
      }

      // Separation from nearby enemies
      let sepX = 0;
      let sepY = 0;
      for (let j = 0; j < enemies.length; j++) {
        if (i === j) continue;
        const o = enemies[j];
        if (o.dead) continue;
        const sx = e.x - o.x;
        const sy = e.y - o.y;
        const sDist = Math.hypot(sx, sy);
        const minSep = e.radius + o.radius + 3;
        if (sDist > 0 && sDist < minSep) {
          const push = (minSep - sDist) / minSep;
          sepX += (sx / sDist) * push * 1.1;
          sepY += (sy / sDist) * push * 1.1;
        }
      }

      const speedMult = e.aoeWarning ? 0.25 : e.phase === 2 ? 1.28 : 1.0;
      const vx = (moveX + sepX) * e.speed * speedMult;
      const vy = (moveY + sepY) * e.speed * speedMult;
      e.x += vx * dt;
      e.y += vy * dt;
      e.animTime = (e.animTime || 0) + dt;
      if (e.telegraphTimer > 0) e.angle = e.telegraphAngle;
      else if (Math.hypot(vx, vy) > 4) e.angle = Math.atan2(vy, vx);

      if (map && TLJ.Maps) {
        TLJ.Maps.resolveCircleWalls(e, e.radius, map);
      }

      // Boss special attacks (unique per archetype: Brute, Phantom, Plague, Stalker, Harbinger)
      if (e.isBoss && e.transformState === "active") {
        TLJ.Bosses.updateBossAttack(dt, e, player, weaponSystem, map, enemyProjectiles);
        if (e.phantomHidden) continue;
      }

      // Contact attack against player
      const newDist = Math.hypot(player.x - e.x, player.y - e.y);
      if (newDist <= e.radius + player.radius && e.attackCooldown <= 0) {
        if (player.isBlockedByShield(e.x, e.y)) {
          e.x -= moveX * 26;
          e.y -= moveY * 26;
          if (map && TLJ.Maps) TLJ.Maps.resolveCircleWalls(e, e.radius, map);

      // Boss stuck recovery: if blocked/not moving for >0.55s, turn around & steer away cleanly
      if (e.isBoss && e.transformState === "active" && e.state === "alert") {
        if (e.unstuckTimer && e.unstuckTimer > 0) {
          e.unstuckTimer -= dt;
          e.x += Math.cos(e.unstuckAngle) * e.speed * 1.15 * dt;
          e.y += Math.sin(e.unstuckAngle) * e.speed * 1.15 * dt;
          if (map && TLJ.Maps) TLJ.Maps.resolveCircleWalls(e, e.radius, map);
        } else {
          if (typeof e.stuckCheckX !== "number") {
            e.stuckCheckX = e.x; e.stuckCheckY = e.y; e.stuckTimer = 0;
          }
          if (Math.hypot(e.x - e.stuckCheckX, e.y - e.stuckCheckY) < 4) {
            e.stuckTimer = (e.stuckTimer || 0) + dt;
            if (e.stuckTimer >= 0.55) {
              // Pick a perpendicular/reverse turn direction away from the obstacle
              e.unstuckAngle = Math.atan2(player.y - e.y, player.x - e.x) + (Math.random() > 0.5 ? Math.PI * 0.72 : -Math.PI * 0.72);
              e.unstuckTimer = 0.65;
              e.stuckTimer = 0;
            }
          } else {
            e.stuckCheckX = e.x; e.stuckCheckY = e.y; e.stuckTimer = 0;
          }
        }
      }
          e.attackCooldown = 0.6;
          weaponSystem.spawnImpact(
            player.x + Math.cos(player.angle) * (player.radius + 14),
            player.y + Math.sin(player.angle) * (player.radius + 14),
            "#4ade80",
            5
          );
          TLJ.Audio.shieldBlock();
        } else {
          player.takeDamage(e.damage, !!e.isBoss);
          e.attackCooldown = 0.75;
        }
      }

      // Contact attack against active companions
      if (companions) {
        const activeComps = companions.getActive();
        for (let ci = 0; ci < activeComps.length; ci++) {
          const comp = activeComps[ci];
          const cd = Math.hypot(comp.x - e.x, comp.y - e.y);
          if (cd <= e.radius + comp.radius && e.attackCooldown <= 0) {
            companions.damageCompanion(comp, e.damage, weaponSystem, onCompanionDeath);
            e.attackCooldown = 0.8;
          }
        }
      }
    }

    // Update enemy projectiles (ranged zombies & final boss)
    if (enemyProjectiles) {
      for (let pi = enemyProjectiles.length - 1; pi >= 0; pi--) {
        const pr = enemyProjectiles[pi];
        pr.life -= dt;
        pr.x += pr.vx * dt;
        pr.y += pr.vy * dt;

        if (pr.life <= 0 || (map && TLJ.Maps.pointInWall(pr.x, pr.y, map))) {
          weaponSystem.spawnImpact(pr.x, pr.y, pr.color, 4);
          enemyProjectiles.splice(pi, 1);
          continue;
        }

        // Hit player (blocked by directional green shield!)
        if (Math.hypot(player.x - pr.x, player.y - pr.y) <= player.radius + pr.radius) {
          if (player.isBlockedByShield(pr.x - pr.vx, pr.y - pr.vy)) {
            TLJ.Audio.shieldBlock();
            weaponSystem.spawnImpact(pr.x, pr.y, "#4ade80", 6);
          } else {
            player.takeDamage(pr.damage);
          }
          enemyProjectiles.splice(pi, 1);
          continue;
        }

        // Hit active companions
        if (companions) {
          const activeComps = companions.getActive();
          let hitComp = false;
          for (let ci = 0; ci < activeComps.length; ci++) {
            const comp = activeComps[ci];
            if (Math.hypot(comp.x - pr.x, comp.y - pr.y) <= comp.radius + pr.radius) {
              companions.damageCompanion(comp, pr.damage, weaponSystem, onCompanionDeath);
              weaponSystem.spawnImpact(pr.x, pr.y, pr.color, 5);
              hitComp = true;
              break;
            }
          }
          if (hitComp) {
            enemyProjectiles.splice(pi, 1);
          }
        }
      }
    }

    // Player & Companion bullet collisions against enemies
    const bullets = weaponSystem.bullets;
    for (let bi = bullets.length - 1; bi >= 0; bi--) {
      const b = bullets[bi];
      let consumed = false;
      for (let ei = 0; ei < enemies.length; ei++) {
        const e = enemies[ei];
        if (e.dead || b.hitIds.has(e.id)) continue;
        if (Math.hypot(b.x - e.x, b.y - e.y) <= b.radius + e.radius) {
          b.hitIds.add(e.id);
          const killed = damageEnemy(e, b.damage);
          if (killed) {
            killsThisFrame++;
            weaponSystem.spawnImpact(e.x, e.y, e.color, e.isBoss ? 24 : 9);
            TLJ.Audio.zombieKill();
          } else {
            weaponSystem.spawnImpact(b.x, b.y, e.shield > 0 ? "#fde047" : "#ffffff", 4);
            TLJ.Audio.zombieHit();
          }
          if (b.pierce > 0) b.pierce--;
          else { consumed = true; break; }
        }
      }
      if (consumed) bullets.splice(bi, 1);
    }

    // Update death collapse animations & remove dead enemies
    for (let i = deathAnims.length - 1; i >= 0; i--) {
      deathAnims[i].life -= dt;
      if (deathAnims[i].life <= 0) deathAnims.splice(i, 1);
    }
    for (let i = enemies.length - 1; i >= 0; i--) {
      if (enemies[i].dead) {
        const d = enemies[i];
        deathAnims.push({
          x: d.x,
          y: d.y,
          radius: d.radius,
          color: d.themeColor || d.color,
          angle: d.angle || 0,
          bossType: d.isBoss ? (d.bossType || "brute") : null,
          life: d.isBoss ? 0.85 : 0.35,
          maxLife: d.isBoss ? 0.85 : 0.35,
        });
        enemies.splice(i, 1);
      }
    }

    return killsThisFrame;
  }

  function renderEnemies(ctx, enemies, enemyProjectiles, time = 0) {
    if (TLJ.Art) {
      for (let i = 0; i < deathAnims.length; i++) {
        TLJ.Art.drawDeathEffect(ctx, deathAnims[i]);
      }
    }

    // Draw enemy projectiles first
    if (enemyProjectiles) {
      for (let i = 0; i < enemyProjectiles.length; i++) {
        const pr = enemyProjectiles[i];
        ctx.save();
        ctx.fillStyle = pr.color;
        ctx.shadowColor = pr.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (TLJ.Art) {
        TLJ.Art.drawZombie(ctx, e, time);
        continue;
      }
      ctx.save();
      ctx.translate(e.x, e.y);

      if (e.isBoss && e.aoeWarning) {
        TLJ.Bosses.renderBossWarning(ctx, e);
      }

      // Telegraph laser line for ranged shooter zombie
      if (e.type === "ranged" && e.telegraphTimer > 0) {
        ctx.save();
        ctx.rotate(e.telegraphAngle);
        ctx.strokeStyle = "rgba(192, 132, 252, 0.72)";
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(e.radius, 0);
        ctx.lineTo(180, 0);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      ctx.fillStyle = e.hitFlash > 0 ? "#ffffff" : e.phase === 2 ? "#450a0a" : e.color;
      if (e.isBoss || e.type === "ranged") {
        ctx.shadowColor = e.phase === 2 ? "#f43f5e" : e.color;
        ctx.shadowBlur = e.phase === 2 ? 24 : 14;
      }
      ctx.beginPath();
      ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      if (e.type === "blue") {
        ctx.strokeStyle = e.hp > 1 ? "#93c5fd" : "rgba(147, 197, 253, 0.35)";
        ctx.lineWidth = e.hp > 1 ? 2.6 : 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius + 2.5, 0, Math.PI * 2);
        ctx.stroke();
      } else if (e.type === "orange") {
        if (e.shield > 0) {
          ctx.strokeStyle = "#fde047";
          ctx.lineWidth = 3;
          if (e.shield >= 1) {
            ctx.beginPath();
            ctx.arc(0, 0, e.radius + 4, -Math.PI * 0.45, Math.PI * 0.45);
            ctx.stroke();
          }
          if (e.shield >= 2) {
            ctx.beginPath();
            ctx.arc(0, 0, e.radius + 4, Math.PI * 0.55, Math.PI * 1.45);
            ctx.stroke();
          }
        }
      } else if (e.type === "ranged") {
        // Distinctive shooter ring + barrel
        ctx.strokeStyle = e.isElite ? "#e879f9" : "#c084fc";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius + 2.2, 0, Math.PI * 2);
        ctx.stroke();
      } else if (e.isBoss) {
        ctx.strokeStyle = e.phase === 2 ? "#fb7185" : "rgba(255,255,255,0.45)";
        ctx.lineWidth = e.phase === 2 ? 3 : 2;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius - 5, 0, Math.PI * 2);
        ctx.stroke();

        // Boss health dots
        const maxDots = Math.min(e.maxHp, 20);
        const hpPerDot = e.maxHp / maxDots;
        const activeDots = Math.ceil(e.hp / hpPerDot);
        const dotSpacing = 7;
        const startX = -((maxDots - 1) * dotSpacing) / 2;
        const dotY = -e.radius - 12;
        for (let d = 0; d < maxDots; d++) {
          ctx.fillStyle = d < activeDots ? (e.phase === 2 ? "#fb7185" : "#ef4444") : "rgba(255,255,255,0.2)";
          ctx.beginPath();
          ctx.arc(startX + d * dotSpacing, dotY, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }
  }

  return {
    createEnemy,
    damageEnemy,
    updateEnemies,
    renderEnemies,
    resetEffects,
  };
})();
