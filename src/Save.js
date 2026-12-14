// Save.js
// Remembers best scores and settings in the browser (localStorage), so they're still there next time.

const SAVE_KEY = 'golf-platformer-save';

const Save = {
  load() {
    try {
      return JSON.parse(window.localStorage.getItem(SAVE_KEY)) || {};
    } catch (e) {
      return {}; // private browsing or storage turned off: just don't save
    }
  },

  store(data) {
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    } catch (e) {
      // ignore
    }
  },

  // Best (lowest) strokes for a level, or null if it hasn't been finished yet.
  getBest(levelIndex) {
    const best = (this.load().best || {})[levelIndex];
    return typeof best === 'number' ? best : null;
  },

  // Records a finished level. Returns true if it's a new best.
  recordScore(levelIndex, strokes) {
    const data = this.load();
    data.best = data.best || {};
    const old = data.best[levelIndex];
    if (typeof old === 'number' && old <= strokes) return false;
    data.best[levelIndex] = strokes;
    this.store(data);
    return true;
  },

  isMuted() {
    return !!this.load().muted;
  },

  setMuted(muted) {
    const data = this.load();
    data.muted = muted;
    this.store(data);
  },
};
