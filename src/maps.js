window.TLJ = window.TLJ || {};

TLJ.Maps = (function () {
  // Fixed logical world dimensions so every stage map has consistent rigid geometry
  // regardless of browser window aspect ratio.
  const WORLD_W = 1280;
  const WORLD_H = 720;
  const CELL = 80;
  const COLS = WORLD_W / CELL; // 16
  const ROWS = WORLD_H / CELL; // 9

  // Deterministic PRNG (Mulberry32) so every stage 1..50 has a unique, repeatable layout
  function createRng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function cellCenter(c, r) {
    return {
      x: c * CELL + CELL / 2,
      y: r * CELL + CELL / 2,
    };
  }

  function worldToCell(x, y) {
    return {
      c: Math.max(0, Math.min(COLS - 1, Math.floor(x / CELL))),
      r: Math.max(0, Math.min(ROWS - 1, Math.floor(y / CELL))),
    };
  }

  function bfsReachable(grid, start, goal) {
    const visited = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
    const q = [{ c: start.c, r: start.r }];
    visited[start.r][start.c] = true;
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    while (q.length > 0) {
      const cur = q.shift();
      if (cur.c === goal.c && cur.r === goal.r) return true;
      for (let i = 0; i < 4; i++) {
        const nc = cur.c + dirs[i][0];
        const nr = cur.r + dirs[i][1];
        if (nc >= 0 && nc < COLS && nr >= 0 && nr < ROWS && !visited[nr][nc] && grid[nr][nc] === 0) {
          visited[nr][nc] = true;
          q.push({ c: nc, r: nr });
        }
      }
    }
    return false;
  }

  /**
   * Generates a unique, guaranteed-solvable rigid-wall map for a given stage (1..50).
   * Returns grid (0 = floor, 1 = wall), wall rectangles, start/exit cells & coords,
   * and decorative dead-end / combat zone info.
   */
  function generateStageMap(stage) {
    const rng = createRng(stage * 2654435761 + 1013904223);
    const tier = Math.floor((stage - 1) / 5); // 0..9

    // 1 = wall, 0 = floor
    const grid = Array.from({ length: ROWS }, (_, r) =>
      Array.from({ length: COLS }, (_, c) => {
        if (r === 0 || r === ROWS - 1 || c === 0 || c === COLS - 1) return 1;
        return 0;
      })
    );

    // Choose varied START and EXIT positions on opposite-ish interior sides
    const variant = stage % 4;
    let startCell, exitCell;
    if (variant === 1) {
      startCell = { c: 1, r: 1 + Math.floor(rng() * (ROWS - 2)) };
      exitCell = { c: COLS - 2, r: 1 + Math.floor(rng() * (ROWS - 2)) };
    } else if (variant === 2) {
      startCell = { c: 1 + Math.floor(rng() * 3), r: ROWS - 2 };
      exitCell = { c: COLS - 2 - Math.floor(rng() * 3), r: 1 };
    } else if (variant === 3) {
      startCell = { c: COLS - 2, r: 1 + Math.floor(rng() * (ROWS - 2)) };
      exitCell = { c: 1, r: 1 + Math.floor(rng() * (ROWS - 2)) };
    } else {
      startCell = { c: 1 + Math.floor(rng() * 3), r: 1 };
      exitCell = { c: COLS - 2 - Math.floor(rng() * 3), r: ROWS - 2 };
    }

    // Build interior maze/cover walls first (progressive density across stages)
    // Special open arena for Stage 50 final boss while still having tactical cover pillars
    if (stage === 50) {
      startCell = { c: 1, r: Math.floor(ROWS / 2) };
      exitCell = { c: COLS - 2, r: Math.floor(ROWS / 2) };
      const pillars = [
        [4, 2], [4, 6],
        [7, 1], [7, 7],
        [10, 2], [10, 6],
      ];
      pillars.forEach(([c, r]) => { grid[r][c] = 1; });
    } else {
      // Fill interior with a structured wall density based on stage
      const baseWallProb = Math.min(0.42, 0.24 + tier * 0.018);
      for (let r = 1; r < ROWS - 1; r++) {
        for (let c = 1; c < COLS - 1; c++) {
          if (rng() < baseWallProb) {
            grid[r][c] = 1;
          }
        }
      }

      // Add a vertical/horizontal divider rib on selected stages to force real corridor navigation
      if (stage % 2 === 0) {
        const divC = 4 + Math.floor(rng() * (COLS - 8));
        const gapR1 = 1 + Math.floor(rng() * (ROWS - 2));
        const gapR2 = 1 + Math.floor(rng() * (ROWS - 2));
        for (let r = 1; r < ROWS - 1; r++) {
          if (r !== gapR1 && r !== gapR2) grid[r][divC] = 1;
        }
      }
      if (stage >= 4 && stage % 3 === 0) {
        const divR = 2 + Math.floor(rng() * (ROWS - 4));
        const gapC = 2 + Math.floor(rng() * (COLS - 4));
        for (let c = 1; c < COLS - 1; c++) {
          if (c !== gapC && c !== gapC + 1) grid[divR][c] = 1;
        }
      }

      // Always clear an open combat pocket near the center on major boss stages (10,20,30,40)
      if (stage % 10 === 0) {
        const midC = Math.floor(COLS / 2);
        const midR = Math.floor(ROWS / 2);
        for (let r = midR - 1; r <= midR + 1; r++) {
          for (let c = midC - 2; c <= midC + 2; c++) {
            if (r > 0 && r < ROWS - 1 && c > 0 && c < COLS - 1) grid[r][c] = 0;
          }
        }
      }

      // Guarantee clear space around start and exit
      grid[startCell.r][startCell.c] = 0;
      grid[exitCell.r][exitCell.c] = 0;

      // Tier 0 (Stages 1-5): Keep railway track corridor (row 4) AND connecting road (cols 10-11, rows 1-3) clear
      if (tier === 0) {
        for (let c = 1; c < COLS - 1; c++) {
          grid[4][c] = 0;
        }
        for (let r = 1; r <= 3; r++) {
          grid[r][10] = 0;
          grid[r][11] = 0;
        }
      }
      // Tier 1 & Tier 2 (Residential / Commercial City Streets): Keep central road (row 4) clear of buildings
      if (tier === 1 || tier === 2) {
        for (let c = 1; c < COLS - 1; c++) {
          grid[4][c] = 0;
        }
      }
      // Open one neighbor next to each for breathing room
      const carveNeighbor = (cell) => {
        const opts = [
          [1, 0], [-1, 0], [0, 1], [0, -1],
        ].filter(([dc, dr]) => {
          const nc = cell.c + dc;
          const nr = cell.r + dr;
          return nc > 0 && nc < COLS - 1 && nr > 0 && nr < ROWS - 1;
        });
        if (opts.length > 0) {
          const [dc, dr] = opts[Math.floor(rng() * opts.length)];
          grid[cell.r + dr][cell.c + dc] = 0;
        }
      };
      carveNeighbor(startCell);
      carveNeighbor(exitCell);

      // Carve a guaranteed meandering path from startCell to exitCell
      let curC = startCell.c;
      let curR = startCell.r;
      const waypoints = [
        {
          c: 2 + Math.floor(rng() * (COLS - 4)),
          r: 1 + Math.floor(rng() * (ROWS - 2)),
        },
        exitCell,
      ];
      waypoints.forEach((wp) => {
        while (curC !== wp.c || curR !== wp.r) {
          grid[curR][curC] = 0;
          const moveHoriz =
            curC !== wp.c && (curR === wp.r || rng() < 0.55);
          if (moveHoriz) {
            curC += wp.c > curC ? 1 : -1;
          } else {
            curR += wp.r > curR ? 1 : -1;
          }
        }
        grid[curR][curC] = 0;
      });

      // Double-check connectivity; if somehow blocked, carve straight L-corridor
      if (!bfsReachable(grid, startCell, exitCell)) {
        let c = startCell.c;
        let r = startCell.r;
        while (c !== exitCell.c) {
          grid[r][c] = 0;
          c += exitCell.c > c ? 1 : -1;
        }
        while (r !== exitCell.r) {
          grid[r][c] = 0;
          r += exitCell.r > r ? 1 : -1;
        }
        grid[exitCell.r][exitCell.c] = 0;
      }
    }

    // Build wall rectangles list (with adjacency flags so adjacent walls merge into real buildings)
    const isWall = (cc, rr) => cc >= 0 && cc < COLS && rr >= 0 && rr < ROWS && grid[rr][cc] === 1;
    const walls = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (grid[r][c] === 1) {
          walls.push({
            x: c * CELL,
            y: r * CELL,
            w: CELL,
            h: CELL,
            c,
            r,
            isBorder: r === 0 || r === ROWS - 1 || c === 0 || c === COLS - 1,
            adjN: isWall(c, r - 1),
            adjS: isWall(c, r + 1),
            adjW: isWall(c - 1, r),
            adjE: isWall(c + 1, r),
            seed: rng(),
          });
        }
      }
    }

    // Precompute all reachable floor cells from START so pickups & zombies never spawn trapped
    const reachable = [];
    const visited = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
    const q = [{ c: startCell.c, r: startCell.r, dist: 0 }];
    visited[startCell.r][startCell.c] = true;
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (q.length > 0) {
      const cur = q.shift();
      reachable.push(cur);
      for (let i = 0; i < 4; i++) {
        const nc = cur.c + dirs[i][0];
        const nr = cur.r + dirs[i][1];
        if (nc >= 0 && nc < COLS && nr >= 0 && nr < ROWS && !visited[nr][nc] && grid[nr][nc] === 0) {
          visited[nr][nc] = true;
          q.push({ c: nc, r: nr, dist: cur.dist + 1 });
        }
      }
    }

    const start = cellCenter(startCell.c, startCell.r);
    const exit = cellCenter(exitCell.c, exitCell.r);

    // Compact signature string to verify uniqueness across all 50 stages
    const signature = grid.map((row) => row.join("")).join("|");

    // Non-colliding hand-drawn environmental decorations with strict spacing & overlap checks
    const propKinds =
      tier <= 1 ? ["tree", "car", "crate", "rubble"] :
      tier <= 3 ? ["crate", "car", "rubble"] :
      tier <= 5 ? ["rubble", "crate"] :
      ["crate", "car", "rubble"];
    const props = [];
    const propCount = 6 + (stage % 4);
    const maxAttempts = propCount * 6;
    for (let attempt = 0; attempt < maxAttempts && props.length < propCount && reachable.length > 0; attempt++) {
      const cell = reachable[Math.floor(rng() * reachable.length)];
      if (
        (cell.c === startCell.c && cell.r === startCell.r) ||
        (cell.c === exitCell.c && cell.r === exitCell.r)
      ) continue;
      const pt = cellCenter(cell.c, cell.r);
      // Keep props centered inside the 80x80 floor cell so wide vans/trucks never overlap building edges
      const px = pt.x + (rng() - 0.5) * 8;
      const py = pt.y + (rng() - 0.5) * 8;

      // Keep clear of START, EXIT, and the slimmer Stage 1-5 railway track corridor
      if (Math.hypot(px - start.x, py - start.y) < 84) continue;
      if (Math.hypot(px - exit.x, py - exit.y) < 84) continue;
      if (tier === 0 && py > 312 && py < 412) continue;

      // Prevent overlapping any other placed prop
      let overlaps = false;
      for (let j = 0; j < props.length; j++) {
        if (Math.hypot(px - props[j].x, py - props[j].y) < 62) {
          overlaps = true;
          break;
        }
      }
      if (overlaps) continue;

      const kind = propKinds[Math.floor(rng() * propKinds.length)];
      // Realistic solid collision footprints (trunk-only for trees, body for vehicles/crates/rocks)
      const colRadius =
        kind === "tree" ? 9 :
        kind === "car" ? 18 :
        kind === "crate" ? 12 : 10;

      props.push({
        x: px,
        y: py,
        rot: rng() * Math.PI * 2,
        kind,
        solid: true,
        colRadius,
      });
    }

    return {
      stage,
      grid,
      walls,
      props,
      startCell,
      exitCell,
      start,
      exit,
      reachable,
      signature,
      rng,
      isSolvable: bfsReachable(grid, startCell, exitCell),
    };
  }

  /**
   * Resolves circle vs AABB wall collisions cleanly so neither player nor zombies
   * can clip through walls or get stuck in corners.
   */
  function resolveCircleWalls(entity, radius, map) {
    if (!map) return;
    const walls = map.walls;
    // Two passes handle corner intersections solidly at all speeds
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < walls.length; i++) {
        const w = walls[i];
        const closestX = Math.max(w.x, Math.min(entity.x, w.x + w.w));
        const closestY = Math.max(w.y, Math.min(entity.y, w.y + w.h));
        const dx = entity.x - closestX;
        const dy = entity.y - closestY;
        const distSq = dx * dx + dy * dy;

        if (distSq < radius * radius) {
          const dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            const overlap = radius - dist;
            entity.x += (dx / dist) * overlap;
            entity.y += (dy / dist) * overlap;
          } else {
            // Inside wall fallback: push out along smallest penetration axis
            const left = entity.x - w.x;
            const right = w.x + w.w - entity.x;
            const top = entity.y - w.y;
            const bottom = w.y + w.h - entity.y;
            const minPen = Math.min(left, right, top, bottom);
            if (minPen === left) entity.x = w.x - radius;
            else if (minPen === right) entity.x = w.x + w.w + radius;
            else if (minPen === top) entity.y = w.y - radius;
            else entity.y = w.y + w.h + radius;
          }
        }
      }

      // Global solid prop collision (trees, vehicles, crates, rocks)
      const props = map.props;
      if (props) {
        for (let i = 0; i < props.length; i++) {
          const p = props[i];
          if (!p.solid || !p.colRadius) continue;
          const dx = entity.x - p.x;
          const dy = entity.y - p.y;
          const minDist = radius + p.colRadius;
          const distSq = dx * dx + dy * dy;
          if (distSq < minDist * minDist) {
            const dist = Math.sqrt(distSq);
            if (dist > 0.0001) {
              const overlap = minDist - dist;
              entity.x += (dx / dist) * overlap;
              entity.y += (dy / dist) * overlap;
            } else {
              entity.x += minDist;
            }
          }
        }
      }
    }

    // World outer safety clamp (supports both 1280x720 campaign and larger PvP arenas)
    const maxW = map.worldW || WORLD_W;
    const maxH = map.worldH || WORLD_H;
    const pad = map.cellSize || CELL;
    entity.x = Math.max(pad + radius, Math.min(maxW - pad - radius, entity.x));
    entity.y = Math.max(pad + radius, Math.min(maxH - pad - radius, entity.y));
  }

  function pointInWall(x, y, map) {
    if (!map) return false;
    if (map.isArena && map.walls) {
      for (let i = 0; i < map.walls.length; i++) {
        const w = map.walls[i];
        if (x >= w.x && x <= w.x + w.w && y >= w.y && y <= w.y + w.h) return true;
      }
      return false;
    }
    const c = Math.floor(x / CELL);
    const r = Math.floor(y / CELL);
    if (c < 0 || c >= COLS || r < 0 || r >= ROWS) return true;
    return map.grid[r][c] === 1;
  }

  function hasLineOfSight(x1, y1, x2, y2, map) {
    if (!map) return true;
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const steps = Math.max(2, Math.ceil(dist / 16));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = x1 + (x2 - x1) * t;
      const sy = y1 + (y2 - y1) * t;
      if (pointInWall(sx, sy, map)) return false;
    }
    return true;
  }

  /**
   * Builds a BFS distance field from the target cell (player) across floor cells
   * so zombies smoothly navigate around rigid walls.
   */
  function buildFlowField(targetX, targetY, map) {
    const dist = Array.from({ length: ROWS }, () => Array(COLS).fill(9999));
    const tc = worldToCell(targetX, targetY);
    if (map.grid[tc.r][tc.c] === 1) return dist;

    dist[tc.r][tc.c] = 0;
    const q = [{ c: tc.c, r: tc.r }];
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    while (q.length > 0) {
      const cur = q.shift();
      const d = dist[cur.r][cur.c];
      for (let i = 0; i < 4; i++) {
        const nc = cur.c + dirs[i][0];
        const nr = cur.r + dirs[i][1];
        if (nc >= 0 && nc < COLS && nr >= 0 && nr < ROWS && map.grid[nr][nc] === 0 && dist[nr][nc] > d + 1) {
          dist[nr][nc] = d + 1;
          q.push({ c: nc, r: nr });
        }
      }
    }
    return dist;
  }

  function getFlowDirection(x, y, flowField, map) {
    const cur = worldToCell(x, y);
    const curDist = flowField[cur.r][cur.c];
    if (curDist === 0 || curDist >= 9999) return null;

    let bestC = cur.c;
    let bestR = cur.r;
    let bestDist = curDist;
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let i = 0; i < 4; i++) {
      const nc = cur.c + dirs[i][0];
      const nr = cur.r + dirs[i][1];
      if (nc >= 0 && nc < COLS && nr >= 0 && nr < ROWS && map.grid[nr][nc] === 0) {
        if (flowField[nr][nc] < bestDist) {
          bestDist = flowField[nr][nc];
          bestC = nc;
          bestR = nr;
        }
      }
    }
    if (bestC === cur.c && bestR === cur.r) return null;
    const target = cellCenter(bestC, bestR);
    const dx = target.x - x;
    const dy = target.y - y;
    const len = Math.hypot(dx, dy) || 1;
    return { x: dx / len, y: dy / len };
  }

  function renderWallsAndMarkers(ctx, map, env, time, exitLocked, exitUnlockAnim = 0) {
    const tier = Math.floor((map.stage - 1) / 5);

    // Decorative hand-drawn props on floor (non-colliding)
    if (TLJ.Art && map.props) {
      for (let i = 0; i < map.props.length; i++) {
        TLJ.Art.drawProp(ctx, map.props[i]);
      }
    }

    for (let i = 0; i < map.walls.length; i++) {
      const w = map.walls[i];
      if (TLJ.Art) {
        TLJ.Art.drawWall(ctx, w, env, tier);
      } else {
        ctx.fillStyle = w.isBorder ? env.wallOuter || env.wallFill : env.wallFill;
        ctx.fillRect(w.x, w.y, w.w, w.h);
        ctx.strokeStyle = env.wallBorder || "#64748b";
        ctx.lineWidth = w.isBorder ? 2 : 1.5;
        ctx.strokeRect(w.x + 0.75, w.y + 0.75, w.w - 1.5, w.h - 1.5);
      }
    }

    // START Marker
    ctx.save();
    ctx.translate(map.start.x, map.start.y);
    ctx.strokeStyle = env.isLight ? "rgba(15, 23, 42, 0.35)" : "rgba(148, 163, 184, 0.45)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = env.isLight ? "rgba(15, 23, 42, 0.65)" : "rgba(203, 213, 225, 0.75)";
    ctx.font = "700 9px -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("START", 0, 34);
    ctx.restore();

    // EXIT Gate (hand-drawn locked vs unlocked state)
    if (TLJ.Art) {
      TLJ.Art.drawExit(ctx, map.exit, map.stage, time, exitLocked, exitUnlockAnim);
    }
  }

  return {
    WORLD_W,
    WORLD_H,
    CELL,
    COLS,
    ROWS,
    createRng,
    cellCenter,
    worldToCell,
    generateStageMap,
    resolveCircleWalls,
    pointInWall,
    hasLineOfSight,
    buildFlowField,
    getFlowDirection,
    renderWallsAndMarkers,
  };
})();
