// Scores and settings in localStorage; falls back to memory in private windows.
const KEY = 'branchline.v1'; let mem = {};
export function saved() { try { return JSON.parse(localStorage.getItem(KEY)) || mem; } catch { return mem; } }
export function save(fn) { const d = saved(); fn(d); mem = d; try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* keep for this visit only */ } }
