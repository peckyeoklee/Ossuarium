export type Vec2 = { x: number; y: number };
export type Vec3 = { x: number; y: number; z: number };

export interface Solid {
  partId: string;
  label: string;
  tint: string;
  faces: { poly: Vec3[]; front?: boolean }[];
  /** Strokes in the face's 0..1 space: x runs left to right and y top to bottom, as the face is seen from outside with y up. */
  art?: { face: number; strokes: Vec2[][] };
}

export interface View {
  yaw: number;
  pitch: number;
}

type Rgb = [number, number, number];

interface MeshFace {
  key: string;
  poly: Vec3[];
  normal: Vec3;
  colour: Rgb;
  art: Vec3[][];
}

export interface Mesh {
  faces: MeshFace[];
  centre: Vec3;
  radius: number;
}

export interface Painted {
  key: string;
  points: Vec2[];
  fill: string;
  /** how much light the face gets, 0.6 (shaded) to 1 (lit). */
  light: number;
  art: Vec2[][];
}

const PAPER: Rgb = [255, 253, 247];
const TINT = 0.4;
const AMBIENT = 0.6;
const DIFFUSE = 0.4;
const FILL = 0.9;
const DOWN: Vec3 = { x: 0, y: -1, z: 0 };
const RIGHT: Vec3 = { x: 1, y: 0, z: 0 };

const v3 = (x: number, y: number, z: number): Vec3 => ({ x, y, z });
const add = (a: Vec3, b: Vec3) => v3(a.x + b.x, a.y + b.y, a.z + b.z);
const sub = (a: Vec3, b: Vec3) => v3(a.x - b.x, a.y - b.y, a.z - b.z);
const scale = (a: Vec3, k: number) => v3(a.x * k, a.y * k, a.z * k);
const dot = (a: Vec3, b: Vec3) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Vec3, b: Vec3) => v3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
const unit = (a: Vec3) => scale(a, 1 / Math.sqrt(dot(a, a)));

const LIGHT = unit(v3(-0.45, 0.6, 0.66));

function newell(poly: readonly Vec3[]): Vec3 {
  return poly.reduce((n, p, i) => {
    const q = poly[(i + 1) % poly.length]!;
    return add(n, v3((p.y - q.y) * (p.z + q.z), (p.z - q.z) * (p.x + q.x), (p.x - q.x) * (p.y + q.y)));
  }, v3(0, 0, 0));
}

function rgb(hex: string): Rgb {
  const h = hex.replace("#", "");
  const full = h.length === 3 ? [...h].map((c) => c + c).join("") : h;
  const n = Number.parseInt(full, 16);
  return /^[0-9a-f]{6}$/i.test(full) ? [(n >> 16) & 255, (n >> 8) & 255, n & 255] : PAPER;
}

const blend = (tint: string): Rgb => {
  const t = rgb(tint);
  return [0, 1, 2].map((i) => PAPER[i]! + (t[i]! - PAPER[i]!) * TINT) as Rgb;
};

function artOn(poly: readonly Vec3[], normal: Vec3, strokes: readonly Vec2[][]): Vec3[][] {
  const down = sub(DOWN, scale(normal, dot(DOWN, normal)));
  const v = dot(down, down) > 1e-12 ? unit(down) : unit(cross(RIGHT, normal));
  const u = cross(normal, v);
  const o = poly[0]!;
  const us = poly.map((p) => dot(sub(p, o), u));
  const vs = poly.map((p) => dot(sub(p, o), v));
  const [u0, u1, v0, v1] = [Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)];
  return strokes.map((stroke) =>
    stroke.map((q) => add(o, add(scale(u, u0 + q.x * (u1 - u0)), scale(v, v0 + q.y * (v1 - v0))))),
  );
}

export function meshOf(solids: readonly Solid[]): Mesh {
  const points = solids.flatMap((s) => s.faces.flatMap((f) => f.poly));
  const range = (k: "x" | "y" | "z") => [Math.min(...points.map((p) => p[k])), Math.max(...points.map((p) => p[k]))];
  const [x0, x1] = range("x");
  const [y0, y1] = range("y");
  const [z0, z1] = range("z");
  const centre = points.length > 0 ? v3((x0! + x1!) / 2, (y0! + y1!) / 2, (z0! + z1!) / 2) : v3(0, 0, 0);
  const radius = Math.max(1e-9, ...points.map((p) => Math.sqrt(dot(sub(p, centre), sub(p, centre)))));
  const faces = solids.flatMap((s) =>
    s.faces.map((f, i): MeshFace => {
      const normal = unit(newell(f.poly));
      return {
        key: `${s.partId}:${i}`,
        poly: f.poly,
        normal,
        colour: blend(s.tint),
        art: s.art?.face === i ? artOn(f.poly, normal, s.art.strokes) : [],
      };
    }),
  );
  return { faces, centre, radius };
}

function turn(p: Vec3, { yaw, pitch }: View): Vec3 {
  const x = p.x * Math.cos(yaw) + p.z * Math.sin(yaw);
  const z = -p.x * Math.sin(yaw) + p.z * Math.cos(yaw);
  return v3(x, p.y * Math.cos(pitch) - z * Math.sin(pitch), p.y * Math.sin(pitch) + z * Math.cos(pitch));
}

interface Placed {
  key: string;
  points: Vec3[];
  normal: Vec3;
  offset: number;
  depth: number;
  screen: Vec2[];
  fill: string;
  light: number;
  art: Vec2[][];
}

/** Riso faces: lit faces are paper (--face), faces turned from the light are --shade. Tints stay in `fill` for the maths. */
export const risoFill = (light: number): string => (light >= 0.8 ? "var(--face)" : "var(--shade)");

function overlap(a: readonly Vec2[], b: readonly Vec2[], tol: number): boolean {
  const axes = [a, b].flatMap((poly) =>
    poly.map((p, i) => {
      const q = poly[(i + 1) % poly.length]!;
      return { x: p.y - q.y, y: q.x - p.x };
    }),
  );
  return axes.every((axis) => {
    const len = Math.hypot(axis.x, axis.y);
    if (len === 0) return true;
    const along = (ps: readonly Vec2[]) => ps.map((p) => (p.x * axis.x + p.y * axis.y) / len);
    const pa = along(a);
    const pb = along(b);
    return Math.min(Math.max(...pa), Math.max(...pb)) - Math.max(Math.min(...pa), Math.min(...pb)) > tol;
  });
}

const side = (p: Vec3, of: Placed) => dot(of.normal, p) - of.offset;

function behind(a: Placed, b: Placed, tol: number): boolean {
  return a.points.every((p) => side(p, b) <= tol) || b.points.every((p) => side(p, a) >= -tol);
}

function painterOrder(faces: Placed[], tol: number, tolPx: number): Placed[] {
  const sorted = [...faces].sort((a, b) => a.depth - b.depth);
  const after = sorted.map(() => [] as number[]);
  const waiting = sorted.map(() => 0);
  sorted.forEach((a, i) =>
    sorted.slice(i + 1).forEach((b, k) => {
      const j = i + 1 + k;
      if (!overlap(a.screen, b.screen, tolPx)) return;
      const ab = behind(a, b, tol);
      const ba = behind(b, a, tol);
      if (ab === ba) return;
      const [first, second] = ab ? [i, j] : [j, i];
      after[first]!.push(second);
      waiting[second]!++;
    }),
  );
  const done = sorted.map(() => false);
  const out: Placed[] = [];
  while (out.length < sorted.length) {
    const ready = sorted.findIndex((_, i) => !done[i] && waiting[i] === 0);
    const next = ready >= 0 ? ready : done.indexOf(false);
    done[next] = true;
    out.push(sorted[next]!);
    for (const j of after[next]!) waiting[j]!--;
  }
  return out;
}

const shade = (c: Rgb, light: number) => `rgb(${c.map((v) => Math.round(v * light)).join(",")})`;

export function paint(mesh: Mesh, view: View, size: number): Painted[] {
  const k = (size / 2) * (FILL / mesh.radius);
  const toView = (p: Vec3) => turn(sub(p, mesh.centre), view);
  const toScreen = (p: Vec3): Vec2 => ({ x: size / 2 + k * p.x, y: size / 2 - k * p.y });
  const placed = mesh.faces.flatMap((f): Placed[] => {
    const normal = turn(f.normal, view);
    if (!(normal.z > 1e-9)) return [];
    const points = f.poly.map(toView);
    return [
      {
        key: f.key,
        points,
        normal,
        offset: dot(normal, points[0]!),
        depth: points.reduce((s, p) => s + p.z, 0) / points.length,
        screen: points.map(toScreen),
        fill: shade(f.colour, AMBIENT + DIFFUSE * Math.max(0, dot(normal, LIGHT))),
        light: AMBIENT + DIFFUSE * Math.max(0, dot(normal, LIGHT)),
        art: f.art.map((stroke) => stroke.map((p) => toScreen(toView(p)))),
      },
    ];
  });
  return painterOrder(placed, mesh.radius * 1e-6, size * 1e-6).map(({ key, screen, fill, light, art }) => ({ key, points: screen, fill, light, art }));
}
