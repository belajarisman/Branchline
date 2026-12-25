// The bronchial tree from outside. Washi prints it flat with an ink outline, like a woodblock; the dark looks draw it as a
// glowing blueprint.
import { context, program, mesh, perspective, resize, hex } from './gl.js';
import { branches, colorOf, generation } from './airway.js';
import { skin, linear } from './theme.js';
import { tube } from './scope-view.js';
import { sub, mad, norm, cross, dot, clamp } from './vec.js';

const VS = `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in float aF;
uniform mat4 uM, uP; out vec3 vN, vP, vW; out vec4 vC; out float vF;
void main(){ vec4 p=uM*vec4(aP,1.); vP=p.xyz; vN=mat3(uM)*aN; vC=aC; vF=aF; vW=aP; gl_Position=uP*p; }`;
const FS = `
in vec3 vN, vP, vW; in vec4 vC; in float vF; out vec4 o; uniform float uDim, uAlpha; uniform vec3 uGhost, uRim, uHi; uniform vec3 uStyle; // print, glow, use the highlight colour
void main(){ vec3 N=normalize(vN), V=normalize(-vP); if(dot(N,V)<0.) N=-N; vec3 L=normalize(vec3(-.45,.75,.65)), L2=normalize(vec3(.8,-.1,.35));
  float d=max(dot(N,L),0.), w=.5+.5*dot(N,L), f=pow(1.-max(dot(N,V),0.),2.6); vec3 H=normalize(L+V);
  float dep=smoothstep(-95.,70.,-vW.y+abs(vW.x)*.25);
  vec3 b=pow(vC.rgb,vec3(2.2)); float hi=vF; vec3 base=mix(b,mix(uGhost,b,hi),uDim);
  vec3 c=base*(.20+.95*mix(w*w,d,.55))*mix(.62,1.08,dep)+base*max(dot(N,L2),0.)*.22+base*f*.55;
  c+=vec3(1.,.97,.92)*(pow(max(dot(N,H),0.),60.)*.55+pow(max(dot(N,H),0.),14.)*.07)*mix(1.,.25+.75*hi,uDim);
  c+=base*step(1.5,hi)*.7;
  float g=1.-max(dot(N,V),0.), on=mix(1.,min(hi,1.),uDim);
  // print: two cuts of tone, then a line where the surface turns away
  vec3 pr=base*mix(.62,1.1,smoothstep(.40,.45,w)*.55+smoothstep(.72,.77,w)*.45); pr=mix(pr,base+.12,step(1.5,hi)*.6); pr=mix(pr,uRim,smoothstep(.66,.80,g)*mix(.35,.92,on));
  c=mix(c,pr,uStyle.x);
  // glow: dark pipe, bright edge
  vec3 gb=mix(base,mix(uGhost,uHi*(hi>1.5?1.:.62),min(hi,1.)),uDim*uStyle.z), gr=mix(uRim,uHi*1.15,min(hi,1.)*uDim*uStyle.z); vec3 gl=gb*(.55+.95*d)*mix(.7,1.1,dep)+gr*(pow(g,2.1)*1.15+.03)*mix(.45,1.,on)+gr*pow(max(dot(N,H),0.),40.)*.35;
  c=mix(c,gl,uStyle.y); float al=uAlpha*mix(1.,mix(.55,1.,min(hi,1.)),uDim); o=vec4(pow(c,vec3(.4545))*al,al); }`;

const mix3 = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
function pipe(b) { const T = skin.tree, g = generation(b); return g < 2 ? hex(T.trunk) : !b.seg ? hex(T.lobar) : T.far ? mix3(hex(T.lobar), hex(T.far), clamp((g - 2) / 4, 0, 1)) : hex(colorOf(b)); }
const GEO = {};
function geometry() { // one buffer for the whole tree and look, shared by every cast on the page
  if (GEO[skin.name]) return GEO[skin.name]; const V = [], I = [], range = []; let base = 0;
  for (const b of branches) { const g = generation(b), c = [...pipe(b), 1], n = b.pts.length, r = b.pts.map((_, i) => Math.max(0.62, (b.r0 + (b.r1 - b.r0) * (i / (n - 1))) * 1.02)); const back = b.parent ? mad(b.pts[0], norm(sub(b.pts[1], b.pts[0])), -b.r0 * 0.5) : b.pts[0];
    const t = tube([back, ...b.pts.slice(1)], r, b.pts.map(() => c), g < 3 ? 20 : g < 5 ? 11 : 7); for (const x of t.v) V.push(x); for (const x of t.i) I.push(x + base); range.push([base, t.v.length / 10]); base += t.v.length / 10; }
  return (GEO[skin.name] = { v: new Float32Array(V), i: new Uint32Array(I), range, n: base });
}
export class CastView {
  constructor(canvas, { yaw = 0, pitch = 0.05, dist = 560, center = [6, 2, -18], fov = 0.52, spin = 0, drag = true } = {}) {
    Object.assign(this, { canvas, yaw, pitch, dist, center, fov, spin, dim: 0, flags: null, marks: [], target: null }); this.dirty = true; this.scale = Math.min(devicePixelRatio || 1, 2);
    this.init(); canvas.addEventListener('webglcontextlost', (e) => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => { this.init(); this.paint(this.hi); });
    if (drag) { canvas.style.touchAction = 'pan-y'; let p = null; canvas.addEventListener('pointerdown', (e) => { p = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); this.spin = 0; this.follow = false; });
      canvas.addEventListener('pointermove', (e) => { if (!p) return; this.yaw += (e.clientX - p[0]) * 0.008; this.pitch = clamp(this.pitch + (e.clientY - p[1]) * 0.006, -1.5, 1.5); p = [e.clientX, e.clientY]; this.dirty = true; });
      for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => (p = null)); }
  }
  init() { const gl = (this.gl = context(this.canvas, { alpha: true, premultipliedAlpha: true })), g = geometry(); this.prog = program(gl, VS, FS, ['aP', 'aN', 'aC', 'aF']); this.m = mesh(gl, g.v, g.i, [3, 3, 4]);
    this.fb = gl.createBuffer(); gl.bindVertexArray(this.m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.fb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g.n), gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 4, 0); gl.bindVertexArray(null); }
  /** The look changed: new colours for the same tree. */
  restyle() { if (this.gl.isContextLost()) return; this.m.free(); this.init(); this.paint(this.hi || null); }
  /** hi: Map or iterable of branch index -> 1 (show) or 2 (glow). null shows everything in colour. */
  paint(hi) { this.hi = hi; this.dim = hi ? 1 : 0; const g = geometry(), f = new Float32Array(g.n); if (hi) for (const [i, v] of hi) { const [a, n] = g.range[i]; f.fill(v, a, a + n); } this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.fb); this.gl.bufferSubData(this.gl.ARRAY_BUFFER, 0, f); this.dirty = true; }
  ball(p, r, c, a = 1) { return { p, r, c, a }; }
  matrix() { const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), c = this.center;
    // patient facing the viewer: +x (left) to the right, +z up, anterior (-y) toward the camera
    const X = [cy, sy, 0], Y0 = [0, 0, 1], Z = [sy, -cy, 0]; const Y = [Y0[0] * cp - Z[0] * sp, Y0[1] * cp - Z[1] * sp, cp], Zz = [Z[0] * cp + Y0[0] * sp, Z[1] * cp + Y0[1] * sp, sp];
    return new Float32Array([X[0], Y[0], Zz[0], 0, X[1], Y[1], Zz[1], 0, X[2], Y[2], Zz[2], 0, -dot(X, c), -dot(Y, c), -dot(Zz, c) - this.dist, 1]); }
  draw(dt = 0) {
    if (this.spin) { this.yaw += this.spin * dt; this.dirty = true; } const gl = this.gl; if (gl.isContextLost()) return; const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (w !== this.lw || h !== this.lh) { this.lw = w; this.lh = h; this.dirty = true; } if (!this.dirty || !w) return; this.dirty = false;
    const asp = resize(gl, this.canvas, this.scale, 2400); gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const { p, u } = this.prog; gl.useProgram(p); const M = this.matrix(), fov = asp < 0.86 ? 2 * Math.atan(Math.tan(this.fov / 2) * 0.86 / asp) : this.fov; gl.uniformMatrix4fv(u.uM, false, M); gl.uniformMatrix4fv(u.uP, false, perspective(fov, asp, 40, 1400)); gl.uniform1f(u.uDim, this.dim); gl.uniform1f(u.uAlpha, 1); const T = skin.tree; gl.uniform3fv(u.uGhost, linear(T.ghost)); gl.uniform3fv(u.uRim, linear(T.rim)); gl.uniform3fv(u.uHi, linear(T.hi || T.rim)); gl.uniform3fv(u.uStyle, [+(T.style === 1), +(T.style === 2), +!!T.hi]);
    gl.bindVertexArray(this.m.vao); gl.drawElements(gl.TRIANGLES, this.m.n, gl.UNSIGNED_INT, 0);
    if (this.marks.length) { gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniform1f(u.uDim, 0); gl.uniform3fv(u.uStyle, [0, 0, 0]); for (const k of this.marks) { gl.uniform1f(u.uAlpha, k.a); const s = sphere(k.p, k.r, k.c), q = mesh(gl, s.v, s.i, [3, 3, 4], true); gl.disableVertexAttribArray(3); gl.vertexAttrib1f(3, 1); gl.bindVertexArray(q.vao); gl.drawElements(gl.TRIANGLES, q.n, gl.UNSIGNED_INT, 0); gl.bindVertexArray(null); q.free(); } }
    gl.bindVertexArray(null);
  }
}
function sphere(c, r, col) { const v = [], i = [], N = 14, C = hex(col); for (let a = 0; a <= N; a++) for (let b = 0; b <= N * 2; b++) { const t = (a / N) * Math.PI, f = (b / N) * Math.PI, n = [Math.sin(t) * Math.cos(f), Math.sin(t) * Math.sin(f), Math.cos(t)]; v.push(c[0] + n[0] * r, c[1] + n[1] * r, c[2] + n[2] * r, ...n, ...C, 1); if (a < N && b < N * 2) { const k = a * (2 * N + 1) + b; i.push(k, k + 2 * N + 1, k + 1, k + 1, k + 2 * N + 1, k + 2 * N + 2); } } return { v: new Float32Array(v), i: new Uint32Array(i) }; }
