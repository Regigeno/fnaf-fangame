import * as THREE from 'three';

const VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const BLUR = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tMap;
uniform vec2 uStep;
uniform float uKnee;
vec3 tap(vec2 o) {
  vec3 c = min(texture2D(tMap, vUv + o).rgb, vec3(12.0));
  if (uKnee > 0.0) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(uKnee, uKnee + 0.8, l); }
  return c;
}
void main() {
  vec3 c = tap(vec2(0.0)) * 0.227;
  c += (tap(uStep * 1.385) + tap(-uStep * 1.385)) * 0.3162;
  c += (tap(uStep * 3.231) + tap(-uStep * 3.231)) * 0.0703;
  gl_FragColor = vec4(c, 1.0);
}`;

const FINAL = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tMap, tBloomA, tBloomB;
uniform float uTime, uFeed, uStatic, uFade, uAberr, uExposure, uVignette, uBarrel, uTear;
uniform vec3 uFlash;
uniform vec2 uRes;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }

void main() {
  vec2 c = vUv - 0.5;
  float r2 = dot(c, c);
  vec2 uv = 0.5 + c * (1.0 + uBarrel * (r2 - 0.12));
  float frame = floor(uTime * 24.0);

  if (uFeed > 0.5) {
    float line = floor(uv.y * 240.0);
    float roll = fract(uTime * 0.11);
    float bar = smoothstep(0.06, 0.0, abs(uv.y - roll));
    uv.x += (hash(vec2(line, frame)) - 0.5) * (0.0016 + 0.05 * uStatic * uStatic + bar * 0.004);
    float tear = step(0.985 - uTear * 0.3, hash(vec2(floor(uv.y * 14.0), frame)));
    uv.x += tear * (hash(vec2(frame, 7.0)) - 0.5) * 0.12 * (uStatic + uTear);
  }

  vec2 ab = c * (uAberr + 0.004 * uFeed + 0.0012);
  vec3 col = vec3(texture2D(tMap, uv + ab).r, texture2D(tMap, uv).g, texture2D(tMap, uv - ab).b);
  col += texture2D(tBloomA, uv).rgb * 0.26 + texture2D(tBloomB, uv).rgb * 0.24;
  col = aces(col * uExposure);
  col = pow(col, vec3(1.0 / 2.2));

  if (uFeed > 0.5) {
    float l = dot(col, vec3(0.3, 0.55, 0.15));
    col = mix(col, l * vec3(1.12, 0.94, 0.66), 0.45);
    col = col * 1.12 + vec3(0.028, 0.021, 0.012);
    float n = hash(floor(uv * vec2(520.0, 292.0)) + frame * 1.37);
    col = mix(col, vec3(n) * vec3(1.0, 0.92, 0.78), clamp(uStatic, 0.0, 0.95));
    col += (n - 0.5) * 0.05;
    col *= 0.86 + 0.14 * sin(uv.y * uRes.y * 1.5708);
    vec2 e = smoothstep(vec2(0.0), vec2(0.012), uv) * smoothstep(vec2(0.0), vec2(0.012), 1.0 - uv);
    col *= e.x * e.y;
  } else {
    col += (hash(gl_FragCoord.xy + frame * 3.1) - 0.5) * 0.05;
    col += vec3(0.012, 0.007, 0.003);
  }

  col *= 1.0 - uVignette * smoothstep(0.1, 0.62, r2 * 1.35);
  col += uFlash;
  gl_FragColor = vec4(col * (1.0 - uFade), 1.0);
}`;

/** Scene -> HDR target -> two-scale bloom -> film or CRT finish. */
export class Post {
  readonly u = {
    tMap: { value: null as THREE.Texture | null }, tBloomA: { value: null as THREE.Texture | null }, tBloomB: { value: null as THREE.Texture | null },
    uTime: { value: 0 }, uFeed: { value: 0 }, uStatic: { value: 0 }, uFade: { value: 0 }, uAberr: { value: 0 }, uExposure: { value: 1.15 },
    uVignette: { value: 0.85 }, uBarrel: { value: 0.1 }, uTear: { value: 0 }, uFlash: { value: new THREE.Color(0, 0, 0) }, uRes: { value: new THREE.Vector2() },
  };
  private readonly quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private readonly cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly blurU = { tMap: { value: null as THREE.Texture | null }, uStep: { value: new THREE.Vector2() }, uKnee: { value: 0 } };
  private readonly blurMat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: BLUR, uniforms: this.blurU, depthTest: false, depthWrite: false });
  private readonly finalMat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FINAL, uniforms: this.u, depthTest: false, depthWrite: false });
  private readonly main = Post.target(4, true);
  private readonly a = [Post.target(), Post.target()] as const;
  private readonly b = [Post.target(), Post.target()] as const;

  constructor(private readonly gl: THREE.WebGLRenderer) {
    this.quad.frustumCulled = false;
  }

  private static target(samples = 0, depth = false): THREE.WebGLRenderTarget {
    return new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples, depthBuffer: depth });
  }

  setSize(w: number, h: number): void {
    const s = (t: THREE.WebGLRenderTarget, k: number) => t.setSize(Math.max(2, Math.round(w * k)), Math.max(2, Math.round(h * k)));
    s(this.main, 1);
    this.a.forEach((t) => s(t, 0.25));
    this.b.forEach((t) => s(t, 0.0833));
  }

  private pass(mat: THREE.Material, to: THREE.WebGLRenderTarget | null): void {
    this.quad.material = mat;
    this.gl.setRenderTarget(to);
    this.gl.render(this.quad, this.cam);
  }

  private blur(from: THREE.WebGLRenderTarget, to: readonly [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget], knee: number): void {
    const [x, y] = to;
    this.blurU.tMap.value = from.texture;
    this.blurU.uKnee.value = knee;
    this.blurU.uStep.value.set(1 / x.width, 0);
    this.pass(this.blurMat, x);
    this.blurU.tMap.value = x.texture;
    this.blurU.uKnee.value = 0;
    this.blurU.uStep.value.set(0, 1 / x.height);
    this.pass(this.blurMat, y);
  }

  render(scene: THREE.Scene, camera: THREE.Camera): void {
    this.gl.setRenderTarget(this.main);
    this.gl.render(scene, camera);
    this.blur(this.main, this.a, 0.55);
    this.blur(this.a[1], this.b, 0);
    this.u.tMap.value = this.main.texture;
    this.u.tBloomA.value = this.a[1].texture;
    this.u.tBloomB.value = this.b[1].texture;
    this.gl.getDrawingBufferSize(this.u.uRes.value);
    this.u.uRes.value.y = Math.min(this.u.uRes.value.y, 640);
    this.pass(this.finalMat, null);
  }

  /** Maps a screen position to where the lens distortion sampled it from, for picking. */
  undistort(ndc: THREE.Vector2): THREE.Vector2 {
    const x = ndc.x / 2, y = ndc.y / 2;
    const k = 1 + this.u.uBarrel.value * (x * x + y * y - 0.12);
    return ndc.set(x * k * 2, y * k * 2);
  }
}
