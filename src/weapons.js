window.TLJ = window.TLJ || {};

TLJ.Weapons = (function () {
  const MAX_PARTICLES = 260;

  class WeaponSystem {
    constructor() {
      this.bullets = [];
      this.particles = [];
    }

    reset() {
      this.bullets.length = 0;
      this.particles.length = 0;
    }

    spawnBullet({
      x,
      y,
      angle,
      speed = 740,
      damage = 1,
      radius = 4.2,
      color = "#38bdf8",
      glow = "rgba(56, 189, 248, 0.7)",
      isCrusher = false,
      pierce = 0,
    }) {
      this.bullets.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        speed,
        damage,
        radius,
        color,
        glow,
        isCrusher,
        pierce,
        hitIds: new Set(),
        life: isCrusher ? 2.2 : 1.6,
        trail: [],
      });
    }

    spawnImpact(x, y, color, count = 6) {
      for (let i = 0; i < count; i++) {
        if (this.particles.length >= MAX_PARTICLES) {
          this.particles.shift();
        }
        const a = Math.random() * Math.PI * 2;
        const spd = 60 + Math.random() * 170;
        this.particles.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          life: 0.22 + Math.random() * 0.2,
          maxLife: 0.42,
          size: 1.8 + Math.random() * 2.4,
          color,
        });
      }
    }

    spawnMuzzleFlash(x, y, angle, color) {
      for (let i = 0; i < 4; i++) {
        if (this.particles.length >= MAX_PARTICLES) {
          this.particles.shift();
        }
        const a = angle + (Math.random() - 0.5) * 0.65;
        const spd = 90 + Math.random() * 120;
        this.particles.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          life: 0.1 + Math.random() * 0.08,
          maxLife: 0.18,
          size: 2 + Math.random() * 2,
          color,
        });
      }
    }

    update(dt, width, height, enemies, map) {
      // Update bullets with substepped rigid-wall collision checks
      for (let i = this.bullets.length - 1; i >= 0; i--) {
        const b = this.bullets[i];
        b.life -= dt;

        // Slight homing for Crusher bullets toward nearest visible enemy
        if (b.isCrusher && enemies && enemies.length > 0) {
          let nearest = null;
          let bestDist = 360;
          for (let j = 0; j < enemies.length; j++) {
            const e = enemies[j];
            if (e.dead || b.hitIds.has(e.id)) continue;
            const d = Math.hypot(e.x - b.x, e.y - b.y);
            if (d < bestDist && (!map || TLJ.Maps.hasLineOfSight(b.x, b.y, e.x, e.y, map))) {
              bestDist = d;
              nearest = e;
            }
          }
          if (nearest) {
            const desired = Math.atan2(nearest.y - b.y, nearest.x - b.x);
            const current = Math.atan2(b.vy, b.vx);
            let diff = desired - current;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            const turn = Math.max(-5.8 * dt, Math.min(5.8 * dt, diff));
            const nextAngle = current + turn;
            b.vx = Math.cos(nextAngle) * b.speed;
            b.vy = Math.sin(nextAngle) * b.speed;
          }
        }

        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > (b.isCrusher ? 7 : 4)) {
          b.trail.shift();
        }

        const nextX = b.x + b.vx * dt;
        const nextY = b.y + b.vy * dt;

        // Substep against rigid walls so fast bullets never tunnel through corners
        let hitWall = false;
        if (map && TLJ.Maps) {
          const dist = Math.hypot(nextX - b.x, nextY - b.y);
          const steps = Math.max(1, Math.ceil(dist / 12));
          for (let s = 1; s <= steps; s++) {
            const t = s / steps;
            const sx = b.x + (nextX - b.x) * t;
            const sy = b.y + (nextY - b.y) * t;
            if (TLJ.Maps.pointInWall(sx, sy, map)) {
              this.spawnImpact(sx, sy, b.color, b.isCrusher ? 6 : 4);
              TLJ.Audio.impact();
              hitWall = true;
              break;
            }
            // Also block bullets against solid environmental props (trees, vans/cars, crates, rocks)
            if (map.props) {
              for (let pi = 0; pi < map.props.length; pi++) {
                const p = map.props[pi];
                if (!p.solid || !p.colRadius) continue;
                if (Math.hypot(sx - p.x, sy - p.y) <= p.colRadius) {
                  this.spawnImpact(sx, sy, b.color, b.isCrusher ? 6 : 4);
                  TLJ.Audio.impact();
                  hitWall = true;
                  break;
                }
              }
              if (hitWall) break;
            }
          }
        }

        if (hitWall) {
          this.bullets.splice(i, 1);
          continue;
        }

        b.x = nextX;
        b.y = nextY;

        if (
          b.life <= 0 ||
          b.x < -40 ||
          b.x > width + 40 ||
          b.y < -40 ||
          b.y > height + 40
        ) {
          this.bullets.splice(i, 1);
        }
      }

      // Update particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.92;
        p.vy *= 0.92;
      }
    }

    render(ctx) {
      // Particles
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Bullets
      for (let i = 0; i < this.bullets.length; i++) {
        const b = this.bullets[i];

        // Trail
        if (b.trail.length > 1) {
          ctx.beginPath();
          ctx.moveTo(b.trail[0].x, b.trail[0].y);
          for (let t = 1; t < b.trail.length; t++) {
            ctx.lineTo(b.trail[t].x, b.trail[t].y);
          }
          ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = b.glow;
          ctx.lineWidth = b.isCrusher ? 3.5 : 2.2;
          ctx.stroke();
        }

        ctx.save();
        ctx.shadowColor = b.glow;
        ctx.shadowBlur = b.isCrusher ? 14 : 8;
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    renderCursor(ctx, mx, my, stage, isShooting, isShieldActive, env) {
      const tier = Math.floor((Math.max(1, stage) - 1) / 5);
      const baseColor = env.isLight ? "#0f172a" : "#f8fafc";
      const accent = isShieldActive ? "#4ade80" : env.playerAccent;
      const spread = isShooting ? 13 : 9;

      ctx.save();
      ctx.translate(mx, my);

      if (tier >= 2) {
        ctx.shadowColor = accent;
        ctx.shadowBlur = 6 + tier;
      }

      // Outer targeting ring
      ctx.strokeStyle = tier >= 4 ? accent : baseColor;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, spread + 4, 0, Math.PI * 2);
      ctx.stroke();

      // Crosshair ticks
      ctx.beginPath();
      ctx.moveTo(-spread - 7, 0);
      ctx.lineTo(-spread + 1, 0);
      ctx.moveTo(spread - 1, 0);
      ctx.lineTo(spread + 7, 0);
      ctx.moveTo(0, -spread - 7);
      ctx.lineTo(0, -spread + 1);
      ctx.moveTo(0, spread - 1);
      ctx.lineTo(0, spread + 7);
      ctx.stroke();

      // Battle scars / scratches on cursor (every 5 stages)
      if (tier >= 1) {
        ctx.strokeStyle = tier >= 6 ? "#f87171" : baseColor;
        ctx.lineWidth = 1.2;
        const scars = Math.min(tier, 8);
        for (let s = 0; s < scars; s++) {
          const a = s * 2.39996 + 0.4;
          const r1 = spread + 2;
          const r2 = spread + 10 + (s % 3) * 2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
          ctx.lineTo(Math.cos(a + 0.16) * r2, Math.sin(a + 0.16) * r2);
          ctx.stroke();
        }
      }

      // Advanced targeting brackets (tier >= 5)
      if (tier >= 5) {
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.4;
        const b = spread + 10;
        ctx.beginPath();
        ctx.arc(0, 0, b, -0.45, 0.45);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, b, Math.PI - 0.45, Math.PI + 0.45);
        ctx.stroke();
      }

      // Center dot
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  return WeaponSystem;
})();
