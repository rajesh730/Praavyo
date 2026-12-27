// A journey through your heart. Seen from the front, so its right side is on the left of the picture.
import {
  AdditiveBlending, CatmullRomCurve3, Color, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial,
  Quaternion, ShaderMaterial, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3,
} from "../../engine3d/three.js";
import { ball, fieldOf, meltTogether, tube } from "../../engine3d/blob.js";
import { bump, cameraAt, clamp, dice, glass, makeStage, mix, ramp, shown } from "../../engine3d/kit.js";

const FLESH = "#b3273a";
const DEEP = "#8f1b30";
const RED = "#d8323a";
const BLUE = "#4d63b8";
const DARK_BLOOD = "#a01450";
const BRIGHT_BLOOD = "#ff1f2d";
const FRESH_GLOW = new Color("#ff2030");
const curve = (points) => new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, "centripetal");

const VENTRICLE = { squeeze: 1 };
const ATRIUM = { squeeze: 1, lead: true };
const AORTA = [[0.05, 0.1, 0.02], [-0.12, 0.8, 0.06], [-0.04, 1.32, 0], [0.3, 1.5, -0.16], [0.62, 1.28, -0.36], [0.68, 0.75, -0.52]];
const LUNG_ARTERY = [[-0.1, 0.05, 0.42], [0.12, 0.72, 0.4], [0.3, 1.02, 0.14], [0.68, 1.1, -0.05], [1.12, 1.12, -0.12]];
const TOP_VEIN = [[-0.74, 0.35, 0], [-0.72, 0.95, -0.02], [-0.66, 1.62, -0.05]];

const heartParts = () => [
  ball([0.3, -0.45, -0.05], [0.7, 0.98, 0.66], FLESH, { turn: 0.45, ...VENTRICLE }),
  ball([-0.24, -0.36, 0.22], [0.62, 0.8, 0.5], "#bb3344", { turn: 0.55, ...VENTRICLE }),
  ball([-0.72, 0.32, 0], [0.42, 0.48, 0.42], "#c04a58", ATRIUM),
  ball([-0.42, 0.52, 0.3], [0.26, 0.2, 0.2], "#c04a58", { turn: -0.4, ...ATRIUM }),
  ball([0.4, 0.46, -0.34], [0.5, 0.4, 0.38], "#c04a58", ATRIUM),
  ball([0.72, 0.36, 0.08], [0.2, 0.28, 0.2], "#c04a58", { turn: -0.5, ...ATRIUM }),
  tube(AORTA, 0.27, 0.2, RED),
  tube([[0.68, 0.75, -0.52], [0.66, 0.1, -0.72], [0.6, -0.9, -0.74], [0.56, -1.62, -0.7]], 0.19, 0.17, RED, { open: true }),
  tube([[-0.08, 1.3, 0], [-0.2, 1.62, 0], [-0.26, 1.9, 0]], 0.12, 0.1, RED, { open: true }),
  tube([[0.12, 1.45, -0.06], [0.12, 1.7, -0.06], [0.1, 1.96, -0.06]], 0.1, 0.09, RED, { open: true }),
  tube([[0.36, 1.46, -0.18], [0.44, 1.7, -0.2], [0.5, 1.92, -0.2]], 0.1, 0.09, RED, { open: true }),
  tube(LUNG_ARTERY, 0.25, 0.16, BLUE),
  tube([[0.24, 1, 0.12], [-0.2, 1, -0.24], [-0.75, 0.98, -0.3], [-1.18, 1, -0.3]], 0.17, 0.14, BLUE, { open: true }),
  tube(TOP_VEIN, 0.23, 0.2, BLUE, { open: true }),
  tube([[-0.68, 0.1, -0.12], [-0.6, -0.8, -0.34], [-0.54, -1.6, -0.36]], 0.22, 0.2, BLUE, { open: true }),
  tube([[0.6, 0.62, -0.4], [0.95, 0.68, -0.4], [1.24, 0.74, -0.38]], 0.13, 0.11, RED, { open: true }),
  tube([[0.6, 0.36, -0.42], [0.95, 0.32, -0.42], [1.24, 0.28, -0.4]], 0.13, 0.11, RED, { open: true }),
  tube([[0.1, 0.52, -0.5], [-0.7, 0.62, -0.52], [-1.24, 0.66, -0.48]], 0.13, 0.11, RED, { open: true }),
];
const rightRooms = () => [
  ball([-0.72, 0.32, 0], [0.33, 0.39, 0.33], BLUE, ATRIUM),
  ball([-0.24, -0.34, 0.24], [0.46, 0.62, 0.34], BLUE, { turn: 0.55, ...VENTRICLE }),
  tube([[-0.62, 0.15, 0.08], [-0.4, -0.1, 0.2]], 0.17, 0.17, BLUE, VENTRICLE),
  tube([[-0.74, 0.35, 0], [-0.72, 0.95, -0.02], [-0.67, 1.44, -0.04]], 0.17, 0.15, BLUE),
  tube([[-0.68, 0.1, -0.12], [-0.6, -0.8, -0.34], [-0.55, -1.44, -0.36]], 0.16, 0.14, BLUE),
  tube([...LUNG_ARTERY.slice(0, 4), [1, 1.12, -0.1]], 0.18, 0.11, BLUE),
];
const leftRooms = () => [
  ball([0.4, 0.46, -0.34], [0.4, 0.31, 0.29], BRIGHT_BLOOD, ATRIUM),
  ball([0.32, -0.48, -0.05], [0.34, 0.66, 0.34], BRIGHT_BLOOD, { turn: 0.45, ...VENTRICLE }),
  tube([[0.38, 0.3, -0.25], [0.32, 0, -0.12]], 0.16, 0.16, BRIGHT_BLOOD, VENTRICLE),
  tube([[0.2, -0.2, 0], ...AORTA], 0.19, 0.14, BRIGHT_BLOOD),
  tube([[0.68, 0.75, -0.52], [0.66, 0.1, -0.72], [0.57, -1.46, -0.7]], 0.13, 0.12, BRIGHT_BLOOD),
  tube([[0.6, 0.62, -0.4], [1.15, 0.72, -0.38]], 0.08, 0.07, BRIGHT_BLOOD),
];

const MEET = [2.42, 0.62, 0.3];
const RIGHT_WAY = curve([[-0.64, 2.12, -0.05], [-0.68, 1.5, -0.03], [-0.73, 0.75, 0], [-0.72, 0.3, 0.02], [-0.45, -0.05, 0.18], [-0.16, -0.62, 0.3], [-0.06, -0.1, 0.4], [0.1, 0.62, 0.4], [0.3, 1.02, 0.14], [0.9, 1.12, -0.08], [1.6, 1.05, 0], MEET]);
const LEFT_WAY = curve([MEET, [1.7, 0.7, -0.2], [1.1, 0.7, -0.38], [0.45, 0.5, -0.32], [0.34, 0.1, -0.15], [0.42, -0.72, 0], [0.2, -0.2, 0], [-0.1, 0.75, 0.05], [-0.03, 1.32, 0], [0.32, 1.5, -0.16], [0.63, 1.25, -0.38], [0.68, 0.5, -0.6], [0.6, -1, -0.74], [0.3, -3.4, -0.7]]);

// The body around it, about thirty high. Each vessel: how far the blood has gone when it enters, then its way.
const VESSELS = [
  [0, [[0.05, 0.2, 0], [0.2, 1.6, -0.1], [0.65, 0.6, -0.6], [0.3, -3.4, -0.7], [0, -7, -0.7]]],
  [2, [[0.1, 1.6, 0], [0.5, 4, 0], [0.55, 6.2, 0.3], [1, 8.4, 0.6]]], [2, [[-0.1, 1.6, 0], [-0.5, 4, 0], [-0.55, 6.2, 0.3], [-1, 8.4, 0.6]]],
  [2, [[0.4, 1.6, 0], [2.6, 2.9, 0], [4.6, 1.6, 0], [5.7, -3, 0], [6.5, -7.4, 0.4]]], [2, [[-0.3, 1.6, 0], [-2.6, 2.9, 0], [-4.6, 1.6, 0], [-5.7, -3, 0], [-6.5, -7.4, 0.4]]],
  [9, [[0, -7, -0.7], [1.3, -8.6, -0.2], [1.9, -13, 0], [2, -18.6, 0], [2.1, -20.6, 0.9]]], [9, [[0, -7, -0.7], [-1.3, -8.6, -0.2], [-1.9, -13, 0], [-2, -18.6, 0], [-2.1, -20.6, 0.9]]],
  [6, [[0.2, -3.6, -0.6], [1.4, -4.2, 0], [2, -5.4, 0.2]]], [6, [[0.2, -4.2, -0.6], [-1.4, -4.8, 0], [-2, -6, 0.2]]],
];
const TO_FOOT = curve([[0.3, -3.4, -0.7], [0, -7, -0.7], [1.3, -8.6, -0.2], [1.9, -13, 0], [2, -18.6, 0], [2.1, -20.4, 0.9]]);
const FROM_FOOT = curve([[2.1, -20.4, 0.9], [2.35, -18, 0], [2.2, -13, 0], [1.4, -8.4, -0.1], [-0.3, -6.6, -0.6], [-0.5, -3, -0.4], [-0.6, -1, -0.34], [-0.72, 0.3, 0]]);

const bodyParts = () => {
  const skin = "#8fc7ff";
  const side = (s) => [
    tube([[2.8 * s, 2.7, 0], [4.7 * s, 1.6, 0], [5.7 * s, -3, 0], [6.4 * s, -6.6, 0.3]], 1.35, 0.72, skin),
    ball([6.65 * s, -7.8, 0.4], [0.85, 1.25, 0.6], skin, { turn: 0.18 * s }),
    tube([[1.8 * s, -8, 0], [1.95 * s, -13, 0], [2 * s, -19.4, 0]], 1.95, 1, skin),
    ball([2.15 * s, -20.4, 0.9], [1.05, 0.75, 1.9], skin),
  ];
  return [
    ball([0, 8.6, 0.1], [2.75, 3.2, 2.8], skin), ball([2.75, 8.3, 0], [0.4, 0.75, 0.4], skin), ball([-2.75, 8.3, 0], [0.4, 0.75, 0.4], skin),
    tube([[0, 6, 0], [0, 3, 0]], 0.95, 1.2, skin), ball([0, 0.2, -0.2], [4.1, 4.1, 2.3], skin), ball([0, -4, -0.1], [3.4, 3.8, 2.1], skin), ball([0, -7.4, -0.1], [3.5, 2.2, 2.2], skin),
    ...side(1), ...side(-1),
  ];
};
const lungParts = (s) => [ball([2.5 * s, 0.2, -0.5], [1.05, 1.75, 0.85], "#fff"), ball([2.15 * s, 1.4, -0.45], [0.75, 1.15, 0.7], "#fff"), ball([2.75 * s, -0.9, -0.5], [1.0, 1.0, 0.85], "#fff")];
const fistParts = () => {
  const skin = "#b97a55";
  return [
    ball([0, 0, -0.02], [0.62, 0.52, 0.36], skin),
    ...[-0.42, -0.14, 0.14, 0.41].map((x, i) => tube([[x, 0.36, 0], [x, 0.46 - i * 0.02, 0.26], [x * 0.98, 0.16, 0.48], [x * 0.96, -0.12, 0.4]], 0.165, 0.15, skin, { bend: 4 })),
    tube([[-0.6, -0.2, 0.08], [-0.5, -0.3, 0.42], [-0.12, -0.24, 0.6], [0.16, -0.18, 0.58]], 0.19, 0.15, skin),
    tube([[0, -0.35, -0.04], [0, -0.95, -0.08]], 0.36, 0.31, skin),
    tube([[0, -0.98, -0.08], [0, -3.4, -0.1]], 0.42, 0.5, "#24407c"),
  ];
};

/** The shapes that take long to work out. They are made once, into shapes.bin (tools/shapes.mjs). */
export const shapes = () => ({
  heart: meltTogether(heartParts(), { step: 0.052, melt: 0.045 }),
  right: meltTogether(rightRooms(), { step: 0.06, melt: 0.05 }),
  left: meltTogether(leftRooms(), { step: 0.06, melt: 0.05 }),
  fist: meltTogether(fistParts(), { step: 0.055, melt: 0.03 }),
  lung1: meltTogether(lungParts(1), { step: 0.16, melt: 0.16 }),
  lung2: meltTogether(lungParts(-1), { step: 0.16, melt: 0.16 }),
  body: meltTogether(bodyParts(), { step: 0.42, melt: 0.5 }),
});

/** `times` from timesOf(): when each line is said. `made`: the shapes. */
export function open(canvas, { cue, seconds }, made) {
  const stage = makeStage(canvas);
  const { scene, camera } = stage;
  const pull = { pull: { value: new Vector2() }, low: { value: new Vector3(0.05, -0.35, 0) }, high: { value: new Vector3(-0.1, 0.42, -0.1) } };
  const beating = (material) => {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, pull);
      shader.vertexShader = `attribute vec2 beat; uniform vec2 pull; uniform vec3 low; uniform vec3 high;\n${shader.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed += (low - transformed) * beat.x * pull.x + (high - transformed) * beat.y * pull.y;")}`;
    };
    return material;
  };

  // The heart: as it looks, as glass, and the rooms in it.
  const heart = new Group();
  scene.add(heart);
  const outside = heartParts();
  const skin = made.heart;
  const flesh = beating(new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.28, sheen: 0.3, sheenColor: new Color("#ff8f7a") }));
  // Always ready to fade, and drawn over the rooms, so that it turns to glass without a jump.
  flesh.transparent = true;
  const solid = new Mesh(skin, flesh);
  solid.renderOrder = 3;
  const shell = new Mesh(skin, glass("#ff9fae", { rim: 2, base: 0.03, strong: 0.62, beat: pull }));
  shell.renderOrder = 6;
  const room = (shape, color) => {
    const mesh = new Mesh(shape, beating(new MeshPhysicalMaterial({ color, emissive: color, emissiveIntensity: 0.28, roughness: 0.3, transparent: true, depthWrite: false })));
    mesh.renderOrder = 2;
    return mesh;
  };
  const right = room(made.right, "#6a78ff");
  const left = room(made.left, "#ff3a3f");
  heart.add(solid, shell, right, left);

  // The heart's own small vessels, laid on its skin.
  const { at: farFrom } = fieldOf(outside, 0.045);
  const onSkin = ([x, y]) => { let z = 1.6; for (let i = 0; i < 60; i += 1) { const far = farFrom(x, y, z); if (far < 0.004) break; z -= far * 0.7; } return [x, y, z + 0.004]; };
  const small = [];
  for (const [color, thick, way] of [
    ["#e8453f", 0.036, [[0.12, 0.2], [0.13, -0.15], [0.24, -0.5], [0.4, -0.85], [0.58, -1.2]]], ["#e8453f", 0.026, [[0.16, -0.25], [0.42, -0.42], [0.66, -0.52], [0.84, -0.72]]], ["#e8453f", 0.022, [[0.3, -0.64], [0.12, -0.86], [0.1, -1.05]]],
    ["#e8453f", 0.034, [[-0.3, 0.16], [-0.56, -0.02], [-0.72, -0.3], [-0.6, -0.66]]], ["#e8453f", 0.022, [[-0.6, -0.06], [-0.4, -0.36], [-0.34, -0.68], [-0.16, -0.9]]],
    ["#5a6cc0", 0.028, [[0.2, 0.14], [0.21, -0.18], [0.33, -0.52], [0.5, -0.86], [0.66, -1.12]]], ["#5a6cc0", 0.022, [[-0.64, -0.12], [-0.5, -0.44], [-0.44, -0.72]]],
  ]) {
    const line = new Mesh(new TubeGeometry(curve(way.map(onSkin)), 40, thick, 6), flesh.clone());
    line.material.vertexColors = false;
    line.material.color.set(color);
    beating(line.material);
    line.geometry.setAttribute("beat", solid.geometry.getAttribute("beat").clone());
    const count = line.geometry.getAttribute("position").count;
    const beat = line.geometry.getAttribute("beat");
    beat.array = new Float32Array(count * 2).map((_, i) => (i % 2 ? 0 : 1));
    beat.count = count;
    line.renderOrder = 3.1;
    small.push(line);
  }
  heart.add(...small);

  const fist = new Mesh(made.fist, new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.62, sheen: 0.4, sheenColor: new Color("#ffb48f") }));
  scene.add(fist);

  // Lungs, their air pipes, and the small air bags where the drop stops.
  const chest = new Group();
  scene.add(chest);
  const lung = (s) => {
    const mesh = new Mesh(made[s > 0 ? "lung1" : "lung2"], glass("#ff9ab8", { rim: 1.5, base: 0.09, strong: 0.6 }));
    mesh.renderOrder = 5;
    return mesh;
  };
  const lungs = [lung(1), lung(-1)];
  const pipe = new MeshPhysicalMaterial({ color: "#f3d6d8", roughness: 0.5, transparent: true });
  const pipes = [[[0, 4.4, -0.9], [0, 3, -0.9], [0, 2.1, -0.9]], ...[1, -1].flatMap((s) => [
    [[0, 2.15, -0.9], [0.8 * s, 1.6, -0.8], [1.8 * s, 1.1, -0.6], [2.5 * s, 0.7, -0.4]], [[1.6 * s, 1.2, -0.65], [2.1 * s, 1.7, -0.5], [2.4 * s, 2.1, -0.5]],
    [[2 * s, 1, -0.6], [2.3 * s, 0.1, -0.5], [2.8 * s, -0.9, -0.5]], [[2.2 * s, 0.4, -0.5], [2 * s, -0.4, -0.5], [2.2 * s, -1.2, -0.5]],
  ])].map((way, i) => new Mesh(new TubeGeometry(curve(way), 24, i ? 0.075 : 0.2, 8), pipe));
  chest.add(...lungs, ...pipes);
  const roll = dice(7);
  const bags = new Group();
  const bag = new SphereGeometry(1, 20, 14);
  const bagSkin = glass("#ffc2d2", { rim: 1.7, base: 0.12, strong: 0.7 });
  for (let i = 0; i < 24; i += 1) {
    const mesh = new Mesh(bag, bagSkin);
    const turn = i * 2.4;
    const up = 1 - (i / 23) * 2;
    const wide = Math.sqrt(1 - up * up) * 0.42;
    mesh.position.set(MEET[0] + 0.12 + Math.cos(turn) * wide, MEET[1] + 0.02 + up * 0.42, -0.25 + Math.sin(turn) * wide * 0.7);
    mesh.userData.size = 0.15 + roll() * 0.05;
    mesh.renderOrder = 4;
    bags.add(mesh);
  }
  scene.add(bags);
  const AIR = 46;
  const air = new InstancedMesh(new SphereGeometry(1, 10, 8), new MeshBasicMaterial({ color: "#25c4ff", transparent: true, depthWrite: false, toneMapped: false }), AIR);
  air.renderOrder = 8;
  air.frustumCulled = false;
  scene.add(air);
  const airAt = Array.from({ length: AIR }, () => [roll(), roll() * 6.28, roll() * 2 - 1, roll()]);

  // The other blood cells: small dented discs.
  const disc = new LatheGeometry([[0, 0.12], [0.35, 0.14], [0.7, 0.28], [0.95, 0.2], [1, 0], [0.95, -0.2], [0.7, -0.28], [0.35, -0.14], [0, -0.12]].map((p) => new Vector2(...p)), 14);
  const CELLS = 130;
  const cells = new InstancedMesh(disc, new MeshPhysicalMaterial({ roughness: 0.35, clearcoat: 0.5 }), CELLS);
  cells.frustumCulled = false;
  cells.renderOrder = 1;
  const cellAt = Array.from({ length: CELLS }, (_, i) => ({ red: i % 2 === 1, u: roll(), off: [roll() - 0.5, roll() - 0.5, roll() - 0.5], turn: roll() * 6 }));
  cellAt.forEach(({ red }, i) => cells.setColorAt(i, new Color(red ? "#ff2a35" : "#6a2a78")));
  scene.add(cells);

  // The drop we travel with.
  const drop = new Group();
  const outline = [];
  for (let i = 0; i <= 32; i += 1) { const a = (1 - i / 32) * Math.PI; outline.push(new Vector2(Math.max(0, 1.3 * Math.sin(a) * Math.sin(a / 2) ** 1.5), Math.cos(a) * 1.35 + 0.35)); }
  const dropSkin = new MeshPhysicalMaterial({ roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08 });
  drop.add(new Mesh(new LatheGeometry(outline, 36), dropSkin));
  const white = new MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.2 });
  const black = new MeshPhysicalMaterial({ color: "#160a14", roughness: 0.1, clearcoat: 1 });
  const round = new SphereGeometry(1, 20, 14);
  const eyes = [-1, 1].map((s) => {
    const eye = new Group();
    const ball1 = new Mesh(round, white); ball1.scale.set(0.27, 0.32, 0.16);
    const dot = new Mesh(round, black); dot.scale.set(0.14, 0.17, 0.08); dot.position.set(0, 0, 0.12);
    const shine = new Mesh(round, white); shine.scale.setScalar(0.045); shine.position.set(0.05, 0.07, 0.2);
    eye.add(ball1, dot, shine);
    eye.position.set(0.35 * s, 0.02, 0.86);
    drop.add(eye);
    return eye;
  });
  const smile = new Mesh(new TorusGeometry(0.2, 0.04, 8, 20, Math.PI), black);
  smile.rotation.z = Math.PI;
  smile.position.set(0, -0.36, 0.93);
  drop.add(smile);
  // After the rooms and before the glass, so that they never cover its face.
  drop.traverse((part) => { if (part.material) { part.material.transparent = true; part.renderOrder = 5.5; } });
  scene.add(drop);

  // The ways between the heart and the lung.
  const between = [[RIGHT_WAY, 0.8, 1, "#6a78ff"], [LEFT_WAY, 0, 0.16, "#ff3a3f"]].map(([way, a, b, color]) => {
    const line = new CatmullRomCurve3(Array.from({ length: 12 }, (_, i) => way.getPoint(mix(a, b, i / 11))));
    const mesh = new Mesh(new TubeGeometry(line, 40, 0.13, 10), glass(color, { rim: 1.2, base: 0.16, strong: 0.55 }));
    mesh.renderOrder = 3;
    scene.add(mesh);
    return mesh;
  });

  // The body, with the blood running out red and coming back blue.
  const body = new Mesh(made.body, glass("#7fb8ff", { rim: 1.8, base: 0.05, strong: 0.7 }));
  body.renderOrder = 7;
  scene.add(body);
  const flow = (color, away) => new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { color: { value: new Color(color) }, front: { value: 0 }, t: { value: 0 }, start: { value: 0 }, reach: { value: 1 }, show: { value: 1 } },
    vertexShader: "varying float u; void main(){ u = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `uniform vec3 color; uniform float front; uniform float t; uniform float start; uniform float reach; uniform float show; varying float u;
      void main(){ float d = start + u * reach; float here = ${away ? "smoothstep(d, d + 1.2, front)" : "smoothstep(24.0 - d, 25.2 - d, front)"};
      float wave = pow(0.5 + 0.5 * sin((d ${away ? "-" : "+"} t * 9.0) * 1.1), 4.0); gl_FragColor = vec4(color * (0.55 + wave * 1.5), here * show); }`,
  });
  const vessels = [true, false].flatMap((away) => VESSELS.map(([start, way]) => {
    const line = curve(way.map(([x, y, z]) => (away ? [x, y, z] : [x + (x < 0 ? -0.3 : 0.3), y, z - 0.1])));
    const mesh = new Mesh(new TubeGeometry(line, 40, 0.13, 6), flow(away ? "#ff2f3c" : "#5f7bff", away));
    mesh.material.uniforms.start.value = start;
    mesh.material.uniforms.reach.value = line.getLength();
    mesh.userData.away = away;
    mesh.renderOrder = 6;
    scene.add(mesh);
    return mesh;
  }));

  const c = cue;
  const mid = (line, x) => c[line].from + c[line].long * x;
  const inLungs = mid("lungs", 0.46);
  const wide = mid("body", 0.62);
  const home = mid("again", 0.78);
  const KEYS = [
    { t: 0, at: [0, 0.08, 0], far: 9.4, yaw: -0.18, pitch: 0.02 },
    { t: c.drop.from - 0.3, at: [0, 0.08, 0], far: 8.9, yaw: 0.12, pitch: 0.02 },
    { t: c.drop.to, at: [0, 0.15, 0], far: 9.2, yaw: -0.05, pitch: 0.04 },
    { t: mid("right", 0.05), at: [-0.2, 0.5, 0], far: 9, yaw: -0.14, pitch: 0.06 },
    { t: mid("right", 0.35), at: [-0.5, 0.95, 0], far: 6.2, yaw: -0.22, pitch: 0.08 },
    { t: mid("right", 0.85), at: [-0.3, 0.05, 0.1], far: 5.2, yaw: -0.12, pitch: 0.03 },
    { t: c.lungs.from + 0.5, at: [-0.05, -0.05, 0.1], far: 5.4, yaw: 0.02, pitch: 0 },
    { t: mid("lungs", 0.36), at: [0, 0.6, -0.2], far: 21, yaw: 0.06, pitch: 0.02 },
    { t: mid("lungs", 0.6), at: [2.42, 0.66, 0.1], far: 4.1, yaw: 0.05, pitch: 0.02 },
    { t: c.left.from - 0.2, at: [2.42, 0.64, 0.1], far: 3.7, yaw: -0.1, pitch: 0.02 },
    { t: mid("left", 0.5), at: [0.9, 0.5, -0.1], far: 6, yaw: 0.2, pitch: 0.08 },
    { t: c.left.to, at: [0.3, 0.05, 0], far: 5.4, yaw: 0.16, pitch: 0.02 },
    { t: mid("body", 0.3), at: [0.2, 0.1, 0], far: 6.2, yaw: 0.05, pitch: 0 },
    { t: wide, at: [0, -5.6, 0], far: 70, yaw: 0.12, pitch: 0.03 },
    { t: mid("again", 0.3), at: [0, -5.6, 0], far: 67, yaw: -0.12, pitch: 0.02 },
    { t: home + 0.9, at: [0, 0.1, 0], far: 9.4, yaw: -0.22, pitch: 0.03 },
    { t: seconds, at: [0, 0.1, 0], far: 8.6, yaw: 0.2, pitch: 0.03 },
  ];
  // The drop's stages: from, to, its way, and which part of it.
  const STAGES = [
    [c.drop.from + 0.2, mid("right", 0.05), curve([[0.1, -0.2, 2.4], [0.25, 0.2, 2.3], [-0.2, 1.4, 1.4], [-0.64, 2.12, -0.05]]), 0, 1],
    [mid("right", 0.05), c.lungs.from + 0.35, RIGHT_WAY, 0, 0.5],
    [c.lungs.from + 0.35, inLungs, RIGHT_WAY, 0.5, 1],
    [c.left.from - 0.1, c.body.from, LEFT_WAY, 0, 0.36],
    [mid("body", 0.12), mid("body", 0.5), LEFT_WAY, 0.36, 1],
    [mid("body", 0.5), c.again.from + 0.2, TO_FOOT, 0, 1],
    [c.again.from + 0.2, home + 0.5, FROM_FOOT, 0, 1],
  ];
  const dropAt = new Vector3();
  const ahead = new Vector3();
  const matrix = new Matrix4();
  const where = new Vector3();
  const size = new Vector3();
  const turn = new Quaternion();
  const axis = new Vector3(0.4, 1, 0.3).normalize();
  const warm = [new Color("#5a1730"), new Color("#12060f")];
  const cool = [new Color("#1d3a6e"), new Color("#060c1e")];
  const pink = [new Color("#8a3557"), new Color("#1e0a1c")];
  const blend = (target, a, b, x) => target.copy(a).lerp(b, x);

  function draw(t) {
    // A beat: the upper rooms first, then the strong lower ones.
    const beat = (t / 0.86) % 1;
    const strong = bump(beat, 0.2, 0.6);
    pull.pull.value.set(strong * 0.1, bump(beat, 0, 0.3) * 0.13);

    const grow = ramp(t, c.drop.from - 0.5, c.drop.from + 0.9);
    heart.scale.setScalar(mix(0.6, 1, grow));
    heart.position.set(mix(0.72, 0, grow), mix(0.1, 0, grow), 0);
    heart.rotation.y = mix(Math.sin(t * 0.5) * 0.16, 0, grow);
    fist.scale.setScalar(0.92);
    fist.position.set(mix(-0.78, -4.2, ramp(t, c.drop.from - 0.6, c.drop.from + 0.5)), 0.16 + Math.sin(t * 1.2) * 0.03, 0);
    fist.rotation.y = 0.22 + Math.sin(t * 0.7) * 0.12;
    fist.visible = t < c.drop.from + 0.6;

    const clear = ramp(t, c.drop.from + 0.3, c.drop.to) * (1 - ramp(t, home + 0.4, home + 1.3));
    flesh.opacity = 1 - clear;
    solid.visible = clear < 0.99;
    small.forEach((line) => { line.visible = solid.visible; line.material.opacity = 1 - clear; });
    shell.visible = clear > 0.01;
    shell.material.uniforms.show.value = clear;
    const onRight = shown(t, c.right.from, inLungs, 0.8);
    const onLeft = shown(t, c.left.from, wide, 0.8);
    right.visible = clear > 0.01; left.visible = right.visible;
    right.material.opacity = clear * (0.3 + 0.28 * onRight - 0.12 * onLeft);
    left.material.opacity = clear * (0.3 + 0.28 * onLeft - 0.12 * onRight);

    const chestShown = shown(t, c.lungs.from + 0.5, mid("left", 0.55), 0.9) * (1 - 0.75 * ramp(t, mid("lungs", 0.42), mid("lungs", 0.6))) + shown(t, mid("body", 0.42), home, 0.9) * 0.5;
    chest.visible = chestShown > 0.01;
    const breath = 1 + Math.sin(t * 1.9) * 0.025;
    lungs.forEach((mesh) => { mesh.scale.set(breath, breath, breath); mesh.material.uniforms.show.value = chestShown; });
    pipe.opacity = chestShown * 0.75;
    const bagsShown = shown(t, mid("lungs", 0.4), mid("left", 0.45), 0.7);
    bags.visible = bagsShown > 0.01;
    bagSkin.uniforms.show.value = bagsShown;
    bags.children.forEach((mesh, i) => mesh.scale.setScalar(mesh.userData.size * (1 + Math.sin(t * 1.9 + i * 0.2) * 0.06)));

    const betweenShown = shown(t, mid("right", 0.8), mid("body", 0.2), 0.8);
    between.forEach((mesh) => { mesh.visible = betweenShown > 0.01; mesh.material.uniforms.show.value = betweenShown; });

    const view = cameraAt(KEYS, t);
    stage.look(view);

    // The drop.
    const now = STAGES.findIndex(([from]) => t < from);
    const place = Math.max(0, (now < 0 ? STAGES.length : now) - 1);
    const [from, to, way, a, b] = STAGES[place];
    const x = clamp((t - from) / (to - from));
    const u = mix(a, b, x * x * (3 - 2 * x));
    way.getPoint(u, dropAt);
    way.getPoint(Math.min(1, u + 0.01), ahead);
    dropAt.y += Math.sin(t * 3.1) * 0.006 * view.far * (place === 0 || t > inLungs ? 0.4 : 0.15);
    drop.position.copy(dropAt);
    const seen = ramp(t, c.drop.from + 0.1, c.drop.from + 0.8) * (1 - ramp(t, home, home + 0.6));
    drop.visible = seen > 0.01;
    drop.scale.setScalar(clamp(view.far * 0.0235, 0.1, 1.15) * seen * (place === 0 ? 1.5 - 0.5 * x : 1));
    drop.quaternion.copy(camera.quaternion);
    const lean = ahead.sub(dropAt).applyQuaternion(turn.copy(camera.quaternion).invert());
    drop.rotateZ(clamp(-lean.x * 6 / Math.max(1, view.far / 6), -0.4, 0.4));
    drop.rotateY(clamp(lean.x * 8 / Math.max(1, view.far / 6), -0.5, 0.5));
    const fresh = ramp(t, mid("lungs", 0.66), c.lungs.to) * (1 - ramp(t, c.again.from - 0.6, c.again.from + 0.6));
    dropSkin.color.set(DARK_BLOOD).lerp(new Color(BRIGHT_BLOOD), fresh);
    dropSkin.emissive.set("#7a0f45").lerp(FRESH_GLOW, fresh);
    dropSkin.emissiveIntensity = 0.3;
    const wink = bump((t % 3.4) / 3.4, 0.9, 0.96);
    eyes.forEach((eye) => eye.scale.set(1, 1 - 0.9 * wink, 1));

    // Oxygen goes from the air bags into the drop.
    const airShown = shown(t, mid("lungs", 0.5), c.left.from + 0.2, 0.5);
    air.visible = airShown > 0.01;
    if (air.visible) {
      airAt.forEach(([start, angle, up, fast], i) => {
        const go = (start + (t - c.lungs.from) * (0.28 + fast * 0.16)) % 1;
        const away = 1 - go ** 1.5;
        where.set(MEET[0] + 0.05 + Math.cos(angle) * 0.62 * away, MEET[1] + up * 0.6 * away, MEET[2] + (Math.sin(angle) * 0.4 - 0.25) * away);
        size.setScalar(0.028 * bump(go, 0, 1) ** 0.5 * airShown);
        air.setMatrixAt(i, matrix.compose(where, turn.identity(), size));
      });
      air.instanceMatrix.needsUpdate = true;
    }

    // The other cells run all the time, faster with each beat.
    const cellsShown = clear * (1 - ramp(t, wide - 2, wide - 0.8)) ;
    cells.visible = cellsShown > 0.01;
    if (cells.visible) {
      const run = (t + strong * 0.12) * 0.075;
      cellAt.forEach(({ red, u: start, off, turn: spin }, i) => {
        const p = (start + run) % 1;
        (red ? LEFT_WAY : RIGHT_WAY).getPoint(p, where);
        const loose = 0.17 + 0.2 * bump(p, red ? 0.25 : 0.36, red ? 0.48 : 0.6);
        where.x += off[0] * loose; where.y += off[1] * loose; where.z += off[2] * loose;
        size.setScalar(0.034 * cellsShown * clamp(p * 12) * clamp((1 - p) * 12));
        cells.setMatrixAt(i, matrix.compose(where, turn.setFromAxisAngle(axis, spin + t * 1.4), size));
      });
      cells.instanceMatrix.needsUpdate = true;
    }

    const whole = shown(t, mid("body", 0.36), home + 0.2, 0.8);
    body.visible = whole > 0.01;
    body.material.uniforms.show.value = whole;
    const out = ramp(t, mid("body", 0.42), c.body.to + 0.3) * 26;
    const back = ramp(t, c.again.from - 0.1, mid("again", 0.7)) * 28;
    vessels.forEach(({ material: { uniforms }, userData: { away } }, i) => {
      vessels[i].visible = body.visible;
      uniforms.t.value = t; uniforms.show.value = whole * ramp(view.far, 22, 46); uniforms.front.value = away ? out : back;
    });

    const lungLight = shown(t, mid("lungs", 0.3), c.left.from + 0.5, 1);
    const bodyLight = shown(t, mid("body", 0.4), home + 0.4, 1);
    blend(stage.paint.uniforms.inner.value, warm[0], pink[0], lungLight).lerp(cool[0], bodyLight);
    blend(stage.paint.uniforms.outer.value, warm[1], pink[1], lungLight).lerp(cool[1], bodyLight);

    stage.renderer.render(scene, camera);

    // Words on the picture, for the page to write.
    const on = (id, point, from1, to1, shift = 0) => { const [px, py] = stage.onPicture(where.set(...point)); return { id, x: px, y: py + shift, show: shown(t, from1, to1, 0.35) }; };
    return [
      on("fist", [-0.78, 1.1, 0], 0.5, mid("fist", 0.5)), on("heart", [0.72, 1.55, 0], 0.5, mid("fist", 0.5)),
      { id: "count", x: 0.5, y: 0.13, show: shown(t, mid("fist", 0.5), c.drop.from - 0.3, 0.35), value: Math.round(100000 * ramp(t, mid("fist", 0.5), mid("fist", 0.95))) },
      on("right", [-0.95, -0.55, 0.3], mid("right", 0.55), c.lungs.from + 0.3), on("lungs", [0, 3.1, 0], mid("lungs", 0.22), mid("lungs", 0.5)),
      on("oxygen", [MEET[0], MEET[1] + 0.62, MEET[2]], mid("lungs", 0.62), c.left.from), on("left", [1.05, -0.35, 0], mid("left", 0.6), mid("body", 0.25)),
      { id: "end", x: 0.5, y: 0.72, show: shown(t, home + 1.1, seconds + 9, 0.6) },
    ];
  }
  return { draw, size: stage.size, close: () => { stage.renderer.dispose(); stage.renderer.forceContextLoss(); } };
}
