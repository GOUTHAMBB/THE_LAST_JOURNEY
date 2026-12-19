window.TLJ = window.TLJ || {};

TLJ.Bosses = (function () {
  function getBossConfig(wave) {
    const isFinal = wave === 50;
    const isMajor = wave % 10 === 0;

    // Darker red indicates stronger boss
    const shades = [
      "#ef4444", // Wave 5-10
      "#dc2626", // Wave 15-20
      "#b91c1c", // Wave 25-30
      "#991b1b", // Wave 35-40
      "#7f1d1d", // Wave 45
      "#5c0a0a", // Wave 50 Final Boss
    ];
    const shadeIdx = Math.min(shades.length - 1, Math.floor((wave - 1) / 10));

    if (isFinal) {
      return {
        name: "THE HARBINGER — FINAL BOSS",
        hp: 95,
        speed: 88,
        radius: 36,
        shade: shades[5],
        isMajor: true,
        isFinal: true,
        hasAoe: true,
      };
    }

    if (isMajor) {
      const tier = wave / 10; // 1..4
      return {
        name: `TERRITORY OVERLORD (STAGE ${wave})`,
        hp: 20 + tier * 14,
        speed: 76 + tier * 5,
        radius: 28 + tier * 1.5,
        shade: shades[Math.min(4, tier)],
        isMajor: true,
        isFinal: false,
        hasAoe: wave >= 20, // AoE starts from later waves (Wave 20+)
      };
    }

    // Regular interval mini-boss (e.g. waves 5, 15, 25, 35, 45)
    const miniTier = Math.floor(wave / 10);
    return {
      name: `ALPHA INFECTED`,
      hp: 10 + miniTier * 7,
      speed: 74 + miniTier * 4,
      radius: 22 + miniTier,
      shade: shades[Math.min(4, miniTier)],
      isMajor: false,
      isFinal: false,
      hasAoe: wave >= 25,
    };
  }

  function updateBossAttack(dt, boss, player, weaponSystem, map, enemyProjectiles) {
    if (!boss.aoeWarning) {
      boss.aoeTimer -= dt;
      if (boss.aoeTimer <= 0) {
        const dist = Math.hypot(player.x - boss.x, player.y - boss.y);
        if (dist < boss.aoeRadius + 180) {
          boss.aoeWarning = true;
          boss.aoeCharge = 0;
          boss.aoeTargetX = boss.x;
          boss.aoeTargetY = boss.y;
          TLJ.Audio.bossWarning();
        } else {
          boss.aoeTimer = 1.2;
        }
      }
    } else {
      boss.aoeCharge += dt;
      if (boss.aoeCharge >= boss.aoeDuration) {
        // Detonate AoE slam
        boss.aoeWarning = false;
        boss.aoeTimer = boss.phase === 2 ? boss.aoeInterval * 0.72 : boss.aoeInterval;
        TLJ.Audio.bossSlam();
        weaponSystem.spawnImpact(boss.x, boss.y, boss.phase === 2 ? "#fb7185" : "#ef4444", 26);

        const dist = Math.hypot(player.x - boss.x, player.y - boss.y);
        if (dist <= boss.aoeRadius + player.radius) {
          if (player.isBlockedByShield(boss.x, boss.y)) {
            TLJ.Audio.shieldBlock();
            weaponSystem.spawnImpact(player.x, player.y, "#4ade80", 12);
          } else {
            // Spec: If successfully hit, player loses 10 health points (heavy boss damage feedback!)
            player.takeDamage(10, true);
          }
        }
      }
    }

    // Final Boss secondary patterns: lunge burst + Phase 1/2 projectile bursts
    if (boss.isFinal && !boss.aoeWarning) {
      boss.burstTimer -= dt;
      if (boss.burstTimer <= 0) {
        boss.burstTimer = boss.phase === 2 ? 3.2 : 4.5;
        const dx = player.x - boss.x;
        const dy = player.y - boss.y;
        const d = Math.hypot(dx, dy) || 1;
        boss.x += (dx / d) * (boss.phase === 2 ? 78 : 60);
        boss.y += (dy / d) * (boss.phase === 2 ? 78 : 60);
        if (map && TLJ.Maps) {
          TLJ.Maps.resolveCircleWalls(boss, boss.radius, map);
        }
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

    // Outer danger boundary
    ctx.save();
    ctx.strokeStyle = "rgba(239, 68, 68, 0.85)";
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, boss.aoeRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Expanding fill
    ctx.fillStyle = `rgba(239, 68, 68, ${0.12 + progress * 0.25})`;
    ctx.beginPath();
    ctx.arc(0, 0, currentR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  return {
    getBossConfig,
    updateBossAttack,
    renderBossWarning,
  };
})();
