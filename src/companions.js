window.TLJ = window.TLJ || {};

TLJ.Companions = (function () {
  const BANTER = {
    ramon: [
      "Watch your ammo—every shot counts now.",
      "Keep close to cover. Don't wake what we don't have to.",
      "I've got the corner. You lead.",
      "Stay sharp, brother. Your boy needs you.",
    ],
    elena: [
      "I've got a spare bandage ready if you drop low.",
      "Let's move quiet. Some of them haven't noticed us yet.",
      "Conserve your rounds—I'll chip at the close ones.",
      "Just a little further. Stay on your feet.",
    ],
  };

  class CompanionSystem {
    constructor() {
      this.reset();
    }

    reset() {
      this.ramon = {
        id: "ramon",
        name: "RAMON",
        role: "Combat Support",
        joined: false,
        alive: true,
        sacrificed: false,
        x: 0,
        y: 0,
        radius: 12,
        hp: 10,
        maxHp: 10,
        speed: 192,
        angle: 0,
        fireCooldown: 0,
        hitFlash: 0,
        invulnTimer: 0,
        color: "#f59e0b",
        ring: "#fde68a",
        range: 220, // shorter range so player leads most combat
        bulletDamage: 0.45,
      };
      this.elena = {
        id: "elena",
        name: "ELENA",
        role: "Medical Support",
        joined: false,
        alive: true,
        sacrificed: false,
        x: 0,
        y: 0,
        radius: 11.5,
        hp: 10,
        maxHp: 10,
        speed: 198,
        angle: 0,
        fireCooldown: 0,
        healCooldown: 0,
        healMaxCooldown: 20,
        healBeam: null,
        hitFlash: 0,
        invulnTimer: 0,
        color: "#22d3ee",
        ring: "#cffafe",
        range: 255,
        bulletDamage: 0,
      };
      this.banterTimer = 14;
    }

    applySave(saved) {
      if (!saved || !saved.companions) return;
      ["ramon", "elena"].forEach((k) => {
        const src = saved.companions[k];
        if (!src) return;
        this[k].joined = !!src.joined;
        this[k].alive = src.alive !== undefined ? !!src.alive : true;
        this[k].sacrificed = !!src.sacrificed;
        this[k].maxHp = 10;
        this[k].hp = this[k].alive ? Math.max(1, Math.min(10, src.hp || 10)) : 0;
        if (k === "elena" && typeof src.healCooldown === "number") {
          this.elena.healCooldown = Math.max(0, src.healCooldown);
        }
      });
    }

    serialize() {
      return {
        ramon: {
          joined: this.ramon.joined,
          alive: this.ramon.alive,
          sacrificed: this.ramon.sacrificed,
          hp: this.ramon.hp,
          maxHp: this.ramon.maxHp,
        },
        elena: {
          joined: this.elena.joined,
          alive: this.elena.alive,
          sacrificed: this.elena.sacrificed,
          hp: this.elena.hp,
          maxHp: this.elena.maxHp,
          healCooldown: this.elena.healCooldown,
        },
      };
    }

    getList() {
      return [this.ramon, this.elena];
    }

    getActive() {
      return this.getList().filter((c) => c.joined && c.alive);
    }

    placeForStage(stage, player, map, onToast) {
      if (stage >= 7 && !this.ramon.joined && !this.ramon.sacrificed) {
        this.ramon.joined = true;
        this.ramon.alive = true;
        this.ramon.hp = 10;
        if (onToast) {
          onToast("RAMON JOINED YOU — \"I'll watch your flank. Keep moving.\"");
          TLJ.Audio.dialogueCue("ramon");
        }
      }

      if (stage >= 18 && !this.elena.joined && !this.elena.sacrificed) {
        this.elena.joined = true;
        this.elena.alive = true;
        this.elena.hp = 10;
        this.elena.healCooldown = 0;
        if (onToast) {
          onToast("ELENA JOINED YOU — \"I can patch small wounds when you drop low.\"");
          TLJ.Audio.dialogueCue("elena");
        }
      }

      // NO automatic health refill between stages!
      this.getActive().forEach((c, idx) => {
        c.x = player.x + (idx === 0 ? -28 : 28);
        c.y = player.y + (idx === 0 ? 22 : -22);
        c.fireCooldown = 0.8;
        c.invulnTimer = 0.8;
        if (map && TLJ.Maps) {
          TLJ.Maps.resolveCircleWalls(c, c.radius, map);
        }
      });
    }

    damageCompanion(comp, amount, weaponSystem, onDeathToast) {
      if (!comp.alive || comp.invulnTimer > 0) return false;
      comp.hp = Math.max(0, comp.hp - amount);
      comp.hitFlash = 0.18;
      comp.invulnTimer = 0.55;
      if (comp.hp <= 0) {
        comp.alive = false;
        if (weaponSystem) weaponSystem.spawnImpact(comp.x, comp.y, comp.color, 20);
        if (onDeathToast) onDeathToast(`${comp.name} HAS FALLEN!`);
        TLJ.Audio.gameOver();
        return true;
      }
      return false;
    }

    sacrifice(id, weaponSystem) {
      const c = this[id];
      if (!c || !c.joined || !c.alive) return false;
      c.alive = false;
      c.sacrificed = true;
      c.hp = 0;
      if (weaponSystem) weaponSystem.spawnImpact(c.x, c.y, c.color, 28);
      return true;
    }

    tryMedicalSupport(player, weaponSystem, onDialogue) {
      const e = this.elena;
      if (!e.joined || !e.alive || e.healCooldown > 0 || e.hp <= 2) return false;

      // Support healing BOTH the Hero and Ramon independently (without exceeding maxHp)
      const heroInjured = player.hp < player.maxHp && player.hp <= player.maxHp * 0.75;
      const ramonInjured = this.ramon.joined && this.ramon.alive && this.ramon.hp < this.ramon.maxHp && this.ramon.hp <= this.ramon.maxHp * 0.75;
      if (!heroInjured && !ramonInjured) return false;

      // Prioritize whoever has lower HP ratio
      const heroRatio = player.hp / Math.max(1, player.maxHp);
      const ramonRatio = ramonInjured ? (this.ramon.hp / Math.max(1, this.ramon.maxHp)) : 2;
      const target = (ramonInjured && ramonRatio < heroRatio) ? this.ramon : player;
      const isHero = target === player;

      if (isHero) {
        const healed = player.heal(1);
        if (healed <= 0) return false;
      } else {
        target.hp = Math.min(target.maxHp, target.hp + 1);
      }

      e.healCooldown = e.healMaxCooldown;
      e.healBeam = { tx: target.x, ty: target.y, timer: 0.9, label: "+1 HP" };
      e.angle = Math.atan2(target.y - e.y, target.x - e.x);
      if (weaponSystem) weaponSystem.spawnImpact(target.x, target.y, "#4ade80", 14);
      TLJ.Audio.pickup("health");
      if (onDialogue) {
        const who = isHero ? "you" : "Ramon";
        onDialogue(`ELENA: "Hold still—patched ${who} up (+1 HP)."`, "elena");
      }
      return true;
    }

    update(dt, player, enemies, weaponSystem, map, flowField, onDialogue) {
      const active = this.getActive();
      if (active.length === 0) return;

      // Elena's medical support cooldown & automatic low-HP aid check
      if (this.elena.joined && this.elena.alive) {
        if (this.elena.healCooldown > 0) {
          this.elena.healCooldown = Math.max(0, this.elena.healCooldown - dt);
        }
        this.tryMedicalSupport(player, weaponSystem, onDialogue);
      }

      this.banterTimer -= dt;
      if (this.banterTimer <= 0 && enemies.length > 0) {
        this.banterTimer = 22 + Math.random() * 12;
        const speaker = active[Math.floor(Math.random() * active.length)];
        const pool = BANTER[speaker.id];
        if (pool && onDialogue) {
          onDialogue(`${speaker.name}: "${pool[Math.floor(Math.random() * pool.length)]}"`, speaker.id);
        }
      }

      for (let i = 0; i < active.length; i++) {
        const c = active[i];
        if (c.fireCooldown > 0) c.fireCooldown -= dt;
        if (c.hitFlash > 0) c.hitFlash -= dt;
        if (c.invulnTimer > 0) c.invulnTimer -= dt;

        // Follow player smartly using BFS flow field around rigid walls
        const distToPlayer = Math.hypot(player.x - c.x, player.y - c.y);
        const preferredDist = c.id === "ramon" ? 56 : 78;
        let moveX = 0;
        let moveY = 0;

        if (distToPlayer > preferredDist + 14) {
          if (map && flowField && !TLJ.Maps.hasLineOfSight(c.x, c.y, player.x, player.y, map)) {
            const flow = TLJ.Maps.getFlowDirection(c.x, c.y, flowField, map);
            if (flow) { moveX = flow.x; moveY = flow.y; }
          } else {
            const dx = player.x - c.x;
            const dy = player.y - c.y;
            const len = Math.hypot(dx, dy) || 1;
            moveX = dx / len; moveY = dy / len;
          }
        } else if (distToPlayer < player.radius + c.radius + 14) {
          const dx = c.x - player.x;
          const dy = c.y - player.y;
          const len = Math.hypot(dx, dy) || 1;
          moveX = (dx / len) * 0.7; moveY = (dy / len) * 0.7;
        }

        // Dodge active Boss AoE warnings
        for (let ei = 0; ei < enemies.length; ei++) {
          const e = enemies[ei];
          if (e.isBoss && e.aoeWarning && !e.dead) {
            const ad = Math.hypot(c.x - e.x, c.y - e.y);
            if (ad < e.aoeRadius + 24) {
              moveX += (c.x - e.x) / (ad || 1);
              moveY += (c.y - e.y) / (ad || 1);
            }
          }
        }

        const mLen = Math.hypot(moveX, moveY);
        if (mLen > 0.01) {
          c.x += (moveX / mLen) * c.speed * dt;
          c.y += (moveY / mLen) * c.speed * dt;
          c.isMoving = true;
          c.animTime = (c.animTime || 0) + dt;
        } else {
          c.isMoving = false;
        }

        if (map && TLJ.Maps) TLJ.Maps.resolveCircleWalls(c, c.radius, map);

        // Update Elena's healing beam visual timer
        if (c.healBeam) {
          c.healBeam.timer -= dt;
          if (c.healBeam.timer <= 0) c.healBeam = null;
        }

        // Elena is a dedicated HEALER — she never shoots or uses weapons
        if (c.id === "elena") {
          c.angle = Math.atan2(player.y - c.y, player.x - c.x);
          continue;
        }

        // Ramon engages nearby visible active threats (keeps player as primary damage dealer)
        let target = null;
        let bestDist = c.range;
        for (let ei = 0; ei < enemies.length; ei++) {
          const e = enemies[ei];
          if (e.dead) continue;
          if (e.state === "idle" && Math.hypot(e.x - player.x, e.y - player.y) > 190) continue;
          const d = Math.hypot(e.x - c.x, e.y - c.y);
          if (d >= bestDist) continue;
          if (map && !TLJ.Maps.hasLineOfSight(c.x, c.y, e.x, e.y, map)) continue;
          bestDist = d;
          target = e;
        }

        if (target) {
          c.angle = Math.atan2(target.y - c.y, target.x - c.x);
          if (c.fireCooldown <= 0) {
            const spread = (Math.random() - 0.5) * 0.28;
            c.fireCooldown = 1.55;
            weaponSystem.spawnBullet({
              x: c.x + Math.cos(c.angle) * 14,
              y: c.y + Math.sin(c.angle) * 14,
              angle: c.angle + spread,
              speed: 560,
              damage: c.bulletDamage,
              radius: 3.3,
              color: "#fde68a",
              glow: "rgba(245, 158, 11, 0.55)",
              fromCompanion: true,
            });
            TLJ.Audio.companionShoot(true);
          }
        } else {
          c.angle = Math.atan2(player.y - c.y, player.x - c.x);
        }
      }
    }

    render(ctx, time = 0) {
      const active = this.getActive();
      for (let i = 0; i < active.length; i++) {
        const c = active[i];
        if (TLJ.Art) {
          TLJ.Art.drawCompanion(ctx, c, time);
          continue;
        }
        ctx.save();
        ctx.translate(c.x, c.y);

        // Subtle medical cross glow on Elena when heal is ready
        if (c.id === "elena" && c.healCooldown <= 0 && c.hp > 2) {
          ctx.strokeStyle = "rgba(74, 222, 128, 0.45)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(0, 0, c.radius + 5, 0, Math.PI * 2);
          ctx.stroke();
        }

        ctx.save();
        ctx.rotate(c.angle);
        ctx.strokeStyle = c.color;
        ctx.lineWidth = c.id === "elena" ? 2.8 : 3.6;
        ctx.beginPath();
        ctx.moveTo(4, 0);
        ctx.lineTo(c.id === "elena" ? 18 : 15, 0);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = c.hitFlash > 0 ? "#ef4444" : c.color;
        ctx.shadowColor = c.color;
        ctx.shadowBlur = 9;
        ctx.beginPath();
        ctx.arc(0, 0, c.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        ctx.strokeStyle = c.ring;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, c.radius - 3.5, 0, Math.PI * 2);
        ctx.stroke();

        // Companion HP bar
        const bw = 28;
        ctx.fillStyle = "rgba(0,0,0,0.6)";
        ctx.fillRect(-bw / 2, -c.radius - 11, bw, 4);
        ctx.fillStyle = c.color;
        ctx.fillRect(-bw / 2, -c.radius - 11, bw * Math.max(0, c.hp / c.maxHp), 4);

        ctx.fillStyle = c.ring;
        ctx.font = "700 8px -apple-system, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(c.name, 0, -c.radius - 14);

        ctx.restore();
      }
    }
  }

  return CompanionSystem;
})();
