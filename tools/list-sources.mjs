// Writes SOURCES.md from src/js/sources.js: node tools/list-sources.mjs
import { writeFile } from 'node:fs/promises';
import { SOURCES } from '../src/js/sources.js';
const cap = (s) => s[0].toUpperCase() + s.slice(1), keys = Object.keys(SOURCES), cut = keys.indexOf('separ2016'), row = (k) => { const s = SOURCES[k]; return `| [${s.t}](${s.u}). ${s.w} | ${s.for.en} | ${cap(s.how)} |`; }, table = (l) => `| Source | Used for | How it was read |\n|---|---|---|\n${l.map(row).join('\n')}\n`;
await writeFile(new URL('../SOURCES.md', import.meta.url), `# Sources\n\nWhat each source supports in the game, and how it was read when the game was written. Check numbers against the original before clinical or published use.\n\n## Anatomy, tracing and radial EBUS\n\n${table(keys.slice(0, cut))}\n## Interventional procedures\n\n${table(keys.slice(cut))}`);
