const STORAGE_KEY = 'ifk-open-world-progress-v1';
const QUALITY_LEVELS = new Set(['low', 'medium', 'high']);
const DEFAULTS = Object.freeze({
  missionIndex: 0,
  completedMissions: [],
  score: 0,
  muted: false,
  timeOfDay: 17.5,
  raining: false,
  quality: 'medium'
});

export function createStorage() {
  let warned = false;

  function warn(error, action) {
    if (warned) return;
    warned = true;
    console.warn(`IFK progress ${action} is unavailable; this session will continue without saving.`, error);
  }

  function normalize(data = {}) {
    const missionIndex = Number.isInteger(data.missionIndex)
      ? Math.min(4, Math.max(0, data.missionIndex))
      : DEFAULTS.missionIndex;
    const completedMissions = Array.isArray(data.completedMissions)
      ? data.completedMissions.filter(item => typeof item === 'string').slice(0, missionIndex)
      : [];
    const time = Number(data.timeOfDay);
    return {
      missionIndex,
      completedMissions,
      score: Number.isFinite(data.score) ? Math.max(0, Math.floor(data.score)) : DEFAULTS.score,
      muted: typeof data.muted === 'boolean' ? data.muted : DEFAULTS.muted,
      timeOfDay: Number.isFinite(time) ? ((time % 24) + 24) % 24 : DEFAULTS.timeOfDay,
      raining: typeof data.raining === 'boolean' ? data.raining : DEFAULTS.raining,
      quality: QUALITY_LEVELS.has(data.quality) ? data.quality : DEFAULTS.quality
    };
  }

  function load() {
    try {
      const stored = globalThis.localStorage?.getItem(STORAGE_KEY);
      return stored ? normalize(JSON.parse(stored)) : { ...DEFAULTS, completedMissions: [] };
    } catch (error) {
      warn(error, 'loading');
      return { ...DEFAULTS, completedMissions: [] };
    }
  }

  function save(update) {
    const value = normalize({ ...load(), ...update });
    try {
      globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(value));
    } catch (error) {
      warn(error, 'saving');
    }
    return value;
  }

  function reset() {
    try {
      globalThis.localStorage?.removeItem(STORAGE_KEY);
    } catch (error) {
      warn(error, 'resetting');
    }
    return { ...DEFAULTS, completedMissions: [] };
  }

  return { load, save, reset };
}
