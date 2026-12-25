window.TLJ = window.TLJ || {};

TLJ.UI = (function () {
  const els = {};
  let victoryAnimId = null;
  let introAnimId = null;
  let cutsceneAnimId = null;
  let toastTimeout = null;

  // Interactive City Map zoom/pan state
  const mapState = {
    zoom: 1,
    panX: 0,
    panY: 0,
    dragging: false,
    lastX: 0,
    lastY: 0,
    nodes: [],
    currentStage: 1,
    completedStages: [],
  };

  const UPGRADE_POOL = [
    { id: "firerate", title: "STEADY TRIGGER", desc: "+12% Fire Rate", apply: (p) => { p.fireRateMult *= 0.88; } },
    { id: "speed", title: "ADRENALINE", desc: "+8% Move Speed", apply: (p) => { p.speedMult *= 1.08; } },
    { id: "ammo_cache", title: "SPARE MAGAZINES", desc: "+8 Bullets", apply: (p) => { p.addAmmo(8); } },
  ];

  function pad2(n) {
    return n < 10 ? `0${n}` : `${n}`;
  }

  let savedCallbacks = {};

  function init(callbacks) {
    savedCallbacks = callbacks || {};
    const ids = [
      "hud", "hud-stage", "hud-env", "hud-loc-name", "hud-dest-name",
      "hud-stage-progress", "hud-enemies-left", "hud-exit-status", "hud-toast",
      "boss-hud", "boss-hud-name", "boss-hud-phase", "boss-hp-bar",
      "companion-hud",
      "journey-fill", "journey-father-dot", "journey-dist",
      "hud-hp-text", "hud-hp-bar", "hud-ammo-text", "damage-vignette",
      "ability-shield", "shield-count", "shield-status", "shield-cd-fill",
      "ability-crusher", "crusher-count", "crusher-status", "crusher-cd-fill",
      "screen-menu", "screen-intro", "screen-cutscene", "screen-journey-map",
      "screen-instructions", "screen-scenes", "screen-audio", "screen-pause",
      "screen-stage-complete", "screen-gameover", "screen-victory",
      "introCanvas", "intro-speaker", "intro-caption", "intro-sub", "intro-dots", "btn-skip-intro",
      "cs-kicker", "cutsceneCanvas", "btn-cs-next", "btn-cs-skip",
      "journeyMapCanvas", "map-tooltip", "journey-map-summary",
      "btn-map-zoom-in", "btn-map-zoom-out", "btn-map-reset", "btn-close-journey-map",
      "sc-title", "sc-next-dest", "sc-story-note", "sc-clue-title", "sc-clue-text",
      "sc-kills", "sc-hp", "sc-inv", "sc-milestone-box", "sc-upgrade-choices", "btn-sc-map",
      "pause-info", "go-stage-text", "go-kills-text",
      "victory-memorial", "victory-stats", "victoryCanvas",
      "btn-continue-save", "btn-start", "btn-journey-map-menu", "btn-watch-intro",
      "btn-instructions", "btn-audio-menu", "btn-close-instructions",
      "btn-mute-toggle", "slider-volume", "volume-label",
      "slider-music", "music-label", "slider-ambient", "ambient-label",
      "slider-sfx", "sfx-label", "slider-dialogue", "dialogue-label",
      "slider-ui", "ui-label",
      "btn-test-sound", "btn-close-audio",
      "btn-hud-map", "btn-pause", "btn-pause-map", "btn-resume",
      "btn-restart-pause", "btn-quit-menu", "btn-pause-mute", "slider-pause-volume",
      "btn-next-stage", "btn-restart-go", "btn-menu-go",
      "btn-play-again", "btn-victory-menu",
    ];
    ids.forEach((id) => { els[id] = document.getElementById(id); });

    // Menu & nav bindings
    els["btn-continue-save"].addEventListener("click", () => { TLJ.Audio.init(); callbacks.onContinueSave(); });
    els["btn-start"].addEventListener("click", () => { TLJ.Audio.init(); callbacks.onStartNew(); });
    els["btn-watch-intro"].addEventListener("click", () => { TLJ.Audio.init(); callbacks.onWatchIntro(); });
    els["btn-journey-map-menu"].addEventListener("click", callbacks.onOpenJourneyMap);
    els["btn-hud-map"].addEventListener("click", callbacks.onOpenJourneyMap);
    els["btn-pause-map"].addEventListener("click", callbacks.onOpenJourneyMap);
    els["btn-sc-map"].addEventListener("click", callbacks.onOpenJourneyMap);
    els["btn-close-journey-map"].addEventListener("click", () => {
      hideModal("screen-journey-map");
      if (callbacks.onCloseJourneyMap) callbacks.onCloseJourneyMap();
    });

    els["btn-instructions"].addEventListener("click", () => showModal("screen-instructions"));
    els["btn-close-instructions"].addEventListener("click", () => hideModal("screen-instructions"));
    const scenesBtn = document.getElementById("btn-story-scenes");
    const closeScenesBtn = document.getElementById("btn-close-scenes");
    if (scenesBtn) scenesBtn.addEventListener("click", () => showModal("screen-scenes"));
    if (closeScenesBtn) closeScenesBtn.addEventListener("click", () => hideModal("screen-scenes"));
    document.querySelectorAll(".scene-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        TLJ.Audio.init();
        const key = btn.getAttribute("data-scene");
        hideModal("screen-scenes");
        if (key === "intro") {
          callbacks.onWatchIntro();
        } else {
          const map = {
            ramon_join: { kicker: "ACT 3 — A SURVIVOR", rightChar: "ramon", lines: TLJ.Story.RAMON_JOIN_LINES },
            elena_join: { kicker: "ACT 3 — THE PARAMEDIC", rightChar: "elena", lines: TLJ.Story.ELENA_JOIN_LINES },
            wife: { kicker: "ACT 4 — THE TRUTH", rightChar: "ramon", lines: TLJ.Story.WIFE_REVELATION_LINES },
            ramon_sac: { kicker: "ACT 6 — RAMON'S SACRIFICE", rightChar: "ramon", lines: TLJ.Story.SACRIFICE_RAMON_LINES },
            elena_sac: { kicker: "ACT 6 — ELENA'S SACRIFICE", rightChar: "elena", lines: TLJ.Story.SACRIFICE_ELENA_LINES },
            revival: { kicker: "ACT 7 — THE PROMISE", rightChar: "son", fx: "revival", lines: TLJ.Story.REVIVAL_LINES },
            reunion: { kicker: "ACT 8 — REUNION", rightChar: "son", fx: "reunion", lines: TLJ.Story.REUNION_LINES },
          };
          const cfg = map[key];
          if (cfg) {
            playCutscene({
              ...cfg,
              onComplete: () => showModal("screen-scenes"),
            });
          }
        }
      });
    });
    els["btn-audio-menu"].addEventListener("click", () => {
      TLJ.Audio.init();
      syncAudioUI();
      showModal("screen-audio");
    });
    els["btn-close-audio"].addEventListener("click", () => hideModal("screen-audio"));
    els["btn-test-sound"].addEventListener("click", () => {
      TLJ.Audio.init();
      TLJ.Audio.testSound();
    });

    // Inventory clickable buttons
    els["ability-shield"].addEventListener("click", () => callbacks.onUseShield());
    els["ability-crusher"].addEventListener("click", () => callbacks.onUseCrusher());

    // Multi-channel Audio bindings
    const toggleMute = () => {
      TLJ.Audio.init();
      TLJ.Audio.setMuted(!TLJ.Audio.isMuted());
      syncAudioUI();
    };
    els["btn-mute-toggle"].addEventListener("click", toggleMute);
    els["btn-pause-mute"].addEventListener("click", toggleMute);

    const bindChan = (sliderId, channel) => {
      els[sliderId].addEventListener("input", (e) => {
        TLJ.Audio.init();
        TLJ.Audio.setChannelVolume(channel, Number(e.target.value) / 100);
        syncAudioUI();
      });
    };
    bindChan("slider-volume", "master");
    bindChan("slider-pause-volume", "master");
    bindChan("slider-music", "music");
    bindChan("slider-ambient", "ambient");
    bindChan("slider-sfx", "sfx");
    bindChan("slider-dialogue", "dialogue");
    bindChan("slider-ui", "ui");

    // Pause / stage / end buttons
    els["btn-pause"].addEventListener("click", callbacks.onTogglePause);
    els["btn-resume"].addEventListener("click", callbacks.onTogglePause);
    els["btn-restart-pause"].addEventListener("click", callbacks.onStartNew);
    els["btn-quit-menu"].addEventListener("click", callbacks.onMainMenu);
    els["btn-next-stage"].addEventListener("click", callbacks.onNextStage);
    els["btn-restart-go"].addEventListener("click", callbacks.onStartNew);
    els["btn-menu-go"].addEventListener("click", callbacks.onMainMenu);
    els["btn-play-again"].addEventListener("click", callbacks.onStartNew);
    els["btn-victory-menu"].addEventListener("click", callbacks.onMainMenu);

    initCityMapInteractions();
    syncAudioUI();
  }

  function syncAudioUI() {
    const s = TLJ.Audio.getSettings();
    const pct = (v) => Math.round(v * 100);
    els["slider-volume"].value = pct(s.master);
    els["slider-pause-volume"].value = pct(s.master);
    els["volume-label"].textContent = `${pct(s.master)}%`;

    ["music", "ambient", "sfx", "dialogue", "ui"].forEach((ch) => {
      els[`slider-${ch}`].value = pct(s[ch]);
      els[`${ch}-label`].textContent = `${pct(s[ch])}%`;
    });

    const label = s.muted ? "MUTED" : "UNMUTED";
    els["btn-mute-toggle"].textContent = label;
    els["btn-pause-mute"].textContent = label;
  }

  function updateContinueButton(hasSave, stage) {
    if (hasSave && stage > 1 && stage <= 50) {
      els["btn-continue-save"].classList.remove("hidden");
      els["btn-continue-save"].textContent = `CONTINUE STAGE ${pad2(stage)} / 50`;
      els["btn-start"].classList.remove("primary");
      els["btn-start"].classList.add("secondary");
    } else {
      els["btn-continue-save"].classList.add("hidden");
      els["btn-start"].classList.add("primary");
      els["btn-start"].classList.remove("secondary");
    }
  }

  function showModal(id) { els[id].classList.remove("hidden"); }
  function hideModal(id) { els[id].classList.add("hidden"); }

  function showToast(msg, durationMs = 2400) {
    if (!els["hud-toast"]) return;
    els["hud-toast"].textContent = msg;
    els["hud-toast"].classList.remove("hidden");
    if (toastTimeout) clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => els["hud-toast"].classList.add("hidden"), durationMs);
  }

  function setScreen(state, canvasEl) {
    stopVictoryAnimation();
    stopIntroAnimation();
    stopCutsceneAnimation();

    ["screen-menu", "screen-intro", "screen-cutscene", "screen-pause", "screen-stage-complete", "screen-gameover", "screen-victory"]
      .forEach((s) => els[s].classList.add("hidden"));

    if (state === "PLAYING") {
      els["hud"].classList.remove("hidden");
      canvasEl.classList.add("playing-cursor");
    } else {
      canvasEl.classList.remove("playing-cursor");
    }

    if (state === "MENU") {
      els["hud"].classList.add("hidden");
      els["screen-menu"].classList.remove("hidden");
    } else if (state === "INTRO") {
      els["hud"].classList.add("hidden");
      els["screen-intro"].classList.remove("hidden");
    } else if (state === "CUTSCENE") {
      els["screen-cutscene"].classList.remove("hidden");
    } else if (state === "PAUSED") {
      syncAudioUI();
      els["screen-pause"].classList.remove("hidden");
    } else if (state === "STAGE_COMPLETE") {
      els["screen-stage-complete"].classList.remove("hidden");
    } else if (state === "GAME_OVER") {
      els["hud"].classList.add("hidden");
      els["screen-gameover"].classList.remove("hidden");
    } else if (state === "VICTORY") {
      els["hud"].classList.add("hidden");
      els["screen-victory"].classList.remove("hidden");
    }
  }

  function updateHUD(player, stageManager, enemies, companions) {
    const stage = stageManager.currentStage;
    const env = TLJ.Environments.getForStage(stage);
    const remaining = enemies.filter((e) => !e.dead).length;

    els["hud-stage"].textContent = `STAGE ${pad2(stage)} / 50`;
    els["hud-env"].textContent = env.name;
    els["hud-loc-name"].textContent = TLJ.Story.getStageName(stage);
    els["hud-dest-name"].textContent = TLJ.Story.getNextDestinationName(stage);

    const pct = Math.round(((stage - 1) / 50) * 100);
    els["hud-stage-progress"].style.width = `${pct}%`;
    els["hud-enemies-left"].textContent = `${remaining} REMAINING`;
    if (els["hud-exit-status"]) {
      const unlocked = remaining === 0;
      els["hud-exit-status"].textContent = unlocked ? "EXIT: UNLOCKED" : "EXIT: LOCKED";
      els["hud-exit-status"].classList.toggle("unlocked", unlocked);
      els["hud-exit-status"].classList.toggle("locked", !unlocked);
    }

    // Boss HP bar (shows Name + Title + unique color theme while active)
    const boss = enemies.find((e) => e.isBoss && !e.dead && e.transformState === "active");
    if (boss) {
      els["boss-hud"].classList.remove("hidden");
      els["boss-hud"].style.borderColor = boss.themeColor || "rgba(244, 63, 94, 0.55)";
      els["boss-hud-name"].textContent = `${boss.name} — ${boss.title || ""}`.trim();
      els["boss-hud-phase"].textContent = boss.isFinal ? `PHASE ${boss.phase}` : "BOSS";
      els["boss-hp-bar"].style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
      els["boss-hp-bar"].style.background = boss.themeColor || "#f43f5e";
    } else {
      els["boss-hud"].classList.add("hidden");
    }

    // Companion status strip
    if (companions) {
      const joined = companions.getList().filter((c) => c.joined);
      if (joined.length > 0) {
        els["companion-hud"].classList.remove("hidden");
        els["companion-hud"].innerHTML = joined.map((c) => {
          const hpPct = c.alive ? Math.max(0, (c.hp / c.maxHp) * 100) : 0;
          const status = c.sacrificed ? "SACRIFICED" : !c.alive ? "FALLEN" : `${c.hp}/${c.maxHp}`;
          let healTag = "";
          if (c.id === "elena" && c.alive) {
            if (c.hp <= 2) healTag = `<div class="comp-heal-tag cd">LOW HP — NO HEAL</div>`;
            else if (c.healCooldown > 0) healTag = `<div class="comp-heal-tag cd">HEAL ${Math.ceil(c.healCooldown)}s</div>`;
            else healTag = `<div class="comp-heal-tag">+1 HP HEAL READY</div>`;
          }
          return `<div class="comp-pill ${c.id} ${c.alive ? "" : "fallen"}">
            <div class="comp-pill-top"><span>${c.name}</span><span>${status}</span></div>
            <div class="comp-bar"><div class="comp-bar-fill" style="width:${hpPct}%;background:${c.color}"></div></div>
            ${healTag}
          </div>`;
        }).join("");
      } else {
        els["companion-hud"].classList.add("hidden");
      }
    }

    // Mini journey bar
    els["journey-fill"].style.width = `${pct}%`;
    els["journey-father-dot"].style.left = `${pct}%`;
    const left = 50 - stage + 1;
    els["journey-dist"].textContent = left === 1 ? "FINAL GATE" : `${left} TO GO`;

    // Player health + red screen-edge damage vignette flash
    els["hud-hp-text"].textContent = `${player.hp} / ${player.maxHp}`;
    els["hud-hp-bar"].style.width = `${Math.max(0, (player.hp / player.maxHp) * 100)}%`;
    if (els["damage-vignette"]) {
      els["damage-vignette"].style.opacity = player.damagePulse > 0 ? player.damagePulse.toFixed(2) : "0";
    }

    // Ammunition indicator
    const ammoEl = els["hud-ammo-text"];
    if (ammoEl) {
      ammoEl.classList.remove("low", "empty");
      if (player.ammo <= 0) {
        ammoEl.textContent = "EMPTY (0)";
        ammoEl.classList.add("empty");
      } else {
        ammoEl.textContent = `${player.ammo} BULLETS`;
        if (player.ammo <= 8) ammoEl.classList.add("low");
      }
    }

    // Shield inventory
    const sc = els["ability-shield"];
    sc.classList.remove("ready", "active", "empty");
    els["shield-count"].textContent = `×${player.shields}`;
    if (player.shieldActive) {
      sc.classList.add("active");
      els["shield-status"].textContent = `ACTIVE ${player.shieldTimer.toFixed(1)}s`;
      els["shield-cd-fill"].style.width = `${(player.shieldTimer / player.shieldDuration) * 100}%`;
    } else if (player.shields > 0) {
      sc.classList.add("ready");
      els["shield-status"].textContent = "READY — PRESS Q";
      els["shield-cd-fill"].style.width = "100%";
    } else {
      sc.classList.add("empty");
      els["shield-status"].textContent = "FIND ON MAP";
      els["shield-cd-fill"].style.width = "0%";
    }

    // Crusher inventory
    const cc = els["ability-crusher"];
    cc.classList.remove("ready", "active", "empty");
    els["crusher-count"].textContent = `×${player.crushers}`;
    if (player.crusherFiring) {
      cc.classList.add("active");
      els["crusher-status"].textContent = "BARRAGE!";
      els["crusher-cd-fill"].style.width = "100%";
    } else if (player.crushers > 0) {
      cc.classList.add("ready");
      els["crusher-status"].textContent = "READY — PRESS E";
      els["crusher-cd-fill"].style.width = "100%";
    } else {
      cc.classList.add("empty");
      els["crusher-status"].textContent = "FIND ON MAP";
      els["crusher-cd-fill"].style.width = "0%";
    }
  }

  function showStageComplete(stage, killsInStage, player) {
    const clue = TLJ.Story.getClueInfo(stage);
    els["sc-title"].textContent = `STAGE ${pad2(stage)} — ${TLJ.Story.getStageName(stage).toUpperCase()}`;
    els["sc-next-dest"].textContent = `NEXT: ${TLJ.Story.getNextDestinationName(stage)}`;
    let note = TLJ.Story.getNoteForStage(stage);
    const comps = TLJ.Game && TLJ.Game.getCompanions ? TLJ.Game.getCompanions() : null;
    if (comps) {
      if (comps.ramon && comps.ramon.joined && !comps.ramon.alive && /Ramon/i.test(note)) {
        note = "The path feels quieter without Ramon. Carrying what he left behind, you push onward toward your son.";
      } else if (comps.elena && comps.elena.joined && !comps.elena.alive && /Elena/i.test(note)) {
        note = "You tighten your grip on Elena's bandages. She gave everything so you could keep going.";
      }
    }
    els["sc-story-note"].textContent = `"${note}"`;
    els["sc-clue-title"].textContent = clue.title.toUpperCase();
    els["sc-clue-text"].textContent = clue.text;
    els["sc-kills"].textContent = killsInStage;
    els["sc-hp"].textContent = `${player.hp} / ${player.maxHp}`;
    els["sc-inv"].textContent = `${player.ammo} • 🛡 ${player.shields} • ✦ ${player.crushers}`;

    const milestoneBox = els["sc-milestone-box"];
    const choicesWrap = els["sc-upgrade-choices"];
    choicesWrap.innerHTML = "";
    if (stage % 5 === 0 && stage < 50) {
      milestoneBox.classList.remove("hidden");
      const shuffled = [...UPGRADE_POOL].sort(() => Math.random() - 0.5).slice(0, 3);
      let chosen = false;
      shuffled.forEach((upg) => {
        const btn = document.createElement("button");
        btn.className = "upgrade-btn";
        btn.innerHTML = `<span class="u-title">${upg.title}</span><span class="u-desc">${upg.desc}</span>`;
        btn.addEventListener("click", () => {
          if (chosen) return;
          chosen = true;
          upg.apply(player);
          btn.classList.add("selected");
          els["sc-inv"].textContent = `${player.ammo} • 🛡 ${player.shields} • ✦ ${player.crushers}`;
          Array.from(choicesWrap.children).forEach((c) => { if (c !== btn) c.style.opacity = "0.45"; });
          TLJ.Audio.shieldActivate();
        });
        choicesWrap.appendChild(btn);
      });
    } else {
      milestoneBox.classList.add("hidden");
    }
  }

  // ================= ILLUSTRATED INTERACTIVE CITY MAP =================
  function buildCityNodes(w, h) {
    const nodes = [];
    const padX = 58;
    const padY = 56;
    const cols = 10;
    const rows = 5;
    for (let i = 0; i < 50; i++) {
      const stage = i + 1;
      const r = Math.floor(i / cols);
      let c = i % cols;
      if (r % 2 === 1) c = cols - 1 - c;
      const bendY = Math.sin(i * 0.65) * 14;
      const bendX = Math.cos(i * 0.48) * 6;
      const x = padX + (c / (cols - 1)) * (w - padX * 2) + bendX;
      const y = padY + (r / (rows - 1)) * (h - padY * 2) + bendY;
      nodes.push({ stage, x, y, r, c });
    }
    return nodes;
  }

  function initCityMapInteractions() {
    const canvas = els["journeyMapCanvas"];
    const tt = els["map-tooltip"];

    const clampPan = () => {
      mapState.zoom = Math.max(0.9, Math.min(2.6, mapState.zoom));
    };

    els["btn-map-zoom-in"].addEventListener("click", () => {
      mapState.zoom += 0.25; clampPan(); renderJourneyMap();
    });
    els["btn-map-zoom-out"].addEventListener("click", () => {
      mapState.zoom -= 0.25; clampPan(); renderJourneyMap();
    });
    els["btn-map-reset"].addEventListener("click", () => {
      mapState.zoom = 1; mapState.panX = 0; mapState.panY = 0; renderJourneyMap();
    });

    canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      mapState.zoom += e.deltaY < 0 ? 0.16 : -0.16;
      clampPan();
      renderJourneyMap();
    }, { passive: false });

    canvas.addEventListener("mousedown", (e) => {
      mapState.dragging = true;
      mapState.lastX = e.clientX;
      mapState.lastY = e.clientY;
    });

    window.addEventListener("mouseup", () => { mapState.dragging = false; });

    canvas.addEventListener("mousemove", (e) => {
      const rect = canvas.getBoundingClientRect();
      if (mapState.dragging) {
        mapState.panX += (e.clientX - mapState.lastX) * (canvas.width / rect.width);
        mapState.panY += (e.clientY - mapState.lastY) * (canvas.height / rect.height);
        mapState.lastX = e.clientX;
        mapState.lastY = e.clientY;
        renderJourneyMap();
        tt.classList.add("hidden");
        return;
      }

      // Hover hit test in zoomed/panned map coordinates
      const cx = (e.clientX - rect.left) * (canvas.width / rect.width);
      const cy = (e.clientY - rect.top) * (canvas.height / rect.height);
      const mx = (cx - canvas.width / 2 - mapState.panX) / mapState.zoom + canvas.width / 2;
      const my = (cy - canvas.height / 2 - mapState.panY) / mapState.zoom + canvas.height / 2;

      let hit = null;
      let bestD = 16;
      for (let i = 0; i < mapState.nodes.length; i++) {
        const n = mapState.nodes[i];
        const d = Math.hypot(mx - n.x, my - n.y);
        if (d < bestD) { bestD = d; hit = n; }
      }

      if (hit) {
        const s = hit.stage;
        const done = mapState.completedStages.includes(s) || s < mapState.currentStage;
        const cur = s === mapState.currentStage;
        const discovered = done || cur || s <= mapState.currentStage + 1 || s === 50;
        const clue = TLJ.Story.getClueInfo(s);
        const statusLabel = cur ? "CURRENT LOCATION" : done ? "COMPLETED" : s === 50 ? "SON'S SHELTER" : discovered ? "DISCOVERED" : "LOCKED";

        tt.innerHTML = discovered
          ? `<div class="tt-status">${statusLabel} • STAGE ${pad2(s)}</div>
             <strong>${TLJ.Story.getStageName(s)}</strong>
             <div>${clue.expects}</div>
             <div class="tt-clue"><strong>Clue (${clue.title}):</strong> ${clue.text}</div>`
          : `<div class="tt-status">UNDISCOVERED • STAGE ${pad2(s)}</div>
             <strong>Unknown Sector</strong>
             <div>Reach earlier checkpoints to uncover clues about this area.</div>`;

        const leftPx = Math.min(rect.width - 255, Math.max(12, e.clientX - rect.left + 20));
        const topPx = Math.min(rect.height - 130, Math.max(12, e.clientY - rect.top + 16));
        tt.style.left = `${leftPx}px`;
        tt.style.top = `${topPx}px`;
        tt.classList.remove("hidden");
      } else {
        tt.classList.add("hidden");
      }
    });

    canvas.addEventListener("mouseleave", () => {
      mapState.dragging = false;
      tt.classList.add("hidden");
    });
  }

  function openJourneyMap(currentStage, completedStages) {
    mapState.currentStage = currentStage;
    mapState.completedStages = completedStages || [];
    mapState.nodes = buildCityNodes(els["journeyMapCanvas"].width, els["journeyMapCanvas"].height);
    showModal("screen-journey-map");
    renderJourneyMap();
  }

  function renderJourneyMap() {
    const canvas = els["journeyMapCanvas"];
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    const doneSet = new Set(mapState.completedStages);
    const curStage = mapState.currentStage;
    const pts = mapState.nodes.length ? mapState.nodes : buildCityNodes(w, h);
    mapState.nodes = pts;

    ctx.fillStyle = "#0b1018";
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(w / 2 + mapState.panX, h / 2 + mapState.panY);
    ctx.scale(mapState.zoom, mapState.zoom);
    ctx.translate(-w / 2, -h / 2);

    // Illustrated city geography: parks
    ctx.fillStyle = "rgba(34, 197, 94, 0.08)";
    ctx.fillRect(210, 128, 120, 62);
    ctx.fillRect(540, 260, 135, 58);

    // River / drainage channel cutting diagonally across eastern city
    ctx.strokeStyle = "rgba(56, 189, 248, 0.18)";
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(640, -10);
    ctx.quadraticCurveTo(560, 180, 675, 410);
    ctx.stroke();

    // City blocks / building footprints
    ctx.fillStyle = "rgba(148, 163, 184, 0.06)";
    ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
    ctx.lineWidth = 1;
    for (let bx = 36; bx < w - 40; bx += 68) {
      for (let by = 28; by < h - 30; by += 54) {
        if ((bx + by) % 3 === 0) continue;
        ctx.fillRect(bx, by, 42, 28);
        ctx.strokeRect(bx, by, 42, 28);
      }
    }

    // Main city roads & side streets
    ctx.strokeStyle = "rgba(226, 232, 240, 0.08)";
    ctx.lineWidth = 6;
    for (let ry = 56; ry <= 344; ry += 72) {
      ctx.beginPath(); ctx.moveTo(0, ry); ctx.lineTo(w, ry); ctx.stroke();
    }
    ctx.lineWidth = 3;
    for (let rx = 58; rx <= 782; rx += 80) {
      ctx.beginPath(); ctx.moveTo(rx, 0); ctx.lineTo(rx, h); ctx.stroke();
    }

    // Railway tracks near Stage 01
    ctx.strokeStyle = "rgba(250, 204, 21, 0.25)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 46); ctx.lineTo(250, 88); ctx.stroke();
    ctx.setLineDash([4, 6]);
    ctx.beginPath(); ctx.moveTo(0, 52); ctx.lineTo(250, 94); ctx.stroke();
    ctx.setLineDash([]);

    // District labels
    ctx.font = "800 10px -apple-system, sans-serif";
    ctx.fillStyle = "rgba(148, 163, 184, 0.42)";
    ctx.textAlign = "left";
    ctx.fillText("RAILWAY DISTRICT", 46, 30);
    ctx.fillText("COMMERCIAL DOWNTOWN", 360, 118);
    ctx.fillText("INDUSTRIAL & MEDICAL", 88, 178);
    ctx.fillText("UNDERGROUND / MILITARY", 280, 246);
    ctx.fillText("NORTH HIGHWAY", 560, 326);
    ctx.fillText("RIVER", 612, 202);

    // Connecting travel routes
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const illuminated = doneSet.has(a.stage) || a.stage < curStage;
      ctx.strokeStyle = illuminated ? "rgba(52, 211, 153, 0.9)" : "rgba(148, 163, 184, 0.26)";
      ctx.lineWidth = illuminated ? 3.2 : 2;
      ctx.setLineDash(illuminated ? [] : [5, 4]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    ctx.setLineDash([]);

    // Draw all 50 markers with color coding
    ctx.textAlign = "center";
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const isDone = doneSet.has(p.stage) || p.stage < curStage;
      const isCurrent = p.stage === curStage;
      const isBoss = p.stage % 10 === 0;
      const isSon = p.stage === 50;
      const isDiscovered = isDone || isCurrent || p.stage <= curStage + 1 || isSon;

      let color = "#475569"; // Grey undiscovered
      let rad = p.stage % 5 === 0 ? 7 : 5;
      if (isDiscovered && !isDone && !isCurrent) color = "#f8fafc"; // White discovered
      if (isDone) color = "#22c55e"; // Green completed
      if (isBoss && !isDone) color = "#ef4444"; // Red boss
      if (isCurrent) { color = "#facc15"; rad = 8.5; } // Yellow current
      if (isSon) { color = "#f472b6"; rad = 9; } // Highlight Son

      if (isCurrent || isSon) {
        ctx.fillStyle = isSon ? "rgba(244, 114, 182, 0.28)" : "rgba(250, 204, 21, 0.28)";
        ctx.beginPath(); ctx.arc(p.x, p.y, 14, 0, Math.PI * 2); ctx.fill();
      }

      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(p.x, p.y, rad, 0, Math.PI * 2); ctx.fill();

      // Label key landmarks
      if (p.stage === 1 || p.stage === 4 || p.stage === 7 || p.stage === 10 || p.stage === 18 || p.stage === 31 || p.stage === 50 || isCurrent) {
        ctx.fillStyle = isSon ? "#fbcfe8" : isCurrent ? "#fef08a" : "#e2e8f0";
        ctx.font = "700 8.5px -apple-system, sans-serif";
        const shortName =
          p.stage === 1 ? "STATION (01)" :
          p.stage === 4 ? "CITY HALL" :
          p.stage === 7 ? "RAMON'S HOUSE" :
          p.stage === 10 ? "MED CENTRE" :
          p.stage === 18 ? "ELENA" :
          p.stage === 31 ? "CHECKPOINT" :
          p.stage === 50 ? "SON (50)" :
          `${pad2(p.stage)}`;
        ctx.fillText(shortName, p.x, p.y + 18);
      }
    }

    ctx.restore();

    els["journey-map-summary"].textContent =
      `Current: Stage ${pad2(curStage)} / 50 (${TLJ.Story.getStageName(curStage)})  •  ${mapState.completedStages.length} completed  •  Hover any marker for clues`;
  }

  // ================= HAND-DRAWN 2D CHARACTER & SPEECH BUBBLE HELPERS =================
  function drawSpeechBubble(ctx, x, y, maxW, tailX, tailY, speaker, text, accent) {
    ctx.save();
    ctx.font = "600 13px -apple-system, BlinkMacSystemFont, sans-serif";
    const words = String(text).split(" ");
    const lines = [];
    let cur = "";
    const padX = 14;
    const innerW = maxW - padX * 2;
    for (let i = 0; i < words.length; i++) {
      const test = cur ? cur + " " + words[i] : words[i];
      if (ctx.measureText(test).width > innerW && cur) {
        lines.push(cur);
        cur = words[i];
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);

    const lineH = 18;
    const boxH = 28 + lines.length * lineH;
    const boxW = Math.min(maxW, Math.max(180, Math.max(...lines.map((l) => ctx.measureText(l).width)) + padX * 2));
    const bx = Math.max(10, Math.min(ctx.canvas.width - boxW - 10, x - boxW / 2));
    const by = Math.max(10, Math.min(ctx.canvas.height - boxH - 12, y));

    // Bubble tail pointing to character
    ctx.fillStyle = "rgba(248, 250, 252, 0.96)";
    ctx.strokeStyle = "#0b0f17";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    const anchorX = Math.max(bx + 18, Math.min(bx + boxW - 18, tailX));
    const anchorY = tailY > by + boxH / 2 ? by + boxH - 1 : by + 1;
    ctx.moveTo(anchorX - 8, anchorY);
    ctx.lineTo(tailX, tailY);
    ctx.lineTo(anchorX + 8, anchorY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Bubble body
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 10);
    ctx.fill();
    ctx.stroke();

    // Speaker label
    ctx.fillStyle = accent || "#0284c7";
    ctx.font = "800 9px -apple-system, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(speaker, bx + padX, by + 15);

    // Dialogue text
    ctx.fillStyle = "#0f172a";
    ctx.font = "600 13px -apple-system, BlinkMacSystemFont, sans-serif";
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], bx + padX, by + 33 + i * lineH);
    }
    ctx.restore();
  }

  function drawStandingCharacter(ctx, x, y, who, facing, time, isTalking, hasPhone) {
    const scale = who === "son" ? 0.76 : 1.0;
    const bob = Math.sin(time * 2.6 + (who === "father" ? 0 : 1.5)) * 1.6;
    const mouthOpen = isTalking ? Math.abs(Math.sin(time * 14)) * 3.2 + 1 : 0.6;

    const palette = {
      father: { coat: "#334155", scarf: "#38bdf8", skin: "#e8be9e", hair: "#1f2937" },
      son: { coat: "#2563eb", scarf: "#93c5fd", skin: "#f0cab0", hair: "#292524" },
      ramon: { coat: "#d97706", scarf: "#fde68a", skin: "#d49b72", hair: "#1c1917" },
      elena: { coat: "#0891b2", scarf: "#cffafe", skin: "#f0cab0", hair: "#4a2c2a" },
    }[who] || { coat: "#334155", scarf: "#38bdf8", skin: "#e8be9e", hair: "#1f2937" };

    ctx.save();
    ctx.translate(x, y + bob);
    ctx.scale(facing * scale, scale);

    // Shadow
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.ellipse(0, 42, 18, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    // Boots & soles
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = "#0b0f17";
    ctx.lineWidth = 2;
    ctx.fillRect(-9, 16, 7, 24); ctx.strokeRect(-9, 16, 7, 24);
    ctx.fillRect(2, 16, 7, 24); ctx.strokeRect(2, 16, 7, 24);
    ctx.fillStyle = "#090d16";
    ctx.fillRect(-10, 36, 9, 5);
    ctx.fillRect(1, 36, 10, 5);

    // Backpack (with role-specific medic cross for Elena)
    ctx.fillStyle = who === "elena" ? "#f1f5f9" : who === "son" ? "#1d4ed8" : "#5c4033";
    ctx.beginPath();
    ctx.roundRect(-19, -14, 10, 24, 3);
    ctx.fill(); ctx.stroke();
    if (who === "elena") {
      ctx.fillStyle = "#16a34a";
      ctx.fillRect(-15, -7, 2, 9);
      ctx.fillRect(-18, -3.5, 8, 2);
    }

    // Torso / layered weathered jacket
    ctx.fillStyle = palette.coat;
    ctx.beginPath();
    ctx.roundRect(-13, -16, 26, 35, 7);
    ctx.fill(); ctx.stroke();
    // Subtle jacket shading & zipper seam
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    ctx.fillRect(-12, -14, 9, 31);
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(2, -12); ctx.lineTo(2, 16); ctx.stroke();

    // Tactical belt & brass buckle
    ctx.fillStyle = "#18181b";
    ctx.fillRect(-13, 10, 26, 5);
    ctx.fillStyle = "#eab308";
    ctx.fillRect(-2, 10.5, 5, 4);

    // Ramon's slung rifle silhouette
    if (who === "ramon") {
      ctx.strokeStyle = "#0b0f17";
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-14, -12); ctx.lineTo(14, 14); ctx.stroke();
    }

    // Collar + fluttering scarf tail
    ctx.fillStyle = palette.scarf;
    ctx.fillRect(-9, -16, 18, 6);
    const flutter = Math.sin(time * 4.5 + (who === "son" ? 1 : 0)) * 3;
    ctx.beginPath();
    ctx.moveTo(-8, -12);
    ctx.lineTo(-17, -6 + flutter);
    ctx.lineTo(-14, 1 + flutter);
    ctx.lineTo(-6, -10);
    ctx.closePath();
    ctx.fill();

    // Arm (holding phone if talking on phone)
    ctx.strokeStyle = "#0b0f17";
    ctx.lineWidth = 6.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    if (hasPhone) {
      ctx.moveTo(4, -8);
      ctx.lineTo(16, -18);
      ctx.lineTo(11, -28);
    } else if (isTalking) {
      ctx.moveTo(4, -6);
      ctx.lineTo(17, -4 + Math.sin(time * 8) * 3);
    } else {
      ctx.moveTo(4, -8);
      ctx.lineTo(8, 12);
    }
    ctx.stroke();
    ctx.strokeStyle = palette.coat;
    ctx.lineWidth = 4;
    ctx.stroke();

    if (hasPhone) {
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(8, -33, 5, 8);
    }

    // Head
    ctx.fillStyle = palette.skin;
    ctx.strokeStyle = "#0b0f17";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -29, 13, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // Hair
    ctx.fillStyle = palette.hair;
    ctx.beginPath();
    ctx.arc(-2, -32, 13, Math.PI * 0.9, Math.PI * 2.1);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Eye
    ctx.fillStyle = "#0b0f17";
    ctx.beginPath();
    ctx.arc(6, -30, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Mouth (animated when speaking)
    ctx.fillStyle = "#7f1d1d";
    ctx.beginPath();
    ctx.ellipse(7, -23, 3.2, mouthOpen, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  // ================= CUTSCENE PLAYER =================
  function stopCutsceneAnimation() {
    if (cutsceneAnimId !== null) { cancelAnimationFrame(cutsceneAnimId); cutsceneAnimId = null; }
  }

  function playCutscene({ kicker, rightChar, fx, lines, onComplete }) {
    stopCutsceneAnimation();
    let idx = 0;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      stopCutsceneAnimation();
      if (TLJ.Audio.stopVoice) TLJ.Audio.stopVoice();
      hideModal("screen-cutscene");
      if (onComplete) onComplete();
    };

    els["cs-kicker"].textContent = kicker || "STORY MOMENT";
    const canvas = els["cutsceneCanvas"];
    const ctx = canvas.getContext("2d");

    // Pre-generate rising comeback fire sparks for revival scene
    const sparks = [];
    for (let s = 0; s < 36; s++) {
      sparks.push({
        x: (Math.random() - 0.5) * 90,
        y: Math.random() * 110,
        vy: 45 + Math.random() * 75,
        size: 1.8 + Math.random() * 2.8,
        hue: Math.random() > 0.4 ? "#fb923c" : "#fde047",
      });
    }

    const playLineAudio = (l) => {
      if (l && l.voice && TLJ.Audio.playVoice) {
        TLJ.Audio.playVoice(l.voice);
      } else {
        TLJ.Audio.dialogueCue(((l && l.speaker) || "father").toLowerCase());
      }
    };

    const advance = () => {
      idx++;
      if (idx >= lines.length) finish();
      else {
        playLineAudio(lines[idx]);
        els["btn-cs-next"].textContent = idx === lines.length - 1 ? "CONTINUE" : "NEXT";
      }
    };

    els["btn-cs-next"].onclick = advance;
    els["btn-cs-skip"].onclick = finish;

    showModal("screen-cutscene");
    playLineAudio(lines[0]);
    els["btn-cs-next"].textContent = lines.length === 1 ? "CONTINUE" : "NEXT";

    let t = 0;
    let reunionRun = 0;
    function frame() {
      if (done) return;
      t += 0.016;
      const w = canvas.width;
      const h = canvas.height;
      const line = lines[idx] || lines[0];
      const speaker = (line.speaker || "FATHER").toUpperCase();
      const fatherSpeaking = speaker === "FATHER";

      // Atmospheric backdrop
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      if (fx === "revival" && idx >= lines.length - 1) {
        grad.addColorStop(0, "#1c0a0a");
        grad.addColorStop(1, "#451a03");
      } else if (fx === "reunion") {
        grad.addColorStop(0, "#0f172a");
        grad.addColorStop(1, "#1e3a5f");
      } else {
        grad.addColorStop(0, "#0b1120");
        grad.addColorStop(1, "#1e293b");
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Layered distant & midground ruined city skyline (no empty black void!)
      const bldgs = [
        [10, 92, 58], [62, 128, 48], [116, 76, 62], [186, 114, 54],
        [254, 86, 70], [336, 134, 48], [392, 98, 66], [468, 72, 58],
        [534, 118, 52], [596, 84, 72],
      ];
      for (let bi = 0; bi < bldgs.length; bi++) {
        const [bx, bh, bw] = bldgs[bi];
        const by = h - 44 - bh;
        ctx.fillStyle = bi % 2 === 0 ? "rgba(15, 23, 42, 0.78)" : "rgba(30, 41, 59, 0.72)";
        ctx.fillRect(bx, by, bw, bh);
        // Subtle lit / dark broken apartment windows
        for (let wy = by + 12; wy < h - 58; wy += 18) {
          for (let wx = bx + 8; wx < bx + bw - 12; wx += 14) {
            const lit = ((bi * 13 + wx + wy) % 7 === 0);
            ctx.fillStyle = lit ? "rgba(253, 224, 71, 0.24)" : "rgba(2, 6, 23, 0.55)";
            ctx.fillRect(wx, wy, 7, 10);
          }
        }
      }
      // Misty horizon haze band
      const mist = ctx.createLinearGradient(0, h - 110, 0, h - 44);
      mist.addColorStop(0, "rgba(148, 163, 184, 0)");
      mist.addColorStop(1, fx === "reunion" ? "rgba(254, 240, 138, 0.14)" : "rgba(100, 116, 139, 0.18)");
      ctx.fillStyle = mist; ctx.fillRect(0, h - 110, w, 66);

      // Textured concrete street / sidewalk + glowing streetlamp
      ctx.fillStyle = "#0f172a";
      ctx.fillRect(0, h - 44, w, 44);
      ctx.fillStyle = "rgba(148, 163, 184, 0.18)";
      ctx.fillRect(0, h - 44, w, 4);
      ctx.strokeStyle = "rgba(234, 179, 8, 0.22)";
      ctx.setLineDash([18, 16]);
      ctx.beginPath(); ctx.moveTo(0, h - 18); ctx.lineTo(w, h - 18); ctx.stroke();
      ctx.setLineDash([]);
      // Distant streetlamp post & soft warm pool
      ctx.fillStyle = "#334155";
      ctx.fillRect(w * 0.5 - 2, h - 134, 4, 90);
      const slg = ctx.createRadialGradient(w * 0.5, h - 132, 3, w * 0.5, h - 132, 74);
      slg.addColorStop(0, "rgba(255, 224, 150, 0.34)"); slg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = slg; ctx.beginPath(); ctx.arc(w * 0.5, h - 132, 74, 0, Math.PI * 2); ctx.fill();

      let fX = 125;
      const fY = h - 86;
      let rX = w - 125;
      const rY = h - 86;
      const rWho = rightChar === "ramon" || rightChar === "elena" || rightChar === "son" ? rightChar : "ramon";

      // Special reunion choreography: Son hidden behind crate on line 0, peeks on line 1, runs out on line 2, hugs on line 3!
      if (fx === "reunion") {
        if (idx >= 2) reunionRun = Math.min(1, reunionRun + 0.018);
        const ease = 1 - Math.pow(1 - reunionRun, 2);
        fX = 140 + ease * (w / 2 - 14 - 140);
        rX = (w - 115) - ease * ((w - 115) - (w / 2 + 12));

        // Draw Father
        drawStandingCharacter(ctx, fX, fY, "father", 1, t, fatherSpeaking, false);

        // Draw Son (hidden behind shelter crate at idx 0, peeking at idx 1, running out at idx 2, hugging at idx 3)
        if (idx === 0) {
          // Hidden — just show shelter crate
          ctx.fillStyle = "#334155"; ctx.strokeStyle = "#0b0f17"; ctx.lineWidth = 2;
          ctx.fillRect(w - 145, h - 102, 58, 58); ctx.strokeRect(w - 145, h - 102, 58, 58);
          ctx.fillStyle = "#94a3b8"; ctx.font = "700 8px -apple-system, sans-serif"; ctx.textAlign = "center";
          ctx.fillText("SHELTER", w - 116, h - 72);
        } else {
          if (idx === 1) {
            drawStandingCharacter(ctx, w - 115, fY + 12, "son", -1, t, true, false);
            ctx.fillStyle = "#334155"; ctx.strokeStyle = "#0b0f17"; ctx.lineWidth = 2;
            ctx.fillRect(w - 145, h - 92, 58, 48); ctx.strokeRect(w - 145, h - 92, 58, 48);
          } else {
            drawStandingCharacter(ctx, rX, fY + 6, "son", -1, t, !fatherSpeaking, false);
            if (idx >= 3 && reunionRun > 0.85) {
              // Warm golden embrace aura when they hug!
              ctx.fillStyle = "rgba(253, 224, 71, 0.25)";
              ctx.beginPath(); ctx.arc(w / 2, fY - 6, 48, 0, Math.PI * 2); ctx.fill();
              ctx.fillStyle = "#fef08a"; ctx.font = "800 10px -apple-system, sans-serif"; ctx.textAlign = "center";
              ctx.fillText("♥ REUNITED", w / 2, fY - 64);
            }
          }
        }
      } else {
        // Revival fire sparks surging behind Father on comeback line
        if (fx === "revival" && idx >= lines.length - 1) {
          ctx.fillStyle = "rgba(251, 146, 60, 0.22)";
          ctx.beginPath(); ctx.arc(fX, fY - 8, 56 + Math.sin(t * 10) * 6, 0, Math.PI * 2); ctx.fill();
          for (let s = 0; s < sparks.length; s++) {
            const sp = sparks[s];
            sp.y += sp.vy * 0.016;
            if (sp.y > 140) { sp.y = 0; sp.x = (Math.random() - 0.5) * 90; }
            ctx.fillStyle = sp.hue;
            ctx.globalAlpha = Math.max(0, 1 - sp.y / 140);
            ctx.beginPath();
            ctx.arc(fX + sp.x, fY + 34 - sp.y, sp.size, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.globalAlpha = 1;
        }

        drawStandingCharacter(ctx, fX, fY, "father", 1, t, fatherSpeaking, false);
        drawStandingCharacter(ctx, rX, rY, rWho, -1, t, !fatherSpeaking, false);
      }

      // Speech bubble with tail pointing to active speaker
      if (fatherSpeaking) {
        drawSpeechBubble(ctx, w * 0.45, h - 108, 340, fX + 18, fY - 14, "FATHER", line.text, "#d97706");
      } else {
        const accent = rWho === "ramon" ? "#d97706" : rWho === "elena" ? "#0891b2" : "#2563eb";
        const tailX = fx === "reunion" ? rX - 10 : rX - 18;
        drawSpeechBubble(ctx, w * 0.56, 22, 340, tailX, rY - 26, speaker, line.text, accent);
      }

      // Cinematic atmosphere pass across ALL story cutscene videos (mood-matched!)
      ctx.save();
      if (fx === "revival") {
        // Rising golden-orange embers
        for (let em = 0; em < 28; em++) {
          const ex = ((em * 47 + Math.sin(t * 2 + em) * 18) % w + w) % w;
          const ey = h - ((em * 31 + t * 90) % h);
          ctx.fillStyle = em % 2 === 0 ? "rgba(253, 224, 71, 0.5)" : "rgba(251, 146, 60, 0.45)";
          ctx.beginPath(); ctx.arc(ex, ey, 1.8 + (em % 2), 0, Math.PI * 2); ctx.fill();
        }
      } else if (fx === "reunion") {
        // Warm golden sunrise glow & floating light motes
        const sun = ctx.createRadialGradient(w * 0.5, h * 0.25, 16, w * 0.5, h * 0.25, w * 0.65);
        sun.addColorStop(0, "rgba(254, 240, 138, 0.2)"); sun.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = sun; ctx.fillRect(0, 0, w, h);
        for (let dm = 0; dm < 24; dm++) {
          const dx = (dm * 61 + t * 14) % w;
          const dy = (dm * 43 - t * 18 + h * 10) % h;
          ctx.fillStyle = "rgba(254, 249, 195, 0.35)";
          ctx.beginPath(); ctx.arc(dx, dy, 1.8, 0, Math.PI * 2); ctx.fill();
        }
      } else {
        // Somber rain / drifting ash particles + overhead spotlight cone
        ctx.strokeStyle = "rgba(186, 230, 253, 0.14)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let rn = 0; rn < 38; rn++) {
          const rx = ((rn * 79 + t * 110) % (w + 40)) - 20;
          const ry = ((rn * 53 + t * 280) % (h + 30)) - 15;
          ctx.moveTo(rx, ry); ctx.lineTo(rx - 5, ry + 14);
        }
        ctx.stroke();
        const spot = ctx.createRadialGradient(w * 0.5, 20, 10, w * 0.5, h * 0.45, w * 0.55);
        spot.addColorStop(0, "rgba(255, 224, 166, 0.12)"); spot.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = spot; ctx.fillRect(0, 0, w, h);
      }
      // Subtle radial vignette + widescreen cinematic letterbox bars
      const cvg = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, Math.max(w, h) * 0.72);
      cvg.addColorStop(0, "rgba(0,0,0,0)"); cvg.addColorStop(1, "rgba(4, 6, 12, 0.42)");
      ctx.fillStyle = cvg; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "rgba(0, 0, 0, 0.72)";
      ctx.fillRect(0, 0, w, 12);
      ctx.fillRect(0, h - 12, w, 12);
      ctx.restore();

      cutsceneAnimId = requestAnimationFrame(frame);
    }
    cutsceneAnimId = requestAnimationFrame(frame);
  }

  // ================= INTRO CINEMATIC =================
  function playIntro(onFinish) {
    stopIntroAnimation();
    const scenes = TLJ.Story.INTRO_SCENES;
    let sceneIdx = 0;
    let sceneTime = 0;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      stopIntroAnimation();
      if (TLJ.Audio.stopVoice) TLJ.Audio.stopVoice();
      onFinish();
    };
    els["btn-skip-intro"].onclick = finish;
    let lastIntroVoiceKey = null;
    const playIntroVoiceOnce = (key) => {
      if (lastIntroVoiceKey === key) return;
      lastIntroVoiceKey = key;
      if (TLJ.Audio.playVoice) TLJ.Audio.playVoice(key);
    };

    els["intro-dots"].innerHTML = "";
    scenes.forEach((_, i) => {
      const d = document.createElement("div");
      d.className = "intro-dot" + (i === 0 ? " active" : "");
      els["intro-dots"].appendChild(d);
    });

    const applySceneUI = (i) => {
      const s = scenes[i];
      els["intro-caption"].textContent = s.caption;
      els["intro-sub"].textContent = s.sub;
      if (s.id === "station") {
        TLJ.Audio.setMusic("station");
        playIntroVoiceOnce("intro_station_0");
      } else if (s.id === "chaos") {
        TLJ.Audio.setMusic("train_leaving");
        playIntroVoiceOnce("intro_chaos_0");
      } else if (s.id === "phone_son") {
        playIntroVoiceOnce("intro_phone_son_0");
      } else if (s.id === "phone_dad") {
        playIntroVoiceOnce("intro_phone_dad_0");
      }
      if (s.speaker) {
        els["intro-speaker"].textContent = s.speaker;
        els["intro-speaker"].className = "intro-speaker" + (s.speaker === "FATHER" ? " dad" : "");
        TLJ.Audio.dialogueCue(s.speaker.toLowerCase());
      } else {
        els["intro-speaker"].className = "intro-speaker hidden";
      }
      Array.from(els["intro-dots"].children).forEach((dot, di) => dot.classList.toggle("active", di === i));
    };

    applySceneUI(0);
    const canvas = els["introCanvas"];
    const ctx = canvas.getContext("2d");
    let last = performance.now();

    function frame(now) {
      if (finished) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      sceneTime += dt;
      if (sceneTime >= scenes[sceneIdx].duration) {
        sceneTime = 0;
        sceneIdx++;
        if (sceneIdx >= scenes.length) { finish(); return; }
        applySceneUI(sceneIdx);
      }
      // Trigger Son's boarding voice line when he steps onto the train (t >= 1.5s)
      if (scenes[sceneIdx].id === "station" && sceneTime >= 1.5) {
        playIntroVoiceOnce("intro_station_1");
      }
      drawIntroScene(ctx, canvas.width, canvas.height, scenes[sceneIdx].id, sceneTime);
      introAnimId = requestAnimationFrame(frame);
    }
    introAnimId = requestAnimationFrame(frame);
  }

  function drawTrainZombieSilhouette(ctx, x, y, t, seed) {
    const lunge = Math.sin(t * 9 + seed) * 3;
    ctx.save();
    ctx.translate(x + lunge, y);
    ctx.fillStyle = "#22c55e";
    ctx.strokeStyle = "#0b0f17";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, -10, 7, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#166534";
    ctx.fillRect(-6, -3, 12, 18);
    ctx.strokeRect(-6, -3, 12, 18);
    // Outstretched arms banging on window
    ctx.strokeStyle = "#22c55e";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(4, 2); ctx.lineTo(13, -3 + Math.sin(t * 14 + seed) * 3);
    ctx.stroke();
    ctx.restore();
  }

  function drawIntroScene(ctx, w, h, id, t) {
    // Dark railway station atmosphere
    ctx.fillStyle = "#06080d";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
    ctx.lineWidth = 2;
    for (let x = 60; x < w; x += 120) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h - 70); ctx.stroke();
    }

    // Track bed & platform
    ctx.fillStyle = "#0b0f17";
    ctx.fillRect(0, h - 92, w, 24);
    ctx.fillStyle = "#111827";
    ctx.fillRect(0, h - 70, w, 70);
    ctx.strokeStyle = "rgba(250, 204, 21, 0.45)";
    ctx.beginPath(); ctx.moveTo(0, h - 66); ctx.lineTo(w, h - 66); ctx.stroke();

    // Train horizontal position across the 4 beats
    const trainOffset =
      id === "station" ? 0 :
      id === "chaos" ? Math.min(40, t * 12) :
      id === "phone_son" ? 40 + t * 95 :
      400 + t * 180;

    // Draw 3 train compartments (Rear = 0 with zombies, Middle = 1, Front = 2 with Son)
    const carW = 210;
    const carGap = 14;
    const baseTrainX = 48 + trainOffset;
    const trainY = h - 196;

    for (let c = 0; c < 3; c++) {
      const tx = baseTrainX + c * (carW + carGap);
      ctx.fillStyle = "#0f172a";
      ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
      ctx.lineWidth = 2;
      ctx.fillRect(tx, trainY, carW, 112);
      ctx.strokeRect(tx, trainY, carW, 112);

      // Train windows
      const isRear = c === 0;
      const isFront = c === 2;
      for (let win = 0; win < 3; win++) {
        const wx = tx + 18 + win * 62;
        const wy = trainY + 22;
        ctx.fillStyle = isRear && id !== "station"
          ? "rgba(239, 68, 68, 0.28)"
          : "rgba(253, 224, 71, 0.18)";
        ctx.fillRect(wx, wy, 44, 38);
        ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
        ctx.strokeRect(wx, wy, 44, 38);

        // Show zombies inside the LAST (rear) compartment in chaos & phone_son
        if (isRear && (id === "chaos" || id === "phone_son")) {
          drawTrainZombieSilhouette(ctx, wx + 20, wy + 26, t, win * 2.1);
        }

        // Show Son at the front car window once boarded!
        if (isFront && win === 1 && ((id === "station" && t >= 1.5) || id === "chaos" || id === "phone_son")) {
          ctx.save();
          ctx.fillStyle = "#f0cab0";
          ctx.strokeStyle = "#0b0f17";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(wx + 22, wy + 18, 9, 0, Math.PI * 2);
          ctx.fill(); ctx.stroke();
          ctx.fillStyle = "#2563eb";
          ctx.fillRect(wx + 12, wy + 27, 20, 11);
          if (id === "phone_son") {
            ctx.fillStyle = "#38bdf8";
            ctx.fillRect(wx + 31, wy + 14, 4, 8);
          }
          ctx.restore();
        }
      }
    }

    if (id === "station") {
      // Father on platform; Son walks and boards the front train car
      const fX = 330;
      const fY = h - 108;
      drawStandingCharacter(ctx, fX, fY, "father", 1, t, t < 1.6, false);

      if (t < 1.5) {
        const boardX = 395 + (t / 1.5) * 185;
        drawStandingCharacter(ctx, boardX, h - 102, "son", 1, t, false, false);
        drawSpeechBubble(ctx, 210, h - 126, 220, fX - 10, fY - 22, "FATHER", "Get on quick—I'm right behind you!", "#d97706");
      } else {
        const winX = baseTrainX + 2 * (carW + carGap) + 102;
        drawSpeechBubble(ctx, winX - 20, 26, 210, winX, trainY + 34, "SON", "Dad, hurry! The doors are closing!", "#2563eb");
      }
    } else if (id === "chaos") {
      // Red emergency siren flash + Father panicking seeing zombies in last compartment
      ctx.fillStyle = `rgba(239, 68, 68, ${0.07 + 0.08 * Math.sin(t * 14)})`;
      ctx.fillRect(0, 0, w, h);
      const fX = 275;
      const fY = h - 108;
      drawStandingCharacter(ctx, fX, fY, "father", -1, t, true, false);
      drawSpeechBubble(ctx, 320, 26, 290, fX + 14, fY - 22, "FATHER", "Zombies in the back car! Lock the door!", "#dc2626");
    } else if (id === "phone_son") {
      // Train rolling away; Son calls Father from the train window
      const fX = 140;
      const fY = h - 108;
      drawStandingCharacter(ctx, fX, fY, "father", 1, t, false, true);

      const sonWinX = Math.min(w - 50, baseTrainX + 2 * (carW + carGap) + 102);
      const sonWinY = trainY + 40;
      // Stylized pulsing phone call signal badge & dotted relay arc (replaces jagged wave)
      const midX = (fX + sonWinX) / 2;
      const midY = (fY - 28 + sonWinY) / 2 - 14;
      ctx.save();
      ctx.strokeStyle = "rgba(56, 189, 248, 0.5)";
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(fX + 20, fY - 22);
      ctx.quadraticCurveTo(midX, midY - 24, sonWinX - 12, sonWinY);
      ctx.stroke();
      ctx.setLineDash([]);
      const ringP = (t * 1.4) % 1;
      ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - ringP) * 0.7})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(midX, midY - 12, 10 + ringP * 22, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
      ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(midX, midY - 12, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#e0f2fe"; ctx.font = "700 12px -apple-system, sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("☎", midX, midY - 11.5);
      ctx.restore();

      drawSpeechBubble(ctx, Math.min(w - 130, sonWinX - 30), 22, 215, sonWinX, sonWinY - 6, "SON", "Dad... I'm scared.", "#2563eb");
    } else {
      // Train vanished; Father finishes call, picks up dropped pistol on platform, aims forward
      const fX = 175;
      const fY = h - 108;
      const pickingUp = t >= 2.0 && t < 3.0;
      const hasGun = t >= 2.6;
      const crouchY = pickingUp ? Math.sin(((t - 2.0) / 1.0) * Math.PI) * 14 : 0;

      // Dropped pistol glinting on platform before pickup
      if (!hasGun) {
        ctx.save();
        ctx.translate(232, h - 72);
        ctx.fillStyle = "#94a3b8";
        ctx.strokeStyle = "#0b0f17";
        ctx.lineWidth = 1.5;
        ctx.fillRect(0, 0, 14, 5); ctx.strokeRect(0, 0, 14, 5);
        ctx.fillRect(0, 5, 5, 6); ctx.strokeRect(0, 5, 5, 6);
        if (Math.sin(t * 10) > 0) {
          ctx.fillStyle = "rgba(250, 204, 21, 0.8)";
          ctx.beginPath(); ctx.arc(14, 1, 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }

      drawStandingCharacter(ctx, fX, fY + crouchY, "father", 1, t, t < 2.1, t < 2.0);

      // Draw pistol in Father's hand once picked up!
      if (hasGun) {
        ctx.save();
        ctx.translate(fX + 18, fY - 6);
        ctx.fillStyle = "#334155";
        ctx.strokeStyle = "#0b0f17";
        ctx.lineWidth = 1.6;
        ctx.fillRect(0, -3, 15, 5); ctx.strokeRect(0, -3, 15, 5);
        ctx.restore();
      }

      drawSpeechBubble(ctx, 220, 78, 330, fX + 14, fY - 22 + crouchY, "FATHER", "Don't worry, son. I'll be there. I promise.", "#d97706");

      if (t > 2.3) {
        ctx.fillStyle = "rgba(239, 68, 68, 0.85)";
        ctx.font = "700 11px -apple-system, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("SIGNAL LOST", w / 2, 26);
      }
    }
    // Subtle cinematic widescreen letterbox bars, animated rain & warm station lamp cones
    ctx.save();
    // Slanted atmospheric rain streaks
    ctx.strokeStyle = "rgba(186, 230, 253, 0.16)";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (let r = 0; r < 52; r++) {
      const rx = ((r * 83 + t * 140) % (w + 60)) - 30;
      const ry = ((r * 59 + t * 340) % (h + 40)) - 20;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 7, ry + 18);
    }
    ctx.stroke();

    // Warm overhead railway station lamp cones
    [140, w * 0.5, w - 140].forEach((lx, idx) => {
      const flicker = 0.85 + Math.sin(t * 4.5 + idx * 1.9) * 0.15;
      const cone = ctx.createLinearGradient(lx, 14, lx, h - 40);
      cone.addColorStop(0, `rgba(255, 214, 138, ${0.18 * flicker})`);
      cone.addColorStop(1, "rgba(255, 214, 138, 0)");
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(lx - 14, 14);
      ctx.lineTo(lx + 14, 14);
      ctx.lineTo(lx + 110, h - 20);
      ctx.lineTo(lx - 110, h - 20);
      ctx.closePath();
      ctx.fill();
    });
    ctx.restore();

    const ivg = ctx.createRadialGradient(w / 2, h / 2, h * 0.28, w / 2, h / 2, Math.max(w, h) * 0.7);
    ivg.addColorStop(0, "rgba(0,0,0,0)");
    ivg.addColorStop(1, "rgba(4, 6, 12, 0.45)");
    ctx.fillStyle = ivg;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(0, 0, 0, 0.78)";
    ctx.fillRect(0, 0, w, 16);
    ctx.fillRect(0, h - 16, w, 16);
  }

  function drawDotPerson(ctx, x, y, r, fill, glow) {
    ctx.save();
    ctx.shadowColor = glow;
    ctx.shadowBlur = 14;
    ctx.fillStyle = fill;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  function stopIntroAnimation() {
    if (introAnimId !== null) { cancelAnimationFrame(introAnimId); introAnimId = null; }
  }

  function showPauseInfo(stage) {
    els["pause-info"].textContent = `Stage ${pad2(stage)} / 50 — ${TLJ.Story.getStageName(stage)}`;
  }

  function showGameOver(stage, totalKills) {
    els["go-stage-text"].textContent = `Previous Run: Stage ${pad2(stage)} of 50 (${TLJ.Story.getStageName(stage)})`;
    els["go-kills-text"].textContent = `Total Zombies Eliminated: ${totalKills}`;
  }

  function showVictory(totalKills, companions) {
    els["victory-stats"].textContent = `All 50 stages survived • ${totalKills} zombies defeated`;
    if (companions) {
      const fallen = companions.getList().filter((c) => c.joined && (!c.alive || c.sacrificed));
      els["victory-memorial"].textContent =
        fallen.length > 0
          ? `In memory of ${fallen.map((c) => c.name).join(" & ")} — who gave everything so you could keep your promise.`
          : "Every step brought you home.";
    }
    startVictoryAnimation();
  }

  function startVictoryAnimation() {
    stopVictoryAnimation();
    const canvas = els["victoryCanvas"];
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let t = 0;

    function frame() {
      t += 0.016;
      const w = canvas.width;
      const h = canvas.height;
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, "#1e1b4b");
      grad.addColorStop(0.55, "#312e81");
      grad.addColorStop(1, "#38bdf8");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = "#0f172a"; ctx.fillRect(0, h - 56, w, 56);
      ctx.strokeStyle = "rgba(255,255,255,0.28)";
      ctx.beginPath(); ctx.moveTo(0, h - 56); ctx.lineTo(w, h - 56); ctx.stroke();

      ctx.strokeStyle = "rgba(255,255,255,0.45)";
      ctx.lineWidth = 2;
      ctx.strokeRect(w - 130, h - 132, 86, 76);
      ctx.beginPath();
      ctx.moveTo(w - 140, h - 132);
      ctx.lineTo(w - 87, h - 168);
      ctx.lineTo(w - 34, h - 132);
      ctx.stroke();

      const progress = Math.min(1, t / 3.4);
      const ease = 1 - Math.pow(1 - progress, 2);
      const fatherX = 76 + ease * (w / 2 - 14 - 76);
      const sonX = w - 150 - ease * (w - 150 - (w / 2 + 14));
      const y = h - 72;

      if (progress > 0.78) {
        const glowAlpha = (progress - 0.78) * 2.5;
        ctx.fillStyle = `rgba(56, 189, 248, ${Math.min(0.38, glowAlpha)})`;
        ctx.beginPath(); ctx.arc((fatherX + sonX) / 2, y, 48, 0, Math.PI * 2); ctx.fill();
      }
      drawStandingCharacter(ctx, fatherX, y - 22, "father", 1, t, false, false);
      drawStandingCharacter(ctx, sonX, y - 16, "son", -1, t, false, false);

      if (progress > 0.9) {
        ctx.fillStyle = "rgba(248, 250, 252, 0.9)";
        ctx.font = "700 11px -apple-system, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("DAD & SON — REUNITED", w / 2, y - 34);
      }

      victoryAnimId = requestAnimationFrame(frame);
    }
    victoryAnimId = requestAnimationFrame(frame);
  }

  function stopVictoryAnimation() {
    if (victoryAnimId !== null) { cancelAnimationFrame(victoryAnimId); victoryAnimId = null; }
  }

  return {
    init,
    updateContinueButton,
    setScreen,
    showModal,
    hideModal,
    showToast,
    updateHUD,
    showStageComplete,
    openJourneyMap,
    playCutscene,
    playIntro,
    showPauseInfo,
    showGameOver,
    showVictory,
  };
})();
