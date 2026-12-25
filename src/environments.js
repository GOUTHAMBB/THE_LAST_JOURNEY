window.TLJ = window.TLJ || {};

TLJ.Environments = (function () {
  // 10 distinct geographical territories (5 stages each, 50 stages total)
  const TERRITORIES = [
    {
      id: 0,
      name: "RAILWAY STATION & SURROUNDINGS",
      bg: "#c8c0b0",
      gridLine: "rgba(62, 54, 44, 0.1)",
      mapLine: "rgba(62, 54, 44, 0.2)",
      wallFill: "#7d4b3a",
      wallOuter: "#5c5349",
      wallBorder: "#2b211a",
      wallCrack: "rgba(35, 25, 18, 0.26)",
      playerColor: "#0f172a",
      playerAccent: "#e07a5f",
      bulletColor: "#0284c7",
      bulletGlow: "rgba(2, 132, 199, 0.5)",
      particleColor: "rgba(92, 78, 62, 0.28)",
      isLight: true,
    },
    {
      id: 1,
      name: "ABANDONED RESIDENTIAL AREA",
      bg: "#e5e7eb",
      gridLine: "rgba(15, 23, 42, 0.07)",
      mapLine: "rgba(30, 41, 59, 0.16)",
      wallFill: "#475569",
      wallOuter: "#1e293b",
      wallBorder: "#94a3b8",
      wallCrack: "rgba(226, 232, 240, 0.18)",
      playerColor: "#0f172a",
      playerAccent: "#0ea5e9",
      bulletColor: "#0369a1",
      bulletGlow: "rgba(3, 105, 161, 0.55)",
      particleColor: "rgba(100, 116, 139, 0.22)",
      isLight: true,
    },
    {
      id: 2,
      name: "COMMERCIAL CITY STREETS",
      bg: "#94a3b8",
      gridLine: "rgba(15, 23, 42, 0.12)",
      mapLine: "rgba(15, 23, 42, 0.22)",
      wallFill: "#1e293b",
      wallOuter: "#0f172a",
      wallBorder: "#475569",
      wallCrack: "rgba(148, 163, 184, 0.22)",
      playerColor: "#0f172a",
      playerAccent: "#38bdf8",
      bulletColor: "#e0f2fe",
      bulletGlow: "rgba(56, 189, 248, 0.7)",
      particleColor: "rgba(226, 232, 240, 0.3)",
      isLight: false,
    },
    {
      id: 3,
      name: "INDUSTRIAL ZONE",
      bg: "#525b66",
      gridLine: "rgba(226, 232, 240, 0.08)",
      mapLine: "rgba(248, 250, 252, 0.15)",
      wallFill: "#27272a",
      wallOuter: "#18181b",
      wallBorder: "#a16207",
      wallCrack: "rgba(251, 191, 36, 0.16)",
      playerColor: "#f8fafc",
      playerAccent: "#f59e0b",
      bulletColor: "#fde68a",
      bulletGlow: "rgba(245, 158, 11, 0.75)",
      particleColor: "rgba(251, 191, 36, 0.25)",
      isLight: false,
    },
    {
      id: 4,
      name: "ABANDONED HOSPITAL & MEDICAL DISTRICT",
      bg: "#334155",
      gridLine: "rgba(203, 213, 225, 0.08)",
      mapLine: "rgba(103, 232, 249, 0.14)",
      wallFill: "#0f172a",
      wallOuter: "#020617",
      wallBorder: "#38bdf8",
      wallCrack: "rgba(125, 211, 252, 0.18)",
      playerColor: "#f8fafc",
      playerAccent: "#22d3ee",
      bulletColor: "#67e8f9",
      bulletGlow: "rgba(34, 211, 238, 0.75)",
      particleColor: "rgba(203, 213, 225, 0.22)",
      isLight: false,
    },
    {
      id: 5,
      name: "UNDERGROUND TUNNELS",
      bg: "#171f2e",
      gridLine: "rgba(148, 163, 184, 0.07)",
      mapLine: "rgba(148, 163, 184, 0.16)",
      wallFill: "#090d16",
      wallOuter: "#05070c",
      wallBorder: "#334155",
      wallCrack: "rgba(148, 163, 184, 0.14)",
      playerColor: "#ffffff",
      playerAccent: "#818cf8",
      bulletColor: "#a5b4fc",
      bulletGlow: "rgba(129, 140, 248, 0.85)",
      particleColor: "rgba(148, 163, 184, 0.25)",
      isLight: false,
    },
    {
      id: 6,
      name: "MILITARY CHECKPOINT",
      bg: "#141a15",
      gridLine: "rgba(163, 230, 53, 0.06)",
      mapLine: "rgba(190, 242, 100, 0.12)",
      wallFill: "#0c120d",
      wallOuter: "#060907",
      wallBorder: "#65a30d",
      wallCrack: "rgba(190, 242, 100, 0.14)",
      playerColor: "#ffffff",
      playerAccent: "#facc15",
      bulletColor: "#fde047",
      bulletGlow: "rgba(250, 204, 21, 0.85)",
      particleColor: "rgba(250, 204, 21, 0.28)",
      isLight: false,
    },
    {
      id: 7,
      name: "DESTROYED HIGHWAY",
      bg: "#161116",
      gridLine: "rgba(251, 146, 60, 0.06)",
      mapLine: "rgba(248, 250, 252, 0.12)",
      wallFill: "#0b080c",
      wallOuter: "#050406",
      wallBorder: "#9a3412",
      wallCrack: "rgba(251, 146, 60, 0.16)",
      playerColor: "#ffffff",
      playerAccent: "#fb923c",
      bulletColor: "#fdba74",
      bulletGlow: "rgba(251, 146, 60, 0.88)",
      particleColor: "rgba(251, 146, 60, 0.34)",
      isLight: false,
    },
    {
      id: 8,
      name: "OUTSKIRTS & RESIDENTIAL COLONY",
      bg: "#1a0c11",
      gridLine: "rgba(239, 68, 68, 0.08)",
      mapLine: "rgba(248, 113, 113, 0.14)",
      wallFill: "#0d0609",
      wallOuter: "#060304",
      wallBorder: "#b91c1c",
      wallCrack: "rgba(248, 113, 113, 0.18)",
      playerColor: "#ffffff",
      playerAccent: "#f87171",
      bulletColor: "#fca5a5",
      bulletGlow: "rgba(248, 113, 113, 0.9)",
      particleColor: "rgba(239, 68, 68, 0.38)",
      isLight: false,
    },
    {
      id: 9,
      name: "FINAL SAFE-ZONE TERRITORY",
      bg: "#12060a",
      gridLine: "rgba(244, 63, 94, 0.1)",
      mapLine: "rgba(251, 113, 133, 0.18)",
      wallFill: "#090306",
      wallOuter: "#040102",
      wallBorder: "#f43f5e",
      wallCrack: "rgba(251, 113, 133, 0.24)",
      playerColor: "#ffffff",
      playerAccent: "#f43f5e",
      bulletColor: "#ffffff",
      bulletGlow: "rgba(244, 63, 94, 0.95)",
      particleColor: "rgba(251, 113, 133, 0.48)",
      isLight: false,
    },
  ];

  const motes = [];
  for (let i = 0; i < 42; i++) {
    motes.push({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.025,
      vy: -0.01 - Math.random() * 0.025,
      size: 1 + Math.random() * 2.2,
    });
  }

  function getForWave(stage) {
    const idx = Math.min(TERRITORIES.length - 1, Math.floor((Math.max(1, stage) - 1) / 5));
    return TERRITORIES[idx];
  }

  function update(dt) {
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.y < -0.05) m.y = 1.05;
      if (m.x < -0.05) m.x = 1.05;
      if (m.x > 1.05) m.x = -0.05;
    }
  }

  function render(ctx, width, height, stage, time) {
    const env = getForWave(stage);

    // Background fill
    ctx.fillStyle = env.bg;
    ctx.fillRect(0, 0, width, height);

    // Territory-specific continuous hand-drawn terrain (no chessboard/grid-editor seams!)
    const tier = Math.floor((Math.max(1, stage) - 1) / 5);

    // Subtle organic surface texture washes (soft broad patches, never grid-aligned squares)
    ctx.save();
    for (let i = 0; i < 18; i++) {
      const px = ((Math.sin(i * 73.1 + stage * 11.7) * 0.5 + 0.5) * width);
      const py = ((Math.cos(i * 41.3 + stage * 19.3) * 0.5 + 0.5) * height);
      const r = 90 + (i % 5) * 44;
      const g = ctx.createRadialGradient(px, py, 8, px, py, r);
      const tint = env.isLight ? "rgba(71, 85, 105, 0.055)" : "rgba(0, 0, 0, 0.14)";
      g.addColorStop(0, tint);
      g.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Scattered fine surface grit / pebbles / weathering specks
    ctx.fillStyle = env.isLight ? "rgba(30, 41, 59, 0.08)" : "rgba(255, 255, 255, 0.035)";
    for (let i = 0; i < 95; i++) {
      const gx = ((Math.sin(i * 19.7 + stage * 7.3) * 0.5 + 0.5) * width);
      const gy = ((Math.cos(i * 29.1 + stage * 13.1) * 0.5 + 0.5) * height);
      ctx.fillRect(gx, gy, (i % 3) + 1.2, (i % 2) + 1.2);
    }
    ctx.restore();

    // Territory landmarks painted beneath characters & walls
    ctx.save();
    if (tier === 0) {
      // Concrete platform slabs flanking the slim railway corridor
      ctx.fillStyle = "#cfc8ba";
      ctx.fillRect(0, height * 0.34, width, height * 0.115);
      ctx.fillStyle = "#bfb7a8";
      ctx.fillRect(0, height * 0.545, width, height * 0.115);

      // Subtle concrete expansion joints on platforms
      ctx.strokeStyle = "rgba(82, 73, 62, 0.16)";
      ctx.lineWidth = 1;
      for (let jx = 80; jx < width; jx += 120) {
        ctx.beginPath();
        ctx.moveTo(jx, height * 0.34); ctx.lineTo(jx, height * 0.45);
        ctx.moveTo(jx, height * 0.55); ctx.lineTo(jx, height * 0.66);
        ctx.stroke();
      }

      // Slimmer asphalt parking lot (lower band: 22% height instead of 28%)
      ctx.fillStyle = "#484d54";
      ctx.fillRect(0, height * 0.78, width, height * 0.22);
      // Slimmer connecting asphalt road (70px wide instead of 128px)
      ctx.fillStyle = "#4e535b";
      ctx.fillRect(width * 0.64, 0, 70, height * 0.45);
      // Sidewalk kerbs along connecting road
      ctx.fillStyle = "#aba395";
      ctx.fillRect(width * 0.64 - 6, 0, 6, height * 0.45);
      ctx.fillRect(width * 0.64 + 70, 0, 6, height * 0.45);
      // Platform kerb along parking lot
      ctx.fillStyle = "#9e9687";
      ctx.fillRect(0, height * 0.78 - 4, width, 5);

      // Proportional zebra crosswalk across connecting road
      ctx.fillStyle = "rgba(241, 245, 249, 0.55)";
      for (let zx = 0; zx < 4; zx++) {
        ctx.fillRect(width * 0.64 + 8 + zx * 15, height * 0.33, 9, 20);
      }

      // Painted parking space lines (weathered white)
      ctx.strokeStyle = "rgba(236, 232, 222, 0.45)";
      ctx.lineWidth = 2;
      for (let px = 110; px < width - 100; px += 66) {
        ctx.beginPath();
        ctx.moveTo(px, height * 0.795);
        ctx.lineTo(px, height * 0.89);
        ctx.stroke();
      }
      // Dashed amber road centerline along lower roadway
      ctx.setLineDash([16, 14]);
      ctx.strokeStyle = "rgba(234, 179, 8, 0.68)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, height * 0.925);
      ctx.lineTo(width, height * 0.925);
      ctx.stroke();
      ctx.setLineDash([]);

      // Overgrown mossy tufts near kerbs and platform edges
      ctx.fillStyle = "rgba(77, 102, 48, 0.36)";
      for (let gx = 96; gx < width - 90; gx += 165) {
        ctx.beginPath();
        ctx.ellipse(gx, height * 0.78, 14, 4, 0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(gx + 54, height * 0.34, 12, 3.5, -0.1, 0, Math.PI * 2);
        ctx.fill();
      }

      // Slimmer realistic railway track bed (58px tall instead of 112px!)
      const trackTop = height * 0.46;
      const trackH = 58;
      ctx.fillStyle = "#5c554c";
      ctx.fillRect(0, trackTop, width, trackH);
      // Multi-tone gravel pebbles along the ballast bed
      for (let gi = 0; gi < 180; gi++) {
        const bx = ((gi * 73) % width);
        const by = trackTop + 3 + ((gi * 37) % (trackH - 6));
        ctx.fillStyle = gi % 3 === 0 ? "rgba(180, 172, 158, 0.35)" : gi % 2 === 0 ? "rgba(38, 33, 28, 0.45)" : "rgba(120, 110, 96, 0.4)";
        ctx.fillRect(bx, by, 2.5, 2);
      }

      // Weathered timber sleepers
      for (let sx = 10; sx < width; sx += 22) {
        ctx.fillStyle = "#4d3321";
        ctx.fillRect(sx, trackTop + 9, 8, 40);
        ctx.fillStyle = "#2b2520";
        ctx.fillRect(sx + 1, trackTop + 14, 6, 5);
        ctx.fillRect(sx + 1, trackTop + 39, 6, 5);
      }

      // Twin steel rails (26px gauge) with bright specular top sheen
      ctx.strokeStyle = "#3f3a36";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, trackTop + 16); ctx.lineTo(width, trackTop + 16);
      ctx.moveTo(0, trackTop + 42); ctx.lineTo(width, trackTop + 42);
      ctx.stroke();
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, trackTop + 15); ctx.lineTo(width, trackTop + 15);
      ctx.moveTo(0, trackTop + 41); ctx.lineTo(width, trackTop + 41);
      ctx.stroke();

      // Tactile yellow platform safety edge stripes
      ctx.fillStyle = "#d99b1e";
      ctx.fillRect(0, trackTop - 5, width, 5);
      ctx.fillRect(0, trackTop + trackH, width, 5);
      ctx.fillStyle = "rgba(43, 33, 26, 0.25)";
      for (let hx = 10; hx < width; hx += 18) {
        ctx.fillRect(hx, trackTop - 3, 6, 2);
        ctx.fillRect(hx, trackTop + trackH + 1, 6, 2);
      }

      // Warm amber platform station lantern pools (gives immediate Stage 1-5 depth!)
      const lampXs = [200, 480, 760, 1040];
      for (let li = 0; li < lampXs.length; li++) {
        const lx = lampXs[li];
        const flicker = 0.88 + Math.sin(time * 3.1 + li * 2) * 0.12;
        [height * 0.37, height * 0.63].forEach((ly) => {
          const lg = ctx.createRadialGradient(lx, ly, 4, lx, ly, 110);
          lg.addColorStop(0, `rgba(255, 204, 118, ${0.26 * flicker})`);
          lg.addColorStop(1, "rgba(255, 204, 118, 0)");
          ctx.fillStyle = lg;
          ctx.beginPath(); ctx.arc(lx, ly, 110, 0, Math.PI * 2); ctx.fill();
        });
      }
      // Subtle painted platform number stencils
      ctx.fillStyle = "rgba(43, 33, 26, 0.32)";
      ctx.font = "800 11px -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("PLATFORM 1", width * 0.22, height * 0.405);
      ctx.fillText("PLATFORM 2", width * 0.22, height * 0.605);
    } else if (tier === 1) {
      // Residential: slimmer 76px cracked asphalt road with sidewalks & grass yards
      ctx.fillStyle = "rgba(101, 163, 13, 0.16)";
      ctx.fillRect(0, 0, width, height * 0.43);
      ctx.fillRect(0, height * 0.57, width, height * 0.43);
      ctx.fillStyle = "#aba395";
      ctx.fillRect(0, height * 0.44 - 6, width, 6);
      ctx.fillRect(0, height * 0.56, width, 6);
      ctx.fillStyle = "rgba(30, 41, 59, 0.28)";
      ctx.fillRect(0, height * 0.44, width, height * 0.12);
      ctx.strokeStyle = "rgba(248, 250, 252, 0.45)";
      ctx.lineWidth = 2.5;
      ctx.setLineDash([22, 18]);
      ctx.beginPath(); ctx.moveTo(0, height * 0.5); ctx.lineTo(width, height * 0.5); ctx.stroke();
      ctx.setLineDash([]);
    } else if (tier === 2) {
      // Commercial City Streets: boulevard intersection & crosswalk bars
      ctx.fillStyle = "rgba(15, 23, 42, 0.22)";
      ctx.fillRect(width * 0.41, 0, width * 0.18, height);
      ctx.fillRect(0, height * 0.38, width, height * 0.24);
      // Crosswalk bars + warm corner streetlamp pools
      ctx.fillStyle = "rgba(248, 250, 252, 0.22)";
      for (let cw = 0; cw < 6; cw++) {
        ctx.fillRect(width * 0.42 + cw * 36, height * 0.33, 20, 26);
        ctx.fillRect(width * 0.42 + cw * 36, height * 0.63, 20, 26);
      }
      [[width * 0.39, height * 0.36], [width * 0.61, height * 0.36], [width * 0.39, height * 0.64], [width * 0.61, height * 0.64]].forEach(([sx, sy]) => {
        const sg = ctx.createRadialGradient(sx, sy, 4, sx, sy, 95);
        sg.addColorStop(0, "rgba(255, 200, 120, 0.24)"); sg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sx, sy, 95, 0, Math.PI * 2); ctx.fill();
      });
    } else if (tier === 3) {
      // Industrial: hazard stripes & heavy oil puddles
      ctx.fillStyle = "rgba(234, 179, 8, 0.1)";
      ctx.fillRect(0, height * 0.48, width, 16);
      ctx.fillStyle = "rgba(0, 0, 0, 0.24)";
      ctx.beginPath(); ctx.ellipse(width * 0.3, height * 0.35, 58, 28, 0.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(width * 0.72, height * 0.65, 68, 30, -0.2, 0, Math.PI * 2); ctx.fill();
    } else if (tier === 4) {
      // Hospital: muted red emergency corridor stripe & faded floor cross
      ctx.fillStyle = "rgba(239, 68, 68, 0.12)";
      ctx.fillRect(0, height * 0.47, width, 24);
      ctx.fillStyle = "rgba(248, 250, 252, 0.06)";
      ctx.fillRect(width / 2 - 14, height / 2 - 58, 28, 116);
      ctx.fillRect(width / 2 - 58, height / 2 - 14, 116, 28);
    } else if (tier === 5) {
      // Underground tunnels: wet center drainage channel
      ctx.fillStyle = "rgba(56, 189, 248, 0.09)";
      ctx.fillRect(0, height * 0.46, width, 54);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.18)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, height * 0.46); ctx.lineTo(width, height * 0.46);
      ctx.moveTo(0, height * 0.46 + 54); ctx.lineTo(width, height * 0.46 + 54);
      ctx.stroke();
    } else if (tier === 6) {
      // Military checkpoint: helipad "H" ring, painted checkpoint lanes & amber floodlights
      ctx.strokeStyle = "rgba(163, 230, 53, 0.24)";
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(width / 2, height / 2, 118, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "rgba(163, 230, 53, 0.14)";
      ctx.fillRect(width / 2 - 36, height / 2 - 48, 14, 96);
      ctx.fillRect(width / 2 + 22, height / 2 - 48, 14, 96);
      ctx.fillRect(width / 2 - 36, height / 2 - 7, 72, 14);
      const fl = ctx.createRadialGradient(width * 0.25, height * 0.5, 10, width * 0.25, height * 0.5, 220);
      fl.addColorStop(0, "rgba(250, 204, 21, 0.14)"); fl.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = fl; ctx.fillRect(0, 0, width, height);
    } else if (tier === 7) {
      // Destroyed Highway: dark asphalt shoulders, concrete median & double dashed yellow lanes
      ctx.fillStyle = "rgba(15, 23, 42, 0.34)";
      ctx.fillRect(0, height * 0.16, width, height * 0.68);
      ctx.fillStyle = "rgba(100, 116, 139, 0.35)";
      ctx.fillRect(0, height * 0.485, width, 22);
      ctx.strokeStyle = "rgba(250, 204, 21, 0.38)";
      ctx.lineWidth = 3;
      ctx.setLineDash([34, 24]);
      ctx.beginPath();
      ctx.moveTo(0, height * 0.33); ctx.lineTo(width, height * 0.33);
      ctx.moveTo(0, height * 0.67); ctx.lineTo(width, height * 0.67);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (tier === 8) {
      // Outskirts / Rural: worn dirt road, dry grass verges & warm dusk light
      ctx.fillStyle = "rgba(92, 68, 44, 0.26)";
      ctx.fillRect(0, height * 0.38, width, height * 0.24);
      ctx.fillStyle = "rgba(63, 98, 18, 0.14)";
      ctx.fillRect(0, 0, width, height * 0.36);
      ctx.fillRect(0, height * 0.64, width, height * 0.36);
      const dusk = ctx.createRadialGradient(width * 0.8, height * 0.5, 20, width * 0.8, height * 0.5, 360);
      dusk.addColorStop(0, "rgba(251, 146, 60, 0.14)"); dusk.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = dusk; ctx.fillRect(0, 0, width, height);
    } else {
      // Final Safe-Zone: dual sweeping soft searchlight beams & pulsing beacon
      const sweep = Math.sin(time * 0.6) * 0.32;
      ctx.save();
      ctx.translate(width / 2, height / 2);
      ctx.rotate(sweep);
      const beam = ctx.createLinearGradient(0, 0, 520, 0);
      beam.addColorStop(0, "rgba(251, 113, 133, 0.2)");
      beam.addColorStop(1, "rgba(251, 113, 133, 0)");
      ctx.fillStyle = beam;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 540, -0.18, 0.18); ctx.closePath(); ctx.fill();
      ctx.rotate(Math.PI);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 540, -0.15, 0.15); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // Soft atmospheric vignette framing all 50 campaign stages
    const vg = ctx.createRadialGradient(width / 2, height / 2, height * 0.34, width / 2, height / 2, Math.max(width, height) * 0.72);
    vg.addColorStop(0, "rgba(0, 0, 0, 0)");
    vg.addColorStop(1, env.isLight ? "rgba(24, 20, 14, 0.22)" : "rgba(5, 7, 12, 0.44)");
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, width, height);

    // Subtle ambient atmospheric particles
    ctx.fillStyle = env.particleColor;
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      ctx.beginPath();
      ctx.arc(m.x * width, m.y * height, m.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle drifting fog wisps for hand-drawn atmosphere
    ctx.save();
    const fogAlpha = env.isLight ? 0.08 : 0.05;
    ctx.fillStyle = env.isLight ? `rgba(255,255,255,${fogAlpha})` : `rgba(148,163,184,${fogAlpha})`;
    for (let f = 0; f < 3; f++) {
      const fx = ((time * (14 + f * 6) + f * 420) % (width + 320)) - 160;
      const fy = height * (0.25 + f * 0.26);
      ctx.beginPath();
      ctx.ellipse(fx, fy, 170, 48, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Territory subtle lighting vignette (grows deeper in later territories)
    if (tier >= 4) {
      const alpha = Math.min(0.45, (tier - 3) * 0.065);
      const grad = ctx.createRadialGradient(
        width / 2,
        height / 2,
        width * 0.22,
        width / 2,
        height / 2,
        width * 0.68
      );
      grad.addColorStop(0, "rgba(0,0,0,0)");
      grad.addColorStop(1, `rgba(0,0,0,${alpha})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    }
  }

  return {
    TERRITORIES,
    getForWave,
    getForStage: getForWave,
    update,
    render,
  };
})();
