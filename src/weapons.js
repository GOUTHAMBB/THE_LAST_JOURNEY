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
      ownerId = "player_0",
      teamId = 0,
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
        ownerId,
        teamId,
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

        // Exact swept segment-vs-AABB (slab method) — zero tunneling through thin barricades
        function segmentHitAABB(x1, y1, x2, y2, rx, ry, rw, rh) {
          const dx = x2 - x1;
          const dy = y2 - y1;
          let tmin = 0;
          let tmax = 1;
          if (Math.abs(dx) < 1e-8) {
            if (x1 < rx || x1 > rx + rw) return null;
          } else {
            let t1 = (rx - x1) / dx;
            let t2 = (rx + rw - x1) / dx;
            if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
            tmin = Math.max(tmin, t1);
            tmax = Math.min(tmax, t2);
            if (tmin > tmax) return null;
          }
          if (Math.abs(dy) < 1e-8) {
            if (y1 < ry || y1 > ry + rh) return null;
          } else {
            let t1 = (ry - y1) / dy;
            let t2 = (ry + rh - y1) / dy;
            if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
            tmin = Math.max(tmin, t1);
            tmax = Math.min(tmax, t2);
            if (tmin > tmax) return null;
          }
          return tmin;
        }

        // Exact swept segment-vs-circle for solid props (bus, truck, rubble, trees, crates)
        function segmentHitCircle(x1, y1, x2, y2, cx, cy, r) {
          const dx = x2 - x1;
          const dy = y2 - y1;
          const lenSq = dx * dx + dy * dy;
          let t = 0;
          if (lenSq > 1e-8) {
            t = Math.max(0, Math.min(1, ((cx - x1) * dx + (cy - y1) * dy) / lenSq));
          }
          const px = x1 + dx * t;
          const py = y1 + dy * t;
          const dSq = (px - cx) * (px - cx) + (py - cy) * (py - cy);
          return dSq <= r * r ? t : null;
        }

        let bestT = Infinity;
        let hitX = nextX;
        let hitY = nextY;
        const pad = b.radius * 0.5;
        if (map && map.walls) {
          for (let wi = 0; wi < map.walls.length; wi++) {
            const w = map.walls[wi];
            const t = segmentHitAABB(b.x, b.y, nextX, nextY, w.x - pad, w.y - pad, w.w + pad * 2, w.h + pad * 2);
            if (t !== null && t < bestT) {
              bestT = t;
              hitX = b.x + (nextX - b.x) * t;
              hitY = b.y + (nextY - b.y) * t;
            }
          }
        }
        if (map && map.props) {
          for (let pi = 0; pi < map.props.length; pi++) {
            const p = map.props[pi];
            if (!p.solid || !p.colRadius) continue;
            const t = segmentHitCircle(b.x, b.y, nextX, nextY, p.x, p.y, p.colRadius + pad);
            if (t !== null && t < bestT) {
              bestT = t;
              hitX = b.x + (nextX - b.x) * t;
              hitY = b.y + (nextY - b.y) * t;
            }
          }
        }

        const hitWall = bestT <= 1;
        if (hitWall) {
          this.spawnImpact(hitX, hitY, b.color, b.isCrusher ? 8 : 6);
          if (TLJ.Audio && TLJ.Audio.impact) TLJ.Audio.impact();
          this.bullets.splice(i, 1);
          continue;
        }

        b.x = nextX;
        b.y = nextY;

        const boundW = (map && map.worldW) ? map.worldW : width;
        const boundH = (map && map.worldH) ? map.worldH : height;
        if (
          b.life <= 0 ||
          b.x < -40 ||
          b.x > boundW + 40 ||
          b.y < -40 ||
          b.y > boundH + 40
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
