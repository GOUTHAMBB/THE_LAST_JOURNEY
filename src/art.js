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

    // Elena's green healing beam + floating "+1 HP" indicator
    if (!isRamon && comp.healBeam && comp.healBeam.timer > 0) {
      const a = Math.min(1, comp.healBeam.timer * 1.4);
      ctx.save();
      ctx.strokeStyle = `rgba(74, 222, 128, ${a * 0.85})`;
      ctx.lineWidth = 4;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(comp.healBeam.tx - comp.x, comp.healBeam.ty - comp.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = `rgba(74, 222, 128, ${a})`;
      ctx.font = "800 11px -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(comp.healBeam.label || "+1 HP", comp.healBeam.tx - comp.x, comp.healBeam.ty - comp.y - 24 - (0.9 - comp.healBeam.timer) * 18);
      ctx.restore();
    }

    if (!isRamon && comp.healCooldown <= 0 && comp.hp > 2) {
      const p = 0.35 + Math.sin(time * 5) * 0.2;
      ctx.strokeStyle = `rgba(74, 222, 128, ${p})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, comp.radius + 7 + Math.sin(time * 4) * 2, 0, Math.PI * 2);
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

    // Elena med-cross pack & medical kit (NO weapon — dedicated healer!)
    if (!isRamon) {
      ctx.fillStyle = "#f8fafc";
      ctx.fillRect(-12, -5, 6, 10);
      ctx.strokeRect(-12, -5, 6, 10);
      // Red cross emblem on medic pack
      ctx.fillStyle = "#16a34a";
      ctx.fillRect(-10, -3.5, 2, 7);
      ctx.fillRect(-11.5, -1.5, 5, 3);
      // Healing med-satchel held in front (no gun)
      ctx.fillStyle = "#dcfce7";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.roundRect(7, -4, 7, 8, 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // Ramon's weapon (Combat Support)
      ctx.fillStyle = "#1e293b";
      ctx.beginPath();
      ctx.roundRect(7, -2, 12, 4, 1.2);
      ctx.fill();
      ctx.stroke();
    }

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
    // 1. Boss initial phase: appear as an injured fleeing HUMAN with a blood trail!
    if (e.isBoss && e.transformState === "zombie") {
      ctx.save();
      // Subtle blood droplets trailing behind as the injured human flees
      if (e.bloodTrail && e.bloodTrail.length) {
        for (let b = 0; b < e.bloodTrail.length; b++) {
          const drop = e.bloodTrail[b];
          const alpha = Math.max(0.12, drop.life / 4.5) * 0.65;
          ctx.fillStyle = `rgba(153, 27, 27, ${alpha})`;
          ctx.beginPath();
          ctx.arc(drop.x, drop.y, drop.r || 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.translate(e.x, e.y);
      drawShadow(ctx, 13, 9, 4);
      ctx.rotate(e.angle || 0);
      // Human torso (weathered civilian jacket + dark red bloodstain)
      ctx.fillStyle = "#64748b";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, 8.5, 11.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "rgba(185, 28, 28, 0.8)";
      ctx.beginPath();
      ctx.arc(-2, 4, 3.8, 0, Math.PI * 2);
      ctx.fill();
      // Human head & dark hair
      ctx.fillStyle = "#e8be9e";
      ctx.beginPath();
      ctx.arc(1.5, 0, 6.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#1f2937";
      ctx.beginPath();
      ctx.arc(-0.5, 0, 6.2, Math.PI * 0.55, Math.PI * 1.45);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    // 2. Boss dramatic transformation animation (~2.4s shaking, growing, dark vortex)
    if (e.isBoss && e.transformState === "transforming") {
      const p = e.transformProgress || 0;
      const shakeX = (Math.random() - 0.5) * (4 + p * 8);
      const shakeY = (Math.random() - 0.5) * (4 + p * 8);
      const curR = 11 + (e.radius - 11) * p;
      const theme = e.themeColor || "#ef4444";

      ctx.save();
      ctx.translate(e.x + shakeX, e.y + shakeY);

      // Dark swirling transformation aura
      ctx.fillStyle = `rgba(10, 8, 16, ${0.28 + p * 0.35})`;
      ctx.beginPath();
      ctx.arc(0, 0, curR + 18 + Math.sin(time * 22) * 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = theme;
      ctx.lineWidth = 2.5 + p * 2;
      ctx.beginPath();
      ctx.arc(0, 0, curR + 10 + Math.sin(time * 18) * 4, time * 4, time * 4 + Math.PI * 1.4);
      ctx.stroke();

      // Morphing body
      ctx.globalAlpha = e.bossType === "phantom" ? 0.45 + 0.55 * Math.sin(time * 36) : 1;
      ctx.fillStyle = p < 0.45 ? "#22c55e" : theme;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, curR, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();

      ctx.fillStyle = "#fef08a";
      ctx.font = "800 9px -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("TRANSFORMING...", 0, -curR - 14);
      ctx.restore();
      return;
    }

    // Phantom temporarily invisible while teleporting
    if (e.isBoss && e.phantomHidden) return;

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

    // Unmistakable boss halo ring matching each boss's unique theme color
    if (e.isBoss) {
      const bp = 0.5 + 0.5 * Math.sin(time * 5);
      ctx.strokeStyle = e.phase === 2 ? "#fb7185" : (e.themeColor || "#ef4444");
      ctx.globalAlpha = 0.45 + bp * 0.35;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 8 + bp * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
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

    // Type-specific distinct silhouettes & hand-drawn armor/equipment
    if (e.type === "blue") {
      // Armoured Enforcer: boxy riot shoulder pads + helmet visor strip
      ctx.fillStyle = "#1d4ed8";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.fillRect(-e.radius * 0.55, -e.radius * 1.15, e.radius * 0.9, 6);
      ctx.strokeRect(-e.radius * 0.55, -e.radius * 1.15, e.radius * 0.9, 6);
      ctx.fillRect(-e.radius * 0.55, e.radius * 0.72, e.radius * 0.9, 6);
      ctx.strokeRect(-e.radius * 0.55, e.radius * 0.72, e.radius * 0.9, 6);
      ctx.strokeStyle = e.hp > 1 ? "#93c5fd" : "rgba(147, 197, 253, 0.35)";
      ctx.lineWidth = e.hp > 1 ? 2.5 : 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.98, -Math.PI * 0.65, Math.PI * 0.65);
      ctx.stroke();
    } else if (e.type === "orange") {
      // Shielded Hazmat: rear tank pack + front segmented riot shield
      ctx.fillStyle = "#9a3412";
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.fillRect(-e.radius * 1.05, -e.radius * 0.55, 6, e.radius * 1.1);
      ctx.strokeRect(-e.radius * 1.05, -e.radius * 0.55, 6, e.radius * 1.1);
      if (e.shield > 0) {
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
      }
    } else if (e.type === "ranged") {
      // Hooded cowl & glowing mutagenic emitter
      ctx.fillStyle = e.isElite ? "#e879f9" : "#c084fc";
      ctx.beginPath();
      ctx.arc(e.radius * 0.72, e.radius * 0.38, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.isBoss) {
      const bt = e.bossType || "brute";
      if (bt === "brute") {
        // Massive armored shoulders & glowing amber eyes
        ctx.fillStyle = "#57534e"; ctx.strokeStyle = INK; ctx.lineWidth = 2;
        ctx.fillRect(-e.radius * 0.45, -e.radius * 1.12, e.radius * 0.9, 9); ctx.strokeRect(-e.radius * 0.45, -e.radius * 1.12, e.radius * 0.9, 9);
        ctx.fillRect(-e.radius * 0.45, e.radius * 0.85, e.radius * 0.9, 9); ctx.strokeRect(-e.radius * 0.45, e.radius * 0.85, e.radius * 0.9, 9);
        ctx.fillStyle = "#fde047";
        ctx.beginPath(); ctx.arc(e.radius * 0.38, -5, 3, 0, Math.PI * 2); ctx.arc(e.radius * 0.38, 5, 3, 0, Math.PI * 2); ctx.fill();
      } else if (bt === "phantom") {
        // Flickering eerie tendrils & violet slit eyes
        ctx.strokeStyle = "#c084fc"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, e.radius + 4, time * 2, time * 2 + Math.PI * 0.8); ctx.stroke();
        ctx.fillStyle = "#e879f9";
        ctx.fillRect(e.radius * 0.25, -6, 6, 2.5); ctx.fillRect(e.radius * 0.25, 3.5, 6, 2.5);
      } else if (bt === "plague") {
        // Glowing toxic pustules / growths
        ctx.fillStyle = "#a3e635"; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
        [[-8,-10],[6,-12],[-10,8],[4,11],[-2,13]].forEach(([px, py]) => {
          ctx.beginPath(); ctx.arc(px, py, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        });
      } else if (bt === "stalker") {
        // Razor-sharp claws & fierce eyes
        ctx.strokeStyle = "#fecdd3"; ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(e.radius * 0.8, -10); ctx.lineTo(e.radius + 13, -14);
        ctx.moveTo(e.radius * 0.8, 10); ctx.lineTo(e.radius + 13, 14);
        ctx.stroke();
        ctx.fillStyle = "#fb7185";
        ctx.beginPath(); ctx.arc(e.radius * 0.42, -4, 2.6, 0, Math.PI * 2); ctx.arc(e.radius * 0.42, 4, 2.6, 0, Math.PI * 2); ctx.fill();
      } else {
        // Harbinger: jagged crown mantle & burning eyes
        ctx.strokeStyle = "#fb7185"; ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, e.radius + 3, -Math.PI * 0.7, Math.PI * 0.7);
        ctx.stroke();
        ctx.fillStyle = e.phase === 2 ? "#fde047" : "#fecaca";
        ctx.beginPath(); ctx.arc(e.radius * 0.36, -5, 3, 0, Math.PI * 2); ctx.arc(e.radius * 0.36, 5, 3, 0, Math.PI * 2); ctx.fill();
      }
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

  const TERRITORY_BUILDING_SPRITES = [
    ["bus_depot-1", "carpark-1", "bakery-1", "community_centre-1"],
    ["homes-1", "cottage-1", "shared_house-1", "bakery-1"],
    ["market-1", "bank-1", "city_shops_b-1", "city_offices_b-1"],
    ["salvage_yard-1", "repair_shop-1", "cold_store-1", "brickworks-1"],
    ["clinic-1", "library-1", "school-1", "community_centre-1"],
    ["sewage_plant-1", "boiler-1", "waterworks-1", "cold_store-1"],
    ["police-1", "fire_station-1", "water_tower-1", "repair_shop-1"],
    ["carpark-1", "salvage_yard-1", "brickworks-1", "bus_depot-1"],
    ["barn-1", "cottage-1", "homes-1", "pantry-1"],
    ["community_centre-1", "clinic-1", "water_tower-1", "city_flats_a-1"],
  ];

  const spriteCache = {};
  function loadSprite(relPath) {
    if (spriteCache[relPath]) return spriteCache[relPath];
    const img = new Image();
    img.src = "assets/" + relPath;
    spriteCache[relPath] = img;
    return img;
  }

  function isReady(img) {
    return img && img.complete && img.naturalWidth > 0;
  }

  function drawAspectFit(ctx, img, cx, cy, maxW, maxH) {
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const scale = Math.min(maxW / iw, maxH / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
  }

  // Preload active prop sprites
  (function preloadSprites() {
    ["oak-autumn", "pine-summer", "handcart", "truck", "bus", "rubble", "streetlamp"].forEach((name) => {
      loadSprite("props/" + name + ".webp");
    });
  })();

  function drawWall(ctx, w, env, tier) {
    const x = w.x;
    const y = w.y;
    const ww = w.w;
    const wh = w.h;
    const adjN = !!w.adjN;
    const adjS = !!w.adjS;
    const adjW = !!w.adjW;
    const adjE = !!w.adjE;

    // 1. OUTER PERIMETER COMPOUND WALL (weathered stone/brick coping instead of black void)
    if (w.isBorder) {
      ctx.fillStyle = env.wallOuter || "#5c5349";
      ctx.fillRect(x, y, ww + 0.6, wh + 0.6);

      // Subtle stone block masonry courses
      ctx.strokeStyle = "rgba(25, 19, 14, 0.28)";
      ctx.lineWidth = 1;
      for (let by = y + 20; by < y + wh; by += 20) {
        ctx.beginPath(); ctx.moveTo(x, by); ctx.lineTo(x + ww, by); ctx.stroke();
      }
      for (let bx = x + 26; bx < x + ww; bx += 26) {
        ctx.beginPath(); ctx.moveTo(bx, y); ctx.lineTo(bx, y + wh); ctx.stroke();
      }

      // Highlighted stone coping edge facing the playable arena
      ctx.fillStyle = "rgba(255, 248, 232, 0.14)";
      if (w.r === 0) ctx.fillRect(x, y + wh - 10, ww, 8);
      if (w.r === 8) ctx.fillRect(x, y + 2, ww, 8);
      if (w.c === 0) ctx.fillRect(x + ww - 10, y, 8, wh);
      if (w.c === 15) ctx.fillRect(x + 2, y, 8, wh);

      // Inked inner border rim
      ctx.strokeStyle = env.wallBorder || "#2b211a";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      if (!adjN) { ctx.moveTo(x, y + 0.8); ctx.lineTo(x + ww, y + 0.8); }
      if (!adjS) { ctx.moveTo(x, y + wh - 0.8); ctx.lineTo(x + ww, y + wh - 0.8); }
      if (!adjW) { ctx.moveTo(x + 0.8, y); ctx.lineTo(x + 0.8, y + wh); }
      if (!adjE) { ctx.moveTo(x + ww - 0.8, y); ctx.lineTo(x + ww - 0.8, y + wh); }
      ctx.stroke();
      return;
    }

    // 2. INTERIOR HAND-ILLUSTRATED BUILDING (continuous unified roofs, facades, windows, doors)
    // Grounded soft directional drop shadow cast southeast
    ctx.fillStyle = "rgba(26, 20, 14, 0.36)";
    if (!adjS) ctx.fillRect(x + 6, y + wh, ww, 11);
    if (!adjE) ctx.fillRect(x + ww, y + 8, 10, wh - 2);

    // Choose cohesive warm architectural roof palette per territory
    const roofPalettes = [
      ["#8c4a38", "#6e5244", "#55645c", "#7c5c3e"], // Tier 0: terracotta / slate / moss station roofs
      ["#9a4f38", "#64564d", "#4f625a", "#8a6a44"], // Tier 1: residential pitched roofs
      ["#4f5b66", "#5e534a", "#475569", "#6b5a4e"], // Tier 2: commercial city roofs
      ["#57534e", "#6b4c35", "#44403c", "#52525b"], // Tier 3: industrial corrugated roofs
      ["#475569", "#3b4d5e", "#52606d", "#4a5568"], // Tier 4: hospital concrete roofs
    ];
    const pIdx = Math.min(roofPalettes.length - 1, Math.max(0, tier));
    const baseRoof = roofPalettes[pIdx][(w.c + w.r * 2) % 4];
    const roofH = !adjS ? wh - 16 : wh;

    // Base roof fill (connects seamlessly across neighboring cells)
    ctx.fillStyle = tier <= 4 ? baseRoof : env.wallFill;
    ctx.fillRect(x, y, ww + (adjE ? 0.6 : 0), roofH + (adjS ? 0.6 : 0));

    // Sunlit north-slope highlight vs deeper south-slope shading (gives real 2.5D pitched roof depth)
    if (!adjN && adjS) {
      ctx.fillStyle = "rgba(255, 240, 214, 0.14)";
      ctx.fillRect(x, y, ww, 18);
    }
    ctx.fillStyle = "rgba(20, 14, 10, 0.12)";
    ctx.fillRect(x, y + roofH * 0.55, ww, roofH * 0.45);

    // Overlapping terracotta / slate shingle courses across every single cell
    ctx.save();
    if (tier <= 1) {
      ctx.strokeStyle = "rgba(25, 16, 12, 0.24)";
      ctx.lineWidth = 1.2;
      for (let ry = y + 12; ry < y + roofH - 2; ry += 12) {
        ctx.beginPath();
        ctx.moveTo(x, ry);
        ctx.lineTo(x + ww, ry);
        ctx.stroke();
        // Staggered vertical shingle ticks
        const offset = ((ry - y) % 24 === 0) ? 0 : 9;
        for (let rx = x + offset; rx < x + ww; rx += 18) {
          ctx.beginPath();
          ctx.moveTo(rx, ry - 12);
          ctx.lineTo(rx, ry);
          ctx.stroke();
        }
      }
      // Lighter ridge cap along center of north-facing roofs
      if (!adjN) {
        ctx.fillStyle = "rgba(245, 232, 210, 0.22)";
        ctx.fillRect(x, y + 3, ww, 4);
      }
    } else {
      // Standing-seam / corrugated roof panels for commercial, industrial, hospital, etc.
      ctx.strokeStyle = "rgba(0, 0, 0, 0.24)";
      ctx.lineWidth = 1.5;
      for (let rx = x + 12; rx < x + ww; rx += 12) {
        ctx.beginPath();
        ctx.moveTo(rx, y);
        ctx.lineTo(rx, y + roofH);
        ctx.stroke();
      }
    }

    // Subtle organic roof weathering & cracks
    if (w.seed > 0.52) {
      ctx.strokeStyle = "rgba(20, 14, 10, 0.28)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 14 + w.seed * 14, y + 10);
      ctx.lineTo(x + 28 + w.seed * 12, y + 28);
      ctx.lineTo(x + 19 + w.seed * 18, y + roofH - 12);
      ctx.stroke();
    }

    // Varied rooftop fixtures (skylights, vents, brick chimneys, AC units) — no empty flat blocks
    if (w.seed > 0.62 && roofH > 40) {
      ctx.fillStyle = "rgba(22, 34, 48, 0.72)";
      ctx.fillRect(x + 18, y + 18, 26, 16);
      ctx.fillStyle = "rgba(186, 230, 253, 0.22)";
      ctx.fillRect(x + 20, y + 20, 10, 12);
      ctx.strokeStyle = "rgba(241, 245, 249, 0.35)";
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x + 18, y + 18, 26, 16);
    } else if (w.seed < 0.28 && roofH > 40) {
      // Brick chimney / roof vent housing
      ctx.fillStyle = "#5a463a";
      ctx.fillRect(x + ww - 24, y + 14, 14, 14);
      ctx.fillStyle = "#2b211a";
      ctx.fillRect(x + ww - 20, y + 18, 6, 6);
      ctx.strokeStyle = "#231a14";
      ctx.lineWidth = 1.3;
      ctx.strokeRect(x + ww - 24, y + 14, 14, 14);
    }
    ctx.restore();

    // Exposed south exterior facade (warm stucco/brick wall, framed windows, wooden doorway, awning)
    if (!adjS) {
      const fy = y + roofH;
      const fh = wh - roofH;

      // Eave shadow band & cream/brick facade plaster
      ctx.fillStyle = "#b8ab98";
      ctx.fillRect(x, fy, ww, fh);
      ctx.fillStyle = "rgba(30, 20, 14, 0.32)";
      ctx.fillRect(x, fy, ww, 4);

      // Colored architectural awning / canopy overhang
      const tIdx = Math.max(0, Math.min(9, tier));
      const accents = TERRITORY_ACCENTS[tIdx];
      ctx.fillStyle = accents[(w.c * 3 + w.r * 5) % accents.length];
      ctx.fillRect(x, fy - 4, ww, 5);
      // Awning stripe ticks
      ctx.fillStyle = "rgba(255, 255, 255, 0.24)";
      for (let ax = x + 6; ax < x + ww; ax += 14) {
        ctx.fillRect(ax, fy - 4, 6, 5);
      }

      // Framed glass windows with mullions
      const drawWin = (wx) => {
        ctx.fillStyle = "#1e293b";
        ctx.fillRect(wx, fy + 4, 14, 8);
        ctx.fillStyle = "rgba(186, 230, 253, 0.28)";
        ctx.fillRect(wx + 1, fy + 5, 5, 6);
        ctx.strokeStyle = "#3f332a";
        ctx.lineWidth = 1;
        ctx.strokeRect(wx, fy + 4, 14, 8);
      };
      drawWin(x + 10);
      drawWin(x + ww - 24);

      // Recessed wooden doorway & stone step on alternating facade segments
      if ((w.c + w.r) % 2 === 0) {
        ctx.fillStyle = "#3b281e";
        ctx.fillRect(x + ww / 2 - 7, fy + 3, 14, fh - 3);
        ctx.fillStyle = "#948978";
        ctx.fillRect(x + ww / 2 - 9, fy + fh - 1, 18, 3);
      }
    }

    // Inked outline ONLY on exposed outer edges (no tile grid seams inside buildings)
    ctx.strokeStyle = "#2b211a";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    if (!adjN) { ctx.moveTo(x, y + 0.8); ctx.lineTo(x + ww, y + 0.8); }
    if (!adjS) { ctx.moveTo(x, y + wh - 0.8); ctx.lineTo(x + ww, y + wh - 0.8); }
    if (!adjW) { ctx.moveTo(x + 0.8, y); ctx.lineTo(x + 0.8, y + wh); }
    if (!adjE) { ctx.moveTo(x + ww - 0.8, y); ctx.lineTo(x + ww - 0.8, y + wh); }
    ctx.stroke();
  }

  function drawProp(ctx, prop) {
    ctx.save();
    ctx.translate(prop.x, prop.y);
    ctx.globalAlpha = 0.88;

    let spritePath = "props/rubble.webp";
    let maxSize = 34;
    if (prop.kind === "tree") {
      spritePath = (prop.rot > 0) ? "props/oak-autumn.webp" : "props/pine-summer.webp";
      maxSize = 46;
    } else if (prop.kind === "crate") {
      spritePath = "props/handcart.webp";
      maxSize = 34;
    } else if (prop.kind === "car") {
      spritePath = (prop.rot > 0) ? "props/truck.webp" : "props/bus.webp";
      maxSize = 54;
    }

    const img = loadSprite(spritePath);
    if (isReady(img)) {
      drawShadow(ctx, maxSize * 0.34, maxSize * 0.2, 8);
      drawAspectFit(ctx, img, 0, -2, maxSize, maxSize);
      ctx.restore();
      return;
    }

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
