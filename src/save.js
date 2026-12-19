window.TLJ = window.TLJ || {};

TLJ.Save = (function () {
  const KEY = "tlj_story_save_v3";
  const STATS_KEY = "tlj_last_run_stats_v1";

  function defaultData() {
    return {
      currentStage: 1,
      highestStage: 1,
      completedStages: [],
      shields: 0,
      crushers: 0,
      ammo: 30,
      hp: 15,
      maxHp: 15,
      totalKills: 0,
      introSeen: false,
      wifeRevealSeen: false,
      companions: {
        ramon: { joined: false, alive: true, hp: 10, maxHp: 10, sacrificed: false },
        elena: { joined: false, alive: true, hp: 10, maxHp: 10, sacrificed: false, healCooldown: 0 },
      },
      upgrades: {
        fireRateMult: 1.0,
        speedMult: 1.0,
        pierceCount: 0,
        damageBonus: 0,
      },
      savedAt: Date.now(),
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.currentStage !== "number") return null;
      const base = defaultData();
      return {
        ...base,
        ...parsed,
        completedStages: Array.isArray(parsed.completedStages) ? parsed.completedStages : [],
        companions: {
          ramon: { ...base.companions.ramon, ...((parsed.companions && parsed.companions.ramon) || {}) },
          elena: { ...base.companions.elena, ...((parsed.companions && parsed.companions.elena) || {}) },
        },
        upgrades: {
          ...base.upgrades,
          ...(parsed.upgrades || {}),
        },
      };
    } catch (e) {
      return null;
    }
  }

  function save(data) {
    try {
      const payload = {
        ...defaultData(),
        ...data,
        savedAt: Date.now(),
      };
      localStorage.setItem(KEY, JSON.stringify(payload));
      return true;
    } catch (e) {
      return false;
    }
  }

  function saveLastRunStats(stats) {
    try {
      localStorage.setItem(STATS_KEY, JSON.stringify({ ...stats, endedAt: Date.now() }));
    } catch (e) {}
  }

  function loadLastRunStats() {
    try {
      const raw = localStorage.getItem(STATS_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function clear() {
    try {
      localStorage.removeItem(KEY);
    } catch (e) {}
  }

  function hasSave() {
    const d = load();
    return !!(d && (d.currentStage > 1 || d.completedStages.length > 0));
  }

  return {
    KEY,
    defaultData,
    load,
    save,
    saveLastRunStats,
    loadLastRunStats,
    clear,
    hasSave,
  };
})();
