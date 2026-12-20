window.TLJ = window.TLJ || {};

TLJ.Audio = (function () {
  let ctx = null;
  let masterGain = null;
  const channels = {
    music: null,
    ambient: null,
    sfx: null,
    dialogue: null,
    ui: null,
  };

  const settings = {
    master: 0.8,
    music: 0.55,
    ambient: 0.5,
    sfx: 0.85,
    dialogue: 0.75,
    ui: 0.75,
    muted: false,
  };

  try {
    const raw = localStorage.getItem("tlj_audio_settings_v1");
    if (raw) {
      const parsed = JSON.parse(raw);
      Object.assign(settings, parsed);
    }
  } catch (e) {}

  function saveSettings() {
    try {
      localStorage.setItem("tlj_audio_settings_v1", JSON.stringify(settings));
    } catch (e) {}
  }

  // Real CC0 + Stable Audio 3 music file mapping
  const MUSIC_FILES = {
    menu: "assets/audio/intro_theme.m4a",
    station: "assets/audio/intro_theme.m4a",
    train_leaving: "assets/audio/train_leaving.m4a",
    companion: "assets/audio/piano_loop.m4a",
    mother_news: "assets/audio/mother_news.m4a",
    character_death: "assets/audio/character_death.m4a",
    villain_defeat: "assets/audio/villain_defeat.m4a",
    stage_complete: "assets/audio/stage_clear.m4a",
    exploration: "assets/audio/dark_ambience.mp3",
    combat: "assets/audio/dark_ambience.mp3",
    boss: "assets/audio/boss_battle.mp3",
    final_boss: "assets/audio/boss_battle.mp3",
    reunion: "assets/audio/fallen_dawn.m4a",
  };

  // Real CC0 SFX pools (multiple overlapping HTMLAudioElements, works on both file:// and http://)
  const hasHtmlAudio = typeof Audio !== "undefined";
  const sfxPools = {};
  const sfxIndex = {};
  let currentTrack = null;
  let currentSrc = null;
  let musicEl = null;
  let musicFadeTimer = null;
  let pendingTrackPlay = false;
  let currentVoiceEl = null;

  function playVoice(key) {
    stopVoice();
    if (!hasHtmlAudio || !key || settings.muted) return false;
    const vol = Math.max(0, Math.min(1, settings.master * (settings.dialogue || 0.75)));
    if (vol <= 0.005) return false;
    try {
      const a = new Audio(`assets/audio/voices/${key}.m4a`);
      a.volume = vol;
      currentVoiceEl = a;
      const p = a.play();
      if (p && p.catch) p.catch(() => {});
      return true;
    } catch (e) {
      return false;
    }
  }

  function stopVoice() {
    if (currentVoiceEl) {
      try {
        currentVoiceEl.pause();
        currentVoiceEl.currentTime = 0;
      } catch (e) {}
      currentVoiceEl = null;
    }
  }

  function createSfxPool(name, src, size) {
    if (!hasHtmlAudio) return;
    const pool = [];
    for (let i = 0; i < size; i++) {
      const a = new Audio(src);
      a.preload = "auto";
      pool.push(a);
    }
    sfxPools[name] = pool;
    sfxIndex[name] = 0;
  }

  function initMediaAssets() {
    if (!hasHtmlAudio || sfxPools.gunshot) return;
    createSfxPool("gunshot", "assets/audio/gunshot.wav", 6);
    createSfxPool("zombie_groan", "assets/audio/zombie_groan.wav", 3);
    createSfxPool("zombie_death", "assets/audio/zombie_death.wav", 4);
  }

  function playPooledSfx(name, channel, relVol = 1.0, playbackRate = 1.0) {
    initMediaAssets();
    const pool = sfxPools[name];
    if (!pool || settings.muted) return false;
    const vol = Math.max(0, Math.min(1, settings.master * (settings[channel] || 0.7) * relVol));
    if (vol <= 0.005) return false;

    const idx = sfxIndex[name] % pool.length;
    sfxIndex[name] = (idx + 1) % pool.length;
    const a = pool[idx];
    try {
      a.pause();
      a.currentTime = 0;
      a.volume = vol;
      a.playbackRate = playbackRate;
      const p = a.play();
      if (p && p.catch) p.catch(() => {});
      return true;
    } catch (e) {
      return false;
    }
  }

  function targetMusicVolume() {
    if (settings.muted) return 0;
    const boost = currentTrack === "combat" ? 1.0 : currentTrack === "stage_complete" ? 0.85 : 0.72;
    return Math.max(0, Math.min(1, settings.master * settings.music * boost));
  }

  function applyMusicVolume() {
    if (musicEl) {
      musicEl.volume = targetMusicVolume();
      musicEl.muted = settings.muted;
    }
  }

  function ensureContext() {
    if (typeof window === "undefined") return null;
    initMediaAssets();
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      try {
        ctx = new AudioCtx();
      } catch (e) {
        return null;
      }
      masterGain = ctx.createGain();
      masterGain.gain.value = settings.muted ? 0 : settings.master;
      masterGain.connect(ctx.destination);

      Object.keys(channels).forEach((name) => {
        const g = ctx.createGain();
        g.gain.value = settings[name];
        g.connect(masterGain);
        channels[name] = g;
      });
    }

    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function applyGains() {
    applyMusicVolume();
    if (!ctx || !masterGain) return;
    const now = ctx.currentTime;
    masterGain.gain.setTargetAtTime(settings.muted ? 0 : settings.master, now, 0.03);
    Object.keys(channels).forEach((name) => {
      if (channels[name]) {
        channels[name].gain.setTargetAtTime(settings[name], now, 0.03);
      }
    });
  }

  function setChannelVolume(channel, val) {
    const v = Math.max(0, Math.min(1, Number(val)));
    if (channel === "master") settings.master = v;
    else if (settings.hasOwnProperty(channel)) settings[channel] = v;
    applyGains();
    saveSettings();
  }

  function setVolume(val) {
    setChannelVolume("master", val);
  }

  function setMuted(isMuted) {
    settings.muted = !!isMuted;
    applyGains();
    saveSettings();
  }

  function getSettings() {
    return { ...settings };
  }

  function getVolume() {
    return settings.master;
  }

  function isMuted() {
    return settings.muted;
  }

  function getCurrentTrack() {
    return currentTrack;
  }

  function setMusic(trackName) {
    const src = MUSIC_FILES[trackName] || MUSIC_FILES.exploration;
    currentTrack = trackName;

    if (!hasHtmlAudio) return;

    // Never restart the exact same file already playing!
    if (musicEl && currentSrc === src) {
      applyMusicVolume();
      if (musicEl.paused && !settings.muted) {
        const p = musicEl.play();
        if (p && p.catch) p.catch(() => { pendingTrackPlay = true; });
      }
      return;
    }

    // Stop previous track smoothly
    if (musicFadeTimer) {
      clearInterval(musicFadeTimer);
      musicFadeTimer = null;
    }
    if (musicEl) {
      const oldEl = musicEl;
      try {
        oldEl.pause();
        oldEl.currentTime = 0;
      } catch (e) {}
    }

    currentSrc = src;
    const nextEl = new Audio(src);
    nextEl.loop = true;
    nextEl.preload = "auto";
    nextEl.volume = 0;
    nextEl.muted = settings.muted;
    musicEl = nextEl;

    const p = nextEl.play();
    if (p && p.then) {
      p.then(() => {
        pendingTrackPlay = false;
        const target = targetMusicVolume();
        let step = 0;
        musicFadeTimer = setInterval(() => {
          step++;
          if (musicEl !== nextEl) { clearInterval(musicFadeTimer); return; }
          const v = Math.min(target, target * (step / 10));
          nextEl.volume = settings.muted ? 0 : v;
          if (step >= 10) {
            clearInterval(musicFadeTimer);
            musicFadeTimer = null;
          }
        }, 45);
      }).catch(() => {
        // Browser autoplay blocked until first click/key gesture
        pendingTrackPlay = true;
      });
    } else {
      applyMusicVolume();
    }
  }

  function fadeOutMusicForMoment(ms = 950) {
    if (!musicEl) return;
    const el = musicEl;
    const prev = targetMusicVolume();
    el.volume = Math.max(0.01, prev * 0.12);
    setTimeout(() => {
      if (musicEl === el) applyMusicVolume();
    }, ms);
  }

  // Wait for resume instead of silently dropping tones on the first click!
  function playTone(opts) {
    const c = ensureContext();
    if (!c || settings.muted) return;
    const channelName = opts.channel || "sfx";
    const fire = () => {
      if (!channels[channelName] || settings.muted) return;
      const now = c.currentTime + (opts.delay || 0);
      const dur = opts.duration || 0.12;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = opts.type || "sine";
      osc.frequency.setValueAtTime(Math.max(20, opts.freq || 440), now);
      if (opts.endFreq !== undefined && opts.endFreq !== null) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), now + dur);
      }
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(opts.gain || 0.28, now + (opts.attack || 0.008));
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(g);
      g.connect(channels[channelName]);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    };
    if (c.state === "running") {
      fire();
    } else {
      c.resume().then(fire).catch(() => {});
    }
  }

  function playNoise(opts) {
    const c = ensureContext();
    if (!c || settings.muted) return;
    const channelName = opts.channel || "sfx";
    const fire = () => {
      if (!channels[channelName] || settings.muted) return;
      const dur = opts.duration || 0.09;
      const size = Math.max(128, Math.floor(c.sampleRate * dur));
      const buf = c.createBuffer(1, size, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < size; i++) data[i] = Math.random() * 2 - 1;
      const src = c.createBufferSource();
      src.buffer = buf;
      const filter = c.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = opts.filterFreq || 1200;
      const g = c.createGain();
      const now = c.currentTime + (opts.delay || 0);
      g.gain.setValueAtTime(opts.gain || 0.22, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(channels[channelName]);
      src.start(now);
    };
    if (c.state === "running") {
      fire();
    } else {
      c.resume().then(fire).catch(() => {});
    }
  }

  // Reliably unlock BOTH HTMLAudio music & WebAudioContext on first user gesture
  if (typeof window !== "undefined" && window.addEventListener) {
    const unlock = () => {
      ensureContext();
      if (musicEl && (pendingTrackPlay || (musicEl.paused && !settings.muted))) {
        const p = musicEl.play();
        if (p && p.then) {
          p.then(() => {
            pendingTrackPlay = false;
            applyMusicVolume();
          }).catch(() => {});
        }
      }
    };
    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("keydown", unlock, { passive: true });
  }

  // Subtle cooldowns so multiple zombies never overlap loud noises
  let lastGrowlMs = 0;
  let lastZombieDeathMs = 0;
  let hurtVariant = 0;

  function playMutedZombieWebAudio(type = "growl") {
    const c = ensureContext();
    if (!c || settings.muted) return;
    const now = performance.now();
    if (type === "growl" && now - lastGrowlMs < 4500) return;
    if (type === "death" && now - lastZombieDeathMs < 650) return;
    if (type === "growl") lastGrowlMs = now;
    if (type === "death") lastZombieDeathMs = now;

    const fire = () => {
      if (!channels.ambient || !channels.sfx || settings.muted) return;
      const t = c.currentTime;
      if (type === "growl") {
        // Low-pitched, distant, subdued breathy growl (no harsh screaming)
        const osc = c.createOscillator();
        const filter = c.createBiquadFilter();
        const g = c.createGain();
        osc.type = "triangle";
        const base = 68 + Math.random() * 20;
        osc.frequency.setValueAtTime(base, t);
        osc.frequency.exponentialRampToValueAtTime(base * 0.72, t + 0.55);
        filter.type = "lowpass";
        filter.frequency.value = 180;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.09, t + 0.14);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);
        osc.connect(filter); filter.connect(g); g.connect(channels.ambient);
        osc.start(t); osc.stop(t + 0.65);
      } else {
        // Muted low thud/exhale when a zombie falls
        const osc = c.createOscillator();
        const filter = c.createBiquadFilter();
        const g = c.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(118 + Math.random() * 18, t);
        osc.frequency.exponentialRampToValueAtTime(48, t + 0.18);
        filter.type = "lowpass";
        filter.frequency.value = 260;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.11, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
        osc.connect(filter); filter.connect(g); g.connect(channels.sfx);
        osc.start(t); osc.stop(t + 0.22);
      }
    };

    if (c.state === "running") fire();
    else c.resume().then(fire).catch(() => {});
  }

  return {
    init: ensureContext,
    setVolume,
    setChannelVolume,
    setMuted,
    getVolume,
    isMuted,
    getSettings,
    getCurrentTrack,
    setMusic,
    fadeOutMusicForMoment,
    playVoice,
    stopVoice,
    MUSIC_FILES,

    shoot(tier = 0) {
      const rate = 0.94 + Math.min(tier, 8) * 0.02 + (Math.random() - 0.5) * 0.06;
      const played = playPooledSfx("gunshot", "sfx", 0.72, rate);
      if (!played) {
        playTone({ channel: "sfx", type: "triangle", freq: 520, endFreq: 120, duration: 0.08, gain: 0.26 });
        playNoise({ channel: "sfx", duration: 0.04, gain: 0.16, filterFreq: 2600 });
      }
    },

    companionShoot(isRamon = true) {
      playPooledSfx("gunshot", "sfx", isRamon ? 0.36 : 0.3, isRamon ? 0.85 : 1.18);
    },

    enemyShoot() {
      playTone({ channel: "sfx", type: "square", freq: 310, endFreq: 130, duration: 0.1, gain: 0.18 });
    },

    impact() {
      playTone({ channel: "sfx", type: "square", freq: 220, endFreq: 90, duration: 0.045, gain: 0.15 });
    },

    footstep(surface = "concrete") {
      const freq = surface === "metal" ? 950 : surface === "gravel" ? 540 : 380;
      playNoise({ channel: "ambient", duration: 0.03, gain: 0.08, filterFreq: freq });
    },

    zombieGrowl() {
      // Subtle atmospheric low growl with cooldown (replaces harsh loud moan)
      playMutedZombieWebAudio("growl");
    },

    zombieBreath() {
      playNoise({ channel: "ambient", duration: 0.28, gain: 0.035, filterFreq: 320 });
    },

    zombieHit() {
      playTone({ channel: "sfx", type: "triangle", freq: 140 + Math.random() * 25, endFreq: 85, duration: 0.055, gain: 0.11 });
    },

    zombieKill() {
      // Muted death sound with overlap cooldown
      playMutedZombieWebAudio("death");
    },

    emptyClick() {
      // Crisp dry-fire click when out of ammunition
      playTone({ channel: "ui", type: "square", freq: 820, endFreq: 340, duration: 0.035, gain: 0.14 });
    },

    shieldActivate() {
      playTone({ channel: "sfx", type: "sine", freq: 340, endFreq: 720, duration: 0.24, gain: 0.28 });
      playTone({ channel: "sfx", type: "triangle", freq: 520, endFreq: 920, duration: 0.22, gain: 0.18, delay: 0.04 });
    },

    shieldBlock() {
      playTone({ channel: "sfx", type: "sine", freq: 760, endFreq: 420, duration: 0.09, gain: 0.22 });
    },

    pickup(kind = "shield") {
      if (kind === "crusher") {
        playTone({ channel: "ui", type: "triangle", freq: 440, endFreq: 800, duration: 0.15, gain: 0.26 });
        playTone({ channel: "ui", type: "sine", freq: 660, endFreq: 1080, duration: 0.18, gain: 0.2, delay: 0.07 });
      } else {
        playTone({ channel: "ui", type: "sine", freq: 540, endFreq: 880, duration: 0.15, gain: 0.24 });
        playTone({ channel: "ui", type: "triangle", freq: 700, endFreq: 1020, duration: 0.14, gain: 0.16, delay: 0.06 });
      }
    },

    dialogueCue(speaker = "father") {
      const freq = speaker === "son" ? 560 : speaker === "ramon" ? 280 : speaker === "elena" ? 460 : 340;
      playTone({ channel: "dialogue", type: "sine", freq, endFreq: freq * 1.12, duration: 0.09, gain: 0.18 });
    },

    exitOpen() {
      playTone({ channel: "ui", type: "triangle", freq: 392, duration: 0.18, gain: 0.26, delay: 0 });
      playTone({ channel: "ui", type: "triangle", freq: 523.25, duration: 0.28, gain: 0.28, delay: 0.12 });
    },

    crusherActivate() {
      playTone({ channel: "sfx", type: "sawtooth", freq: 180, endFreq: 700, duration: 0.28, gain: 0.28 });
      playTone({ channel: "sfx", type: "square", freq: 340, endFreq: 960, duration: 0.24, gain: 0.18, delay: 0.05 });
    },

    bossAppear() {
      playMutedZombieWebAudio("growl");
      playTone({ channel: "sfx", type: "sawtooth", freq: 88, endFreq: 42, duration: 0.55, gain: 0.24 });
    },

    bossTransform() {
      // Dramatic rising mutation rumble during zombie-to-boss transformation
      playTone({ channel: "sfx", type: "sawtooth", freq: 58, endFreq: 210, duration: 1.6, gain: 0.24, attack: 0.12 });
      playTone({ channel: "sfx", type: "triangle", freq: 110, endFreq: 55, duration: 1.8, gain: 0.22, delay: 0.25, attack: 0.15 });
      playNoise({ channel: "ambient", duration: 1.6, gain: 0.18, filterFreq: 380, delay: 0.1 });
    },

    bossWarning() {
      playTone({ channel: "ui", type: "sine", freq: 600, endFreq: 430, duration: 0.14, gain: 0.25 });
      playTone({ channel: "ui", type: "sine", freq: 600, endFreq: 430, duration: 0.14, gain: 0.25, delay: 0.18 });
    },

    bossSlam() {
      playNoise({ channel: "sfx", duration: 0.32, gain: 0.34, filterFreq: 450 });
      playTone({ channel: "sfx", type: "sawtooth", freq: 110, endFreq: 35, duration: 0.36, gain: 0.32 });
    },

    explosion() {
      playNoise({ channel: "sfx", duration: 0.44, gain: 0.36, filterFreq: 650 });
      playTone({ channel: "sfx", type: "sawtooth", freq: 130, endFreq: 28, duration: 0.46, gain: 0.32 });
    },

    playerHurt(isHeavy = false) {
      // 3 subtle varied impact/pain reactions; heavier for boss hits
      const idx = hurtVariant % 3;
      hurtVariant++;
      const startFreqs = [175, 150, 198];
      const endFreqs = [72, 62, 82];
      const gain = isHeavy ? 0.3 : 0.2;
      playTone({
        channel: "sfx",
        type: "triangle",
        freq: startFreqs[idx],
        endFreq: endFreqs[idx],
        duration: isHeavy ? 0.24 : 0.15,
        gain,
      });
      playNoise({
        channel: "sfx",
        duration: isHeavy ? 0.14 : 0.075,
        gain: isHeavy ? 0.2 : 0.11,
        filterFreq: isHeavy ? 520 : 680,
      });
    },

    waveComplete() {
      playTone({ channel: "ui", type: "triangle", freq: 440, duration: 0.14, gain: 0.26, delay: 0 });
      playTone({ channel: "ui", type: "triangle", freq: 554.37, duration: 0.14, gain: 0.26, delay: 0.11 });
      playTone({ channel: "ui", type: "triangle", freq: 659.25, duration: 0.28, gain: 0.28, delay: 0.22 });
    },

    testSound() {
      this.shoot(0);
      setTimeout(() => this.waveComplete(), 220);
    },

    gameOver() {
      playTone({ channel: "ui", type: "sawtooth", freq: 240, endFreq: 110, duration: 0.36, gain: 0.26, delay: 0 });
      playTone({ channel: "ui", type: "sawtooth", freq: 170, endFreq: 65, duration: 0.52, gain: 0.28, delay: 0.28 });
    },

    victory() {
      const notes = [392.0, 493.88, 587.33, 783.99];
      notes.forEach((n, idx) => {
        playTone({
          channel: "ui",
          type: "triangle",
          freq: n,
          duration: idx === notes.length - 1 ? 0.65 : 0.18,
          gain: 0.28,
          delay: idx * 0.14,
        });
      });
    },
  };
})();
