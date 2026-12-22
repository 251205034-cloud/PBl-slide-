/* fx — the pictures and sounds the film scenes are made of, all drawn and played live: no video or audio files.
   Elements: fire and ice in one WebGL shader (the fire's shape started from the midterm deck's). Motes: embers, points
   of light. Sound: low hits, a heartbeat, flames, ice — Web Audio. slides.js says when. */

const ELEMENTS_FRAG = `
precision highp float;
varying vec2 v;
uniform vec2 uR;       // size
uniform float uT;      // time
uniform float uTf;     // the time the flames froze at
uniform float uFire;   // how high the fire stands (0 none, 1 all of it)
uniform float uIce;    // how far the ice has spread
uniform float uSplit;  // 1: fire on the left, ice on the right
uniform float uX;      // where they meet
uniform float uOpen;   // the middle opening
uniform float uGain;   // overall

// whole numbers only, so that two neighbours always agree on the corner they share (otherwise: seams)
float perm(float x){ return mod((34.0 * x + 1.0) * x, 289.0); }
float hash(vec2 p){ p = mod(floor(p + 0.5), 289.0); return perm(perm(perm(p.x) + p.y)) / 289.0; }
vec2 hash2(vec2 p){ return vec2(hash(p), hash(p + vec2(57.0, 113.0))); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0)), f.x), f.y);
}
float fbm(vec2 p){
  float s = 0.0, a = 0.5; mat2 m = mat2(0.94, -0.342, 0.342, 0.94);
  for (int i = 0; i < 5; i++) { s += a * noise(p); p = m * p * 2.03 + vec2(5.2, 7.1); a *= 0.5; }
  return s;
}
// the distance to the nearest crack, a number for the shard you are in, and how its face catches the light
vec3 shards(vec2 x){
  vec2 n = floor(x), f = fract(x), mg = vec2(0.0), mr = vec2(0.0); float md = 8.0, id = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(float(i), float(j)), o = hash2(n + g), r = g + o - f; float d = dot(r, r);
    if (d < md) { md = d; mr = r; mg = g; id = hash(n + g + vec2(31.0, 17.0)); }
  }
  md = 8.0;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
    vec2 g = mg + vec2(float(i), float(j)), o = hash2(n + g), r = g + o - f;
    if (dot(mr - r, mr - r) > 0.0001) md = min(md, dot(0.5 * (mr + r), normalize(r - mr)));
  }
  float a = id * 6.2831; return vec3(md, id, dot(-mr, vec2(cos(a), sin(a))));
}
vec3 firePalette(float h){
  vec3 c = mix(vec3(0.16, 0.004, 0.0), vec3(0.74, 0.07, 0.004), smoothstep(0.02, 0.26, h));
  c = mix(c, vec3(1.0, 0.30, 0.015), smoothstep(0.20, 0.46, h));
  c = mix(c, vec3(1.0, 0.72, 0.13), smoothstep(0.42, 0.74, h));
  return mix(c, vec3(1.0, 0.96, 0.72), smoothstep(0.74, 1.0, h));
}
// x: how solid the flame is, y: how hot
vec2 fire(vec2 uv, float t, float level){
  float aspect = uR.x / uR.y, base = -0.12 + level * 1.5;
  vec2 q = vec2(uv.x * 3.6 * aspect, uv.y * 2.3);
  float curl = fbm(q * 0.55 + vec2(0.1, -t * 0.55));
  q.x += (curl - 0.5) * 1.5 + sin(uv.y * 6.0 - t * 1.6 + curl * 5.0) * 0.13;
  vec2 up = q + vec2(0.0, -t * 1.75);
  float big = fbm(up), fine = fbm(up * vec2(2.4, 1.6) + vec2(0.7, -t * 0.9));
  float tongue = pow(noise(vec2(uv.x * 7.0 * aspect + curl, t * 0.7)), 1.5) * 0.34;
  float front = base - uv.y + (big - 0.46) * 0.62 + (fine - 0.5) * 0.22 + (tongue - 0.1) * smoothstep(0.0, 0.5, uv.y + 0.25);
  float body = smoothstep(-0.03, 0.15, front);
  float ribbon = abs(sin(q.x * 1.3 + (big - 0.5) * 6.0 - t * 0.8));
  float h = 0.10 + big * 0.62 + fine * 0.34 + smoothstep(0.10, 0.9, front) * 0.20 - ribbon * 0.24 - uv.y * 0.10;
  h *= 0.45 + 0.55 * smoothstep(-0.02, 0.26, front);
  h += smoothstep(0.62, 0.86, fine) * body * 0.16;
  return vec2(body, clamp(h, 0.0, 1.0));
}
vec3 ice(vec2 uv, vec2 fl){
  float aspect = uR.x / uR.y; vec2 p = uv * vec2(aspect, 1.0);
  vec2 warp = vec2(fbm(p * 2.2), fbm(p * 2.2 + 9.0)) - 0.5;
  // big plates, each tilted its own way, and finer cracks inside some of them
  vec3 a = shards(p * vec2(2.9, 2.5) + warp * 0.22), b = shards(p * 9.0 + a.y * 13.0 + warp * 0.5);
  vec2 bend = vec2(cos(a.y * 6.28), sin(a.y * 6.28)) * 0.05;                                      // each plate shows the inside a little displaced
  float depth = fbm((p + bend) * 1.8 + 4.0), veins = fbm((p + bend) * vec2(3.0, 9.0) + a.y * 5.0);
  vec3 c = mix(vec3(0.012, 0.075, 0.150), vec3(0.120, 0.375, 0.560), depth * 0.9 + a.z * 0.55);
  c += vec3(0.24, 0.50, 0.64) * fl.x * pow(fl.y, 1.5) * 1.05;                                       // the flames, still in there
  c += vec3(0.30, 0.48, 0.58) * smoothstep(0.52, 0.80, veins) * 0.30;
  c += vec3(0.62, 0.84, 0.95) * smoothstep(0.24, 0.62, a.z) * 0.42;                                // the edge of a plate that faces the light
  float line = 1.0 - smoothstep(0.0, 0.011, a.x), halo = 1.0 - smoothstep(0.0, 0.075, a.x);
  c = mix(c, vec3(0.90, 0.97, 1.0), line * (0.45 + 0.45 * noise(p * 14.0)));
  c += vec3(0.50, 0.70, 0.80) * halo * halo * 0.16;
  c += vec3(0.62, 0.84, 0.94) * (1.0 - smoothstep(0.0, 0.022, b.x)) * 0.24 * step(0.55, a.y);
  float spark = noise(p * 210.0 + floor(uT * 5.0) * 17.0); c += vec3(0.9, 0.98, 1.0) * smoothstep(0.965, 0.995, spark) * 0.8;
  float rim = min(min(uv.x, 1.0 - uv.x) * aspect, min(uv.y, 1.0 - uv.y));
  float grow = (fbm(p * 5.0) - 0.42) * 0.42 + abs(a.z) * 0.10, frost = smoothstep(0.27, 0.0, rim - grow);
  frost *= 0.62 + 0.38 * fbm(p * 30.0) + 0.25 * (1.0 - smoothstep(0.0, 0.05, b.x));
  c = mix(c, vec3(0.88, 0.96, 1.0), clamp(frost, 0.0, 1.0) * 0.78);
  float mist = fbm(p * vec2(1.1, 2.2) + vec2(uT * 0.07, uT * 0.02)) * smoothstep(0.75, 0.0, uv.y);
  return c + vec3(0.66, 0.82, 0.90) * mist * 0.30;
}
void main(){
  vec2 uv = v; float aspect = uR.x / uR.y, m = 0.0, rim = 0.0;
  vec2 hot = fire(uv, uT, uFire), still = fire(uv, uTf, uFire);
  // behind the flames the air itself glows
  float glow = uFire * smoothstep(1.25, 0.0, uv.y - uFire * 0.25);
  vec3 warm = vec3(0.32, 0.030, 0.006) * glow; float wa = clamp(glow * 0.9, 0.0, 1.0);
  warm = mix(warm, firePalette(hot.y), hot.x); wa = max(wa, hot.x);
  if (uSplit > 0.5) {
    wa = 1.0;                                                                                    // nothing shows through until the middle opens
    float e = uX + (fbm(vec2(uv.y * 5.0, uT * 1.9)) - 0.47) * 0.16 + (noise(vec2(uv.y * 34.0, uT * 7.0)) - 0.5) * 0.018;
    m = smoothstep(e - 0.003, e + 0.003, uv.x);
    rim = exp(-abs(uv.x - e) * 52.0) * (0.75 + 0.25 * noise(vec2(uv.y * 20.0, uT * 9.0)));
  } else if (uIce > 0.0) {
    vec2 p = uv * vec2(aspect, 1.0); vec3 s = shards(p * 5.0);
    float d = length((uv - vec2(0.5, 0.42)) * vec2(aspect, 1.0)) / 1.05;                       // from the edges inwards
    float f = uIce * 1.55 - (1.0 - d) - (s.y - 0.5) * 0.34;
    m = smoothstep(0.0, 0.02, f);
    rim = smoothstep(0.16, 0.0, abs(f - 0.02)) * step(uIce, 0.995);
  }
  vec3 c = m > 0.001 ? mix(warm, ice(uv, still), m) : warm; float a = mix(wa, 1.0, m);
  c += mix(vec3(0.72, 0.93, 1.0), vec3(1.0, 0.93, 0.86), uSplit) * rim * (uSplit > 0.5 ? 1.25 : 0.75);
  a = max(a, rim);
  if (uOpen > 0.0) {
    float w = abs(uv.x - 0.5) - uOpen * 0.66 + (fbm(vec2(uv.y * 7.0, uT * 1.4)) - 0.5) * 0.10 * smoothstep(0.0, 0.06, uOpen);
    float keep = smoothstep(0.0, 0.006, w), edge = exp(-max(w, 0.0) * 46.0) * keep;
    c += vec3(1.0, 0.95, 0.9) * edge; c *= keep; a *= keep;
  }
  c *= 1.0 - 0.22 * smoothstep(0.45, 1.05, length((uv - 0.5) * vec2(1.15, 1.0)) * 1.25);
  gl_FragColor = vec4(c, a) * uGain;
}`;

class Elements {
  constructor(canvas) {
    this.cv = canvas; this.on = false;
    this.u = { fire: 0, ice: 0, split: 0, x: 0.5, open: 0, gain: 1, tf: 0 };
    const gl = this.gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl) { console.warn('fx: no WebGL; the fire and ice fall back to flat colour'); return; }
    const sh = (k, src) => { const s = gl.createShader(k); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('fx: ' + gl.getShaderInfoLog(s)); return s; };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 a; varying vec2 v; void main(){ v = (a + 1.0) * 0.5; gl_Position = vec4(a, 0.0, 1.0); }'));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, ELEMENTS_FRAG));
    gl.linkProgram(p); gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(p, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    this.loc = Object.fromEntries(['uR', 'uT', 'uTf', 'uFire', 'uIce', 'uSplit', 'uX', 'uOpen', 'uGain'].map(n => [n, gl.getUniformLocation(p, n)]));
    this.size(1120, 630);
  }
  size(w, h) { this.cv.width = w; this.cv.height = h; this.gl?.viewport(0, 0, w, h); }
  // t: seconds. A slow computer gets a smaller picture rather than a slow one
  draw(t, dt) {
    const u = this.u, live = u.gain > 0.001 && (u.fire > 0.001 || u.ice > 0 || u.split > 0);
    if (live !== this.on) { this.on = live; this.cv.style.visibility = live ? 'visible' : 'hidden'; }
    if (!live) return;
    if (!this.gl) { this.cv.style.background = u.split ? `linear-gradient(90deg,#b3260a ${u.x * 100}%,#1c5c86 0)` : u.ice > 0.5 ? '#12405f' : '#8a1c06'; this.cv.style.opacity = u.gain; return; }
    if (dt > 0) { this.avg = (this.avg ?? 0.016) * 0.94 + dt * 0.06; if (this.avg > 0.036 && this.cv.width > 560) { this.size(Math.round(this.cv.width * 0.75), Math.round(this.cv.height * 0.75)); this.avg = 0.018; } }
    const g = this.gl, l = this.loc;
    g.uniform2f(l.uR, this.cv.width, this.cv.height); g.uniform1f(l.uT, t); g.uniform1f(l.uTf, u.tf);
    g.uniform1f(l.uFire, u.fire); g.uniform1f(l.uIce, u.ice); g.uniform1f(l.uSplit, u.split); g.uniform1f(l.uX, u.x); g.uniform1f(l.uOpen, u.open); g.uniform1f(l.uGain, u.gain);
    g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
  }
}

/* motes: small lights in depth on one 2D canvas. kind 'ember' rises and flickers, 'frost' drifts down, 'point' stays
   where it is and breathes (one for each person who took part) */
const rnd = (a, b) => a + Math.random() * (b - a);
class Motes {
  constructor(canvas) { this.cv = canvas; this.c = canvas.getContext('2d'); this.list = []; this.want = { ember: 0, frost: 0 }; this.sprites = {}; }
  sprite(rgb) {
    return this.sprites[rgb] ??= (() => {
      const s = document.createElement('canvas'); s.width = s.height = 64; const c = s.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, `rgba(255,255,255,1)`); g.addColorStop(0.14, `rgba(${rgb},.95)`); g.addColorStop(0.4, `rgba(${rgb},.22)`); g.addColorStop(1, `rgba(${rgb},0)`);
      c.fillStyle = g; c.fillRect(0, 0, 64, 64); return s;
    })();
  }
  clear() { this.list = []; this.want = { ember: 0, frost: 0 }; }
  ember(anywhere) {
    const z = Math.random() ** 1.8;
    return { k: 'ember', x: rnd(-60, 1660), y: anywhere ? rnd(0, 940) : rnd(905, 1000), z, vx: rnd(-14, 14), vy: -rnd(26, 70) * (0.5 + z * 1.6), r: 2.2 + z * 9, w: rnd(0, 9), life: rnd(5, 12), t: anywhere ? rnd(0, 4) : 0, rgb: ['255,122,44', '255,160,70', '240,84,30'][Math.random() * 3 | 0] };
  }
  frost() { const z = Math.random() ** 1.6; return { k: 'frost', x: rnd(-40, 1640), y: rnd(-60, 900), z, vx: rnd(8, 34), vy: rnd(10, 34) * (0.5 + z), r: 2 + z * 7, w: rnd(0, 9), life: rnd(4, 8), t: rnd(0, 3), rgb: '168,220,248' }; }
  points(n, seed = []) {
    this.list = this.list.filter(p => p.k !== 'point');
    for (let i = 0; i < n; i++) {   // spread over the whole picture, leaving the number in the middle clear
      let x, y, tries = 0; do { x = rnd(60, 1540); y = rnd(50, 850); tries++; } while (tries < 30 && Math.abs(x - 800) < 400 && Math.abs(y - 450) < 215);
      const warm = Math.random() < 0.5;
      this.list.push({ k: 'point', x, y, z: rnd(0.25, 1), r: rnd(10, 26), w: rnd(0, 9), t: -i * (2.2 / Math.max(n, 1)), life: 1e9, vx: 0, vy: 0, rgb: warm ? '255,142,84' : '124,196,240' });
    }
  }
  draw(t, dt) {
    const c = this.c; c.clearRect(0, 0, 1600, 900);
    for (const k of ['ember', 'frost']) { let n = this.list.filter(p => p.k === k).length; while (n < this.want[k]) { this.list.push(k === 'ember' ? this.ember(n < this.want[k] - 3) : this.frost()); n++; } }
    if (!this.list.length) return;
    c.globalCompositeOperation = 'lighter';
    this.list = this.list.filter(p => {
      p.t += dt; if (p.t < 0) return true;
      p.x += (p.vx + Math.sin(t * 0.9 + p.w) * 16 * p.z) * dt; p.y += p.vy * dt;
      const a = p.k === 'point' ? Math.min(1, p.t * 1.6) * (0.55 + 0.45 * Math.sin(t * 1.3 + p.w)) : Math.min(1, p.t * 1.5) * Math.min(1, (p.life - p.t) * 0.8) * (0.55 + 0.45 * Math.sin(t * 7 + p.w * 3));
      if (a > 0) { c.globalAlpha = Math.max(0, a) * (0.35 + 0.65 * p.z); const r = p.r * 2.6; c.drawImage(this.sprite(p.rgb), p.x - r, p.y - r, r * 2, r * 2); }
      return p.t < p.life && p.y > -60 && p.y < 1010;
    });
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }
}

/* sound: made on the spot, so there is nothing to load. A browser starts it only after a key or a click, which the
   first → of the talk is. out: the master volume (S mutes it) */
const Sound = {
  ac: null, muted: false, loops: {},
  start(ac = null) {
    if (this.ac) { this.ac.resume?.(); return; }
    const A = ac || window.AudioContext; if (!A) return;
    this.ac = ac || new A();
    const lim = this.ac.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 14; lim.connect(this.ac.destination);
    this.out = this.ac.createGain(); this.out.gain.value = this.muted ? 0 : 0.9; this.out.connect(lim);
    const n = this.noise = this.ac.createBuffer(1, this.ac.sampleRate * 3, this.ac.sampleRate), d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  },
  mute(m) { this.muted = m; if (this.out) this.out.gain.setTargetAtTime(m ? 0 : 0.9, this.ac.currentTime, 0.05); },
  env(at, peak, attack, len) { const g = this.ac.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(peak, at + attack); g.gain.exponentialRampToValueAtTime(0.0001, at + len); g.connect(this.out); return g; },
  osc(type, f0, f1, at, len, to) { const o = this.ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f1, at + len); o.connect(to); o.start(at); o.stop(at + len + 0.05); },
  hiss(type, f0, f1, q, at, len, to) { const s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(); s.buffer = this.noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, at); f.frequency.exponentialRampToValueAtTime(f1, at + len); s.connect(f); f.connect(to); s.start(at, Math.random() * 2); s.stop(at + len + 0.05); },
  play(name, delay = 0) { if (!this.ac) return; const t = this.ac.currentTime + 0.01 + delay; this.kinds[name]?.call(this, t); },
  kinds: {
    boom(t) { this.osc('sine', 92, 27, t, 2.4, this.env(t, 1, 0.012, 2.9)); this.osc('triangle', 58, 24, t, 1.6, this.env(t, 0.42, 0.01, 2)); this.hiss('lowpass', 420, 50, 0.6, t, 1.4, this.env(t, 0.42, 0.006, 1.5)); },
    hit(t) { this.osc('sine', 130, 38, t, 0.8, this.env(t, 0.9, 0.006, 1)); this.hiss('lowpass', 1500, 90, 0.7, t, 0.5, this.env(t, 0.38, 0.004, 0.6)); },
    beat(t) { [[0, 0.85], [0.23, 0.6]].forEach(([d, v]) => this.osc('sine', 74, 36, t + d, 0.2, this.env(t + d, v, 0.012, 0.3))); },
    tick(t) { this.osc('sine', 1450, 1250, t, 0.03, this.env(t, 0.055, 0.002, 0.05)); },
    rise(t) { this.hiss('bandpass', 90, 900, 1.1, t, 2.6, this.env(t, 0.34, 2.3, 2.7)); this.osc('sawtooth', 32, 64, t, 2.6, this.env(t, 0.10, 2.3, 2.7)); },
    flame(t) { this.hiss('bandpass', 160, 700, 0.6, t, 0.5, this.env(t, 0.9, 0.09, 2.6)); this.hiss('lowpass', 900, 160, 0.4, t, 2.2, this.env(t, 0.55, 0.05, 2.4)); this.osc('sine', 80, 34, t, 1.2, this.env(t, 0.7, 0.02, 1.5)); },
    freeze(t) { this.hiss('highpass', 2200, 7000, 0.8, t, 1.3, this.env(t, 0.20, 0.5, 1.5)); for (let i = 0; i < 26; i++) { const d = 0.06 * i + Math.random() * 0.05; this.osc('sine', 2400 + Math.random() * 4200, 2000 + Math.random() * 2500, t + d, 0.10, this.env(t + d, 0.035 + Math.random() * 0.04, 0.002, 0.16)); } },
    crack(t) { [0, 0.045, 0.10, 0.19].forEach((d, i) => this.hiss('highpass', 1700 + i * 700, 900, 0.5, t + d, 0.10, this.env(t + d, 0.7 - i * 0.12, 0.002, 0.17))); this.osc('sine', 120, 34, t, 0.8, this.env(t, 0.75, 0.006, 1.1)); for (let i = 0; i < 16; i++) { const d = 0.08 + Math.random() * 0.7; this.osc('sine', 3000 + Math.random() * 4600, 2600, t + d, 0.12, this.env(t + d, 0.05, 0.002, 0.28)); } },
    bell(t) { [523.25, 784, 1174.7].forEach((f, i) => this.osc('sine', f, f, t + i * 0.05, 1.4, this.env(t + i * 0.05, 0.10 / (i + 1), 0.005, 1.7))); },
    zip(t) { this.hiss('bandpass', 900, 3600, 4, t, 0.75, this.env(t, 0.22, 0.10, 0.85)); },
  },
  // a low sound that stays under a scene until loop(name, false)
  loop(name, on, level = 0.16) {
    if (!this.ac) return; const l = this.loops[name], t = this.ac.currentTime;
    if (!on) { if (l) { l.g.gain.setTargetAtTime(0, t, 0.25); l.src.forEach(s => s.stop(t + 1.6)); delete this.loops[name]; } return; }
    if (l) return;
    const g = this.ac.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(level, t, 0.7); g.connect(this.out); const src = [];
    if (name === 'drone') [36.7, 55.1, 73.6].forEach((f, i) => { const o = this.ac.createOscillator(), k = this.ac.createGain(); o.type = i ? 'sine' : 'triangle'; o.frequency.value = f; o.detune.value = i * 5; k.gain.value = [1, 0.5, 0.18][i]; o.connect(k); k.connect(g); o.start(); src.push(o); });
    if (name === 'fire') { const s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(); s.buffer = this.noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = 520; s.connect(f); f.connect(g); s.start(); src.push(s); }
    if (name === 'wind') { const s = this.ac.createBufferSource(), f = this.ac.createBiquadFilter(), o = this.ac.createOscillator(), k = this.ac.createGain(); s.buffer = this.noise; s.loop = true; f.type = 'bandpass'; f.Q.value = 5; f.frequency.value = 620; o.frequency.value = 0.23; k.gain.value = 260; o.connect(k); k.connect(f.frequency); s.connect(f); f.connect(g); s.start(); o.start(); src.push(s, o); }
    this.loops[name] = { g, src };
  },
  quiet() { Object.keys(this.loops).forEach(n => this.loop(n, false)); },
  // a sudden stop: everything already sounding too
  cut() { if (!this.ac) return; const t = this.ac.currentTime, old = this.out; this.quiet(); old.gain.cancelScheduledValues(t); old.gain.setTargetAtTime(0, t, 0.02); const lim = this.ac.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 14; lim.connect(this.ac.destination); this.out = this.ac.createGain(); this.out.gain.value = this.muted ? 0 : 0.9; this.out.connect(lim); setTimeout(() => old.disconnect(), 300); },
};
