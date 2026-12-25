// Two languages, switchable at any moment. L('English', 'Indonesia') makes a string that knows both;
// text nodes and attributes built from one are rewritten in place when the language changes.
let lang = 'en'; const bound = new Set();
export class Str { constructor(en, id) { this.en = String(en); this.id = String(id ?? en); } toString() { return this[lang]; } get length() { return this[lang].length; } }
export const L = (en, id) => new Str(en, id);
export const getLang = () => lang;
/** Pick a side of a value that may be plain or bilingual. */
export const en = (x) => (x instanceof Str ? x.en : String(x)), id = (x) => (x instanceof Str ? x.id : String(x));
/** Lower-case the first letter unless it starts a code such as B6 or RUL. */
export const low = (s) => s.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase());
function track(node, str, set) { set(node, String(str)); bound.add({ ref: new WeakRef(node), str, set }); return node; }
export const live = (str) => track(document.createTextNode(''), str, (n, v) => { n.data = v; });
export const liveAttr = (el, k, str) => track(el, str, (n, v) => n.setAttribute(k, v));
/** Set an element's text, cheap enough to call every frame. */
export function put(el, v) { const k = v instanceof Str ? `${v.en}\u0001${v.id}` : String(v); if (el.__k === k) return; el.__k = k; el.replaceChildren(v instanceof Str ? live(v) : k); }
export function setLang(l) { lang = l === 'id' ? 'id' : 'en'; document.documentElement.lang = lang; for (const b of bound) { const n = b.ref.deref(); if (!n) bound.delete(b); else b.set(n, String(b.str)); } }
/** "3 biopsies" / "3 biopsi": English needs a plural, Indonesian does not. */
export const count = (n, one, many, ind) => L(`${n} ${n === 1 ? one : many}`, `${n} ${ind}`);
