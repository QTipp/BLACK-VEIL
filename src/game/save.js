// Local save data. Every access is guarded: private browsing or an embedded page may refuse storage.
const KEY = 'blackveil.v1'; const mem = {};
export const DEFAULTS = { quality: 'auto', fps: 60, bright: 1, master: .9, music: .75, effects: .9, subtitles: 1, sens: .5, size: .5, opacity: .8, assist: 1, invert: 0, autocam: 1, reduced: null, haptics: 1, hints: 1 };
export class Save {
  constructor() { this.d = { v: 1, settings: { ...DEFAULTS }, m01: { done: 0, best: null, bestTime: null, intel: [], recording: 0, plays: 0, challenges: {} }, cp: null, diff: 'operative', seenIntro: 0 }; const r = this.read(); if (r && r.v === 1) { this.d = { ...this.d, ...r, settings: { ...DEFAULTS, ...r.settings }, m01: { ...this.d.m01, ...r.m01 } }; } if (this.d.settings.reduced === null) this.d.settings.reduced = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 0; }
  read() { try { const s = localStorage.getItem(KEY); return s ? JSON.parse(s) : null; } catch { return mem[KEY] ? JSON.parse(mem[KEY]) : null; } }
  write() { const s = JSON.stringify(this.d); mem[KEY] = s; try { localStorage.setItem(KEY, s); return true; } catch { return false; } }
  get s() { return this.d.settings; } get has() { return !!(this.d.cp || this.d.m01.done); }
}
