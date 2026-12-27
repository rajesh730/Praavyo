// Soft living shapes from a few balls and tubes that melt together, turned into one mesh.
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, Vector3 } from "./three.js";

const SOFT = 6;

/** An egg: `r` its three half sizes, `turn` its tilt around the line of sight. */
export const ball = (at, r, color, { turn = 0, ...more } = {}) => {
  const [x, y, z] = at;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const least = Math.min(...r);
  return { ...more, color: new Color(color), reach: [at.map((v) => v - Math.max(...r)), at.map((v) => v + Math.max(...r))], far(px, py, pz) {
    const dx = px - x;
    const dy = py - y;
    const a = (dx * cos + dy * sin) / r[0];
    const b = (dy * cos - dx * sin) / r[1];
    const c = (pz - z) / r[2];
    const one = Math.hypot(a, b, c);
    if (one < 1e-4) return -least;
    return (one * (one - 1)) / Math.hypot(a / r[0], b / r[1], c / r[2]);
  } };
};

/** A tube through `points`, thick `from` to `to`. `open`: its end is cut and hollow, like a vessel. */
export const tube = (points, from, to, color, { open = false, bend = 6, ...more } = {}) => {
  const line = new CatmullRomCurve3(points.map((p) => new Vector3(...p))).getPoints((points.length - 1) * bend);
  const count = line.length - 1;
  const thick = line.map((_, i) => from + ((to - from) * i) / count);
  const end = line[count];
  const way = end.clone().sub(line[count - 1]).normalize();
  const segment = (px, py, pz, a, b, ra, rb) => {
    const bx = b.x - a.x; const by = b.y - a.y; const bz = b.z - a.z;
    const qx = px - a.x; const qy = py - a.y; const qz = pz - a.z;
    const h = Math.min(1, Math.max(0, (qx * bx + qy * by + qz * bz) / (bx * bx + by * by + bz * bz)));
    return Math.hypot(qx - bx * h, qy - by * h, qz - bz * h) - ra - (rb - ra) * h;
  };
  const most = Math.max(from, to);
  const back = end.clone().addScaledVector(way, -1.6 * to);
  const front = end.clone().addScaledVector(way, to);
  return {
    ...more, color: new Color(color),
    reach: [["x", "y", "z"].map((k) => Math.min(...line.map((p) => p[k])) - most), ["x", "y", "z"].map((k) => Math.max(...line.map((p) => p[k])) + most)],
    far(px, py, pz) {
      let near = Infinity;
      for (let i = 0; i < count; i += 1) near = Math.min(near, segment(px, py, pz, line[i], line[i + 1], thick[i], thick[i + 1]));
      if (open && Math.hypot(px - end.x, py - end.y, pz - end.z) < 3 * to) near = Math.max(near, (px - end.x) * way.x + (py - end.y) * way.y + (pz - end.z) * way.z);
      return near;
    },
    hole: open && to > 0.13 ? (px, py, pz) => segment(px, py, pz, back, front, to * 0.66, to * 0.66) : null,
  };
};

/** How far a point is from the skin of all `parts` together: below 0 is inside. */
export function fieldOf(parts, melt) {
  const each = new Float64Array(parts.length);
  const holes = parts.filter((part) => part.hole);
  const at = (x, y, z, share) => {
    let near = Infinity;
    for (let i = 0; i < parts.length; i += 1) { each[i] = parts[i].far(x, y, z); if (each[i] < near) near = each[i]; }
    let sum = 0;
    for (let i = 0; i < parts.length; i += 1) {
      const over = (each[i] - near) / melt;
      const w = over < SOFT ? Math.exp(-over) : 0;
      sum += w;
      if (share) share[i] = w;
    }
    if (share) for (let i = 0; i < parts.length; i += 1) share[i] /= sum;
    let far = near - melt * Math.log(sum);
    for (const part of holes) far = Math.max(far, -part.hole(x, y, z));
    return far;
  };
  return { at, holes };
}

/** One smooth mesh of `parts`. `step`: the size of its grid. `squeeze` of a part (0 to 1) says how much it moves with a beat, `lead` whether it goes first. */
export function meltTogether(parts, { step, melt }) {
  const { at, holes } = fieldOf(parts, melt);
  const low = [0, 1, 2].map((k) => Math.min(...parts.map(({ reach }) => reach[0][k])) - step * 2.3);
  const size = [0, 1, 2].map((k) => Math.ceil((Math.max(...parts.map(({ reach }) => reach[1][k])) + step * 2.3 - low[k]) / step) + 1);
  const [nx, ny, nz] = size;
  const values = new Float32Array(nx * ny * nz);
  const put = (i, j, k) => i + nx * (j + ny * k);
  // Every fourth point first: far from the skin the rest need not be worked out.
  const JUMP = 4;
  for (let k0 = 0; k0 < nz; k0 += JUMP) for (let j0 = 0; j0 < ny; j0 += JUMP) for (let i0 = 0; i0 < nx; i0 += JUMP) {
    const half = (JUMP - 1) / 2;
    const middle = at(low[0] + (i0 + half) * step, low[1] + (j0 + half) * step, low[2] + (k0 + half) * step);
    const skip = Math.abs(middle) > step * JUMP * 1.6;
    for (let k = k0; k < Math.min(nz, k0 + JUMP); k += 1) for (let j = j0; j < Math.min(ny, j0 + JUMP); j += 1) for (let i = i0; i < Math.min(nx, i0 + JUMP); i += 1) {
      values[put(i, j, k)] = skip ? middle : at(low[0] + i * step, low[1] + j * step, low[2] + k * step);
    }
  }
  const place = new Int32Array(values.length).fill(-1);
  const points = [];
  const faces = [];
  const corners = [];
  for (let c = 0; c < 8; c += 1) corners.push([c & 1, (c >> 1) & 1, c >> 2]);
  const edges = [];
  for (let a = 0; a < 8; a += 1) for (const bit of [1, 2, 4]) if (!(a & bit)) edges.push([a, a | bit]);
  for (let k = 0; k < nz - 1; k += 1) for (let j = 0; j < ny - 1; j += 1) for (let i = 0; i < nx - 1; i += 1) {
    const v = corners.map(([a, b, c]) => values[put(i + a, j + b, k + c)]);
    const inside = v.filter((one) => one < 0).length;
    if (!inside || inside === 8) continue;
    let x = 0; let y = 0; let z = 0; let n = 0;
    for (const [a, b] of edges) {
      if ((v[a] < 0) === (v[b] < 0)) continue;
      const s = v[a] / (v[a] - v[b]);
      x += corners[a][0] + (corners[b][0] - corners[a][0]) * s;
      y += corners[a][1] + (corners[b][1] - corners[a][1]) * s;
      z += corners[a][2] + (corners[b][2] - corners[a][2]) * s;
      n += 1;
    }
    place[put(i, j, k)] = points.length / 3;
    points.push(low[0] + (i + x / n) * step, low[1] + (j + y / n) * step, low[2] + (k + z / n) * step);
  }
  const quad = (a, b, c, d, turn) => { if (turn) faces.push(a, c, b, a, d, c); else faces.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k += 1) for (let j = 1; j < ny - 1; j += 1) for (let i = 1; i < nx - 1; i += 1) {
    const here = values[put(i, j, k)] < 0;
    if (here !== values[put(i + 1, j, k)] < 0) quad(place[put(i, j - 1, k - 1)], place[put(i, j, k - 1)], place[put(i, j, k)], place[put(i, j - 1, k)], !here);
    if (here !== values[put(i, j + 1, k)] < 0) quad(place[put(i - 1, j, k - 1)], place[put(i - 1, j, k)], place[put(i, j, k)], place[put(i, j, k - 1)], !here);
    if (here !== values[put(i, j, k + 1)] < 0) quad(place[put(i - 1, j - 1, k)], place[put(i, j - 1, k)], place[put(i, j, k)], place[put(i - 1, j, k)], !here);
  }
  const count = points.length / 3;
  const normals = new Float32Array(points.length);
  const colors = new Float32Array(points.length);
  const beat = new Float32Array(count * 2);
  const share = new Float64Array(parts.length);
  const e = step * 0.6;
  for (let i = 0; i < count; i += 1) {
    const [x, y, z] = points.slice(i * 3, i * 3 + 3);
    const nx1 = at(x + e, y, z) - at(x - e, y, z);
    const ny1 = at(x, y + e, z) - at(x, y - e, z);
    const nz1 = at(x, y, z + e) - at(x, y, z - e);
    const long = Math.hypot(nx1, ny1, nz1) || 1;
    normals.set([nx1 / long, ny1 / long, nz1 / long], i * 3);
    at(x, y, z, share);
    const dark = holes.some((part) => part.hole(x, y, z) < step * 0.5) ? 0.3 : 1;
    parts.forEach((part, p) => {
      colors[i * 3] += part.color.r * share[p] * dark;
      colors[i * 3 + 1] += part.color.g * share[p] * dark;
      colors[i * 3 + 2] += part.color.b * share[p] * dark;
      beat[i * 2 + (part.lead ? 1 : 0)] += (part.squeeze || 0) * share[p];
    });
  }
  const mesh = new BufferGeometry();
  mesh.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  mesh.setAttribute("normal", new BufferAttribute(normals, 3));
  mesh.setAttribute("color", new BufferAttribute(colors, 3));
  mesh.setAttribute("beat", new BufferAttribute(beat, 2));
  mesh.setIndex(faces);
  return mesh;
}

const KINDS = [["position", Int16Array, 3], ["normal", Int8Array, 3], ["color", Uint8Array, 3], ["beat", Uint8Array, 2]];
const even = (n) => Math.ceil(n / 4) * 4;

/** Meshes as one small file: { name: mesh } in, bytes out. */
export function pack(meshes) {
  const list = [];
  const pieces = [];
  let at = 0;
  const add = (piece) => { const from = at; pieces.push([from, piece]); at = even(at + piece.byteLength); return from; };
  for (const [name, mesh] of Object.entries(meshes)) {
    const most = mesh.getAttribute("position").array.reduce((top, v) => Math.max(top, Math.abs(v)), 0);
    const count = mesh.getAttribute("position").count;
    const from = KINDS.map(([kind, Type]) => {
      const source = mesh.getAttribute(kind).array;
      const scale = { position: 32767 / most, normal: 127, color: 255, beat: 255 }[kind];
      return add(Type.from(source, (v) => Math.round((kind === "color" ? Math.sqrt(v) : v) * scale)));
    });
    const index = mesh.getIndex().array;
    const wide = count > 65535;
    list.push({ name, most, count, from, faces: index.length, wide, index: add((wide ? Uint32Array : Uint16Array).from(index)) });
  }
  const head = new TextEncoder().encode(JSON.stringify(list));
  const start = even(4 + head.length);
  const all = new Uint8Array(start + at);
  new DataView(all.buffer).setUint32(0, head.length, true);
  all.set(head, 4);
  for (const [from, piece] of pieces) all.set(new Uint8Array(piece.buffer), start + from);
  return all.buffer;
}

/** The meshes of a file made by pack(). */
export function unpack(buffer) {
  const long = new DataView(buffer).getUint32(0, true);
  const start = even(4 + long);
  return Object.fromEntries(JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, long))).map(({ name, most, count, from, faces, wide, index }) => {
    const mesh = new BufferGeometry();
    KINDS.forEach(([kind, Type, wideness], i) => {
      const stored = new Type(buffer, start + from[i], count * wideness);
      const scale = { position: most / 32767, normal: 1 / 127, color: 1 / 255, beat: 1 / 255 }[kind];
      mesh.setAttribute(kind, new BufferAttribute(Float32Array.from(stored, (v) => (kind === "color" ? (v * scale) ** 2 : v * scale)), wideness));
    });
    mesh.setIndex(new BufferAttribute(new (wide ? Uint32Array : Uint16Array)(buffer, start + index, faces), 1));
    return [name, mesh];
  }));
}
