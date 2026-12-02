// Persistence, Settings, Achievements, and Notes Archive (localStorage)

const STORAGE_KEY = 'dark_tunnel_g0247_save_v1';

export const ACHIEVEMENT_DEFS = [
  {
    id: 'first_light',
    title: 'First Light',
    desc: 'Escape Level 1 (The Entrance) and enter deeper into G0247.'
  },
  {
    id: 'whisper_listener',
    title: 'Ear to the Dark',
    desc: 'Use Sound Detection (Listen) to track sounds in the darkness.'
  },
  {
    id: 'shadow_walker',
    title: 'Ghost in the Dark',
    desc: 'Evade a searching creature by hiding in a locker or dark corner.'
  },
  {
    id: 'battery_saver',
    title: 'Power Discipline',
    desc: 'Complete any level with at least 55% flashlight battery remaining.'
  },
  {
    id: 'archivist',
    title: 'G0247 Archivist',
    desc: 'Recover at least 4 hidden log notes across the tunnel.'
  },
  {
    id: 'tunnel_survivor',
    title: 'Tunnel Survivor',
    desc: 'Solve the final lock and escape Sub-Sector G0247.'
  }
];

const DEFAULT_STATE = {
  unlockedLevel: 1,
  continueGame: null, // { levelIndex, battery, health, checkpointId, totalTime }
  bestScores: {},
  bestTimes: {},
  notesRead: [], // array of note IDs
  achievements: [], // array of achievement IDs
  settings: {
    masterVol: 85,
    sfxVol: 90,
    ambVol: 80,
    gfxQuality: 'medium',
    sensitivity: 100,
    vibration: true,
    touchUi: 'auto'
  }
};

export class SaveManager {
  constructor() {
    this.data = this._load();
  }

  _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_STATE);
      const parsed = JSON.parse(raw);
      return {
        ...structuredClone(DEFAULT_STATE),
        ...parsed,
        settings: { ...DEFAULT_STATE.settings, ...(parsed.settings || {}) }
      };
    } catch {
      return structuredClone(DEFAULT_STATE);
    }
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore quota errors in private browsing
    }
  }

  getSettings() {
    return this.data.settings;
  }

  updateSettings(partial) {
    this.data.settings = { ...this.data.settings, ...partial };
    this.save();
  }

  setContinueState(state) {
    this.data.continueGame = state;
    this.save();
  }

  clearContinueState() {
    this.data.continueGame = null;
    this.save();
  }

  unlockLevel(levelNum) {
    if (levelNum > this.data.unlockedLevel) {
      this.data.unlockedLevel = levelNum;
      this.save();
    }
  }

  recordLevelResult(levelNum, timeSec, score) {
    const prevBest = this.data.bestScores[levelNum] || 0;
    if (score > prevBest) this.data.bestScores[levelNum] = score;

    const prevTime = this.data.bestTimes[levelNum];
    if (!prevTime || timeSec < prevTime) this.data.bestTimes[levelNum] = timeSec;
    this.save();
  }

  markNoteRead(noteObj) {
    if (!this.data.notesRead.find((n) => n.id === noteObj.id)) {
      this.data.notesRead.push({
        id: noteObj.id,
        title: noteObj.title,
        text: noteObj.text
      });
      this.save();
    }
    if (this.data.notesRead.length >= 4) {
      return this.unlockAchievement('archivist');
    }
    return null;
  }

  unlockAchievement(id) {
    if (this.data.achievements.includes(id)) return null;
    const def = ACHIEVEMENT_DEFS.find((a) => a.id === id);
    if (!def) return null;
    this.data.achievements.push(id);
    this.save();
    return def;
  }
}
