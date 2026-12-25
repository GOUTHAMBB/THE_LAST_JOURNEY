window.TLJ = window.TLJ || {};

/**
 * Data-driven PvP Arena loader & renderer (2560x1920 Ruined City at Dusk).
 * Produces map objects fully compatible with TLJ.Maps.resolveCircleWalls(),
 * TLJ.Maps.pointInWall(), and TLJ.Weapons bullet collision.
 */
TLJ.Arena = (function () {
  const spriteCache = {};
  const fogMotes = [];
  const smokePool = [];

  for (let i = 0; i < 48; i++) {
    fogMotes.push({
      x: Math.random() * 2560,
      y: Math.random() * 1920,
      vx: 10 + Math.random() * 14,
      vy: -3 + Math.random() * 6,
      r: 36 + Math.random() * 72,
      a: 0.035 + Math.random() * 0.045,
    });
  }

  // Pre-allocated smoke particle pool (zero per-frame GC allocation)
  for (let i = 0; i < 60; i++) {
    smokePool.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, r: 8, life: 0, maxLife: 1 });
  }
  let smokeSpawnAccum = 0;

  function loadSprite(name) {
    if (spriteCache[name]) return spriteCache[name];
    const img = new Image();
    img.src = "assets/props/" + name + ".webp";
    spriteCache[name] = img;
    return img;
  }

  // Preload arena prop sprites
  ["bus", "truck", "handcart", "rubble", "oak-autumn", "pine-summer", "streetlamp"].forEach(loadSprite);

  // Embedded fallback copy so PvP Arena works over file:// as well as http://
  const FALLBACK_RUINED_CITY = {
    id: "ruined_city",
    name: "RUINED CITY — DUSK INTERSECTION",
    worldW: 2560,
    worldH: 1920,
    cellSize: 80,
    cols: 32,
    rows: 24,
    palette: {
      asphalt: "#26292E",
      asphaltDark: "#1c1f24",
      sidewalk: "#3d424a",
      barricade: "#5A5E63",
      barricadeTop: "#767b82",
      buildingRoof: "#32363d",
      buildingWall: "#434852",
      roadLine: "rgba(234, 179, 8, 0.45)",
      flare: "#FF3B30",
      fogTint: "rgba(22, 26, 36, 0.22)",
    },
    roads: [
      { x: 1040, y: 80, w: 480, h: 1760, dir: "v" },
      { x: 80, y: 720, w: 2400, h: 480, dir: "h" },
    ],
    buildings: [
      { id: "nw_tower", x: 360, y: 240, w: 360, h: 240, label: "APARTMENTS" },
      { id: "nw_shop", x: 780, y: 360, w: 200, h: 220, label: "PHARMACY" },
      { id: "ne_office", x: 1840, y: 240, w: 360, h: 240, label: "OFFICES" },
      { id: "ne_clinic", x: 1580, y: 360, w: 200, h: 220, label: "CLINIC" },
      { id: "sw_depot", x: 360, y: 1440, w: 360, h: 240, label: "WAREHOUSE" },
      { id: "sw_cafe", x: 780, y: 1340, w: 200, h: 220, label: "DINER" },
      { id: "se_market", x: 1840, y: 1440, w: 360, h: 240, label: "MARKET" },
      { id: "se_garage", x: 1580, y: 1340, w: 200, h: 220, label: "GARAGE" },
    ],
    barricades: [
      { x: 280, y: 200, w: 16, h: 120 },
      { x: 180, y: 340, w: 120, h: 18 },
      { x: 2264, y: 200, w: 16, h: 120 },
      { x: 2260, y: 340, w: 120, h: 18 },
      { x: 280, y: 1600, w: 16, h: 120 },
      { x: 180, y: 1562, w: 120, h: 18 },
      { x: 2264, y: 1600, w: 16, h: 120 },
      { x: 2260, y: 1562, w: 120, h: 18 },
      { x: 1080, y: 640, w: 120, h: 22 },
      { x: 1360, y: 640, w: 120, h: 22 },
      { x: 1080, y: 1258, w: 120, h: 22 },
      { x: 1360, y: 1258, w: 120, h: 22 },
      { x: 960, y: 820, w: 22, h: 110 },
      { x: 960, y: 990, w: 22, h: 110 },
      { x: 1578, y: 820, w: 22, h: 110 },
      { x: 1578, y: 990, w: 22, h: 110 },
      { x: 1220, y: 948, w: 120, h: 24 },
    ],
    props: [
      { kind: "car", sprite: "bus", x: 1140, y: 815, rot: 0.12, size: 92, colRadius: 30, solid: true },
      { kind: "car", sprite: "bus", x: 1430, y: 1110, rot: -0.08, size: 92, colRadius: 30, solid: true },
      { kind: "car", sprite: "truck", x: 760, y: 830, rot: 0.05, size: 74, colRadius: 24, solid: true },
      { kind: "car", sprite: "truck", x: 1820, y: 1090, rot: -0.06, size: 74, colRadius: 24, solid: true },
      { kind: "car", sprite: "truck", x: 1290, y: 480, rot: 1.5, size: 72, colRadius: 24, solid: true },
      { kind: "car", sprite: "truck", x: 1270, y: 1460, rot: -1.52, size: 72, colRadius: 24, solid: true },
      { kind: "crate", sprite: "handcart", x: 620, y: 600, rot: 0.4, size: 46, colRadius: 14, solid: true },
      { kind: "crate", sprite: "handcart", x: 1960, y: 1310, rot: -0.3, size: 46, colRadius: 14, solid: true },
      { kind: "rubble", sprite: "rubble", x: 920, y: 620, rot: 0.2, size: 44, colRadius: 14, solid: true },
      { kind: "rubble", sprite: "rubble", x: 1650, y: 630, rot: 1.1, size: 44, colRadius: 14, solid: true },
      { kind: "rubble", sprite: "rubble", x: 900, y: 1290, rot: 0.8, size: 44, colRadius: 14, solid: true },
      { kind: "rubble", sprite: "rubble", x: 1660, y: 1280, rot: 2.0, size: 44, colRadius: 14, solid: true },
      { kind: "tree", sprite: "oak-autumn", x: 220, y: 540, rot: 0, size: 68, colRadius: 11, solid: true },
      { kind: "tree", sprite: "pine-summer", x: 240, y: 1320, rot: 0, size: 66, colRadius: 11, solid: true },
      { kind: "tree", sprite: "oak-autumn", x: 2340, y: 560, rot: 0, size: 68, colRadius: 11, solid: true },
      { kind: "tree", sprite: "pine-summer", x: 2320, y: 1340, rot: 0, size: 66, colRadius: 11, solid: true },
    ],
    spawnZones: [
      { id: "spawn_nw", teamId: 0, label: "SQUAD ALPHA (NW)", x: 180, y: 180, color: "#38bdf8" },
      { id: "spawn_ne", teamId: 1, label: "SQUAD BRAVO (NE)", x: 2380, y: 180, color: "#f97316" },
      { id: "spawn_sw", teamId: 2, label: "SQUAD CHARLIE (SW)", x: 180, y: 1740, color: "#22c55e" },
      { id: "spawn_se", teamId: 3, label: "SQUAD DELTA (SE)", x: 2380, y: 1740, color: "#c084fc" },
    ],
    zombieSpawns: [
      { x: 1280, y: 140 }, { x: 1280, y: 1780 },
      { x: 140, y: 960 }, { x: 2420, y: 960 },
      { x: 640, y: 140 }, { x: 1920, y: 140 },
      { x: 640, y: 1780 }, { x: 1920, y: 1780 },
    ],
    objectives: [
      { id: "drop_center", label: "ALPHA DROP", x: 1280, y: 840, radius: 68 },
      { id: "drop_west", label: "WEST DROP", x: 1120, y: 1030, radius: 62 },
      { id: "drop_east", label: "EAST DROP", x: 1440, y: 1030, radius: 62 },
    ],
    lights: [
      { x: 1020, y: 700, r: 180, color: "rgba(255, 196, 110, 0.22)" },
      { x: 1540, y: 700, r: 180, color: "rgba(255, 196, 110, 0.22)" },
      { x: 1020, y: 1220, r: 180, color: "rgba(255, 196, 110, 0.22)" },
      { x: 1540, y: 1220, r: 180, color: "rgba(255, 196, 110, 0.22)" },
      { x: 180, y: 180, r: 160, color: "rgba(56, 189, 248, 0.12)" },
      { x: 2380, y: 180, r: 160, color: "rgba(249, 115, 22, 0.12)" },
      { x: 180, y: 1740, r: 160, color: "rgba(34, 197, 94, 0.12)" },
      { x: 2380, y: 1740, r: 160, color: "rgba(192, 132, 252, 0.12)" },
      { x: 760, y: 830, r: 150, color: "rgba(255, 120, 40, 0.18)" },
      { x: 1820, y: 1090, r: 150, color: "rgba(255, 120, 40, 0.18)" },
    ],
  };

  function buildMapFromConfig(cfg) {
    const W = cfg.worldW || 2560;
    const H = cfg.worldH || 1920;
    const wallT = cfg.cellSize || 80;
    const walls = [
      // Outer boundary walls
      { x: 0, y: 0, w: W, h: wallT, isBorder: true },
      { x: 0, y: H - wallT, w: W, h: wallT, isBorder: true },
      { x: 0, y: wallT, w: wallT, h: H - wallT * 2, isBorder: true },
      { x: W - wallT, y: wallT, w: wallT, h: H - wallT * 2, isBorder: true },
    ];

    (cfg.buildings || []).forEach((b) => {
      walls.push({ x: b.x, y: b.y, w: b.w, h: b.h, isBuilding: true, label: b.label || "" });
    });
    (cfg.barricades || []).forEach((c) => {
      walls.push({ x: c.x, y: c.y, w: c.w, h: c.h, isBarricade: true });
    });

    const startZone = (cfg.spawnZones && cfg.spawnZones[0]) || { x: 200, y: 200 };
    return {
      isArena: true,
      id: cfg.id,
      name: cfg.name,
      worldW: W,
      worldH: H,
      cellSize: wallT,
      palette: cfg.palette || FALLBACK_RUINED_CITY.palette,
      roads: cfg.roads || [],
      buildings: cfg.buildings || [],
      barricades: cfg.barricades || [],
      walls,
      props: (cfg.props || []).map((p) => ({ ...p })),
      spawnZones: cfg.spawnZones || [],
      zombieSpawns: cfg.zombieSpawns || [],
      objectives: cfg.objectives || [],
      lights: cfg.lights || [],
      start: { x: startZone.x, y: startZone.y },
      exit: { x: -9999, y: -9999 },
      reachable: [],
      isSolvable: true,
    };
  }

  async function loadArena(id = "ruined_city") {
    try {
      const res = await fetch(`data/arenas/${id}.json`);
      if (res.ok) {
        const cfg = await res.json();
        return buildMapFromConfig(cfg);
      }
    } catch (e) {
      // Fallback for file:// or offline usage
    }
    return buildMapFromConfig(FALLBACK_RUINED_CITY);
  }

  function updateAtmosphere(dt, map) {
    if (!map) return;
    const W = map.worldW;
    const H = map.worldH;
    for (let i = 0; i < fogMotes.length; i++) {
      const m = fogMotes[i];
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.x - m.r > W) m.x = -m.r;
      if (m.y + m.r < 0) m.y = H + m.r;
      if (m.y - m.r > H) m.y = -m.r;
    }

    // Spawn rising smoke puffs from supply drop flare zones (object pooled)
    smokeSpawnAccum += dt;
    if (smokeSpawnAccum >= 0.14 && map.objectives) {
      smokeSpawnAccum = 0;
      for (let o = 0; o < map.objectives.length; o++) {
        const obj = map.objectives[o];
        for (let s = 0; s < smokePool.length; s++) {
          const p = smokePool[s];
          if (!p.active) {
            p.active = true;
            p.x = obj.x + (Math.random() - 0.5) * 14;
            p.y = obj.y - 6 + (Math.random() - 0.5) * 10;
            p.vx = 12 + Math.random() * 16;
            p.vy = -22 - Math.random() * 18;
            p.r = 9 + Math.random() * 8;
            p.maxLife = 1.6 + Math.random() * 0.9;
            p.life = p.maxLife;
            break;
          }
        }
      }
    }
    for (let s = 0; s < smokePool.length; s++) {
      const p = smokePool[s];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.r += 11 * dt;
    }
  }

  function render(ctx, map, camera, time) {
    const pal = map.palette;
    const W = map.worldW;
    const H = map.worldH;

    // 1. Base cracked asphalt / concrete urban ground
    ctx.fillStyle = pal.asphaltDark || "#1c1f24";
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = pal.asphalt || "#26292E";
    ctx.fillRect(80, 80, W - 160, H - 160);

    // 2. Main intersection roads & sidewalks (culled)
    for (let i = 0; i < map.roads.length; i++) {
      const r = map.roads[i];
      if (!camera.isRectVisible(r.x, r.y, r.w, r.h, 80)) continue;
      ctx.fillStyle = pal.sidewalk || "#3d424a";
      ctx.fillRect(r.x - 18, r.y - 18, r.w + 36, r.h + 36);
      ctx.fillStyle = "#202328";
      ctx.fillRect(r.x, r.y, r.w, r.h);

      // Dashed amber centerlines
      ctx.save();
      ctx.strokeStyle = pal.roadLine || "rgba(234, 179, 8, 0.45)";
      ctx.lineWidth = 4;
      ctx.setLineDash([28, 22]);
      ctx.beginPath();
      if (r.dir === "v") {
        ctx.moveTo(r.x + r.w / 2, r.y);
        ctx.lineTo(r.x + r.w / 2, r.y + r.h);
      } else {
        ctx.moveTo(r.x, r.y + r.h / 2);
        ctx.lineTo(r.x + r.w, r.y + r.h / 2);
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Crosswalks around central intersection
    if (camera.isRectVisible(960, 640, 640, 640, 60)) {
      ctx.fillStyle = "rgba(226, 232, 240, 0.24)";
      for (let i = 0; i < 7; i++) {
        ctx.fillRect(1080 + i * 62, 682, 34, 28);
        ctx.fillRect(1080 + i * 62, 1210, 34, 28);
        ctx.fillRect(1002, 760 + i * 62, 28, 34);
        ctx.fillRect(1530, 760 + i * 62, 28, 34);
      }
    }

    // 3. Squad spawn pads (4 protected corners)
    for (let i = 0; i < map.spawnZones.length; i++) {
      const sz = map.spawnZones[i];
      if (!camera.isCircleVisible(sz.x, sz.y, 70, 40)) continue;
      ctx.save();
      ctx.strokeStyle = sz.color;
      ctx.globalAlpha = 0.48;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(sz.x, sz.y, 52, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = sz.color;
      ctx.globalAlpha = 0.08;
      ctx.fill();
      ctx.globalAlpha = 0.72;
      ctx.font = "700 10px -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(sz.label, sz.x, sz.y + 68);
      ctx.restore();
    }

    // 4. Perimeter zombie horde spawn nodes
    for (let i = 0; i < map.zombieSpawns.length; i++) {
      const zs = map.zombieSpawns[i];
      if (!camera.isCircleVisible(zs.x, zs.y, 40, 20)) continue;
      ctx.save();
      ctx.strokeStyle = "rgba(34, 197, 94, 0.32)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(zs.x, zs.y, 26 + Math.sin(time * 2.5 + i) * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 5. Contested Supply Drop zones (military crate + pulsing red flare #FF3B30)
    for (let i = 0; i < map.objectives.length; i++) {
      const obj = map.objectives[i];
      if (!camera.isCircleVisible(obj.x, obj.y, obj.radius + 30, 40)) continue;
      const pulse = 0.55 + 0.45 * Math.sin(time * 4.5 + i * 1.7);

      ctx.save();
      // Red flare glow pool
      const g = ctx.createRadialGradient(obj.x, obj.y, 8, obj.x, obj.y, obj.radius + 36);
      g.addColorStop(0, `rgba(255, 59, 48, ${0.34 * pulse})`);
      g.addColorStop(1, "rgba(255, 59, 48, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(obj.x, obj.y, obj.radius + 36, 0, Math.PI * 2);
      ctx.fill();

      // Zone boundary ring
      ctx.strokeStyle = `rgba(255, 59, 48, ${0.5 + pulse * 0.35})`;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.arc(obj.x, obj.y, obj.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Military supply crate
      ctx.fillStyle = "#3f4d36";
      ctx.strokeStyle = "#181d15";
      ctx.lineWidth = 2;
      ctx.fillRect(obj.x - 18, obj.y - 13, 36, 26);
      ctx.strokeRect(obj.x - 18, obj.y - 13, 36, 26);
      ctx.fillStyle = "#eab308";
      ctx.fillRect(obj.x - 12, obj.y - 2, 24, 4);

      // Flare stick
      ctx.fillStyle = "#FF3B30";
      ctx.beginPath();
      ctx.arc(obj.x + 22, obj.y + 10, 4 + pulse * 2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(254, 202, 202, 0.9)";
      ctx.font = "800 10px -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(obj.label, obj.x, obj.y - obj.radius - 8);
      ctx.restore();
    }

    // 6. Solid walls: outer boundary, ruined buildings, concrete barricades (all spatially culled)
    for (let i = 0; i < map.walls.length; i++) {
      const w = map.walls[i];
      if (!camera.isRectVisible(w.x, w.y, w.w, w.h, 32)) continue;
      if (w.isBorder) {
        ctx.fillStyle = "#15181d";
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.strokeStyle = "#3d424a";
        ctx.lineWidth = 2;
        ctx.strokeRect(w.x + 1, w.y + 1, w.w - 2, w.h - 2);
      } else if (w.isBuilding) {
        // Directional drop shadow
        ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
        ctx.fillRect(w.x + 10, w.y + 12, w.w, w.h);
        // Roof & south facade
        ctx.fillStyle = pal.buildingRoof || "#32363d";
        ctx.fillRect(w.x, w.y, w.w, w.h - 22);
        ctx.fillStyle = pal.buildingWall || "#434852";
        ctx.fillRect(w.x, w.y + w.h - 22, w.w, 22);
        // Roof parapet seams & HVAC boxes
        ctx.strokeStyle = "rgba(255,255,255,0.06)";
        ctx.lineWidth = 2;
        ctx.strokeRect(w.x + 8, w.y + 8, w.w - 16, w.h - 38);
        ctx.fillStyle = "#26292e";
        ctx.fillRect(w.x + 22, w.y + 24, 34, 24);
        ctx.fillRect(w.x + w.w - 60, w.y + 26, 36, 22);
        // Broken facade windows
        ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
        for (let wx = w.x + 18; wx < w.x + w.w - 24; wx += 44) {
          ctx.fillRect(wx, w.y + w.h - 16, 22, 10);
        }
        // Subtle building stencil label
        ctx.fillStyle = "rgba(203, 213, 225, 0.35)";
        ctx.font = "800 12px -apple-system, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(w.label, w.x + w.w / 2, w.y + (w.h - 22) / 2 + 4);
        ctx.strokeStyle = "#181a1f";
        ctx.lineWidth = 2.5;
        ctx.strokeRect(w.x, w.y, w.w, w.h);
      } else if (w.isBarricade) {
        ctx.fillStyle = "rgba(0, 0, 0, 0.4)";
        ctx.fillRect(w.x + 4, w.y + 5, w.w, w.h);
        ctx.fillStyle = pal.barricade || "#5A5E63";
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.fillStyle = pal.barricadeTop || "#767b82";
        ctx.fillRect(w.x + 2, w.y + 2, Math.max(2, w.w - 4), Math.min(5, w.h - 4));
        ctx.strokeStyle = "#202328";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(w.x, w.y, w.w, w.h);
      }
    }

    // 7. Wrecked vehicles & environmental props (reusing assets/props/*.webp, culled)
    for (let i = 0; i < map.props.length; i++) {
      const p = map.props[i];
      if (!camera.isCircleVisible(p.x, p.y, p.size || 50, 40)) continue;
      const img = loadSprite(p.sprite || p.kind);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.fillStyle = "rgba(0, 0, 0, 0.38)";
      ctx.beginPath();
      ctx.ellipse(3, 8, (p.size || 48) * 0.42, (p.size || 48) * 0.24, p.rot || 0, 0, Math.PI * 2);
      ctx.fill();
      if (img && img.complete && img.naturalWidth > 0) {
        const s = p.size || 56;
        const sc = Math.min(s / img.naturalWidth, s / img.naturalHeight);
        ctx.rotate(p.rot || 0);
        ctx.drawImage(img, (-img.naturalWidth * sc) / 2, (-img.naturalHeight * sc) / 2, img.naturalWidth * sc, img.naturalHeight * sc);
      } else {
        ctx.fillStyle = "#52525b";
        ctx.fillRect(-16, -10, 32, 20);
      }
      ctx.restore();
    }

    // 8. Rising red-tinted flare smoke particles (culled)
    for (let s = 0; s < smokePool.length; s++) {
      const p = smokePool[s];
      if (!p.active || !camera.isCircleVisible(p.x, p.y, p.r, 20)) continue;
      const alpha = Math.max(0, p.life / p.maxLife) * 0.26;
      ctx.fillStyle = `rgba(255, 110, 95, ${alpha})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function renderAtmosphere(ctx, map, camera) {
    // Warm streetlamp / firelight pools (additive glow, culled)
    ctx.save();
    for (let i = 0; i < map.lights.length; i++) {
      const l = map.lights[i];
      if (!camera.isCircleVisible(l.x, l.y, l.r, 40)) continue;
      const g = ctx.createRadialGradient(l.x, l.y, 10, l.x, l.y, l.r);
      g.addColorStop(0, l.color);
      g.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle drifting dusk fog motes (culled)
    for (let i = 0; i < fogMotes.length; i++) {
      const m = fogMotes[i];
      if (!camera.isCircleVisible(m.x, m.y, m.r, 20)) continue;
      ctx.fillStyle = `rgba(180, 195, 215, ${m.a})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  return {
    loadArena,
    buildMapFromConfig,
    updateAtmosphere,
    render,
    renderAtmosphere,
    FALLBACK_RUINED_CITY,
  };
})();
