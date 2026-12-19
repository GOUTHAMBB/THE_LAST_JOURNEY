window.TLJ = window.TLJ || {};

TLJ.UI = (function () {
  const els = {};
  let victoryAnimId = null;
  let introAnimId = null;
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

  function init(callbacks) {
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
      "screen-instructions", "screen-audio", "screen-pause",
      "screen-stage-complete", "screen-gameover", "screen-victory",
      "introCanvas", "intro-speaker", "intro-caption", "intro-sub", "intro-dots", "btn-skip-intro",
      "cs-kicker", "cs-left-dot", "cs-right-dot", "cs-speaker", "cs-line", "btn-cs-next", "btn-cs-skip",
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

    // Boss HP bar
    const boss = enemies.find((e) => e.isBoss && !e.dead);
    if (boss) {
      els["boss-hud"].classList.remove("hidden");
      els["boss-hud-name"].textContent = boss.name;
      els["boss-hud-phase"].textContent = boss.isFinal ? `PHASE ${boss.phase}` : "BOSS";
      els["boss-hp-bar"].style.width = `${Math.max(0, (boss.hp / boss.maxHp) * 100)}%`;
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
    els["sc-story-note"].textContent = `"${TLJ.Story.getNoteForStage(stage)}"`;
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
        const statusLabel = cur ? "CURRENT LOCATION" : done ? "COMPLETED" : s === 50 ? "SON'S SHELTER" : discovered ? "DISCOVERED" : "UNDISCOVERED";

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

  // ================= CUTSCENE PLAYER =================
  function playCutscene({ kicker, rightChar, lines, onComplete }) {
    let idx = 0;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      hideModal("screen-cutscene");
      if (onComplete) onComplete();
    };

    els["cs-kicker"].textContent = kicker || "STORY MOMENT";
    els["cs-right-dot"].className = "cs-char " + (rightChar || "hidden");

    const showLine = (i) => {
      const l = lines[i];
      els["cs-speaker"].textContent = l.speaker;
      els["cs-speaker"].className =
        "intro-speaker" + (l.speaker === "FATHER" ? " dad" : "");
      els["cs-line"].textContent = l.text;
      TLJ.Audio.dialogueCue((l.speaker || "father").toLowerCase());
      els["btn-cs-next"].textContent = i === lines.length - 1 ? "CONTINUE" : "NEXT";
    };

    els["btn-cs-next"].onclick = () => {
      idx++;
      if (idx >= lines.length) finish();
      else showLine(idx);
    };
    els["btn-cs-skip"].onclick = finish;

    showModal("screen-cutscene");
    showLine(0);
  }

  // ================= INTRO CINEMATIC =================
  function playIntro(onFinish) {
    stopIntroAnimation();
    const scenes = TLJ.Story.INTRO_SCENES;
    let sceneIdx = 0;
    let sceneTime = 0;
    let finished = false;
    const finish = () => { if (finished) return; finished = true; stopIntroAnimation(); onFinish(); };
    els["btn-skip-intro"].onclick = finish;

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
      drawIntroScene(ctx, canvas.width, canvas.height, scenes[sceneIdx].id, sceneTime);
      introAnimId = requestAnimationFrame(frame);
    }
    introAnimId = requestAnimationFrame(frame);
  }

  function drawIntroScene(ctx, w, h, id, t) {
    ctx.fillStyle = "#06080d";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
    ctx.lineWidth = 2;
    for (let x = 60; x < w; x += 120) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h - 70); ctx.stroke();
    }
    ctx.fillStyle = "#111827"; ctx.fillRect(0, h - 70, w, 70);
    ctx.strokeStyle = "rgba(250, 204, 21, 0.45)";
    ctx.beginPath(); ctx.moveTo(0, h - 66); ctx.lineTo(w, h - 66); ctx.stroke();

    const trainOffset = id === "station" ? 0 : id === "chaos" ? Math.min(180, t * 55) : 220;
    ctx.strokeStyle = "rgba(148, 163, 184, 0.3)";
    for (let c = 0; c < 3; c++) {
      const tx = 70 + c * 225 + trainOffset;
      ctx.fillStyle = "#0f172a"; ctx.fillRect(tx, h - 185, 210, 110);
      ctx.strokeRect(tx, h - 185, 210, 110);
      ctx.fillStyle = id === "chaos" && Math.sin(t * 18 + c) > 0 ? "rgba(239,68,68,0.35)" : "rgba(253,224,71,0.22)";
      ctx.fillRect(tx + 20, h - 160, 42, 34);
      ctx.fillRect(tx + 84, h - 160, 42, 34);
      ctx.fillRect(tx + 148, h - 160, 42, 34);
    }

    if (id === "station") {
      drawDotPerson(ctx, w / 2 - 22, h - 86, 12, "#ffffff", "#38bdf8");
      drawDotPerson(ctx, w / 2 + 12, h - 82, 8.5, "#38bdf8", "#93c5fd");
    } else if (id === "chaos") {
      ctx.fillStyle = `rgba(239, 68, 68, ${0.08 + 0.08 * Math.sin(t * 14)})`;
      ctx.fillRect(0, 0, w, h);
      const sep = Math.min(180, t * 55);
      drawDotPerson(ctx, w / 2 - 24 - sep, h - 86, 12, "#ffffff", "#38bdf8");
      drawDotPerson(ctx, w / 2 + 24 + sep, h - 82, 8.5, "#38bdf8", "#93c5fd");
      const doorH = Math.min(h - 70, t * 140);
      ctx.fillStyle = "#1e293b"; ctx.fillRect(w / 2 - 8, 0, 16, doorH);
      ctx.strokeStyle = "#ef4444"; ctx.strokeRect(w / 2 - 8, 0, 16, doorH);
    } else {
      const isDad = id === "phone_dad";
      drawDotPerson(ctx, 130, h - 90, 13, "#ffffff", "#fbbf24");
      drawDotPerson(ctx, w - 130, h - 86, 9.5, "#38bdf8", "#93c5fd");
      const signalAlpha = isDad && t > 2.6 ? Math.max(0, 1 - (t - 2.6)) : 0.85;
      ctx.strokeStyle = isDad ? `rgba(251, 191, 36, ${signalAlpha})` : `rgba(56, 189, 248, ${signalAlpha})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 165; x <= w - 165; x += 6) {
        const amp = (isDad && t > 2.5 ? 2 : 12) * Math.sin((x - 165) * 0.08 + t * 12);
        const y = h / 2 - 10 + amp * (Math.random() * 0.4 + 0.6);
        if (x === 165) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      if (isDad && t > 2.6) {
        ctx.fillStyle = "rgba(239, 68, 68, 0.7)";
        ctx.font = "700 11px -apple-system, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("SIGNAL LOST", w / 2, h / 2 - 32);
      }
    }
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
      drawDotPerson(ctx, fatherX, y, 13, "#ffffff", "#fbbf24");
      drawDotPerson(ctx, sonX, y + 4, 9.5, "#38bdf8", "#93c5fd");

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
