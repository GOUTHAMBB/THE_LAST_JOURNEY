window.TLJ = window.TLJ || {};

TLJ.Game = (function () {
  // Dev/QA flag: allows pressing 'P' during gameplay to skip the current stage.
  // Set to false to disable level skipping.
  const ENABLE_DEV_STAGE_SKIP = false;

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const WORLD_W = TLJ.Maps.WORLD_W;
  const WORLD_H = TLJ.Maps.WORLD_H;

  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  let state = "MENU"; // MENU, INTRO, CUTSCENE, PLAYING, PAUSED, STAGE_COMPLETE, GAME_OVER, VICTORY
  let lastTime = 0;
  let elapsedTime = 0;

  const keys = {};
  const mouse = { x: WORLD_W / 2, y: WORLD_H / 2 };
  let isMouseDown = false;
  let fireBuffered = false;

  const player = new TLJ.Player(WORLD_W / 2, WORLD_H / 2);
  const weaponSystem = new TLJ.Weapons();
  const stageManager = new TLJ.Waves();
  const companions = new TLJ.Companions();
  const enemies = [];
  const enemyProjectiles = [];
  let pickups = [];
  let currentMap = null;
  let flowField = null;
  let flowTimer = 0;

  let completedStages = [];
  let highestStage = 1;
  let introSeen = false;
  let wifeRevealSeen = false;
  let finalBossUnlockToastShown = false;
  let exitUnlockedOnce = false;
  let exitUnlockAnim = 0; // 0 = locked, 0..1 = unlocking transition
  let shakeTime = 0;
  let shakeIntensity = 0;
  let ramonSacrificedThisFight = false;
  let elenaSacrificedThisFight = false;
  let revivalUsedThisRun = false;
  let footstepTimer = 0;
  let growlTimer = 6;
  let journeyMapOpen = false;
  let mapPausedGameplay = false;
  let mode = "CAMPAIGN"; // "CAMPAIGN" | "ARENA"
  const camera = TLJ.Camera ? new TLJ.Camera() : null;

  function resize() {
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    canvas.width = viewW;
    canvas.height = viewH;
    scale = Math.min(viewW / WORLD_W, viewH / WORLD_H);
    offsetX = (viewW - WORLD_W * scale) / 2;
    offsetY = (viewH - WORLD_H * scale) / 2;
    if (camera && mode === "ARENA" && currentMap) {
      camera.configure(viewW, viewH, currentMap.worldW, currentMap.worldH, Math.max(0.75, Math.min(1.15, viewW / 1280)));
    }
  }

  function screenToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    if (camera && camera.active && mode === "ARENA") {
      return camera.screenToWorld(sx, sy);
    }
    return {
      x: (sx - offsetX) / scale,
      y: (sy - offsetY) / scale,
    };
  }

  async function startArenaMode() {
    TLJ.Audio.init();
    mode = "ARENA";
    document.body.classList.add("arena-mode");
    currentMap = await TLJ.Arena.loadArena("ruined_city");
    weaponSystem.reset();
    enemies.length = 0;
    enemyProjectiles.length = 0;
    pickups = [];
    player.reset();
    player.x = currentMap.start.x;
    player.y = currentMap.start.y;
    player.hp = player.maxHp;
    player.ammo = 120;
    player.ownerId = "player_0";
    player.teamId = 0;
    if (camera) {
      camera.active = true;
      camera.configure(viewW, viewH, currentMap.worldW, currentMap.worldH, Math.max(0.75, Math.min(1.15, viewW / 1280)));
      camera.snapTo(player.x, player.y);
    }
    TLJ.Audio.setMusic("tension");
    if (TLJ.ArenaEntities) TLJ.ArenaEntities.spawnInitialWave(currentMap);
    if (TLJ.ArenaPvP) TLJ.ArenaPvP.reset(currentMap);
    state = "PLAYING";
    lastTime = performance.now();
    TLJ.UI.setScreen(state, canvas);
    TLJ.UI.updateHUD(player, stageManager, enemies, 0, TLJ.Environments.getForStage(1), companions);
    TLJ.UI.showToast("PVP ARENA — RUINED CITY (2560×1920)", 2600);
  }

  function selectMusicForStage(stage) {
    if (stage === 50) TLJ.Audio.setMusic("final_boss");
    else if (stage % 10 === 0) TLJ.Audio.setMusic("boss");
    else if (stage <= 2) TLJ.Audio.setMusic("station");
    else if (stage === 7 || stage === 18) TLJ.Audio.setMusic("companion");
    else if (stage % 5 === 0) TLJ.Audio.setMusic("boss");
    else if (enemies.length > 0 && stage >= 10) TLJ.Audio.setMusic("combat");
    else TLJ.Audio.setMusic("exploration");
  }

  function persistProgress(stageOverride) {
    const stageToSave = stageOverride !== undefined ? stageOverride : stageManager.currentStage;
    TLJ.Save.save({
      currentStage: stageToSave,
      highestStage: Math.max(highestStage, stageToSave),
      completedStages: [...new Set(completedStages)].sort((a, b) => a - b),
      shields: player.shields,
      crushers: player.crushers,
      ammo: player.ammo,
      hp: player.hp,
      maxHp: player.maxHp,
      totalKills: stageManager.totalKills,
      introSeen,
      wifeRevealSeen,
      companions: companions.serialize(),
      upgrades: {
        fireRateMult: player.fireRateMult,
        speedMult: player.speedMult,
        pierceCount: player.pierceCount,
        damageBonus: player.damageBonus,
      },
    });
  }

  function loadStage(stage) {
    currentMap = TLJ.Maps.generateStageMap(stage);
    weaponSystem.reset();
    if (TLJ.Enemies.resetEffects) TLJ.Enemies.resetEffects();
    if (TLJ.Bosses.resetEffects) TLJ.Bosses.resetEffects();
    enemyProjectiles.length = 0;

    player.x = currentMap.start.x;
    player.y = currentMap.start.y;
    player.shieldActive = false;
    player.shieldTimer = 0;
    player.crusherFiring = false;
    player.updateMaxHealthForStage(stage);

    stageManager.startStage(stage, currentMap, enemies);
    companions.placeForStage(stage, player, currentMap, (msg) => TLJ.UI.showToast(msg, 3200));
    pickups = TLJ.Waves.buildStagePickups(stage, currentMap);
    flowField = TLJ.Maps.buildFlowField(player.x, player.y, currentMap);
    flowTimer = 0.18;
    finalBossUnlockToastShown = false;
    exitUnlockedOnce = false;
    exitUnlockAnim = 0;
    shakeTime = 0;
    shakeIntensity = 0;
    ramonSacrificedThisFight = false;
    elenaSacrificedThisFight = false;

    if (stage === 50) {
      TLJ.UI.showToast("FINAL BOSS — DEFEAT THE HARBINGER TO REACH YOUR SON", 3600);
    } else if (stage === 10) {
      TLJ.UI.showToast("WATCH OUT — RANGED SHOOTER ZOMBIE SPOTTED!", 3200);
    } else if (stage % 10 === 0) {
      TLJ.UI.showToast("MAJOR BOSS AHEAD — REACH THE EXIT TO SURVIVE", 3000);
    }

    selectMusicForStage(stage);
    state = "PLAYING";
    TLJ.UI.setScreen(state, canvas);
    TLJ.UI.updateHUD(player, stageManager, enemies, companions);

    // Play 2D speech-bubble introduction cutscenes for companions or major bosses
    if (stage === 7 && companions.ramon.joined && companions.ramon.alive && !companions.ramon.introShown) {
      companions.ramon.introShown = true;
      TLJ.Audio.setMusic("companion");
      playStoryCutscene({
        kicker: "ACT 3 — A SURVIVOR",
        rightChar: "ramon",
        lines: TLJ.Story.RAMON_JOIN_LINES,
        after: () => {
          TLJ.Audio.setMusic("exploration");
          state = "PLAYING";
          lastTime = performance.now();
          TLJ.UI.setScreen(state, canvas);
        },
      });
    } else if (stage === 18 && companions.elena.joined && companions.elena.alive && !companions.elena.introShown) {
      companions.elena.introShown = true;
      TLJ.Audio.setMusic("companion");
      playStoryCutscene({
        kicker: "ACT 3 — THE PARAMEDIC",
        rightChar: "elena",
        lines: TLJ.Story.ELENA_JOIN_LINES,
        after: () => {
          TLJ.Audio.setMusic("combat");
          state = "PLAYING";
          lastTime = performance.now();
          TLJ.UI.setScreen(state, canvas);
        },
      });
    } else if (TLJ.Story.BOSS_INTROS && TLJ.Story.BOSS_INTROS[stage]) {
      playStoryCutscene({
        kicker: `STAGE ${stage} — BOSS ENCOUNTER`,
        rightChar: "ramon",
        lines: TLJ.Story.BOSS_INTROS[stage],
        after: () => {
          state = "PLAYING";
          lastTime = performance.now();
          TLJ.UI.setScreen(state, canvas);
        },
      });
    }
  }

  function startNewJourney(skipIntro = false) {
    mode = "CAMPAIGN";
    document.body.classList.remove("arena-mode");
    if (camera) camera.active = false;
    const startFresh = () => {
      TLJ.Save.clear();
      completedStages = [];
      highestStage = 1;
      wifeRevealSeen = false;
      revivalUsedThisRun = false;
      enemies.length = 0;
      enemyProjectiles.length = 0;
      weaponSystem.reset();
      player.reset(120, 360);
      companions.reset();
      stageManager.reset();
      introSeen = true;
      loadStage(1);
      persistProgress(1);
    };

    // Play the intro video by default when starting a new Stage 1 journey (with Skip button)
    if (!skipIntro) {
      state = "INTRO";
      TLJ.Audio.setMusic("station");
      TLJ.UI.setScreen(state, canvas);
      TLJ.UI.playIntro(() => {
        introSeen = true;
        startFresh();
      });
    } else {
      startFresh();
    }
  }

  function continueSavedJourney() {
    const saved = TLJ.Save.load();
    if (!saved) { startNewJourney(false); return; }
    completedStages = saved.completedStages || [];
    highestStage = saved.highestStage || saved.currentStage || 1;
    introSeen = !!saved.introSeen;
    wifeRevealSeen = !!saved.wifeRevealSeen;
    revivalUsedThisRun = false;
    stageManager.reset();
    stageManager.totalKills = saved.totalKills || 0;
    player.reset(120, 360);
    player.applySave(saved);
    companions.reset();
    companions.applySave(saved);
    loadStage(Math.max(1, Math.min(50, saved.currentStage || 1)));
  }

  function watchIntroOnly() {
    state = "INTRO";
    TLJ.Audio.setMusic("station");
    TLJ.UI.setScreen(state, canvas);
    TLJ.UI.playIntro(() => { introSeen = true; goToMainMenu(); });
  }

  function togglePause() {
    if (state === "PLAYING") {
      state = "PAUSED";
      isMouseDown = false;
      TLJ.UI.showPauseInfo(stageManager.currentStage);
      TLJ.UI.setScreen(state, canvas);
    } else if (state === "PAUSED") {
      state = "PLAYING";
      lastTime = performance.now();
      TLJ.UI.setScreen(state, canvas);
    }
  }

  function goToMainMenu() {
    mode = "CAMPAIGN";
    document.body.classList.remove("arena-mode");
    if (camera) camera.active = false;
    state = "MENU";
    isMouseDown = false;
    enemies.length = 0;
    enemyProjectiles.length = 0;
    weaponSystem.reset();
    TLJ.Audio.setMusic("menu");
    const saved = TLJ.Save.load();
    TLJ.UI.updateContinueButton(!!saved && saved.currentStage > 1, saved ? saved.currentStage : 1);
    TLJ.UI.setScreen(state, canvas);
  }

  function continueToNextStage() {
    if (state !== "STAGE_COMPLETE") return;
    const nextStage = stageManager.currentStage + 1;
    if (nextStage > 50) {
      triggerReunionEnding();
      return;
    }
    loadStage(nextStage);
    persistProgress(nextStage);
  }

  function openJourneyMapModal() {
    if (journeyMapOpen) { closeJourneyMapModal(); return; }
    journeyMapOpen = true;
    isMouseDown = false;
    if (state === "PLAYING") {
      mapPausedGameplay = true;
      canvas.classList.remove("playing-cursor");
    } else {
      mapPausedGameplay = false;
    }
    TLJ.UI.openJourneyMap(stageManager.currentStage, completedStages);
  }

  function closeJourneyMapModal() {
    if (!journeyMapOpen) return;
    journeyMapOpen = false;
    TLJ.UI.hideModal("screen-journey-map");
    if (mapPausedGameplay && state === "PLAYING") {
      mapPausedGameplay = false;
      lastTime = performance.now();
      canvas.classList.add("playing-cursor");
    }
  }

  function isExitLocked() {
    // Exit remains locked while ANY living enemy exists in the current stage
    for (let i = 0; i < enemies.length; i++) {
      if (!enemies[i].dead) return true;
    }
    return false;
  }

  function triggerShake(intensity = 5, duration = 0.18) {
    shakeIntensity = Math.max(shakeIntensity, intensity);
    shakeTime = Math.max(shakeTime, duration);
  }

  function playStoryCutscene(opts) {
    state = "CUTSCENE";
    isMouseDown = false;
    TLJ.UI.setScreen(state, canvas);
    TLJ.UI.playCutscene({
      ...opts,
      onComplete: () => {
        if (opts.after) opts.after();
      },
    });
  }

  function triggerReunionEnding() {
    TLJ.Audio.setMusic("reunion");
    TLJ.Audio.victory();
    playStoryCutscene({
      kicker: "ACT 8 — REUNION",
      rightChar: "son",
      fx: "reunion",
      lines: TLJ.Story.REUNION_LINES,
      after: () => {
        state = "VICTORY";
        TLJ.UI.showVictory(stageManager.totalKills, companions);
        TLJ.UI.setScreen(state, canvas);
      },
    });
  }

  function completeCurrentStage() {
    const stage = stageManager.currentStage;
    if (!completedStages.includes(stage)) completedStages.push(stage);
    highestStage = Math.max(highestStage, Math.min(50, stage + 1));

    if (stage >= 50) {
      persistProgress(50);
      triggerReunionEnding();
      return;
    }

    // Act 4 quiet moment: Wife's death revelation after Stage 22
    const showStageCompleteUI = () => {
      state = "STAGE_COMPLETE";
      isMouseDown = false;
      // NO automatic health refill or maxHP increase between stages!
      persistProgress(stage + 1);
      TLJ.UI.updateHUD(player, stageManager, enemies, companions);
      TLJ.Audio.setMusic("stage_complete");
      TLJ.Audio.waveComplete();
      TLJ.UI.showStageComplete(stage, stageManager.killsInStage, player);
      TLJ.UI.setScreen(state, canvas);
    };

    if (!wifeRevealSeen && companions.ramon.joined && !companions.ramon.alive) {
      wifeRevealSeen = true;
      TLJ.Audio.setMusic("mother_news");
      playStoryCutscene({
        kicker: "ACT 4 — THE TRUTH",
        rightChar: companions.ramon.joined && companions.ramon.alive ? "ramon" : "elena",
        lines: TLJ.Story.WIFE_REVELATION_LINES,
        after: showStageCompleteUI,
      });
      return;
    }

    showStageCompleteUI();
  }

  function checkFinalBossStoryEvents() {
    if (stageManager.currentStage !== 50) return;
    const boss = enemies.find((e) => e.isBoss && e.isFinal && !e.dead);
    if (!boss) return;
    const ratio = boss.hp / boss.maxHp;

    // 1. Ramon's sacrifice (~65% HP)
    if (!ramonSacrificedThisFight && ratio <= 0.65 && companions.ramon.joined && companions.ramon.alive) {
      ramonSacrificedThisFight = true;
      TLJ.Audio.fadeOutMusicForMoment(1000);
      playStoryCutscene({
        kicker: "ACT 6 — RAMON'S SACRIFICE",
        rightChar: "ramon",
        lines: TLJ.Story.SACRIFICE_RAMON_LINES,
        after: () => {
          companions.sacrifice("ramon", weaponSystem);
          TLJ.Enemies.damageEnemy(boss, 12);
          TLJ.Audio.explosion();
          state = "PLAYING";
          lastTime = performance.now();
          TLJ.UI.setScreen(state, canvas);
          TLJ.UI.showToast("RAMON WEAKENED THE HARBINGER!", 2800);
        },
      });
      return;
    }

    // 2. Elena's sacrifice (~48% HP)
    if (!elenaSacrificedThisFight && ratio <= 0.48 && companions.elena.joined && companions.elena.alive) {
      elenaSacrificedThisFight = true;
      TLJ.Audio.fadeOutMusicForMoment(1000);
      playStoryCutscene({
        kicker: "ACT 6 — ELENA'S SACRIFICE",
        rightChar: "elena",
        lines: TLJ.Story.SACRIFICE_ELENA_LINES,
        after: () => {
          companions.sacrifice("elena", weaponSystem);
          TLJ.Enemies.damageEnemy(boss, 14);
          TLJ.Audio.explosion();
          state = "PLAYING";
          lastTime = performance.now();
          TLJ.UI.setScreen(state, canvas);
          TLJ.UI.showToast("ELENA CREATED AN OPENING!", 2800);
        },
      });
      return;
    }

    // 3. Scripted Phase 2 Devastating Blow + Single 30% Revival (~32% HP)
    if (!revivalUsedThisRun && ratio <= 0.32) {
      revivalUsedThisRun = true;
      boss.phase = 2;
      enemyProjectiles.length = 0;
      TLJ.Audio.fadeOutMusicForMoment(1200);
      TLJ.Audio.bossSlam();
      playStoryCutscene({
        kicker: "ACT 7 — THE PROMISE",
        rightChar: "son",
        fx: "revival",
        lines: TLJ.Story.REVIVAL_LINES,
        after: () => {
          // Scripted revival at exact 30% maxHp (NOT invincible afterward!)
          player.hp = Math.max(1, Math.round(player.maxHp * 0.3));
          player.invulnTimer = 0.6;
          player.revivedGlow = true; // Persistent spark glow until victory!
          TLJ.Audio.setMusic("final_boss");
          state = "PLAYING";
          lastTime = performance.now();
          TLJ.UI.setScreen(state, canvas);
          TLJ.UI.showToast("NOT YET. MY SON IS WAITING. — PHASE 2!", 3400);
        },
      });
    }
  }

  function setupInput() {
    window.addEventListener("resize", resize);
    window.addEventListener("orientationchange", () => setTimeout(resize, 120));

    window.addEventListener("keydown", (e) => {
      keys[e.code] = true;
      if (e.code === "Escape" || (!ENABLE_DEV_STAGE_SKIP && e.code === "KeyP")) {
        if (journeyMapOpen) closeJourneyMapModal();
        else if (state === "PLAYING" || state === "PAUSED") togglePause();
      } else if (ENABLE_DEV_STAGE_SKIP && e.code === "KeyP" && state === "PLAYING" && !journeyMapOpen) {
        completeCurrentStage();
      } else if (e.code === "KeyM") {
        if (state === "PLAYING" || state === "PAUSED" || state === "MENU") openJourneyMapModal();
      } else if (state === "PLAYING" && !journeyMapOpen) {
        if (e.code === "KeyQ") {
          if (mode === "ARENA" && TLJ.ArenaPvP) {
            TLJ.ArenaPvP.useSkillSlot(0, player, weaponSystem, currentMap);
          } else if (player.activateShield()) TLJ.UI.showToast("SHIELD ACTIVATED (5s)", 1400);
          else if (player.shields <= 0) TLJ.UI.showToast("NO SHIELDS IN INVENTORY", 1200);
        } else if (e.code === "KeyE") {
          if (mode === "ARENA" && TLJ.ArenaPvP) {
            TLJ.ArenaPvP.useSkillSlot(1, player, weaponSystem, currentMap);
          } else if (player.activateCrusher()) TLJ.UI.showToast("THE CRUSHER UNLEASHED!", 1600);
          else if (player.crushers <= 0) TLJ.UI.showToast("NO CRUSHER IN INVENTORY", 1200);
        } else if (e.code === "Digit3" && mode === "ARENA" && TLJ.ArenaPvP) {
          TLJ.ArenaPvP.useSkillSlot(2, player, weaponSystem, currentMap);
        } else if (e.code === "Digit4" && mode === "ARENA" && TLJ.ArenaPvP) {
          TLJ.ArenaPvP.useSkillSlot(3, player, weaponSystem, currentMap);
        } else if (e.code === "Digit5" && mode === "ARENA" && TLJ.ArenaPvP) {
          TLJ.ArenaPvP.useSkillSlot(4, player, weaponSystem, currentMap);
        } else if (e.code === "Digit6" && mode === "ARENA" && TLJ.ArenaPvP) {
          TLJ.ArenaPvP.useSkillSlot(5, player, weaponSystem, currentMap);
        } else if (e.code === "KeyR" && mode === "ARENA" && TLJ.ArenaPvP) {
          startArenaMode();
        }
      }
    });

    window.addEventListener("keyup", (e) => { keys[e.code] = false; });

    window.addEventListener("mousemove", (e) => {
      const pt = screenToWorld(e.clientX, e.clientY);
      mouse.x = pt.x;
      mouse.y = pt.y;
    });

    canvas.addEventListener("mousedown", (e) => {
      TLJ.Audio.init();
      if (state === "PLAYING" && !journeyMapOpen && e.button === 0) {
        isMouseDown = true;
        fireBuffered = true;
      }
    });

    window.addEventListener("mouseup", (e) => { if (e.button === 0) isMouseDown = false; });
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    window.addEventListener("blur", () => {
      isMouseDown = false;
      for (const k in keys) keys[k] = false;
    });

    // Mobile touch D-pad & FIRE button (auto-aims toward nearest living enemy)
    document.querySelectorAll(".m-btn[data-key]").forEach((btn) => {
      const code = btn.getAttribute("data-key");
      const press = (e) => { e.preventDefault(); keys[code] = true; btn.classList.add("pressed"); TLJ.Audio.init(); };
      const release = (e) => { e.preventDefault(); keys[code] = false; btn.classList.remove("pressed"); };
      btn.addEventListener("pointerdown", press);
      btn.addEventListener("pointerup", release);
      btn.addEventListener("pointercancel", release);
      btn.addEventListener("pointerleave", release);
    });

    // Touch-drag aim-and-shoot on canvas (replaces dedicated mobile FIRE button)
    let touchAimActive = false;
    let touchAimId = null;
    let touchAimAngle = 0;

    const toWorld = (clientX, clientY) => screenToWorld(clientX, clientY);

    canvas.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "touch" || state !== "PLAYING" || journeyMapOpen) return;
      e.preventDefault();
      TLJ.Audio.init();
      const w = toWorld(e.clientX, e.clientY);
      touchAimActive = true;
      touchAimId = e.pointerId;
      mouse.x = w.x;
      mouse.y = w.y;
      touchAimAngle = Math.atan2(w.y - player.y, w.x - player.x);
      player.angle = touchAimAngle;
      window.__tljTouchAim = { active: true, angle: touchAimAngle };
    });

    canvas.addEventListener("pointermove", (e) => {
      if (!touchAimActive || e.pointerId !== touchAimId) return;
      e.preventDefault();
      const w = toWorld(e.clientX, e.clientY);
      mouse.x = w.x;
      mouse.y = w.y;
      touchAimAngle = Math.atan2(w.y - player.y, w.x - player.x);
      player.angle = touchAimAngle;
      window.__tljTouchAim = { active: true, angle: touchAimAngle };
    });

    const releaseTouchAim = (e) => {
      if (!touchAimActive || e.pointerId !== touchAimId) return;
      e.preventDefault();
      touchAimActive = false;
      touchAimId = null;
      window.__tljTouchAim = { active: false, angle: touchAimAngle };
      // Fire exactly ONE bullet along the aimed trajectory on release
      fireBuffered = true;
      isMouseDown = false;
    };
    canvas.addEventListener("pointerup", releaseTouchAim);
    canvas.addEventListener("pointercancel", releaseTouchAim);

    const fireBtn = document.getElementById("m-btn-fire");
    if (fireBtn) {
      const aimNearest = () => {
        let nearest = null;
        let bestD = Infinity;
        for (let i = 0; i < enemies.length; i++) {
          const en = enemies[i];
          if (en.dead) continue;
          const d = Math.hypot(en.x - player.x, en.y - player.y);
          if (d < bestD) { bestD = d; nearest = en; }
        }
        if (nearest) {
          mouse.x = nearest.x;
          mouse.y = nearest.y;
        }
      };
      fireBtn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        TLJ.Audio.init();
        aimNearest();
        isMouseDown = true;
        fireBuffered = true;
        fireBtn.classList.add("pressed");
      });
      const stopFire = (e) => {
        e.preventDefault();
        isMouseDown = false;
        fireBtn.classList.remove("pressed");
      };
      fireBtn.addEventListener("pointerup", stopFire);
      fireBtn.addEventListener("pointercancel", stopFire);
      fireBtn.addEventListener("pointerleave", stopFire);
    }
  }

  function updatePickups() {
    for (let i = 0; i < pickups.length; i++) {
      const pk = pickups[i];
      if (pk.collected) continue;
      if (Math.hypot(player.x - pk.x, player.y - pk.y) <= player.radius + pk.radius + 4) {
        // Don't waste a +1 HP pickup when player is already at full health
        if (pk.type === "health" && player.hp >= player.maxHp) continue;
        if (pk.type === "maxhp" && player.maxHp >= TLJ.Player.MAX_HP_CAP) continue;

        pk.collected = true;
        player.addPickup(pk.type, pk.amount || 1);

        let color = "#4ade80";
        let msg = "+1 SHIELD COLLECTED (PRESS Q)";
        if (pk.type === "crusher") {
          color = "#c084fc";
          msg = "+1 THE CRUSHER COLLECTED (PRESS E)";
        } else if (pk.type === "ammo") {
          color = "#fbbf24";
          msg = `+${pk.amount || 8} BULLETS COLLECTED`;
        } else if (pk.type === "health") {
          color = "#f87171";
          msg = "+1 HP RESTORED";
        } else if (pk.type === "maxhp") {
          color = "#fde047";
          msg = `MAX HEALTH UPGRADED (${player.maxHp} / ${TLJ.Player.MAX_HP_CAP})`;
        }

        weaponSystem.spawnImpact(pk.x, pk.y, color, 12);
        TLJ.UI.showToast(msg, 2000);
      }
    }
  }

  function update(dt) {
    elapsedTime += dt;
    // In PvP Arena mode: update player movement/aim/shoot, camera, dusk atmosphere, skip campaign exit logic
    if (mode === "ARENA" && currentMap) {
      if (state === "PLAYING" && !journeyMapOpen) {
        const arenaEnv = TLJ.Environments.getForStage(1);
        const wantsFire = isMouseDown || fireBuffered;
        fireBuffered = false;
        player.update(
          dt, keys, mouse, wantsFire, currentMap.worldW, currentMap.worldH, weaponSystem, arenaEnv, 1, currentMap,
          () => TLJ.UI.showToast("OUT OF AMMO!", 1200)
        );
        if (TLJ.Arena) TLJ.Arena.updateAtmosphere(dt, currentMap);
        if (camera) camera.update(dt, player.x, player.y);
        weaponSystem.update(dt, currentMap.worldW, currentMap.worldH, enemies, currentMap);
        if (TLJ.ArenaEntities) TLJ.ArenaEntities.update(dt, player, weaponSystem, currentMap);
        if (TLJ.ArenaPvP) TLJ.ArenaPvP.update(dt, player, weaponSystem, currentMap);
        TLJ.UI.updateHUD(player, stageManager, enemies, 0, arenaEnv, companions);
      }
      return;
    }
    TLJ.Environments.update(dt);

    if (state !== "PLAYING" || journeyMapOpen || !currentMap) return;

    const stage = stageManager.currentStage;
    const env = TLJ.Environments.getForStage(stage);

    const prevX = player.x;
    const prevY = player.y;
    const wantsFire = isMouseDown || fireBuffered;
    fireBuffered = false;
    player.update(
      dt, keys, mouse, wantsFire, WORLD_W, WORLD_H, weaponSystem, env, stage, currentMap,
      () => {
        const hasAmmoOnMap = pickups.some((pk) => !pk.collected && pk.type === "ammo");
        if (!hasAmmoOnMap && currentMap && currentMap.reachable && currentMap.reachable.length > 0) {
          const cell = currentMap.reachable[Math.floor(Math.random() * currentMap.reachable.length)];
          const pt = TLJ.Maps.cellCenter(cell.c, cell.r);
          pickups.push({
            id: `ammo_drop_${Date.now()}`,
            type: "ammo",
            amount: 12,
            x: pt.x,
            y: pt.y,
            radius: 12,
            collected: false,
          });
          TLJ.UI.showToast("OUT OF AMMO — EMERGENCY AMMO CRATE DROPPED (+12)!", 2400);
        } else {
          TLJ.UI.showToast("OUT OF AMMO! GRAB THE YELLOW AMMO BOX", 1400);
        }
      }
    );

    // Subtle surface-aware footstep SFX while moving
    if (Math.hypot(player.x - prevX, player.y - prevY) > 1.2) {
      footstepTimer -= dt;
      if (footstepTimer <= 0) {
        footstepTimer = 0.34;
        const surf = stage >= 16 && stage <= 20 ? "metal" : stage >= 36 ? "gravel" : "concrete";
        TLJ.Audio.footstep(surf);
      }
    }

    // Occasional real zombie growl ambience while enemies are alive
    if (enemies.length > 0) {
      growlTimer -= dt;
      if (growlTimer <= 0) {
        growlTimer = 9 + Math.random() * 7;
        TLJ.Audio.zombieGrowl();
      }
    }

    flowTimer -= dt;
    if (flowTimer <= 0) {
      flowTimer = 0.2;
      flowField = TLJ.Maps.buildFlowField(player.x, player.y, currentMap);
    }

    companions.update(dt, player, enemies, weaponSystem, currentMap, flowField, (msg, who) => {
      TLJ.UI.showToast(msg, 2800);
      TLJ.Audio.dialogueCue(who);
    });

    weaponSystem.update(dt, WORLD_W, WORLD_H, enemies, currentMap);

    const bossObjBefore = enemies.find((e) => e.isBoss && !e.dead) || null;
    const bossWasAlive = !!bossObjBefore;
    const bossMaxHpBefore = bossObjBefore ? bossObjBefore.maxHp : 0;
    const hpBeforeUpdate = player.hp;
    let fallenCompanionMsg = null;
    const kills = TLJ.Enemies.updateEnemies(
      dt, enemies, player, weaponSystem, WORLD_W, WORLD_H, currentMap, flowField,
      companions, enemyProjectiles,
      (msg) => { fallenCompanionMsg = msg; TLJ.UI.showToast(msg, 3000); },
      (boss) => {
        triggerShake(7, 0.35);
        TLJ.UI.showToast(`${boss.name} — ${boss.title.toUpperCase()}`, 3400);
      }
    );
    if (player.hp < hpBeforeUpdate) {
      triggerShake(player.lastDamageHeavy ? 8 : 4, player.lastDamageHeavy ? 0.26 : 0.14);
    }
    if (kills > 0) {
      stageManager.killsInStage += kills;
      stageManager.totalKills += kills;
    }

    // Play sacrifice video immediately as soon as Ramon or Elena dies!
    if (fallenCompanionMsg) {
      const isRamon = fallenCompanionMsg.indexOf("RAMON") >= 0;
      const compKey = isRamon ? "ramon" : "elena";
      if (!companions[compKey].sacrificed) {
        companions[compKey].sacrificed = true;
        TLJ.Audio.setMusic("character_death");
        playStoryCutscene({
          kicker: isRamon ? "ACT 6 — RAMON'S SACRIFICE" : "ACT 6 — ELENA'S SACRIFICE",
          rightChar: compKey,
          lines: isRamon ? TLJ.Story.SACRIFICE_RAMON_LINES : TLJ.Story.SACRIFICE_ELENA_LINES,
          after: () => {
            selectMusicForStage(stage);
            state = "PLAYING";
            lastTime = performance.now();
            TLJ.UI.setScreen(state, canvas);
          },
        });
        return;
      }
    }

    // Play villain's dying human-awakening line & refund equivalent bullets when ANY boss falls!
    if (bossWasAlive && !stageManager.isBossAlive(enemies)) {
      const ammoRefund = Math.max(8, Math.round(bossMaxHpBefore));
      player.addAmmo(ammoRefund);
      TLJ.Audio.pickup("ammo");
      TLJ.UI.showToast(`+${ammoRefund} BULLETS RECOVERED FROM BOSS!`, 2800);

      if (TLJ.Story.BOSS_DEATH_HUMAN && TLJ.Story.BOSS_DEATH_HUMAN[stage]) {
        TLJ.Audio.setMusic("villain_defeat");
        playStoryCutscene({
          kicker: `STAGE ${stage} — A MOMENT OF HUMANITY (+${ammoRefund} AMMO)`,
          rightChar: "ramon",
          lines: TLJ.Story.BOSS_DEATH_HUMAN[stage],
          after: () => {
            selectMusicForStage(stage);
            state = "PLAYING";
            lastTime = performance.now();
            TLJ.UI.setScreen(state, canvas);
          },
        });
        return;
      }
    }

    checkFinalBossStoryEvents();
    if (state !== "PLAYING") return;

    // Enemy-elimination-based exit unlock check
    if (!isExitLocked()) {
      if (!exitUnlockedOnce) {
        exitUnlockedOnce = true;
        exitUnlockAnim = 0.01;
        TLJ.Audio.exitOpen();
        weaponSystem.spawnImpact(currentMap.exit.x, currentMap.exit.y, "#4ade80", 22);
        triggerShake(4, 0.16);
        if (stage === 50) {
          finalBossUnlockToastShown = true;
          TLJ.UI.showToast("ALL ENEMIES ELIMINATED – EXIT UNLOCKED", 3800);
        } else {
          TLJ.UI.showToast("ALL ENEMIES ELIMINATED – EXIT UNLOCKED", 3200);
        }
      } else if (exitUnlockAnim < 1) {
        exitUnlockAnim = Math.min(1, exitUnlockAnim + dt * 1.8);
      }
    }

    if (shakeTime > 0) {
      shakeTime = Math.max(0, shakeTime - dt);
      if (shakeTime === 0) shakeIntensity = 0;
    }

    updatePickups();

    // Player death -> Emotional Second Chance Game Over (preserves run stats, resets run on Start Again)
    if (player.hp <= 0) {
      TLJ.Save.saveLastRunStats({ stage, totalKills: stageManager.totalKills });
      TLJ.Save.clear();
      state = "GAME_OVER";
      isMouseDown = false;
      TLJ.Audio.gameOver();
      TLJ.UI.showGameOver(stage, stageManager.totalKills);
      TLJ.UI.setScreen(state, canvas);
      return;
    }

    const exitDist = Math.hypot(player.x - currentMap.exit.x, player.y - currentMap.exit.y);
    if (exitDist <= player.radius + 22 && !isExitLocked()) {
      completeCurrentStage();
      return;
    }

    TLJ.UI.updateHUD(player, stageManager, enemies, companions);
  }

  function render() {
    ctx.fillStyle = "#07090d";
    ctx.fillRect(0, 0, viewW, viewH);

    const sx = shakeTime > 0 ? (Math.random() - 0.5) * shakeIntensity * 2 : 0;
    const sy = shakeTime > 0 ? (Math.random() - 0.5) * shakeIntensity * 2 : 0;

    // PvP Arena rendering path (2560x1920 with smooth Follow Camera + viewport spatial culling)
    if (mode === "ARENA" && currentMap && camera && TLJ.Arena && state !== "MENU" && state !== "INTRO") {
      const env = TLJ.Environments.getForStage(1);
      ctx.save();
      ctx.scale(camera.zoom, camera.zoom);
      ctx.translate(-camera.x + sx / camera.zoom, -camera.y + sy / camera.zoom);

      TLJ.Arena.render(ctx, currentMap, camera, elapsedTime);
      if (TLJ.ArenaEntities) TLJ.ArenaEntities.render(ctx, camera, elapsedTime);
      if (TLJ.ArenaPvP) TLJ.ArenaPvP.renderWorld(ctx, camera);
      weaponSystem.render(ctx);
      player.render(ctx, env, 1, elapsedTime);
      if (TLJ.ArenaEntities) TLJ.ArenaEntities.renderSurvivorBadge(ctx, player, "#38bdf8", "ALPHA-1");

      if (state === "PLAYING" && window.__tljTouchAim && window.__tljTouchAim.active) {
        const ang = window.__tljTouchAim.angle;
        ctx.save();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
        ctx.lineWidth = 1.6;
        ctx.setLineDash([7, 6]);
        ctx.beginPath();
        ctx.moveTo(player.x + Math.cos(ang) * 18, player.y + Math.sin(ang) * 18);
        ctx.lineTo(player.x + Math.cos(ang) * 220, player.y + Math.sin(ang) * 220);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      TLJ.Arena.renderAtmosphere(ctx, currentMap, camera);
      if (state === "PLAYING" && !journeyMapOpen) {
        weaponSystem.renderCursor(ctx, mouse.x, mouse.y, 1, isMouseDown, player.shieldActive, env);
      }
      ctx.restore();

      // Dusk vignette in screen space
      const vg = ctx.createRadialGradient(viewW / 2, viewH / 2, viewH * 0.32, viewW / 2, viewH / 2, Math.max(viewW, viewH) * 0.72);
      vg.addColorStop(0, "rgba(0,0,0,0)");
      vg.addColorStop(1, "rgba(8, 10, 16, 0.55)");
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, viewW, viewH);

      // Phase 3 Tactical PvPvE HUD (scoreboard, AP bar, minimap, kill feed, Q/E/3/4 hotbar, respawn banner)
      if (TLJ.ArenaPvP) TLJ.ArenaPvP.renderHUD(ctx, viewW, viewH, currentMap, player);
      return;
    }

    ctx.save();
    ctx.translate(offsetX + sx, offsetY + sy);
    ctx.scale(scale, scale);

    const stage = state === "MENU" || state === "INTRO" ? 1 : stageManager.currentStage;
    const env = TLJ.Environments.getForStage(stage);

    TLJ.Environments.render(ctx, WORLD_W, WORLD_H, stage, elapsedTime);

    if (currentMap && (state === "PLAYING" || state === "PAUSED" || state === "STAGE_COMPLETE" || state === "CUTSCENE")) {
      TLJ.Maps.renderWallsAndMarkers(ctx, currentMap, env, elapsedTime, isExitLocked(), exitUnlockAnim);
      if (TLJ.Bosses && TLJ.Bosses.renderToxicZones) {
        TLJ.Bosses.renderToxicZones(ctx, elapsedTime);
      }
      stageManager.renderPickups(ctx, pickups, elapsedTime);
      weaponSystem.render(ctx);
      companions.render(ctx, elapsedTime);
      TLJ.Enemies.renderEnemies(ctx, enemies, enemyProjectiles, elapsedTime);
      player.render(ctx, env, stage, elapsedTime);

      // Mobile touch-drag aiming trajectory line (disappears immediately on release/shot)
      if (state === "PLAYING" && window.__tljTouchAim && window.__tljTouchAim.active) {
        const ang = window.__tljTouchAim.angle;
        const startX = player.x + Math.cos(ang) * 18;
        const startY = player.y + Math.sin(ang) * 18;
        const endX = player.x + Math.cos(ang) * 220;
        const endY = player.y + Math.sin(ang) * 220;
        ctx.save();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
        ctx.lineWidth = 1.6;
        ctx.setLineDash([7, 6]);
        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(endX, endY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = "rgba(248, 113, 113, 0.85)";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(endX, endY, 5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (state === "PLAYING" && !journeyMapOpen) {
        weaponSystem.renderCursor(ctx, mouse.x, mouse.y, stage, isMouseDown, player.shieldActive, env);
      }
    }

    ctx.restore();
  }

  function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  function init() {
    resize();
    setupInput();
    const pvpBtn = document.getElementById("btn-pvp-arena");
    if (pvpBtn) pvpBtn.addEventListener("click", () => startArenaMode());

    TLJ.UI.init({
      onStartNew: () => startNewJourney(false),
      onContinueSave: continueSavedJourney,
      onWatchIntro: watchIntroOnly,
      onOpenJourneyMap: openJourneyMapModal,
      onCloseJourneyMap: closeJourneyMapModal,
      onTogglePause: togglePause,
      onMainMenu: goToMainMenu,
      onNextStage: continueToNextStage,
      onUseShield: () => {
        if (state === "PLAYING" && !journeyMapOpen && player.activateShield()) {
          TLJ.UI.showToast("SHIELD ACTIVATED (5s)", 1400);
        }
      },
      onUseCrusher: () => {
        if (state === "PLAYING" && !journeyMapOpen && player.activateCrusher()) {
          TLJ.UI.showToast("THE CRUSHER UNLEASHED!", 1600);
        }
      },
    });

    const saved = TLJ.Save.load();
    if (saved) {
      completedStages = saved.completedStages || [];
      highestStage = saved.highestStage || saved.currentStage || 1;
      introSeen = !!saved.introSeen;
      wifeRevealSeen = !!saved.wifeRevealSeen;
    }
    TLJ.Audio.setMusic("menu");
    TLJ.UI.updateContinueButton(!!saved && saved.currentStage > 1, saved ? saved.currentStage : 1);
    TLJ.UI.setScreen("MENU", canvas);
    lastTime = performance.now();
    requestAnimationFrame(loop);
  }

  init();

  return {
    getState: () => state,
    getPlayer: () => player,
    getCompanions: () => companions,
    getStageManager: () => stageManager,
    getEnemies: () => enemies,
    getEnemyProjectiles: () => enemyProjectiles,
    startNewJourney,
    loadStage,
  };
})();
