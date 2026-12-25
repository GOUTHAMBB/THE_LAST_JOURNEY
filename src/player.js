window.TLJ = window.TLJ || {};

TLJ.Player = (function () {
  const MAX_HP_CAP = 20;

  class Player {
    constructor(x, y) {
      this.reset(x, y);
    }

    reset(x, y) {
      this.x = x;
      this.y = y;
      this.radius = 13;
      this.baseSpeed = 235;
      this.angle = 0;
      this.isMoving = false;
      this.animTime = 0;

      // Balanced Survival Health: starts at 15/15, max 20 via rare collectibles only
      this.hp = 15;
      this.maxHp = 15;
      this.invulnTimer = 0;
      this.hurtFlash = 0;
      this.lastDamageHeavy = false;
      this.damagePulse = 0; // screen-edge red flash timer (0..1)

      // Ammunition system: starts with 30 bullets (~1.6x early-stage budget)
      this.ammo = 50;
      this.emptyClickCooldown = 0;

      // Weapon
      this.fireCooldown = 0;
      this.baseFireRate = 0.19;
      this.damageBonus = 0;
      this.pierceCount = 0;
      this.recoil = 0;

      // Rare Collectible Inventory (persists across stages; starts empty!)
      this.shields = 0;
      this.crushers = 0;

      // Shield active state (5s duration once activated from inventory)
      this.shieldActive = false;
      this.shieldTimer = 0;
      this.shieldDuration = 5.0;

      // Rebalanced Crusher barrage state (controlled 10-shot tactical burst)
      this.crusherFiring = false;
      this.crusherShotsRemaining = 0;
      this.crusherShotTimer = 0;
      this.crusherFlash = 0;
      this.revivedGlow = false; // Persistent fiery comeback spark glow on Stage 50 Phase 2

      // Upgrades tracking
      this.speedMult = 1.0;
      this.fireRateMult = 1.0;
    }

    applySave(save) {
      if (!save) return;
      this.shields = Math.max(0, save.shields || 0);
      this.crushers = Math.max(0, save.crushers || 0);
      this.ammo = typeof save.ammo === "number" ? Math.max(0, save.ammo) : 50;
      this.maxHp = Math.max(15, Math.min(MAX_HP_CAP, save.maxHp || 15));
      this.hp = Math.max(1, Math.min(this.maxHp, save.hp || this.maxHp));
      if (save.upgrades) {
        this.fireRateMult = save.upgrades.fireRateMult || 1.0;
        this.speedMult = save.upgrades.speedMult || 1.0;
        this.pierceCount = save.upgrades.pierceCount || 0;
        this.damageBonus = save.upgrades.damageBonus || 0;
      }
    }

    // No automatic stage-based maxHP increase! Retained as no-op for compatibility.
    updateMaxHealthForStage() {}
    updateMaxHealthForWave() {}

    heal(amount) {
      const before = this.hp;
      this.hp = Math.min(this.maxHp, this.hp + amount);
      return this.hp - before;
    }

    upgradeMaxHp(amount = 1) {
      // Rare collectible upgrade increases max HP up to 20 WITHOUT auto-refilling health
      if (this.maxHp >= MAX_HP_CAP) return false;
      this.maxHp = Math.min(MAX_HP_CAP, this.maxHp + amount);
      return true;
    }

    addAmmo(amount) {
      this.ammo += Math.max(0, Math.round(amount));
    }

    takeDamage(amount, isHeavy = false) {
      if (this.invulnTimer > 0 || amount <= 0 || this.hp <= 0) return false;
      const before = this.hp;
      this.hp = Math.max(0, this.hp - amount);
      if (this.hp < before) {
        this.invulnTimer = isHeavy ? 0.65 : 0.5;
        this.hurtFlash = isHeavy ? 0.48 : 0.3;
        this.lastDamageHeavy = isHeavy;
        this.damagePulse = isHeavy ? 1.0 : 0.6;
        TLJ.Audio.playerHurt(isHeavy);
        return true;
      }
      return false;
    }

    addPickup(type, amount = 1) {
      if (type === "shield") {
        this.shields += 1;
        TLJ.Audio.pickup("shield");
        return true;
      }
      if (type === "crusher") {
        this.crushers += 1;
        TLJ.Audio.pickup("crusher");
        return true;
      }
      if (type === "health") {
        if (this.hp >= this.maxHp) return false;
        this.heal(1);
        TLJ.Audio.pickup("health");
        return true;
      }
      if (type === "maxhp") {
        const ok = this.upgradeMaxHp(1);
        TLJ.Audio.pickup("maxhp");
        return ok;
      }
      if (type === "ammo") {
        this.addAmmo(amount);
        TLJ.Audio.pickup("ammo");
        return true;
      }
      return false;
    }

    activateShield() {
      if (this.shieldActive || this.shields <= 0) return false;
      this.shields -= 1;
      this.shieldActive = true;
      this.shieldTimer = this.shieldDuration;
      TLJ.Audio.shieldActivate();
      return true;
    }

    activateCrusher() {
      if (this.crusherFiring || this.crushers <= 0) return false;
      this.crushers -= 1;
      this.crusherFiring = true;
      // Rebalanced: controlled 10-shot barrage (not 24 room-clearing shots!)
      this.crusherShotsRemaining = 10;
      this.crusherShotTimer = 0.08;
      this.crusherFlash = 0.45;
      TLJ.Audio.crusherActivate();
      return true;
    }

    isBlockedByShield(sourceX, sourceY) {
      if (!this.shieldActive) return false;
      const angleToEnemy = Math.atan2(sourceY - this.y, sourceX - this.x);
      let diff = angleToEnemy - this.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      return Math.abs(diff) <= 1.15;
    }

    update(dt, keys, mouse, isMouseDown, width, height, weaponSystem, env, stage, map, onEmptyAmmo) {
      // Never allow movement, aiming, or shooting while dead
      if (this.hp <= 0) {
        this.isMoving = false;
        this.crusherFiring = false;
        return;
      }
      // Movement (normalized diagonal vector)
      let dx = 0;
      let dy = 0;
      if (keys["KeyW"] || keys["ArrowUp"]) dy -= 1;
      if (keys["KeyS"] || keys["ArrowDown"]) dy += 1;
      if (keys["KeyA"] || keys["ArrowLeft"]) dx -= 1;
      if (keys["KeyD"] || keys["ArrowRight"]) dx += 1;

      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        dx /= len;
        dy /= len;
        const speed = this.baseSpeed * this.speedMult;
        this.x += dx * speed * dt;
        this.y += dy * speed * dt;
        this.isMoving = true;
        this.animTime += dt;
      } else {
        this.isMoving = false;
      }

      if (map && TLJ.Maps) {
        TLJ.Maps.resolveCircleWalls(this, this.radius, map);
      } else {
        const margin = 34;
        this.x = Math.max(margin, Math.min(width - margin, this.x));
        this.y = Math.max(margin, Math.min(height - margin, this.y));
      }

      this.angle = Math.atan2(mouse.y - this.y, mouse.x - this.x);

      // Timers
      if (this.invulnTimer > 0) this.invulnTimer -= dt;
      if (this.hurtFlash > 0) this.hurtFlash = Math.max(0, this.hurtFlash - dt);
      if (this.damagePulse > 0) this.damagePulse = Math.max(0, this.damagePulse - dt * 2.4);
      if (this.crusherFlash > 0) this.crusherFlash = Math.max(0, this.crusherFlash - dt);
      if (this.recoil > 0) this.recoil = Math.max(0, this.recoil - dt * 28);
      if (this.fireCooldown > 0) this.fireCooldown -= dt;
      if (this.emptyClickCooldown > 0) this.emptyClickCooldown -= dt;

      if (this.shieldActive) {
        this.shieldTimer -= dt;
        if (this.shieldTimer <= 0) {
          this.shieldActive = false;
          this.shieldTimer = 0;
        }
      }

      // Rebalanced Crusher barrage firing (controlled spread, 1.5 dmg, 0 pierce)
      if (this.crusherFiring) {
        this.crusherShotTimer -= dt;
        if (this.crusherShotTimer <= 0 && this.crusherShotsRemaining > 0) {
          this.crusherShotTimer = 0.085;
          this.crusherShotsRemaining--;
          const spread = (Math.random() - 0.5) * 0.28;
          const muzzleX = this.x + Math.cos(this.angle) * 18;
          const muzzleY = this.y + Math.sin(this.angle) * 18;
          weaponSystem.spawnBullet({
            x: muzzleX,
            y: muzzleY,
            angle: this.angle + spread,
            speed: 780,
            damage: 1.5,
            radius: 4.8,
            color: "#fbbf24",
            glow: "rgba(192, 132, 252, 0.85)",
            isCrusher: true,
            pierce: 0,
          });
          weaponSystem.spawnMuzzleFlash(muzzleX, muzzleY, this.angle, "#c084fc");
          TLJ.Audio.shoot(4);
          this.recoil = 3.8;

          if (this.crusherShotsRemaining <= 0) {
            this.crusherFiring = false;
          }
        }
      }

      // Standard shooting (limited ammunition: 1 bullet consumed per shot)
      const tier = Math.floor((Math.max(1, stage) - 1) / 5);
      if (isMouseDown && this.fireCooldown <= 0) {
        if (this.ammo <= 0) {
          if (this.emptyClickCooldown <= 0) {
            this.emptyClickCooldown = 0.35;
            TLJ.Audio.emptyClick();
            if (onEmptyAmmo) onEmptyAmmo();
          }
        } else {
          this.ammo -= 1;
          this.fireCooldown = this.baseFireRate * this.fireRateMult;
          const muzzleX = this.x + Math.cos(this.angle) * 18;
          const muzzleY = this.y + Math.sin(this.angle) * 18;
          weaponSystem.spawnBullet({
            x: muzzleX,
            y: muzzleY,
            angle: this.angle,
            speed: 740 + tier * 14,
            damage: 1 + this.damageBonus,
            radius: 4.3 + Math.min(tier * 0.1, 0.8),
            color: env.bulletColor,
            glow: env.bulletGlow,
            isCrusher: false,
            pierce: this.pierceCount,
          });
          weaponSystem.spawnMuzzleFlash(muzzleX, muzzleY, this.angle, env.bulletColor);
          TLJ.Audio.shoot(tier);
          this.recoil = 3.5;
        }
      }
    }

    render(ctx, env, stage, time = 0) {
      if (TLJ.Art) {
        TLJ.Art.drawFather(ctx, this, env, stage, time);
        return;
      }
      const tier = Math.floor((Math.max(1, stage) - 1) / 5);
      ctx.save();
      ctx.translate(this.x, this.y);

      if (this.crusherFlash > 0) {
        ctx.strokeStyle = `rgba(192, 132, 252, ${this.crusherFlash * 1.8})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius + 18 * (1 - this.crusherFlash), 0, Math.PI * 2);
        ctx.stroke();
      }

      if (this.hurtFlash > 0) {
        ctx.fillStyle = `rgba(239, 68, 68, ${Math.min(0.65, this.hurtFlash * 1.3)})`;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius + (this.lastDamageHeavy ? 15 : 10), 0, Math.PI * 2);
        ctx.fill();
      }

      if (this.shieldActive) {
        ctx.save();
        ctx.rotate(this.angle);
        const pulse = 0.75 + Math.sin(performance.now() * 0.015) * 0.25;
        ctx.strokeStyle = `rgba(74, 222, 128, ${pulse})`;
        ctx.shadowColor = "#4ade80";
        ctx.shadowBlur = 16;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius + 16, -1.05, 1.05);
        ctx.stroke();

        ctx.strokeStyle = "#dcfce7";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, this.radius + 16, -0.95, 0.95);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.rotate(this.angle);

      const barrelLen = 20 + Math.min(tier, 6) * 1.2 - this.recoil;
      ctx.strokeStyle = env.playerAccent;
      ctx.lineWidth = 4.5 + (tier >= 4 ? 1 : 0);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(barrelLen, 0);
      ctx.stroke();

      ctx.shadowColor = env.playerAccent;
      ctx.shadowBlur = tier >= 2 ? 10 : 4;
      ctx.fillStyle = this.hurtFlash > 0 ? "#ef4444" : env.playerColor;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = env.playerAccent;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius - 4, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
      ctx.restore();
    }
  }

  Player.MAX_HP_CAP = MAX_HP_CAP;
  return Player;
})();
