// Packs src/ into one self-contained index.html at the project root: npm run build
// The other four files only make it installable; index.html plays without them.
import { build } from 'esbuild';
import { copyFile, readFile, writeFile } from 'node:fs/promises';
const APP = ['manifest.webmanifest', 'sw.js', 'icon-192.png', 'icon-512.png'];
const src = new URL('../src/', import.meta.url), text = (p) => readFile(new URL(p, src), 'utf8'), b64 = async (p) => (await readFile(new URL(p, src))).toString('base64');
const js = (await build({ entryPoints: [new URL('js/main.js', src).pathname], bundle: true, minify: true, format: 'esm', target: 'es2022', charset: 'utf8', legalComments: 'none', write: false })).outputFiles[0].text.replaceAll('</script', '<\\/script');
let css = (await build({ stdin: { contents: (await text('css/style.css')).replaceAll('url(../', 'url(asset:'), loader: 'css' }, minify: true, write: false, bundle: false, target: ['chrome111', 'safari16', 'firefox121'] })).outputFiles[0].text;
for (const f of new Set([...css.matchAll(/asset:([\w./-]+)/g)].map((m) => m[1]))) css = css.replaceAll(`asset:${f}`, `data:font/woff2;base64,${await b64(f)}`);
let html = await text('index.html'); const swap = (re, v) => { if (!re.test(html)) throw new Error(`index.html has no ${re}`); html = html.replace(re, () => v); };
swap(/<link rel="icon"[^>]*>/, `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml;base64,${await b64('icon.svg')}">`);
swap(/<link rel="stylesheet"[^>]*>/, `<style>${css.trim()}</style>`); swap(/<link rel="modulepreload"[^>]*>\n?/, ''); swap(/<script type="module" src="[^"]*"><\/script>/, `<script type="module">${js.trim()}</script>`);
swap(/<!DOCTYPE html>/i, '<!DOCTYPE html>\n<!-- Built from src/ with npm run build. Edit src/, not this file. Fonts: Atkinson Hyperlegible Next (with a plain zero), Source Sans 3 and Noto Sans JP, SIL Open Font License 1.1, https://openfontlicense.org -->');
await writeFile(new URL('../index.html', import.meta.url), html); console.log(`index.html ${(Buffer.byteLength(html) / 1024).toFixed(0)} KB`);
if (/\b(src|href)="(?!https?:|data:|#|manifest\.webmanifest|icon-192\.png)[^"]+"/.test(html.replace(/<script[\s\S]*?<\/script>/g, ''))) throw new Error('index.html still points at another file');
for (const f of APP) await copyFile(new URL(f, src), new URL(`../${f}`, import.meta.url));
