// Jolene's penguin in 3D, inspired by her drawing.
// No libraries: the penguin is drawn by the graphics card (WebGL) from simple
// rounded shapes, with cartoon shading and ink outlines like a drawing.
//
// Interactive:  const p = createPenguin3D(el);  p.toggle('beret'); p.setBeretColor('#c56b86'); p.hop();
// Still poses:  const urls = await renderPenguinPoses(['wave', 'ball'], 320);   // PNG data URLs

const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform vec2 uRot;          // camera yaw, pitch
uniform float uDist;        // camera distance
uniform vec3 uBody, uBeret;
uniform float uShowBeret, uShowGuitar, uShowBall, uShowPad;
uniform float uHopY, uSpin, uWaddle, uBlink, uFlapL, uFlapR, uHeadYaw, uHeadTilt;
uniform vec2 uLook;
uniform float uReachL, uReachR;   // flippers swing forward to hold things          // where the eyes look, -1..1 (x right, y up)

const vec3 WHITE = vec3(1.0);
const vec3 YELLOW = vec3(0.984, 0.910, 0.235);
const vec3 YELLOW_LINE = vec3(0.70, 0.60, 0.10);
const vec3 WOOD = vec3(0.788, 0.635, 0.478);
const vec3 DARKWOOD = vec3(0.29, 0.20, 0.157);
const vec3 INK = vec3(0.075, 0.067, 0.09);
const vec3 GUITAR = vec3(0.773, 0.42, 0.525);   // berry electric guitar
const vec3 BALL = vec3(0.91, 0.51, 0.23);       // basketball orange
const vec3 PAD = vec3(0.37, 0.29, 0.49);        // game controller plum

mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

float sdEll(vec3 p, vec3 r) {
  float k0 = length(p / r), k1 = length(p / (r * r));
  return k0 * (k0 - 1.0) / k1;
}
float sdBox(vec3 p, vec3 b) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}
float sdRoundCone(vec3 p, vec3 a, vec3 b, float r1, float r2) {
  vec3 ba = b - a; float l2 = dot(ba, ba); float rr = r1 - r2; float a2 = l2 - rr * rr; float il2 = 1.0 / l2;
  vec3 pa = p - a; float y = dot(pa, ba); float z = y - l2;
  vec3 xv = pa * l2 - ba * y; float x2 = dot(xv, xv); float y2 = y * y * l2; float z2 = z * z * l2;
  float k = sign(rr) * rr * rr * x2;
  if (sign(z) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - r2;
  if (sign(y) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - r1;
  return (sqrt(x2 * a2 * il2) + y * rr) * il2 - r1;
}
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

// world point -> penguin space (hop, spin, waddle)
vec3 toPenguin(vec3 p) {
  p.y -= uHopY;
  p.xz = rot(uSpin) * p.xz;
  p.xy = rot(uWaddle) * p.xy;
  return p;
}
vec3 toHead(vec3 p) {
  vec3 h = p - vec3(0.0, 1.86, 0.06);
  h.xz = rot(uHeadYaw) * h.xz;
  h.xy = rot(uHeadTilt) * h.xy;
  return h;
}
vec3 toGuitar(vec3 p) {
  vec3 g = p - vec3(0.0, 0.58, 0.9);
  g.xy = rot(-0.7) * g.xy;
  g.yz = rot(-0.15) * g.yz;
  return g / 1.05;
}

float flipper(vec3 p, float s) {
  vec3 q = p - vec3(s * 0.62, 1.12, 0.0);
  float f = s < 0.0 ? uFlapL : uFlapR;
  float r = s < 0.0 ? uReachL : uReachR;
  q.yz = rot(r) * q.yz;              // swing forward
  q.xy = rot(s * (0.55 + f)) * q.xy; // then out to the side
  float ext = 0.16 * clamp(-r, 0.0, 1.4);  // a little longer when reaching forward to hold something
  q.y += 0.42 + ext;
  return sdEll(q, vec3(0.11, 0.48 + ext, 0.26));
}

// returns (distance, material)
// 1 body, 2 white, 3 yellow, 4 beret, 5 wood, 6 ink, 7 dark wood, 8 guitar, 9 ball, 10 controller
vec2 map(vec3 wp) {
  vec3 p = toPenguin(wp);

  float d = sdEll(p - vec3(0.0, 0.8, 0.0), vec3(0.82, 0.8, 0.78));
  d = smin(d, sdEll(p - vec3(0.0, 1.3, 0.0), vec3(0.56, 0.42, 0.52)), 0.25);
  vec3 hp = toHead(p);
  d = smin(d, sdEll(hp, vec3(0.66, 0.6, 0.62)), 0.12);
  d = smin(d, flipper(p, -1.0), 0.06);
  d = smin(d, flipper(p, 1.0), 0.06);
  d = smin(d, sdEll(p - vec3(0.0, 0.3, -0.72), vec3(0.14, 0.1, 0.24)), 0.08);
  vec2 res = vec2(d, 1.0);

  // centered white belly
  float belly = sdEll(p - vec3(0.0, 0.8, 0.5), vec3(0.5, 0.7, 0.38));
  if (belly < res.x) res = vec2(belly, 2.0);

  // sleepy eyes
  for (int i = 0; i < 2; i++) {
    float s = i == 0 ? -1.0 : 1.0;
    vec3 e = hp - vec3(s * 0.27, 0.06, 0.53);
    e.xz = rot(-s * 0.45) * e.xz;
    float ew = sdEll(e, vec3(0.13, 0.055 * uBlink + 0.006, 0.05));
    if (ew < res.x) res = vec2(ew, 2.0);
    // pupil slides toward uLook but stays inside the white of the eye
    float pu = sdEll(e - vec3(uLook.x * 0.045, uLook.y * 0.022 * uBlink, 0.03), vec3(0.085, 0.028 * uBlink + 0.004, 0.03));
    pu = max(pu, ew - 0.004);
    if (pu < res.x) res = vec2(pu, 6.0);
  }

  // beak
  float beak = sdRoundCone(hp, vec3(0.0, -0.07, 0.5), vec3(0.0, -0.32, 0.8), 0.14, 0.02);
  if (beak < res.x) res = vec2(beak, 3.0);

  // feet
  for (int i = 0; i < 2; i++) {
    float s = i == 0 ? -1.0 : 1.0;
    vec3 f = p - vec3(s * 0.3, 0.06, 0.42);
    f.xz = rot(s * 0.35) * f.xz;
    float fd = sdEll(f, vec3(0.22, 0.05, 0.36));
    if (fd < res.x) res = vec2(fd, 3.0);
  }

  // beret
  if (uShowBeret > 0.5) {
    vec3 br = hp - vec3(0.0, 0.52, 0.0);
    br.xy = rot(0.32) * br.xy;
    float bd = min(sdEll(br, vec3(0.56, 0.16, 0.54)), sdEll(br - vec3(0.0, 0.17, 0.0), vec3(0.045, 0.08, 0.045)));
    if (bd < res.x) res = vec2(bd, 4.0);
  }

  // electric guitar
  if (uShowGuitar > 0.5) {
    vec3 g = toGuitar(p);
    float gb = smin(sdEll(g, vec3(0.34, 0.3, 0.075)),
                    min(sdEll(g - vec3(-0.17, 0.3, 0.0), vec3(0.11, 0.17, 0.07)),
                        sdEll(g - vec3(0.18, 0.34, 0.0), vec3(0.11, 0.19, 0.07))), 0.08) * 1.05;
    if (gb < res.x) res = vec2(gb, 8.0);
    float guard = sdEll(g - vec3(0.03, 0.04, 0.055), vec3(0.22, 0.22, 0.03)) * 1.05;
    if (guard < res.x) res = vec2(guard, 2.0);
    float pick = min(min(sdBox(g - vec3(0.0, 0.12, 0.085), vec3(0.1, 0.022, 0.014)),
                         sdBox(g - vec3(0.0, -0.01, 0.085), vec3(0.1, 0.022, 0.014))),
                     sdBox(g - vec3(0.0, -0.14, 0.085), vec3(0.07, 0.018, 0.014))) * 1.05;
    if (pick < res.x) res = vec2(pick, 6.0);
    float knobs = min(sdEll(g - vec3(0.17, -0.08, 0.075), vec3(0.03)), sdEll(g - vec3(0.2, -0.17, 0.075), vec3(0.03))) * 1.05;
    if (knobs < res.x) res = vec2(knobs, 3.0);
    float neck = sdBox(g - vec3(0.0, 0.88, 0.02), vec3(0.04, 0.52, 0.022)) * 1.05;
    if (neck < res.x) res = vec2(neck, 5.0);
    float hs = sdBox(g - vec3(0.02, 1.5, 0.02), vec3(0.07, 0.12, 0.025)) * 1.05;
    if (hs < res.x) res = vec2(hs, 7.0);
  }

  // basketball, held in front
  if (uShowBall > 0.5) {
    float b = length(p - vec3(0.0, 0.82, 0.95)) - 0.36;
    if (b < res.x) res = vec2(b, 9.0);
  }

  // game controller
  if (uShowPad > 0.5) {
    vec3 c = p - vec3(0.0, 0.92, 0.92);
    c.yz = rot(0.35) * c.yz;
    float pad = sdBox(c, vec3(0.24, 0.08, 0.04)) - 0.04;
    pad = smin(pad, sdEll(c - vec3(-0.25, -0.08, 0.0), vec3(0.12, 0.14, 0.08)), 0.05);
    pad = smin(pad, sdEll(c - vec3(0.25, -0.08, 0.0), vec3(0.12, 0.14, 0.08)), 0.05);
    if (pad < res.x) res = vec2(pad, 10.0);
    float btn = min(length(c - vec3(0.17, 0.03, 0.08)) - 0.035, length(c - vec3(0.24, -0.03, 0.08)) - 0.035);
    if (btn < res.x) res = vec2(btn, 3.0);
    float dpad = min(sdBox(c - vec3(-0.19, 0.0, 0.08), vec3(0.055, 0.016, 0.012)), sdBox(c - vec3(-0.19, 0.0, 0.08), vec3(0.016, 0.055, 0.012)));
    if (dpad < res.x) res = vec2(dpad, 6.0);
  }
  return res;
}

vec3 calcNormal(vec3 p) {
  const vec2 k = vec2(1.0, -1.0);
  const float h = 0.0015;
  return normalize(k.xyy * map(p + k.xyy * h).x + k.yyx * map(p + k.yyx * h).x +
                   k.yxy * map(p + k.yxy * h).x + k.xxx * map(p + k.xxx * h).x);
}

float softShadow(vec3 ro, vec3 rd) {
  float res = 1.0, t = 0.03;
  for (int i = 0; i < 40; i++) {
    float h = map(ro + rd * t).x;
    res = min(res, 9.0 * h / t);
    t += clamp(h, 0.02, 0.25);
    if (res < 0.01 || t > 5.0) break;
  }
  return clamp(res, 0.0, 1.0);
}

void main() {
  vec2 uv = (2.0 * gl_FragCoord.xy - uRes) / uRes.y;
  vec3 target = vec3(0.0, 1.3, 0.0);
  float yaw = uRot.x, pitch = uRot.y;
  vec3 ro = target + uDist * vec3(cos(pitch) * sin(yaw), sin(pitch), cos(pitch) * cos(yaw));
  vec3 fw = normalize(target - ro);
  vec3 rt = normalize(cross(fw, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(rt, fw);
  vec3 rd = normalize(uv.x * rt + uv.y * up + 3.4 * fw);

  vec3 L = normalize(vec3(0.5, 0.95, 0.6));
  float t = 0.5, minD = 1e9;
  vec2 hit = vec2(-1.0);
  for (int i = 0; i < 120; i++) {
    vec2 h = map(ro + rd * t);
    minD = min(minD, h.x);
    if (h.x < 0.0008 * t) { hit = vec2(t, h.y); break; }
    t += h.x * 0.9;
    if (t > 16.0) break;
  }

  if (hit.x < 0.0) {
    if (minD < 0.022) { gl_FragColor = vec4(INK, 1.0); return; }   // ink silhouette
    if (rd.y < 0.0) {
      // soft floor shadow that fades out well before the edge of the picture
      float tg = -ro.y / rd.y;
      vec3 pg = ro + rd * tg;
      float fall = smoothstep(2.0, 0.5, length(pg.xz));
      vec2 sc = gl_FragCoord.xy / uRes * 2.0 - 1.0;
      float edge = smoothstep(1.0, 0.72, max(abs(sc.x), abs(sc.y)));
      float sh = 1.0 - softShadow(pg, L);
      float contact = smoothstep(1.2, 0.0, length(pg.xz - vec2(0.05, 0.1))) * 0.35;
      float a = clamp(sh * 0.22 + contact * 0.3, 0.0, 0.32) * fall * edge;
      gl_FragColor = vec4(vec3(0.24, 0.2, 0.3) * a, a);
      return;
    }
    gl_FragColor = vec4(0.0);
    return;
  }

  vec3 pos = ro + rd * hit.x;
  vec3 n = calcNormal(pos);
  float m = hit.y;
  vec3 col; vec3 line = INK;
  if (m < 1.5) col = uBody;
  else if (m < 2.5) col = WHITE;
  else if (m < 3.5) { col = YELLOW; line = YELLOW_LINE; }
  else if (m < 4.5) col = uBeret;
  else if (m < 5.5) col = WOOD;
  else if (m < 6.5) col = INK;
  else if (m < 7.5) col = DARKWOOD;
  else if (m < 8.5) col = GUITAR;
  else if (m < 9.5) {
    col = BALL;
    vec3 q = toPenguin(pos) - vec3(0.0, 0.82, 0.95);
    if (abs(q.x) < 0.018 || abs(q.y) < 0.018 || abs(length(q.yz - vec2(0.0, -0.36)) - 0.36) < 0.018) col = INK;
  }
  else col = PAD;

  // cartoon (toon) shading: three flat steps
  float diff = dot(n, L);
  float sh = softShadow(pos + n * 0.01, L);
  diff *= mix(0.35, 1.0, sh);
  float shade = diff > 0.55 ? 1.0 : (diff > 0.15 ? 0.82 : 0.66);
  vec3 c = col * shade;

  float spec = pow(max(dot(reflect(-L, n), -rd), 0.0), 24.0);
  c += smoothstep(0.35, 0.9, spec) * 0.08;
  c += vec3(0.07, 0.05, 0.1) * clamp(-n.y, 0.0, 1.0);

  float ndv = dot(n, -rd);
  if (ndv < 0.22 && m != 2.0) c = line;   // pen-like outline

  gl_FragColor = vec4(c, 1.0);
}`;

const UNIFORMS = ['uRes', 'uRot', 'uDist', 'uBody', 'uBeret', 'uShowBeret', 'uShowGuitar', 'uShowBall', 'uShowPad',
  'uHopY', 'uSpin', 'uWaddle', 'uBlink', 'uFlapL', 'uFlapR', 'uHeadYaw', 'uHeadTilt', 'uLook', 'uReachL', 'uReachR'];

function hexToRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
}

// Shared WebGL setup: returns draw(state) for a canvas.
function makeRenderer(canvas, preserve = false) {
  const gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, preserveDrawingBuffer: preserve });
  if (!gl) throw new Error('WebGL not supported');
  const shader = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
  const U = {};
  UNIFORMS.forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });

  return function draw(s) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.uRes, canvas.width, canvas.height);
    gl.uniform2f(U.uRot, s.yaw, s.pitch);
    gl.uniform1f(U.uDist, s.dist ?? 7.0);
    gl.uniform3fv(U.uBody, s.body);
    gl.uniform3fv(U.uBeret, s.beretC);
    gl.uniform1f(U.uShowBeret, s.beret ? 1 : 0);
    gl.uniform1f(U.uShowGuitar, s.guitar ? 1 : 0);
    gl.uniform1f(U.uShowBall, s.ball ? 1 : 0);
    gl.uniform1f(U.uShowPad, s.pad ? 1 : 0);
    gl.uniform1f(U.uHopY, s.hopY || 0);
    gl.uniform1f(U.uSpin, s.spin || 0);
    gl.uniform1f(U.uWaddle, s.waddle || 0);
    gl.uniform1f(U.uBlink, s.blink ?? 1);
    gl.uniform1f(U.uFlapL, s.flapL || 0);
    gl.uniform1f(U.uFlapR, s.flapR || 0);
    gl.uniform1f(U.uHeadYaw, s.headYaw || 0);
    gl.uniform1f(U.uHeadTilt, s.headTilt || 0);
    gl.uniform2f(U.uLook, s.lookX || 0, s.lookY || 0);
    gl.uniform1f(U.uReachL, s.reachL || 0);
    gl.uniform1f(U.uReachR, s.reachR || 0);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

const HEAD_YAW_SIGN = 1;   // flips which way the head turns toward the mouse

// ---------------- interactive penguin ----------------
export function createPenguin3D(container, opts = {}) {
  const o = { body: '#1c1a20', beretColor: '#9d84c4', beret: true, guitar: true, ...opts };

  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none;';
  container.appendChild(canvas);
  const draw = makeRenderer(canvas);

  const state = {
    body: hexToRgb(o.body), beretC: hexToRgb(o.beretColor),
    beret: o.beret, guitar: o.guitar, ball: false, pad: false,
    yaw: 0, pitch: 0.12, dist: 8.4, vYaw: 0, dragging: false,
  };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const w = container.clientWidth, h = container.clientHeight || w;
    const scale = Math.min(dpr, 900 / Math.max(w, h));
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
  }
  new ResizeObserver(resize).observe(container);
  resize();

  // drag to spin, tap to hop
  let last = null, downAt = null;
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    last = [e.clientX, e.clientY]; downAt = [e.clientX, e.clientY];
    state.dragging = true; state.vYaw = 0;
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!last) return;
    const dx = e.clientX - last[0], dy = e.clientY - last[1];
    state.vYaw = -dx * 0.01;
    state.yaw += state.vYaw;
    state.pitch = Math.min(0.75, Math.max(-0.1, state.pitch + dy * 0.006));
    last = [e.clientX, e.clientY];
  });
  const end = (e) => {
    if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) < 6) hop();
    last = null; downAt = null; state.dragging = false;
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  // eyes (and a little of the head) follow the mouse
  const look = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    const r = container.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height * 0.38;   // roughly the face
    const clamp = (v) => Math.max(-1, Math.min(1, v));
    look.tx = clamp((e.clientX - cx) / (r.width * 0.6));
    look.ty = clamp(-(e.clientY - cy) / (r.height * 0.6));
  }, { passive: true });
  document.addEventListener('pointerleave', () => { look.tx = 0; look.ty = 0; });

  let hopStart = -1;
  function hop() { if (hopStart < 0) hopStart = performance.now() / 1000; }

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let nextBlink = 2, visible = true;
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; }).observe(container);

  function frame(ms) {
    requestAnimationFrame(frame);
    if (!visible) return;
    const t = ms / 1000;
    Object.assign(state, { hopY: 0, spin: 0, waddle: 0, flapL: 0, flapR: 0, headYaw: 0, headTilt: 0, blink: 1 });
    if (!reduce) {
      state.waddle = Math.sin(t * 2.2) * 0.05;
      state.hopY = Math.abs(Math.sin(t * 2.2)) * 0.03;
      state.flapL = state.flapR = Math.sin(t * 4.4) * 0.06;
      state.headYaw = Math.sin(t * 0.7) * 0.12;
      if (t > nextBlink) { state.blink = 0.1; if (t > nextBlink + 0.13) nextBlink = t + 2.5 + Math.random() * 3; }
      if (hopStart >= 0) {
        const p = (t - hopStart) / 0.9;
        if (p >= 1) hopStart = -1;
        else {
          const lift = Math.sin(p * Math.PI);
          state.hopY += lift * 0.7; state.spin = p * Math.PI * 2;
          state.flapL += lift * 0.9; state.flapR += lift * 0.9;
        }
      }
      if (!state.dragging) { state.yaw += state.vYaw; state.vYaw *= 0.94; }
      look.x += (look.tx - look.x) * 0.12; look.y += (look.ty - look.y) * 0.12;
      // only look at the viewer's mouse when the face is turned toward them
      const facing = Math.max(0, Math.cos(state.yaw));
      state.lookX = look.x * facing; state.lookY = look.y * facing;
      state.headYaw += HEAD_YAW_SIGN * look.x * 0.28 * facing;
      state.headTilt += look.y * 0.1 * facing;
    }
    draw(state);
  }
  requestAnimationFrame(frame);

  return {
    hop,
    toggle(name, on) {
      if (!(name in { beret: 1, guitar: 1 })) return undefined;
      state[name] = on ?? !state[name];
      return state[name];
    },
    setBodyColor(c) { state.body = hexToRgb(c); },
    setBeretColor(c) { state.beretC = hexToRgb(c); },
  };
}

// ---------------- still poses ----------------
export const POSES = {
  wave:  { beret: true, flapR: 2.15, flapL: 0.05, yaw: 0.3, headTilt: 0.12, waddle: -0.04 },
  rock:  { beret: true, guitar: true, yaw: -0.35, headTilt: 0.22, flapL: 0.25, waddle: 0.06 },
  game:  { beret: true, pad: true, reachL: -1.2, reachR: -1.2, flapL: -1.05, flapR: -1.05, yaw: 0.28, pitch: 0.3, headTilt: -0.1 },
  cheer: { beret: true, flapL: 1.6, flapR: 1.6, blink: 0.12, hopY: 0.18, yaw: -0.2, headTilt: 0.05 },
  ball:  { beret: true, ball: true, reachL: -1.35, reachR: -1.35, flapL: -0.9, flapR: -0.9, yaw: -0.35, pitch: 0.16, headTilt: -0.05 },
  walk1: { beret: true, yaw: 0.9, waddle: 0.07, flapL: 0.15, flapR: -0.05 },
  walk2: { beret: true, yaw: 0.9, waddle: -0.07, flapL: -0.05, flapR: 0.15 },
  walk3: { beret: true, yaw: 0.9, waddle: 0.05, hopY: 0.06 },
};

export function renderPenguinPoses(names, size = 320, opts = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const draw = makeRenderer(canvas, true);
  const base = {
    body: hexToRgb(opts.body || '#1c1a20'), beretC: hexToRgb(opts.beretColor || '#9d84c4'),
    pitch: 0.16, dist: 6.6, beret: true,
  };
  const out = {};
  for (const name of names) {
    draw({ ...base, ...(POSES[name] || {}) });
    out[name] = canvas.toDataURL('image/png');
  }
  canvas.getContext('webgl').getExtension('WEBGL_lose_context')?.loseContext();
  return out;
}
