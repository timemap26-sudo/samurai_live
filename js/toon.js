// Shaders: two-tone woodblock shading with rim light, ink outlines, and shadows laid flat on the ground.
import { ShaderMaterial, GLSL3, BackSide, FrontSide, DoubleSide, DataTexture, FloatType, RGBAFormat, NearestFilter, Vector3, CustomBlending, ZeroFactor, SrcColorFactor, AddEquation, EqualStencilFunc, IncrementStencilOp, KeepStencilOp } from '../vendor/three/three.min.js';
import { BONES } from './rig.js';
export const ROWS = 96;
export const U = { tiles: { value: null }, bones: { value: null }, sun: { value: new Vector3(.45, .8, .4) }, light: { value: new Vector3(1, 1, 1) }, shade: { value: new Vector3(.55, .58, .78) }, rim: { value: new Vector3(1, .95, .85) }, fog: { value: new Vector3(.8, .85, .9) }, far: { value: new Vector3(18, 90, .92) }, time: { value: 0 }, px: { value: .002 }, dusk: { value: new Vector3(.55, .55, .72) }, lamp: { value: new Vector3(0, 0, 0) }, wind: { value: 1 } };
export function boneTexture() { const d = new Float32Array(BONES * 3 * ROWS * 4), t = new DataTexture(d, BONES * 3, ROWS, RGBAFormat, FloatType); t.minFilter = t.magFilter = NearestFilter; t.needsUpdate = true; U.bones.value = t; return d; }

const HEAD = `
precision highp float; precision highp int; precision highp sampler2DArray;
uniform vec3 sun, fog, far, dusk; uniform float time, px, wind;
in vec3 onor, col; in vec2 info;
#ifdef SKIN
in vec3 bone; in vec4 inst, look; uniform highp sampler2D bones;
#endif
vec3 P, N, O;
void place() {
#ifdef SKIN
  int r = int(inst.x + .5); vec4 p = vec4(position, 1.);
  for (int k = 0; k < 3; k++) { vec4 m = mix(texelFetch(bones, ivec2(int(bone.x) * 3 + k, r), 0), texelFetch(bones, ivec2(int(bone.y) * 3 + k, r), 0), bone.z); P[k] = dot(m, p); N[k] = dot(m.xyz, normal); O[k] = dot(m.xyz, onor); }
  N = normalize(N); O = normalize(O);
#else
  P = (modelMatrix * vec4(position, 1.)).xyz; N = normalize(mat3(modelMatrix) * normal); O = normalize(mat3(modelMatrix) * onor);
  if (info.y > 4.5) { float a = dot(P.xz, vec2(.7, .5)); if (info.y > 5.5) { float k = uv.x; P += vec3(.1, .02, .22) * sin(time * 4.2 + a * 1.3 - uv.x * 5. + uv.y * 1.4) * k * wind; N = normalize(N + vec3(.0, .0, .55) * cos(time * 4.2 + a * 1.3 - uv.x * 5.) * k); } else P += vec3(.05, .015, .04) * sin(time * 1.7 + a + P.y * .8) * min(1., P.y * .3) * wind; }
#endif
}`;
const FOG = `float haze(vec3 P) { float d = distance(P, cameraPosition); float k = smoothstep(far.x, far.y, d) * far.z; return k; }`;
const VERT = `${HEAD}
out vec3 vP, vN, vC; out vec2 vU; flat out vec2 vI;
#ifdef SKIN
flat out vec4 vS, vL;
#endif
void main() { place(); vP = P; vN = N; vC = col; vU = uv; vI = info;
#ifdef SKIN
  vS = inst; vL = look; if (info.x > 3.5 && info.x < 4.5) vI.x += look.w;
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`;
const DISS = `float hash(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y), mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }`;
const FRAG = `
precision highp float; precision highp sampler2DArray; uniform sampler2DArray tiles; uniform vec3 sun, light, shade, rim, fog, far, lamp; uniform float time;
in vec3 vP, vN, vC; in vec2 vU; flat in vec2 vI; out vec4 o;
#ifdef SKIN
flat in vec4 vS, vL;
#endif
${FOG} ${DISS}
void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vP); if (!gl_FrontFacing) N = -N;
  vec3 c = vC * texture(tiles, vec3(vU, vI.x)).rgb; float mat = vI.y;
#ifdef SKIN
  if (mat < 2.5) c *= vL.rgb;
  float gone = 0.; if (vS.z > 0.) { float q = noise(vP * 9.) * .75 + noise(vP * 27.) * .25; gone = q - vS.z * 1.15; if (gone < -.08) discard; }
#endif
  float d = dot(N, sun) * .5 + .5, k = smoothstep(.47, .53, d) * .82 + smoothstep(.78, .86, d) * .18, up = N.y * .5 + .5;
  vec3 lit = mix(shade * mix(.82, 1.12, up), light, k);
  if (mat > 3.5 && mat < 4.5) lit = vec3(1.12); else lit += lamp * (.35 + .65 * up);
  vec3 h = c * lit;
  float H = max(0., dot(N, normalize(sun + V)));
  if (mat > .5 && mat < 1.5) h += (smoothstep(.93, .96, H) * .32 + .07 * smoothstep(.75, .8, H)) * light;
  if (mat > 1.5 && mat < 2.5) { float b = .5 + .5 * dot(reflect(-V, N), vec3(.2, .9, -.3)); h = h * (.62 + .6 * smoothstep(.3, .75, b)) + smoothstep(.86, .9, H) * .55 * light; }
  float f = pow(1. - max(0., dot(N, V)), 3.2); h += rim * smoothstep(.32, .5, f) * .42 * (mat > 3.5 ? 0. : 1.) * (.35 + .65 * k);
#ifdef SKIN
  h = mix(h, vec3(1., .97, .9), vS.y);
  if (vS.z > 0.) h = mix(vec3(1., .45, .12) * 1.3, h, smoothstep(-.02, .08, gone));
#endif
  o = vec4(mix(h, fog, haze(vP)), 1.);
}`;
const LINE_V = `${HEAD} uniform float width; ${FOG} out float vF; out vec3 vP;
#ifdef SKIN
flat out float vD;
#endif
void main() { place(); float d = distance(P, cameraPosition); float w = width * px * clamp(d, 1.5, 26.);
#ifdef SKIN
  vD = inst.z;
#endif
  P += O * w; vF = haze(P); vP = P; gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`;
const LINE_F = `precision highp float; uniform vec3 fog; in float vF; in vec3 vP; out vec4 o;
#ifdef SKIN
flat in float vD;
#endif
${DISS} void main() {
#ifdef SKIN
  if (vD > 0. && noise(vP * 9.) * .75 + noise(vP * 27.) * .25 - vD * 1.15 < 0.) discard;
#endif
  o = vec4(mix(vec3(.075, .06, .105), fog, min(1., vF * 1.15)), 1.); }`;
const CAST_V = `${HEAD} ${FOG} out float vF; void main() { place(); float h = max(0., P.y); P.xz -= sun.xz / max(.35, sun.y) * h; P.y = .014;
  vF = haze(P);
#ifdef SKIN
  vF = max(vF, inst.z);
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`;
const CAST_F = `precision highp float; uniform vec3 dusk; in float vF; out vec4 o; void main() { o = vec4(mix(dusk, vec3(1.), min(1., vF)), 1.); }`;

const make = (skin, v, f, extra = {}) => { const { uniforms, ...o } = extra; return new ShaderMaterial({ glslVersion: GLSL3, uniforms: { ...U, ...uniforms }, vertexShader: v, fragmentShader: f, defines: skin ? { SKIN: 1 } : {}, ...o }); };
export const toon = skin => make(skin, VERT, FRAG, { side: FrontSide });
export const line = (skin, w) => make(skin, LINE_V, LINE_F, { side: BackSide, uniforms: { width: { value: w } } });
export const cast = skin => make(skin, CAST_V, CAST_F, { side: DoubleSide, depthWrite: false, transparent: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: ZeroFactor, blendDst: SrcColorFactor, stencilWrite: true, stencilRef: 0, stencilFunc: EqualStencilFunc, stencilFail: KeepStencilOp, stencilZFail: KeepStencilOp, stencilZPass: IncrementStencilOp, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
