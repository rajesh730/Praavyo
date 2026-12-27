// Shared by all lessons: easing, light, glass, the background and the camera.
import {
  ACESFilmicToneMapping, AmbientLight, BackSide, Color, DirectionalLight, Mesh, MeshBasicMaterial, BoxGeometry, PerspectiveCamera, PMREMGenerator,
  Scene, ShaderMaterial, SphereGeometry, Vector2, Vector3, WebGLRenderer,
} from "./three.js";

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, x) => a + (b - a) * x;
/** 0 before `a`, 1 after `b`, soft at both ends. */
export const ramp = (t, a, b) => { const x = clamp((t - a) / (b - a)); return x * x * x * (x * (x * 6 - 15) + 10); };
/** Up and down again between `a` and `b`. */
export const bump = (x, a, b) => (x <= a || x >= b ? 0 : Math.sin((Math.PI * (x - a)) / (b - a)) ** 2);
/** Shown from `a` to `b`, with a short fade. */
export const shown = (t, a, b, fade = 0.45) => clamp((t - a) / fade) * clamp((b - t) / fade);
/** The same numbers on every device. */
export const dice = (seed) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };

/** When each line is said: `lengths` are the seconds of its recording. */
export function timesOf(words, lengths, { before = 0.9, between = 0.55, after = 2.6 } = {}) {
  let at = before;
  const lines = words.says.map((line, i) => { const from = at; const to = from + lengths[i]; at = to + between; return { ...line, from, to }; });
  return { lines, cue: Object.fromEntries(lines.map(({ id, from, to }) => [id, { from, to, long: to - from }])), seconds: at - between + after };
}

/** Clear skin with a bright rim: what is inside shows. */
export const glass = (color, { rim = 2.2, base = 0.05, strong = 0.8, beat = null } = {}) => new ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { color: { value: new Color(color) }, show: { value: 1 }, rim: { value: rim }, base: { value: base }, strong: { value: strong }, ...(beat || { pull: { value: new Vector2() }, low: { value: new Vector3() }, high: { value: new Vector3() } }) },
  vertexShader: `attribute vec2 beat; uniform vec2 pull; uniform vec3 low; uniform vec3 high; varying vec3 n; varying vec3 v;
    void main(){ vec3 p = position; ${beat ? "p += (low - p) * beat.x * pull.x + (high - p) * beat.y * pull.y;" : ""}
    vec4 q = modelViewMatrix * vec4(p, 1.0); n = normalMatrix * normal; v = -q.xyz; gl_Position = projectionMatrix * q; }`,
  fragmentShader: `uniform vec3 color; uniform float show; uniform float rim; uniform float base; uniform float strong; varying vec3 n; varying vec3 v;
    void main(){ float edge = pow(1.0 - abs(dot(normalize(n), normalize(v))), rim); gl_FragColor = vec4(color * (0.7 + edge * 0.6), (base + strong * edge) * show); 
    #include <colorspace_fragment>
    }`,
});

/** The picture's frame: a camera on an arm, soft studio light and a painted background. */
export function makeStage(canvas) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new Scene();
  const camera = new PerspectiveCamera(34, 9 / 16, 0.1, 400);

  // Soft boxes around the subject, only seen as reflections.
  const room = new Scene();
  const lamp = (color, power, at, size) => { const box = new Mesh(new BoxGeometry(...size), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power) })); box.position.set(...at); room.add(box); };
  room.add(new Mesh(new SphereGeometry(20, 16, 12), new MeshBasicMaterial({ color: "#1c1430", side: BackSide })));
  lamp("#fff1e0", 9, [-6, 7, 6], [5, 4, 0.4]);
  lamp("#9cc4ff", 6, [8, 2, 3], [0.4, 8, 4]);
  lamp("#ff9d7a", 3, [0, -8, 4], [8, 0.4, 5]);
  const maker = new PMREMGenerator(renderer);
  scene.environment = maker.fromScene(room, 0.05).texture;
  scene.environmentIntensity = 0.55;
  const key = new DirectionalLight("#fff0dd", 2.1);
  key.position.set(-4, 6, 8);
  const back = new DirectionalLight("#7fb2ff", 1.7);
  back.position.set(6, 3, -6);
  scene.add(key, back, new AmbientLight("#ffd9d9", 0.35));

  const paint = new ShaderMaterial({
    side: BackSide, depthWrite: false, depthTest: false,
    uniforms: { inner: { value: new Color() }, outer: { value: new Color() }, size: { value: new Vector2(1, 1) }, middle: { value: new Vector2(0.5, 0.58) } },
    vertexShader: "void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 inner; uniform vec3 outer; uniform vec2 size; uniform vec2 middle;
      float grain(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ vec2 q = gl_FragCoord.xy / size - middle; q.x *= size.x / size.y; float d = smoothstep(0.0, 0.72, length(q));
      gl_FragColor = vec4(mix(inner, outer, d) + (grain(gl_FragCoord.xy) - 0.5) * 0.006, 1.0);
      #include <colorspace_fragment>
      }`,
  });
  const sky = new Mesh(new SphereGeometry(200, 16, 12), paint);
  sky.renderOrder = -10;
  sky.frustumCulled = false;
  scene.add(sky);

  const spot = new Vector3();
  return {
    renderer, scene, camera, paint,
    size(wide, high, dots) {
      renderer.setPixelRatio(dots);
      renderer.setSize(wide, high, false);
      camera.aspect = wide / high;
      // Taller than 9:16: show more above and below, never less at the sides.
      camera.fov = (Math.atan(Math.tan((34 * Math.PI) / 360) * Math.max(1, (9 / 16) / camera.aspect)) * 360) / Math.PI;
      // The words stand below, so the subject stands a little above the middle.
      camera.setViewOffset(wide, high, 0, high * 0.075, wide, high);
      paint.uniforms.size.value.set(renderer.domElement.width, renderer.domElement.height);
    },
    look({ at, far, yaw = 0, pitch = 0 }) {
      spot.set(...at);
      camera.position.set(at[0] + Math.sin(yaw) * Math.cos(pitch) * far, at[1] + Math.sin(pitch) * far, at[2] + Math.cos(yaw) * Math.cos(pitch) * far);
      camera.lookAt(spot);
      sky.position.copy(camera.position);
    },
    /** A place in the scene as parts of the picture, 0 to 1. */
    onPicture(point) { const p = spot.copy(point).project(camera); return [(p.x + 1) / 2, (1 - p.y) / 2]; },
  };
}

/** Between the camera places in `keys`, each { t, at, far, yaw, pitch }. */
export function cameraAt(keys, t) {
  const next = keys.findIndex((key) => key.t > t);
  if (next === 0) return keys[0];
  if (next < 0) return keys[keys.length - 1];
  const a = keys[next - 1];
  const b = keys[next];
  const x = ramp(t, a.t, b.t);
  return { at: a.at.map((v, i) => mix(v, b.at[i], x)), far: Math.exp(mix(Math.log(a.far), Math.log(b.far), x)), yaw: mix(a.yaw || 0, b.yaw || 0, x), pitch: mix(a.pitch || 0, b.pitch || 0, x) };
}
