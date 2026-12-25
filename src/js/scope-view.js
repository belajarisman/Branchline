// Endoluminal camera: mucosa shader, light from the scope tip, sheath and forceps in view.
import { context, program, mesh, perspective, view, resize } from './gl.js';
import { meshBranch } from './mesher.js';
import { branches } from './airway.js';
import { cross, dot, sub, mad, norm, perp, clamp, add, mul, dist } from './vec.js';

const VS = `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aT; layout(location=3) in vec4 aM; layout(location=4) in float aO;
uniform mat4 uV, uP; out vec3 vP, vN, vT; out vec4 vM; out float vO;
void main(){ vP=aP; vN=aN; vT=aT; vM=aM; vO=aO; gl_Position=uP*uV*vec4(aP,1.); }`;
const FS = `
in vec3 vP, vN, vT; in vec4 vM; in float vO; out vec4 o;
uniform vec3 uE, uF, uR, uU, uTone; uniform float uG, uBreath; uniform vec4 uBlood; uniform vec2 uRes; uniform int uPN; uniform vec4 uPool[20]; uniform float uPK[20];
float h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
// value noise with its gradient: (dx, dy, dz, value)
vec4 nd(vec3 x){ vec3 i=floor(x), w=fract(x), u=w*w*(3.-2.*w), du=6.*w*(1.-w);
  float a=h3(i),b=h3(i+vec3(1,0,0)),c=h3(i+vec3(0,1,0)),d=h3(i+vec3(1,1,0)),e=h3(i+vec3(0,0,1)),f=h3(i+vec3(1,0,1)),g=h3(i+vec3(0,1,1)),h=h3(i+vec3(1,1,1));
  float k1=b-a,k2=c-a,k3=e-a,k4=a-b-c+d,k5=a-c-e+g,k6=a-b-e+f,k7=-a+b+c-d+e-f-g+h;
  return vec4(du*vec3(k1+k4*u.y+k6*u.z+k7*u.y*u.z,k2+k5*u.z+k4*u.x+k7*u.z*u.x,k3+k6*u.x+k5*u.y+k7*u.x*u.y),
              a+k1*u.x+k2*u.y+k3*u.z+k4*u.x*u.y+k5*u.y*u.z+k6*u.z*u.x+k7*u.x*u.y*u.z); }
void main(){
  if(vO>.05+.05*vM.w) discard; // the neighbour's mesh covers this strip
  vec3 N=normalize(vN), T=normalize(vT); float ring=vM.x, back=vM.y, amp=vM.z, rad=vM.w;
  float sc=2.4/max(rad*.34,.55);
  float a=n3(vP*sc*.55); vec4 nb=nd(vP*sc*1.7+7.), nc=nd(vP*sc*4.3+19.); float b=nb.w;
  // cartilage: broad rounded ridges with soft grooves, slightly uneven
  float ph=6.2832*(ring+(a-.5)*.34), cs=cos(ph), sn=sin(ph), ridge=smoothstep(-.9,.55,cs);
  N=normalize(N+T*sn*amp*.30);
  // back wall: fine longitudinal muscle folds
  vec3 B=normalize(cross(T,N)); float fold=sin((dot(vP,B)+a*.9)*4.6/max(rad*.16,.6)); N=normalize(N+B*fold*.13*back);
  // moist surface relief
  vec3 g=nb.xyz*.11+nc.xyz*.045; g-=N*dot(g,N); N=normalize(N-g);
  vec3 V=uE-vP; float d=length(V); V/=d;
  vec3 L1=normalize(uE+uR*1.1-uU*.25-vP), L2=normalize(uE-uR*1.1-uU*.25-vP);
  float nl=max(dot(N,L1),0.)*.5+max(dot(N,L2),0.)*.5; float wrap=nl*.86+.14*max(dot(N,V)*.5+.5,0.);
  float att=uG/(uG*.30+d*d);
  // colour (linear light)
  vec3 pink=mix(vec3(.80,.285,.185),vec3(.70,.185,.125),smoothstep(.2,.8,a));
  pink=mix(pink,vec3(.88,.50,.33),ridge*amp*.42); pink=mix(pink,vec3(.62,.13,.10),(1.-ridge)*amp*.40);
  pink=mix(pink,vec3(.66,.13,.10),back*(.42+.16*fold));
  float ves=1.-abs(2.*n3(vP*sc*1.15+vec3(a*2.2,b*1.2,3.))-1.); ves=smoothstep(.90,.99,ves)*smoothstep(.38,.66,n3(vP*sc*.4+31.));
  pink=mix(pink,vec3(.42,.035,.04),ves*.55);
  pink*=uTone;
  float bl=0.; if(uBlood.w>0.){ float q=distance(vP,uBlood.xyz)+(a-.5)*uBlood.w*.7+(b-.5)*uBlood.w*.25; bl=1.-smoothstep(uBlood.w*.72,uBlood.w,q); }
  pink=mix(pink,vec3(.20,.004,.008),bl);
  // fluid lying on the wall: 0 blood, 1 mucus, 2 charred
  for(int i=0;i<uPN;i++){ float q=distance(vP,uPool[i].xyz)+(a-.5)*uPool[i].w*.8+(b-.5)*uPool[i].w*.3, w=1.-smoothstep(uPool[i].w*.78,uPool[i].w,q); if(w<=0.) continue;
    vec3 k=uPK[i]<.5?vec3(.26,.006,.010):uPK[i]<1.5?mix(vec3(.72,.62,.34),vec3(.86,.80,.62),b):mix(vec3(.05,.035,.03),vec3(.30,.24,.20),smoothstep(.55,.8,b)); pink=mix(pink,k,w*(uPK[i]<1.5?.94:.9)); if(uPK[i]<1.5) bl=max(bl,w*.8); }
  float wet=mix(40.,110.,b); float sp=pow(max(dot(N,normalize(L1+V)),0.),wet)+pow(max(dot(N,normalize(L2+V)),0.),wet);
  vec3 col=pink*wrap*att*1.95; col*=mix(vec3(1.),vec3(1.,.74,.70),clamp(1.-att*1.1,0.,1.));
  col+=vec3(1.,.93,.88)*sp*att*mix(.34,.8,bl);
  col=1.-exp(-col*1.25); vec2 uv=gl_FragCoord.xy/uRes*2.-1.; col*=1.-.34*smoothstep(.6,1.1,length(uv));
  o=vec4(pow(max(col,0.),vec3(.4545)),1.);
}`;
const TVS = `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC;
uniform mat4 uV,uP; out vec3 vP,vN; out vec4 vC; void main(){ vP=aP; vN=aN; vC=aC; gl_Position=uP*uV*vec4(aP,1.); }`;
const TFS = `
in vec3 vP,vN; in vec4 vC; out vec4 o; uniform vec3 uE; uniform float uG; uniform vec2 uRes;
float h3(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float n3(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
void main(){ vec3 N=normalize(vN), V=uE-vP; float d=length(V); V/=d;
  if(vC.a>1.5){ // living tissue or clot (gloss a-2, mottled, small vessels) or mucus (gloss a-3, smooth and wet)
    float mu=step(2.95,vC.a), gl=vC.a-2.-mu;
    float a=n3(vP*.9), b=n3(vP*2.6+9.), c=n3(vP*6.+4.); N=normalize(N+(vec3(a,b,mix(b,c,.35))-.5)*mix(.75,.95,mu)*mix(1.,.55+.5*b,mu)); float nl=max(dot(N,V),0.), att=min(uG/(uG*.3+d*d),mix(.5,.8,mu)), ves=smoothstep(.88,.98,1.-abs(2.*n3(vP*1.6+a*2.)-1.));
    vec3 k=vC.rgb*(.62+.55*a+.25*c); k=mix(k,k*vec3(.62,.16,.16),ves*.55*gl*(1.-mu)); k=mix(k,vC.rgb*(.8+.4*a),mu); vec3 col=k*(nl*.86+.16)*att*1.95+vec3(1.,.95,.9)*pow(nl,mix(60.,34.,mu))*att*mix(.75,1.25,mu)*gl; col+=mu*vC.rgb*pow(1.-nl,2.)*att*.7;
    col=1.-exp(-col*1.25); vec2 uv=gl_FragCoord.xy/uRes*2.-1.; col*=1.-.34*smoothstep(.6,1.1,length(uv)); o=vec4(pow(col,vec3(.4545)),1.); return; }
  float nl=max(dot(N,V),0.); float att=min(uG/(uG*.3+d*d),.62);
  vec3 c=vC.rgb*(.16+.62*nl)*att*1.5; c+=vec3(1.)*pow(nl,mix(18.,70.,vC.a))*att*mix(.35,.9,vC.a); c+=vC.rgb*pow(1.-nl,3.)*.25*att;
  c=c/(1.+c*.42); vec2 uv=gl_FragCoord.xy/uRes*2.-1.; c*=1.-.42*smoothstep(.55,1.08,length(uv)); o=vec4(pow(c,vec3(.4545)),1.); }`;

/** Sweep a tube along points. col = [r,g,b,gloss] per point. */
export function tube(points, radii, cols, sides = 12) {
  const v = [], idx = []; let up = null;
  points.forEach((p, i) => { const t = norm(sub(points[Math.min(i + 1, points.length - 1)], points[Math.max(i - 1, 0)]));
    up = up ? perp(up, t) : perp(Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], t); const r = cross(t, up);
    for (let k = 0; k < sides; k++) { const a = (k / sides) * Math.PI * 2, n = add(mul(up, Math.cos(a)), mul(r, Math.sin(a))), q = mad(p, n, radii[i]); v.push(...q, ...n, ...cols[i]); }
    if (i) for (let k = 0; k < sides; k++) { const a = (i - 1) * sides + k, b = (i - 1) * sides + ((k + 1) % sides), c = a + sides, e = b + sides; idx.push(a, c, b, b, c, e); } });
  const c0 = v.length / 10, e = points.length - 1, t = norm(sub(points[e], points[e - 1])); v.push(...points[e], ...t, ...cols[e]);
  for (let k = 0; k < sides; k++) idx.push(c0, e * sides + ((k + 1) % sides), e * sides + k);
  return { v: new Float32Array(v), i: new Uint32Array(idx) };
}

export class ScopeView {
  constructor(canvas) {
    this.canvas = canvas; this.scale = Math.min(devicePixelRatio || 1, 1.5); this.chunks = new Map(); this.stamp = 0; this.ms = 10; this.fov = 1.72;
    this.init(); canvas.addEventListener('webglcontextlost', (e) => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => { this.chunks.clear(); this.init(); });
  }
  init() { const gl = (this.gl = context(this.canvas)); this.main = program(gl, VS, FS, ['aP', 'aN', 'aT', 'aM', 'aO']); this.tool = program(gl, TVS, TFS, ['aP', 'aN', 'aC']); }
  /** Build wall meshes near branch b, a few milliseconds per frame. */
  ensure(b, budget = 7) {
    const want = [], seen = new Set(), q = [[b, 0]]; while (q.length) { const [n, k] = q.shift(); if (seen.has(n) || k > 5 || want.length > 72) continue; seen.add(n); want.push(n); if (n.parent) { q.push([n.parent, k + 1.4]); } for (const c of n.children) q.push([c, k + 1]); }
    const t0 = performance.now(); let made = 0; this.stamp++;
    for (const n of want) { let c = this.chunks.get(n.i); if (!c) { if (made && performance.now() - t0 > budget) continue; const m = meshBranch(n); c = mesh(this.gl, m.v, m.i, [3, 3, 3, 4, 1]); this.chunks.set(n.i, c); made++; } c.used = this.stamp; }
    if (this.chunks.size > 160) for (const [k, c] of this.chunks) if (c.used < this.stamp - 400) { c.free(); this.chunks.delete(k); }
    this.want = want; return made;
  }
  /** Long-lived objects (tumour, clot, stent, valves). Each is { v, i }; set .dirty after changing its vertices. */
  prop(g) { const gl = this.gl; if (g.gl === gl && g.m && !g.dirty) return g.m; if (g.m && g.gl === gl) g.m.free(); g.m = mesh(gl, g.v, g.i, [3, 3, 4], true); g.gl = gl; g.dirty = false; return g.m; }
  drop(g) { if (g.m && g.gl === this.gl) g.m.free(); g.m = null; }
  draw(sim, { blood = null, tools = null, props = null, pools = null, tone = [1, 1, 1], shake = [0, 0] } = {}) {
    const gl = this.gl; if (gl.isContextLost()) return; const asp = resize(gl, this.canvas, this.scale, 1100); gl.enable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
    gl.clearColor(0.115, 0.055, 0.05, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    let F = sim.F, U = sim.U; const R0 = cross(F, U); if (shake[0] || shake[1]) { F = norm(add(F, add(mul(R0, shake[0]), mul(U, shake[1])))); U = perp(U, F); } const R = cross(F, U);
    const r = sim.b.r0 + (sim.b.r1 - sim.b.r0) * clamp(sim.s / sim.b.length, 0, 1), far = clamp(sim.ahead, 1.5, 34), gain = Math.pow(0.7 * r + 0.42 * far, 2) * 0.62;
    this.gain = this.gain ? this.gain + (gain - this.gain) * 0.12 : gain; const V = view(sim.p, F, U), P = perspective(this.fov, asp, 0.08, 160), res = [this.canvas.width, this.canvas.height];
    this.cam = { p: sim.p, F, U, R, asp, tan: Math.tan(this.fov / 2) };
    const m = this.main; gl.useProgram(m.p); gl.uniformMatrix4fv(m.u.uV, false, V); gl.uniformMatrix4fv(m.u.uP, false, P); gl.uniform3fv(m.u.uE, sim.p); gl.uniform3fv(m.u.uR, R); gl.uniform3fv(m.u.uU, U);
    gl.uniform1f(m.u.uG, this.gain); gl.uniform3fv(m.u.uTone, tone); gl.uniform2fv(m.u.uRes, res); gl.uniform4fv(m.u.uBlood, blood ? [...blood.c, blood.r] : [0, 0, 0, 0]);
    const pl = (pools || []).filter((q) => q.r > 0.2).map((q) => [dist(q.c, sim.p) - q.r, q]).sort((x, y) => x[0] - y[0]).slice(0, 20).map((q) => q[1]); gl.uniform1i(m.u.uPN, pl.length); if (pl.length) { gl.uniform4fv(m.u.uPool, pl.flatMap((q) => [...q.c, q.r])); gl.uniform1fv(m.u.uPK, pl.map((q) => q.k || 0)); }
    gl.enable(gl.POLYGON_OFFSET_FILL);
    for (const n of this.want || []) { const c = this.chunks.get(n.i); if (!c) continue; gl.polygonOffset(n.depth * 1.2, n.depth * 60); gl.bindVertexArray(c.vao); gl.drawElements(gl.TRIANGLES, c.n, gl.UNSIGNED_INT, 0); }
    gl.disable(gl.POLYGON_OFFSET_FILL);
    if (tools || props?.length) { const t = this.tool; gl.useProgram(t.p); gl.uniformMatrix4fv(t.u.uV, false, V); gl.uniformMatrix4fv(t.u.uP, false, P); gl.uniform3fv(t.u.uE, sim.p); gl.uniform1f(t.u.uG, this.gain); gl.uniform2fv(t.u.uRes, res);
      for (const g of props || []) { if (g.hide) continue; const c = this.prop(g); gl.bindVertexArray(c.vao); gl.drawElements(gl.TRIANGLES, c.n, gl.UNSIGNED_INT, 0); }
      for (const g of tools || []) { const c = mesh(gl, g.v, g.i, [3, 3, 4], true); gl.bindVertexArray(c.vao); gl.drawElements(gl.TRIANGLES, c.n, gl.UNSIGNED_INT, 0); gl.bindVertexArray(null); c.free(); } }
    gl.bindVertexArray(null);
  }
  /** Project a world point to 0..1 view coordinates; null when behind the camera. */
  project(p) { const c = this.cam; if (!c) return null; const d = sub(p, c.p), z = dot(d, c.F); if (z < 0.2) return null; return { x: 0.5 + (dot(d, c.R) / z / c.tan / c.asp) * 0.5, y: 0.5 - (dot(d, c.U) / z / c.tan) * 0.5, z }; }
}
