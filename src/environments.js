window.TLJ = window.TLJ || {};

TLJ.Environments = (function () {
  // 10 distinct geographical territories (5 stages each, 50 stages total)
  const TERRITORIES = [
    {
      id: 0,
      name: "RAILWAY STATION & SURROUNDINGS",
      bg: "#dce3ec",
      gridLine: "rgba(15, 23, 42, 0.08)",
      mapLine: "rgba(30, 41, 59, 0.18)",
      wallFill: "#334155",
      wallOuter: "#1e293b",
      wallBorder: "#64748b",
      wallCrack: "rgba(148, 163, 184, 0.22)",
      playerColor: "#0f172a",
      playerAccent: "#3b82f6",
      bulletColor: "#0284c7",
      bulletGlow: "rgba(2, 132, 199, 0.5)",
      particleColor: "rgba(71, 85, 105, 0.22)",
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

    // Subtle 80px cell floor grid matching the rigid map layout
    const gridSize = TLJ.Maps ? TLJ.Maps.CELL : 80;
    ctx.strokeStyle = env.gridLine;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= width; x += gridSize) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = 0; y <= height; y += gridSize) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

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
    const tier = Math.floor((Math.max(1, stage) - 1) / 5);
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
