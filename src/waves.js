window.TLJ = window.TLJ || {};

TLJ.Waves = (function () {
  function buildStageRoster(stage, map) {
    const rng = map ? map.rng : Math.random;
    const totalBase = Math.min(34, 5 + Math.floor(stage * 0.58));

    const orangeRatio = stage >= 6 ? Math.min(0.28, (stage - 5) * 0.012) : 0;
    const blueRatio = stage >= 3 ? Math.min(0.38, (stage - 2) * 0.015) : 0;

    const list = [];
    for (let i = 0; i < totalBase; i++) {
      const r = rng();
      if (r < orangeRatio) {
        list.push({ type: "orange" });
      } else if (r < orangeRatio + blueRatio) {
        list.push({ type: "blue" });
      } else {
        list.push({ type: "green" });
      }
    }

    // Ranged shooter zombie progression:
    // Stage 10 first encounter, 15 group, 20 elite, 30 advanced, 40 combined, 50 boss support
    const rangedGuaranteed =
      stage === 10 ? 1 :
      stage === 15 ? 3 :
      stage === 20 ? 3 :
      stage === 30 ? 4 :
      stage === 40 ? 5 :
      stage === 50 ? 4 :
      stage > 10 ? Math.min(4, Math.floor((stage - 8) / 8)) : 0;

    for (let r = 0; r < rangedGuaranteed; r++) {
      list.push({ type: "ranged" });
    }

    // Mini-bosses every 5th stage, major bosses every 10th, Final Boss on Stage 50
    if (stage % 5 === 0) {
      list.push({
        type: "red",
        bossConfig: TLJ.Bosses.getBossConfig(stage),
      });
    }

    return list;
  }

  /**
   * Generates balanced, rare collectible pickups on accessible floor cells:
   * - ammo: uncommon box (scales 8 -> 16 bullets with stage difficulty)
   * - health: rare red/white medical icon (+1 HP, not every stage)
   * - maxhp: very rare gold medical upgrade (+1 max HP up to 20)
   * - shield: first appears at Stage 5, rare thereafter (~22%)
   * - crusher: first appears at Stage 15, very rare thereafter (~12%)
   */
  function buildStagePickups(stage, map) {
    const pickups = [];
    if (!map || !map.reachable) return pickups;
    const rng = map.rng;
    const candidates = map.reachable.filter(
      (cell) =>
        cell.dist >= 2 &&
        !(cell.c === map.exitCell.c && cell.r === map.exitCell.r)
    );
    if (candidates.length === 0) return pickups;

    const pickCell = () => {
      const idx = Math.floor(rng() * candidates.length);
      const cell = candidates.splice(idx, 1)[0];
      return TLJ.Maps.cellCenter(cell.c, cell.r);
    };

    // Ammunition boxes (scaled 12 -> 26 bullets; guaranteed on every stage, 2 boxes on boss stages)
    const ammoAmount = Math.min(26, 12 + Math.floor((stage - 1) / 3) * 2);
    const ammoBoxes = stage % 5 === 0 ? 2 : 1;
    for (let b = 0; b < ammoBoxes && candidates.length > 0; b++) {
      const pt = pickCell();
      pickups.push({
        id: `ammo_${stage}_${b}`,
        type: "ammo",
        amount: ammoAmount,
        x: pt.x,
        y: pt.y,
        radius: 12,
        collected: false,
      });
    }

    // Rare Health Pickup (+1 HP, NOT guaranteed every stage)
    if (rng() < 0.36 && candidates.length > 0) {
      const pt = pickCell();
      pickups.push({
        id: `health_${stage}`,
        type: "health",
        amount: 1,
        x: pt.x,
        y: pt.y,
        radius: 12,
        collected: false,
      });
    }

    // Very rare Max HP Upgrade (+1 max HP up to 20, does NOT refill HP)
    if (stage >= 6 && rng() < 0.14 && candidates.length > 0) {
      const pt = pickCell();
      pickups.push({
        id: `maxhp_${stage}`,
        type: "maxhp",
        amount: 1,
        x: pt.x,
        y: pt.y,
        radius: 13,
        collected: false,
      });
    }

    // Shield: first collectible around Stage 5, rare thereafter
    const spawnShield = stage === 5 || (stage > 5 && rng() < 0.22);
    if (spawnShield && candidates.length > 0) {
      const pt = pickCell();
      pickups.push({
        id: `shield_${stage}`,
        type: "shield",
        amount: 1,
        x: pt.x,
        y: pt.y,
        radius: 13,
        collected: false,
      });
    }

    // Crusher: first collectible around Stage 15, very rare thereafter
    const spawnCrusher = stage === 15 || (stage > 15 && rng() < 0.12);
    if (spawnCrusher && candidates.length > 0) {
      const pt = pickCell();
      pickups.push({
        id: `crusher_${stage}`,
        type: "crusher",
        amount: 1,
        x: pt.x,
        y: pt.y,
        radius: 14,
        collected: false,
      });
    }

    return pickups;
  }

  class StageManager {
    constructor() {
      this.reset();
    }

    reset() {
      this.currentStage = 1;
      this.maxStages = 50;
      this.totalInStage = 0;
      this.killsInStage = 0;
      this.totalKills = 0;
      this.bossAnnounced = false;
      this.bossDefeated = false;
      this.stageHasBoss = false;
    }

    // Compatibility getter for any code referencing currentWave
    get currentWave() {
      return this.currentStage;
    }

    startStage(stage, map, enemies) {
      this.currentStage = stage;
      this.killsInStage = 0;
      this.bossAnnounced = false;
      this.bossDefeated = false;
      this.stageHasBoss = stage % 5 === 0;

      const roster = buildStageRoster(stage, map);
      this.totalInStage = roster.length;
      enemies.length = 0;

      // Spawn zombies across reachable cells away from START so player has safe breathing room
      const safeCells = map
        ? map.reachable.filter((cell) => cell.dist >= 3)
        : [];
      const fallbackCells = map
        ? map.reachable.filter((cell) => cell.dist >= 2)
        : [];
      const pool = safeCells.length >= 4 ? safeCells : fallbackCells;
      const rng = map ? map.rng : Math.random;

      for (let i = 0; i < roster.length; i++) {
        const entry = roster[i];
        let x = 640;
        let y = 360;

        if (entry.type === "red" && map) {
          // Place boss in a visible cell near EXIT (avoiding bottom HUD overlay corners)
          const sortedNearExit = [...pool].sort((a, b) => {
            const da = Math.hypot(a.c - map.exitCell.c, a.r - map.exitCell.r);
            const db = Math.hypot(b.c - map.exitCell.c, b.r - map.exitCell.r);
            return da - db;
          });
          const pick =
            sortedNearExit.find((cell) => cell.r < TLJ.Maps.ROWS - 2 && cell.r > 1) ||
            sortedNearExit[0] ||
            map.exitCell;
          const pt = TLJ.Maps.cellCenter(pick.c, pick.r);
          x = pt.x;
          y = pt.y;
          if (!this.bossAnnounced) {
            this.bossAnnounced = true;
            TLJ.Audio.bossAppear();
          }
        } else if (pool.length > 0) {
          const cell = pool[Math.floor(rng() * pool.length)];
          const pt = TLJ.Maps.cellCenter(cell.c, cell.r);
          x = pt.x + (rng() - 0.5) * 28;
          y = pt.y + (rng() - 0.5) * 28;
        }

        const enemy = TLJ.Enemies.createEnemy(
          entry.type,
          x,
          y,
          stage,
          entry.bossConfig || null
        );
        if (map && TLJ.Maps) {
          TLJ.Maps.resolveCircleWalls(enemy, enemy.radius, map);
        }
        enemies.push(enemy);
      }
    }

    isBossAlive(enemies) {
      return enemies.some((e) => e.isBoss && !e.dead);
    }

    getRemainingCount(enemies) {
      return enemies.length;
    }

    renderPickups(ctx, pickups, time) {
      for (let i = 0; i < pickups.length; i++) {
        const pk = pickups[i];
        if (pk.collected) continue;
        const bob = Math.sin(time * 4 + i * 1.7) * 2.5;
        let color = "#4ade80";
        let aura = "rgba(74, 222, 128, 0.22)";
        if (pk.type === "crusher") { color = "#c084fc"; aura = "rgba(192, 132, 252, 0.26)"; }
        else if (pk.type === "ammo") { color = "#fbbf24"; aura = "rgba(251, 191, 36, 0.22)"; }
        else if (pk.type === "health") { color = "#f87171"; aura = "rgba(248, 113, 113, 0.24)"; }
        else if (pk.type === "maxhp") { color = "#fde047"; aura = "rgba(253, 224, 71, 0.28)"; }

        ctx.save();
        ctx.translate(pk.x, pk.y + bob);

        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, 0, pk.radius + 6 + Math.sin(time * 5 + i) * 1.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 10;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, pk.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.shadowBlur = 0;

        if (pk.type === "shield") {
          ctx.fillStyle = "#dcfce7";
          ctx.beginPath();
          ctx.moveTo(0, -6); ctx.lineTo(5, -3); ctx.lineTo(4, 3);
          ctx.lineTo(0, 7); ctx.lineTo(-4, 3); ctx.lineTo(-5, -3);
          ctx.closePath(); ctx.fill();
        } else if (pk.type === "crusher") {
          ctx.fillStyle = "#fbbf24";
          ctx.beginPath();
          ctx.moveTo(0, -7); ctx.lineTo(5, 0); ctx.lineTo(0, 7); ctx.lineTo(-5, 0);
          ctx.closePath(); ctx.fill();
        } else if (pk.type === "ammo") {
          ctx.fillStyle = "#fef3c7";
          ctx.fillRect(-5, -4, 3, 8);
          ctx.fillRect(-1, -4, 3, 8);
          ctx.fillRect(3, -4, 3, 8);
        } else if (pk.type === "health") {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(-2, -5.5, 4, 11);
          ctx.fillRect(-5.5, -2, 11, 4);
        } else if (pk.type === "maxhp") {
          ctx.fillStyle = "#fef08a";
          ctx.font = "900 10px -apple-system, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("+1", 0, 0.5);
        }

        ctx.restore();
      }
    }
  }

  StageManager.buildStagePickups = buildStagePickups;
  return StageManager;
})();
