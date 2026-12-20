window.TLJ = window.TLJ || {};

TLJ.Bosses = (function () {
  const toxicZones = [];

  function resetEffects() {
    toxicZones.length = 0;
  }

  function getArchetype(stage) {
    if (stage === 50 || stage === 45) return "harbinger";
    if (stage === 5 || stage === 25) return "brute";
    if (stage === 10 || stage === 30) return "phantom";
    if (stage === 15 || stage === 35) return "plague";
    if (stage === 20 || stage === 40) return "stalker";
    return "brute";
  }

  function getBossConfig(stage) {
    const type = getArchetype(stage);
    const tier = Math.max(1, Math.floor(stage / 10) + (stage % 10 === 0 ? 0 : 0.5));
    const isFinal = stage === 50;
    const isMajor = stage % 10 === 0;

    if (type === "brute") {
      return {
        bossType: "brute",
        name: "THE BRUTE",
        title: "The Fallen Guardian",
        themeColor: "#ea580c",
        hp: stage === 5 ? 12 : 34,
        speed: 66 + tier * 2,
        radius: 30,
        shade: "#9a3412",
        isMajor,
        isFinal: false,
        hasAoe: true,
        aoeInterval: 5.2,
        aoeRadius: 120,
      };
    }

    if (type === "phantom") {
      return {
        bossType: "phantom",
        name: "THE PHANTOM",
        title: "The Forgotten Experiment",
        themeColor: "#a855f7",
        hp: stage === 10 ? 28 : 54,
        speed: 82 + tier * 2,
        radius: 24,
        shade: "#581c87",
        isMajor,
        isFinal: false,
        hasAoe: false,
        teleportInterval: 4.4,
      };
    }

    if (type === "plague") {
      return {
        bossType: "plague",
        name: "THE PLAGUE",
        title: "The Spreading Infection",
        themeColor: "#65a30d",
        hp: stage === 15 ? 24 : 52,
        speed: 64 + tier * 2,
        radius: 27,
        shade: "#365314",
        isMajor,
        isFinal: false,
        hasAoe: false,
        poisonInterval: 3.1,
      };
    }

    if (type === "stalker") {
      return {
        bossType: "stalker",
        name: "THE STALKER",
        title: "The Silent Hunter",
        themeColor: "#e11d48",
        hp: stage === 20 ? 38 : 66,
        speed: 112 + tier * 3,
        radius: 23,
        shade: "#881337",
        isMajor,
        isFinal: false,
        hasAoe: false,
        dashInterval: 2.8,
      };
    }

    // Harbinger (Stage 45 & Stage 50 Final Boss)
    return {
      bossType: "harbinger",
      name: isFinal ? "THE HARBINGER" : "THE HERALD",
      title: isFinal ? "The Last Warden" : "Shadow of the Gate",
      themeColor: "#f43f5e",
      hp: isFinal ? 95 : 44,
      speed: isFinal ? 88 : 82,
      radius: isFinal ? 32 : 28,
      shade: isFinal ? "#5c0a0a" : "#7f1d1d",
      isMajor: true,
      isFinal,
      hasAoe: true,
      aoeInterval: isFinal ? 4.0 : 5.2,
      aoeRadius: isFinal ? 150 : 125,
    };
  }

  /**
   * Drives the continuous 2-stage zombie-to-boss transformation:
   *  - "zombie" (~2.2s): regular zombie visible before transforming
   *  - "transforming" (~2.4s): shaking, growing/flickering/toxic burst, invulnerable
   *  - "active": full boss fight unlocked!
   */
  function updateTransformation(dt, boss, weaponSystem, onComplete) {
    if (boss.transformState === "active") return true;

    boss.transformTimer -= dt;

    if (boss.transformState === "zombie") {
      if (boss.transformTimer <= 0) {
        boss.transformState = "transforming";
        boss.transformTimer = 2.4;
        boss.transformDuration = 2.4;
        boss.transformProgress = 0;
        if (TLJ.Audio.bossTransform) TLJ.Audio.bossTransform();
        else TLJ.Audio.bossWarning();
      }
      return false;
    }

    // "transforming"
    boss.transformProgress = Math.max(0, Math.min(1, 1 - boss.transformTimer / (boss.transformDuration || 2.4)));
    if (Math.random() < 0.35 && weaponSystem) {
      weaponSystem.spawnImpact(
        boss.x + (Math.random() - 0.5) * 32,
        boss.y + (Math.random() - 0.5) * 32,
        boss.themeColor || "#ef4444",
        2
      );
    }

    if (boss.transformTimer <= 0) {
      boss.transformState = "active";
      boss.transformProgress = 1;
      boss.state = "alert";
      TLJ.Audio.bossAppear();
      if (weaponSystem) {
        weaponSystem.spawnImpact(boss.x, boss.y, boss.themeColor || "#ef4444", 26);
      }
      if (onComplete) onComplete(boss);
      return true;
    }
    return false;
  }

  function updateToxicZones(dt, player) {
    for (let i = toxicZones.length - 1; i >= 0; i--) {
      const z = toxicZones[i];
      z.life -= dt;
      if (z.life <= 0) {
        toxicZones.splice(i, 1);
        continue;
      }
      const d = Math.hypot(player.x - z.x, player.y - z.y);
      if (d <= z.radius + player.radius * 0.6) {
        player.takeDamage(1, false);
      }
    }
  }

  function renderToxicZones(ctx, time) {
    for (let i = 0; i < toxicZones.length; i++) {
      const z = toxicZones[i];
      const alpha = Math.min(0.36, (z.life / z.maxLife) * 0.42);
      ctx.save();
      ctx.translate(z.x, z.y);
      ctx.fillStyle = `rgba(101, 163, 13, ${alpha})`;
      ctx.beginPath();
      ctx.arc(0, 0, z.radius + Math.sin(time * 4 + i) * 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(163, 230, 53, ${alpha * 1.4})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  }

  function updateBossAttack(dt, boss, player, weaponSystem, map, enemyProjectiles) {
    if (boss.transformState !== "active") return;

    const bType = boss.bossType || "brute";

    // THE PHANTOM: disappears briefly & teleports to ambush near player
    if (bType === "phantom") {
      boss.abilityTimer = (boss.abilityTimer || 3.6) - dt;
      if (boss.phantomHidden) {
        boss.phantomHideTimer -= dt;
        if (boss.phantomHideTimer <= 0) {
          boss.phantomHidden = false;
          const a = Math.random() * Math.PI * 2;
          const tx = player.x + Math.cos(a) * 140;
          const ty = player.y + Math.sin(a) * 140;
          boss.x = Math.max(110, Math.min(1170, tx));
          boss.y = Math.max(110, Math.min(610, ty));
          if (map && TLJ.Maps) TLJ.Maps.resolveCircleWalls(boss, boss.radius, map);
          weaponSystem.spawnImpact(boss.x, boss.y, "#c084fc", 18);
          TLJ.Audio.enemyShoot();
        }
        return;
      }
      if (boss.abilityTimer <= 0) {
        boss.abilityTimer = 4.4;
        boss.phantomHidden = true;
        boss.phantomHideTimer = 0.85;
        weaponSystem.spawnImpact(boss.x, boss.y, "#a855f7", 14);
        TLJ.Audio.bossWarning();
      }
      return;
    }

    // THE PLAGUE: drops spreading toxic ground clouds
    if (bType === "plague") {
      boss.abilityTimer = (boss.abilityTimer || 2.8) - dt;
      if (boss.abilityTimer <= 0) {
        boss.abilityTimer = 3.2;
        if (toxicZones.length < 8) {
          toxicZones.push({
            x: boss.x,
            y: boss.y,
            radius: 44 + Math.random() * 14,
            life: 7.5,
            maxLife: 7.5,
          });
          weaponSystem.spawnImpact(boss.x, boss.y, "#a3e635", 12);
          TLJ.Audio.zombieGrowl();
        }
      }
      return;
    }

    // THE STALKER: rapid dash-ambush lunges
    if (bType === "stalker") {
      boss.abilityTimer = (boss.abilityTimer || 2.4) - dt;
      if (boss.abilityTimer <= 0) {
        boss.abilityTimer = 2.9;
        const dx = player.x - boss.x;
        const dy = player.y - boss.y;
        const d = Math.hypot(dx, dy) || 1;
        boss.x += (dx / d) * 115;
        boss.y += (dy / d) * 115;
        if (map && TLJ.Maps) TLJ.Maps.resolveCircleWalls(boss, boss.radius, map);
        weaponSystem.spawnImpact(boss.x, boss.y, "#fb7185", 12);
        TLJ.Audio.enemyShoot();
      }
      return;
    }

    // THE BRUTE & THE HARBINGER: ground-smashing shockwave AoE
    if (boss.hasAoe) {
      if (!boss.aoeWarning) {
        boss.aoeTimer -= dt;
        if (boss.aoeTimer <= 0) {
          const dist = Math.hypot(player.x - boss.x, player.y - boss.y);
          if (dist < boss.aoeRadius + 190) {
            boss.aoeWarning = true;
            boss.aoeCharge = 0;
            TLJ.Audio.bossWarning();
          } else {
            boss.aoeTimer = 1.2;
          }
        }
      } else {
        boss.aoeCharge += dt;
        if (boss.aoeCharge >= boss.aoeDuration) {
          boss.aoeWarning = false;
          boss.aoeTimer = boss.phase === 2 ? boss.aoeInterval * 0.72 : boss.aoeInterval;
          TLJ.Audio.bossSlam();
          weaponSystem.spawnImpact(boss.x, boss.y, boss.themeColor || "#ef4444", 26);

          const dist = Math.hypot(player.x - boss.x, player.y - boss.y);
          if (dist <= boss.aoeRadius + player.radius) {
            if (player.isBlockedByShield(boss.x, boss.y)) {
              TLJ.Audio.shieldBlock();
              weaponSystem.spawnImpact(player.x, player.y, "#4ade80", 12);
            } else {
              player.takeDamage(10, true);
            }
          }
        }
      }
    }

    // HARBINGER extra patterns: lunge + Phase 1/2 radial projectile bursts
    if (boss.isFinal && !boss.aoeWarning) {
      boss.burstTimer -= dt;
      if (boss.burstTimer <= 0) {
        boss.burstTimer = boss.phase === 2 ? 3.2 : 4.5;
        const dx = player.x - boss.x;
        const dy = player.y - boss.y;
        const d = Math.hypot(dx, dy) || 1;
        boss.x += (dx / d) * (boss.phase === 2 ? 78 : 60);
        boss.y += (dy / d) * (boss.phase === 2 ? 78 : 60);
        if (map && TLJ.Maps) TLJ.Maps.resolveCircleWalls(boss, boss.radius, map);
        weaponSystem.spawnImpact(boss.x, boss.y, "#fb7185", 14);
      }

      if (enemyProjectiles) {
        boss.radialTimer -= dt;
        if (boss.radialTimer <= 0) {
          boss.radialTimer = boss.phase === 2 ? 2.5 : 3.9;
          const count = boss.phase === 2 ? 10 : 6;
          const baseA = Math.atan2(player.y - boss.y, player.x - boss.x);
          for (let k = 0; k < count; k++) {
            const a = baseA + (Math.PI * 2 * k) / count;
            enemyProjectiles.push({
              x: boss.x + Math.cos(a) * (boss.radius + 4),
              y: boss.y + Math.sin(a) * (boss.radius + 4),
              vx: Math.cos(a) * (boss.phase === 2 ? 290 : 230),
              vy: Math.sin(a) * (boss.phase === 2 ? 290 : 230),
              radius: 5.5,
              damage: boss.phase === 2 ? 2 : 1,
              life: 2.8,
              color: boss.phase === 2 ? "#fb7185" : "#c084fc",
            });
          }
          TLJ.Audio.enemyShoot();
        }
      }
    }
  }

  function renderBossWarning(ctx, boss) {
    const progress = Math.min(1, boss.aoeCharge / boss.aoeDuration);
    const currentR = boss.aoeRadius * progress;
    const color = boss.themeColor || "#ef4444";

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, boss.aoeRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = color;
    ctx.globalAlpha = 0.14 + progress * 0.24;
    ctx.beginPath();
    ctx.arc(0, 0, currentR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  return {
    getBossConfig,
    updateTransformation,
    updateToxicZones,
    renderToxicZones,
    updateBossAttack,
    renderBossWarning,
    resetEffects,
  };
})();
