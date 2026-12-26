// Tiny static server for local play: npm start
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../src/', import.meta.url)), port = process.env.PORT || 8080;
const type = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
createServer(async (q, r) => { try { const p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)).replace(/^([/\\]|\.\.)+/, ''); const f = join(root, p || 'index.html'); const body = await readFile(f); r.writeHead(200, { 'content-type': type[extname(f)] || 'application/octet-stream' }).end(body); } catch { r.writeHead(404).end('Not found'); } }).listen(port, '127.0.0.1', () => console.log(`Branchline: http://localhost:${port}`));
