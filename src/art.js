window.TLJ = window.TLJ || {};

/**
 * Cohesive Hand-Drawn 2D Indie Illustration Renderer
 * Renders top-down inked characters, zombies, companions, textured walls,
 * environmental props, and locked/unlocked gates with consistent outlines & proportions.
 */
TLJ.Art = (function () {
  const INK = "#0b0f17";

  function drawShadow(ctx, rx, ry, offsetY = 4) {
    ctx.fillStyle = "rgba(5, 8, 14, 0.34)";
    ctx.beginPath();
    ctx.ellipse(0, offsetY, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // ================= 1. HAND-DRAWN PLAYER (FATHER) =================
  function drawFather(ctx, player, env, stage, time) {
    const tier = Math.floor((Math.max(1, stage) - 1) / 5);
    const isMoving = !!player.isMoving;
    const walkCycle = isMoving ? Math.sin(player.animTime * 11) : 0;
    const breathe = isMoving ? 0 : Math.sin(time * 2.8) * 0.6;
    const scaleFluff = player.hurtFlash > 0 ? 1.07 : 1.0;

    ctx.save();
    ctx.translate(player.x, player.y);

    // Death collapse pose if hp <= 0
    if (player.hp <= 0) {
      ctx.rotate(0.6);
      ctx.globalAlpha = 0.8;
      drawShadow(ctx, 18, 10, 2);
      ctx.fillStyle = "#334155";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(-2, 0, 15, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#e2b89b";
      ctx.beginPath();
      ctx.arc(10, -2, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    drawShadow(ctx, 15, 11, 5);

    // Persistent fiery comeback spark glow (Stage 50 Phase 2 until victory)
    if (player.revivedGlow) {
      const pulse = 0.55 + Math.sin(time * 8) * 0.25;
      ctx.save();
      ctx.fillStyle = `rgba(251, 146, 60, ${0.22 * pulse})`;
      ctx.beginPath();
      ctx.arc(0, 0, player.radius + 16 + Math.sin(time * 6) * 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(253, 224, 71, ${0.65 * pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, player.radius + 9, 0, Math.PI * 2);
      ctx.stroke();
      for (let s = 0; s < 6; s++) {
        const a = time * 2.8 + (s * Math.PI * 2) / 6;
        const r = player.radius + 11 + Math.sin(time * 7 + s * 2) * 5;
        ctx.fillStyle = s % 2 === 0 ? "#fde047" : "#fb923c";
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Crusher activation aura
    if (player.crusherFlash > 0) {
      ctx.strokeStyle = `rgba(192, 132, 252, ${player.crusherFlash * 1.8})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, player.radius + 18 * (1 - player.crusherFlash), 0, Math.PI * 2);
      ctx.stroke();
    }

    // Hurt aura
    if (player.hurtFlash > 0) {
      ctx.fillStyle = `rgba(239, 68, 68, ${Math.min(0.55, player.hurtFlash * 1.2)})`;
      ctx.beginPath();
      ctx.arc(0, 0, player.radius + (player.lastDamageHeavy ? 14 : 9), 0, Math.PI * 2);
      ctx.fill();
    }

    // Directional glowing green shield
    if (player.shieldActive) {
      ctx.save();
      ctx.rotate(player.angle);
      const pulse = 0.78 + Math.sin(time * 9) * 0.22;
      ctx.strokeStyle = `rgba(74, 222, 128, ${pulse})`;
      ctx.shadowColor = "#4ade80";
      ctx.shadowBlur = 16;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, player.radius + 17, -1.05, 1.05);
      ctx.stroke();
      ctx.strokeStyle = "#dcfce7";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, player.radius + 17, -0.95, 0.95);
      ctx.stroke();
      ctx.restore();
    }

    ctx.scale(scaleFluff, scaleFluff);
    ctx.rotate(player.angle);

    // Animated boots / stride
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(walkCycle * 6, -6, 5, 3, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-walkCycle * 6, 6, 5, 3, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // Backpack (behind shoulders)
    ctx.fillStyle = "#5c4033";
    ctx.beginPath();
    ctx.roundRect(-14, -8, 8, 16, 3);
    ctx.fill();
    ctx.stroke();

    // Weathered coat torso & shoulders
    ctx.fillStyle = player.hurtFlash > 0 ? "#ef4444" : env.isLight ? "#334155" : "#475569";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 10 + breathe * 0.4, 13.5 + breathe * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Coat collar / scarf accent
    ctx.strokeStyle = env.playerAccent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(1, 0, 8, -1.2, 1.2);
    ctx.stroke();

    // Aiming arms + hand-drawn firearm with recoil
    const recoil = player.recoil || 0;
    const gunLen = 21 + Math.min(tier, 4) * 1.2 - recoil;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(4, 8);
    ctx.lineTo(13 - recoil * 0.5, 2.5);
    ctx.moveTo(4, -8);
    ctx.lineTo(12 - recoil * 0.5, -2.5);
    ctx.stroke();

    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(5, 8);
    ctx.lineTo(13 - recoil * 0.5, 2.5);
    ctx.moveTo(5, -8);
    ctx.lineTo(12 - recoil * 0.5, -2.5);
    ctx.stroke();

    // Gun barrel
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(10 - recoil, -2.4, gunLen - 9, 4.8, 1.5);
    ctx.fill();
    ctx.stroke();

    // Head + hair
    ctx.fillStyle = "#e8be9e";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(1, 0, 7.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Dark hair cap on back of head
    ctx.fillStyle = "#1f2937";
    ctx.beginPath();
    ctx.arc(-0.5, 0, 7.2, Math.PI * 0.55, Math.PI * 1.45);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  // ================= 2. HAND-DRAWN COMPANIONS (RAMON & ELENA) =================
  function drawCompanion(ctx, comp, time) {
    const walk = comp.isMoving ? Math.sin((comp.animTime || time) * 10) : 0;
    const isRamon = comp.id === "ramon";

    ctx.save();
    ctx.translate(comp.x, comp.y);
    drawShadow(ctx, 13, 9, 4);

    if (!isRamon && comp.healCooldown <= 0 && comp.hp > 2) {
      ctx.strokeStyle = "rgba(74, 222, 128, 0.45)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, comp.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.save();
    ctx.rotate(comp.angle);

    // Boots
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(walk * 5, -5, 4, 2.5, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-walk * 5, 5, 4, 2.5, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // Jacket/vest
    ctx.fillStyle = comp.hitFlash > 0 ? "#ef4444" : isRamon ? "#d97706" : "#0891b2";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Elena med-cross pack
    if (!isRamon) {
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(-11, -4, 5, 8);
      ctx.strokeRect(-11, -4, 5, 8);
    }

    // Weapon
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.roundRect(7, -2, isRamon ? 11 : 14, 4, 1.2);
    ctx.fill();
    ctx.stroke();

    // Head
    ctx.fillStyle = isRamon ? "#d49b72" : "#f0cab0";
    ctx.beginPath();
    ctx.arc(1, 0, 6.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isRamon ? "#1c1917" : "#4a2c2a";
    ctx.beginPath();
    ctx.arc(-0.5, 0, 6.4, Math.PI * 0.55, Math.PI * 1.45);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();

    // Mini HP bar + name
    const bw = 28;
    ctx.fillStyle = "rgba(8,12,18,0.72)";
    ctx.fillRect(-bw / 2, -comp.radius - 12, bw, 4);
    ctx.fillStyle = comp.color;
    ctx.fillRect(-bw / 2, -comp.radius - 12, bw * Math.max(0, comp.hp / comp.maxHp), 4);
    ctx.fillStyle = comp.ring;
    ctx.font = "700 8px -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(comp.name, 0, -comp.radius - 15);

    ctx.restore();
  }

  // ================= 3. HAND-DRAWN ZOMBIES & BOSSES =================
  function drawZombie(ctx, e, time) {
    const isAlert = e.state === "alert";
    const shamble = isAlert
      ? Math.sin((e.animTime || time) * 8.5 + e.id)
      : Math.sin(time * 2.2 + e.id) * 0.25;
    const attackSwing = e.attackCooldown > 0.45 ? 5 : 0;

    ctx.save();
    ctx.translate(e.x, e.y);

    if (e.isBoss && e.aoeWarning) {
      TLJ.Bosses.renderBossWarning(ctx, e);
    }

    // Ranged telegraph laser
    if (e.type === "ranged" && e.telegraphTimer > 0) {
      ctx.save();
      ctx.rotate(e.telegraphAngle);
      ctx.strokeStyle = "rgba(192, 132, 252, 0.78)";
      ctx.lineWidth = 1.8;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(e.radius, 0);
      ctx.lineTo(185, 0);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    drawShadow(ctx, e.radius * 1.05, e.radius * 0.72, 4);

    // Unmistakable crimson boss ring glow so bosses never blend into walls/HUD
    if (e.isBoss) {
      const bp = 0.5 + 0.5 * Math.sin(time * 5);
      ctx.strokeStyle = e.phase === 2 ? `rgba(251, 113, 133, ${0.55 + bp * 0.35})` : `rgba(239, 68, 68, ${0.45 + bp * 0.3})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 8 + bp * 4, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.save();
    ctx.rotate(e.angle || 0);

    // Outstretched zombie arms
    const armLen = e.radius * 0.92 + attackSwing;
    ctx.strokeStyle = INK;
    ctx.lineWidth = e.isBoss ? 7 : 4.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(2, -e.radius * 0.65);
    ctx.lineTo(armLen + shamble * 2.5, -e.radius * 0.48);
    ctx.moveTo(2, e.radius * 0.65);
    ctx.lineTo(armLen - shamble * 2.5, e.radius * 0.48);
    ctx.stroke();

    ctx.strokeStyle = e.hitFlash > 0 ? "#ffffff" : e.color;
    ctx.lineWidth = e.isBoss ? 4.5 : 2.6;
    ctx.beginPath();
    ctx.moveTo(2, -e.radius * 0.65);
    ctx.lineTo(armLen + shamble * 2.5, -e.radius * 0.48);
    ctx.moveTo(2, e.radius * 0.65);
    ctx.lineTo(armLen - shamble * 2.5, e.radius * 0.48);
    ctx.stroke();

    // Torso / body
    ctx.fillStyle = e.hitFlash > 0 ? "#ffffff" : e.phase === 2 ? "#450a0a" : e.color;
    ctx.strokeStyle = INK;
    ctx.lineWidth = e.isBoss ? 2.8 : 1.8;
    if (e.isBoss || e.type === "ranged") {
      ctx.shadowColor = e.phase === 2 ? "#f43f5e" : e.color;
      ctx.shadowBlur = e.phase === 2 ? 22 : 12;
    }
    ctx.beginPath();
    ctx.ellipse(0, 0, e.radius * 0.78, e.radius * 0.95, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.stroke();

    // Type-specific hand-drawn details
    if (e.type === "blue") {
      // Riot armour plates
      ctx.strokeStyle = e.hp > 1 ? "#93c5fd" : "rgba(147, 197, 253, 0.35)";
      ctx.lineWidth = e.hp > 1 ? 2.5 : 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.98, -Math.PI * 0.65, Math.PI * 0.65);
      ctx.stroke();
    } else if (e.type === "orange" && e.shield > 0) {
      // Front-held riot shield segments
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 3.2;
      if (e.shield >= 1) {
        ctx.beginPath();
        ctx.arc(2, 0, e.radius + 4, -0.75, 0);
        ctx.stroke();
      }
      if (e.shield >= 2) {
        ctx.beginPath();
        ctx.arc(2, 0, e.radius + 4, 0, 0.75);
        ctx.stroke();
      }
    } else if (e.type === "ranged") {
      // Hooded cowl & glowing mutagenic emitter
      ctx.fillStyle = e.isElite ? "#e879f9" : "#c084fc";
      ctx.beginPath();
      ctx.arc(e.radius * 0.72, e.radius * 0.38, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.isBoss) {
      // Jagged boss shoulder spikes & glowing eyes
      ctx.fillStyle = e.phase === 2 ? "#fb7185" : "#fecaca";
      ctx.beginPath();
      ctx.arc(e.radius * 0.36, -4, 2.5, 0, Math.PI * 2);
      ctx.arc(e.radius * 0.36, 4, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Zombie head
    ctx.fillStyle = e.hitFlash > 0 ? "#ffffff" : e.isBoss ? "#7f1d1d" : "#a3b18a";
    if (e.type === "blue") ctx.fillStyle = e.hitFlash > 0 ? "#ffffff" : "#64748b";
    if (e.type === "orange") ctx.fillStyle = e.hitFlash > 0 ? "#ffffff" : "#9a3412";
    if (e.type === "ranged") ctx.fillStyle = e.hitFlash > 0 ? "#ffffff" : "#4c1d95";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(e.radius * 0.16, shamble * 0.8, e.radius * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();

    // Boss health pips above
    if (e.isBoss) {
      const maxDots = Math.min(e.maxHp, 20);
      const hpPerDot = e.maxHp / maxDots;
      const activeDots = Math.ceil(e.hp / hpPerDot);
      const dotSpacing = 7;
      const startX = -((maxDots - 1) * dotSpacing) / 2;
      const dotY = -e.radius - 13;
      for (let d = 0; d < maxDots; d++) {
        ctx.fillStyle = d < activeDots ? (e.phase === 2 ? "#fb7185" : "#ef4444") : "rgba(255,255,255,0.2)";
        ctx.beginPath();
        ctx.arc(startX + d * dotSpacing, dotY, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  // ================= 4. DEATH ANIMATIONS =================
  function drawDeathEffect(ctx, d) {
    const p = 1 - d.life / d.maxLife; // 0 -> 1
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.globalAlpha = Math.max(0, 1 - p);

    // Subtle dark ink splat + collapsing silhouette
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.ellipse(0, 0, d.radius * (1 + p * 0.45), d.radius * (0.75 - p * 0.25), d.angle || 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  // ================= 5. HAND-DRAWN WALLS, PROPS & EXIT =================
  const TERRITORY_LABELS = [
    ["CANTEEN", "TICKETS", "WASHROOM", "WAITING", "BAGGAGE", "OFFICE"],
    ["HOUSE", "GARAGE", "BAKERY", "PORCH", "SHED", "CAFE"],
    ["MARKET", "BANK", "SHOP", "OFFICE", "PHARM", "HOTEL"],
    ["FOUNDRY", "CARGO", "DEPOT", "STORAGE", "SMELTER", "PLANT"],
    ["ER WING", "WARD", "LAB", "CLINIC", "X-RAY", "SUPPLY"],
    ["PUMP", "VALVE", "SHAFT", "POWER", "VAULT", "RELAY"],
    ["BUNKER", "ARMORY", "BARRACKS", "RADAR", "GUARD", "DEPOT"],
    ["TOLL", "WRECK", "TRUCK", "VAN", "BARRIER", "TANKER"],
    ["CABIN", "BARN", "SHED", "STORE", "TOWER", "POST"],
    ["GATE", "TOWER", "SHELTER", "POST", "MED BAY", "POWER"],
  ];

  const TERRITORY_ACCENTS = [
    ["#d97706", "#2563eb", "#0d9488", "#64748b", "#92400e", "#475569"],
    ["#9a3412", "#475569", "#ca8a04", "#3f6212", "#57534e", "#0f766e"],
    ["#1d4ed8", "#0f766e", "#b45309", "#334155", "#be123c", "#4338ca"],
    ["#b45309", "#7c2d12", "#374151", "#854d0e", "#991b1b", "#3f3f46"],
    ["#0369a1", "#0f766e", "#334155", "#be123c", "#1e3a8a", "#475569"],
    ["#334155", "#1e293b", "#475569", "#0c4a6e", "#27272a", "#3f3f46"],
    ["#365314", "#4d7c0f", "#3f6212", "#57534e", "#713f12", "#1f2937"],
    ["#7c2d12", "#334155", "#9a3412", "#475569", "#854d0e", "#1e293b"],
    ["#78350f", "#3f6212", "#57534e", "#991b1b", "#334155", "#4c1d95"],
    ["#881337", "#334155", "#0f766e", "#1e3a8a", "#be123c", "#713f12"],
  ];

  function drawWall(ctx, w, env, tier) {
    // Soft cast shadow onto floor (creates grounded 2.5D depth)
    if (!w.isBorder) {
      ctx.fillStyle = "rgba(4, 7, 12, 0.3)";
      ctx.fillRect(w.x + 7, w.y + 8, w.w, w.h);
    }

    const baseFill = w.isBorder ? env.wallOuter || env.wallFill : env.wallFill;
    // Lower front wall face (gives raised rooftop/structure look instead of flat blocks)
    ctx.fillStyle = "rgba(0, 0, 0, 0.44)";
    ctx.fillRect(w.x, w.y, w.w, w.h);

    const roofH = w.isBorder ? w.h : w.h - 10;
    ctx.fillStyle = baseFill;
    ctx.fillRect(w.x, w.y, w.w, roofH);

    // Subtle top highlight bevel
    ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
    ctx.fillRect(w.x + 2, w.y + 2, w.w - 4, 8);

    // Territory-specific hand-drawn structure details + labelled interior buildings
    if (!w.isBorder) {
      const tIdx = Math.max(0, Math.min(9, tier));
      const labels = TERRITORY_LABELS[tIdx];
      const accents = TERRITORY_ACCENTS[tIdx];
      const pickIdx = (w.c * 3 + w.r * 5) % labels.length;
      const label = labels[pickIdx];
      const accent = accents[pickIdx];

      ctx.save();
      // Subtle colored awning / roof accent bar on front face
      ctx.fillStyle = accent;
      ctx.globalAlpha = 0.72;
      ctx.fillRect(w.x + 3, w.y + roofH - 6, w.w - 6, 5);
      ctx.globalAlpha = 1;

      if (tier <= 1) {
        // Station / Residential: pitched roof ridge & shingle lines
        ctx.strokeStyle = "rgba(255, 255, 255, 0.09)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(w.x + 4, w.y + roofH * 0.42); ctx.lineTo(w.x + w.w - 4, w.y + roofH * 0.42);
        ctx.stroke();
        ctx.strokeStyle = "rgba(0, 0, 0, 0.2)";
        for (let sx = 12; sx < w.w; sx += 14) {
          ctx.beginPath();
          ctx.moveTo(w.x + sx, w.y + 4); ctx.lineTo(w.x + sx, w.y + roofH - 7);
          ctx.stroke();
        }
      } else if (tier === 2 || tier === 3) {
        // Commercial / Industrial: corrugated container ribs
        ctx.strokeStyle = "rgba(0, 0, 0, 0.28)";
        ctx.lineWidth = 2;
        for (let rx = 10; rx < w.w; rx += 10) {
          ctx.beginPath();
          ctx.moveTo(w.x + rx, w.y + 5); ctx.lineTo(w.x + rx, w.y + roofH - 7);
          ctx.stroke();
        }
      } else if (tier === 6 || tier === 9) {
        // Military / Safe-Zone: riveted steel barrier plate
        ctx.fillStyle = "rgba(255,255,255,0.12)";
        [[10,10],[w.w-10,10],[10,roofH-12],[w.w-10,roofH-12]].forEach(([dx, dy]) => {
          ctx.beginPath(); ctx.arc(w.x + dx, w.y + dy, 2, 0, Math.PI * 2); ctx.fill();
        });
      } else {
        ctx.strokeStyle = "rgba(0, 0, 0, 0.26)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(w.x + 6, w.y + roofH * 0.44); ctx.lineTo(w.x + w.w - 6, w.y + roofH * 0.44);
        ctx.stroke();
      }

      if (w.seed > 0.46 && tier >= 1) {
        ctx.strokeStyle = env.wallCrack || "rgba(255,255,255,0.09)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(w.x + 14 + w.seed * 16, w.y + 8);
        ctx.lineTo(w.x + 26 + w.seed * 16, w.y + 26);
        ctx.lineTo(w.x + 18 + w.seed * 22, w.y + roofH - 12);
        ctx.stroke();
      }

      // Crisp rooftop signboard plaque matching the territory (e.g., CANTEEN, TICKETS, WASHROOM)
      ctx.fillStyle = "rgba(9, 13, 20, 0.72)";
      ctx.beginPath();
      ctx.roundRect(w.x + 8, w.y + 22, w.w - 16, 18, 3);
      ctx.fill();
      ctx.fillStyle = "rgba(241, 245, 249, 0.9)";
      ctx.font = "800 8.5px -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, w.x + w.w / 2, w.y + 31);

      // Tiny front doorway notch on south wall face
      ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
      ctx.fillRect(w.x + w.w / 2 - 7, w.y + roofH + 1, 14, 9);

      ctx.restore();
    }

    // Crisp hand-inked outline
    ctx.strokeStyle = env.wallBorder || "#64748b";
    ctx.lineWidth = w.isBorder ? 2 : 1.6;
    ctx.strokeRect(w.x + 0.8, w.y + 0.8, w.w - 1.6, w.h - 1.6);
  }

  function drawProp(ctx, prop) {
    ctx.save();
    ctx.translate(prop.x, prop.y);
    ctx.rotate(prop.rot);
    ctx.globalAlpha = 0.72;

    if (prop.kind === "tree") {
      drawShadow(ctx, 13, 10, 4);
      ctx.fillStyle = "#365314";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#4d7c0f";
      ctx.beginPath();
      ctx.arc(-3, -3, 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (prop.kind === "crate") {
      ctx.fillStyle = "#78350f";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.fillRect(-10, -10, 20, 20);
      ctx.strokeRect(-10, -10, 20, 20);
      ctx.beginPath();
      ctx.moveTo(-10, -10); ctx.lineTo(10, 10);
      ctx.moveTo(10, -10); ctx.lineTo(-10, 10);
      ctx.stroke();
    } else if (prop.kind === "car") {
      drawShadow(ctx, 20, 11, 3);
      ctx.fillStyle = "#334155";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-18, -10, 36, 20, 4);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#1e293b";
      ctx.fillRect(-8, -7, 15, 14);
    } else {
      // Rubble / rock cluster
      ctx.fillStyle = "#475569";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(-4, 2, 6, 0, Math.PI * 2);
      ctx.arc(5, -2, 4.5, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  function drawExit(ctx, exit, stage, time, locked, unlockAnim) {
    ctx.save();
    ctx.translate(exit.x, exit.y);
    const pulse = 0.5 + 0.5 * Math.sin(time * 4.5);
    const color = locked ? "#ef4444" : stage === 50 ? "#f472b6" : "#22c55e";
    const glow = locked ? "rgba(239, 68, 68, 0.28)" : stage === 50 ? "rgba(244, 114, 182, 0.4)" : "rgba(34, 197, 94, 0.36)";

    // Expanding unlock wave
    if (!locked && unlockAnim > 0 && unlockAnim < 1) {
      ctx.strokeStyle = `rgba(74, 222, 128, ${1 - unlockAnim})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 24 + unlockAnim * 44, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 26 + pulse * 5, 0, Math.PI * 2);
    ctx.fill();

    // Hand-drawn gate frame
    ctx.fillStyle = locked ? "#2b1316" : "#0e291d";
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(-21, -21, 42, 42, 8);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.roundRect(-18, -18, 36, 36, 6);
    ctx.stroke();
    ctx.shadowBlur = 0;

    if (locked) {
      // Barred door + padlock icon
      ctx.strokeStyle = "rgba(239, 68, 68, 0.55)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-14, -14); ctx.lineTo(14, 14);
      ctx.moveTo(14, -14); ctx.lineTo(-14, 14);
      ctx.stroke();
    }

    ctx.fillStyle = color;
    ctx.font = "800 9px -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(locked ? "LOCKED" : stage === 50 ? "SON" : "EXIT", 0, 0);

    ctx.restore();
  }

  return {
    drawFather,
    drawCompanion,
    drawZombie,
    drawDeathEffect,
    drawWall,
    drawProp,
    drawExit,
  };
})();
