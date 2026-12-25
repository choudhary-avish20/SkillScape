import * as T from "three";
import { generate, random } from "./world";
export function terrain(seed: string) {
  const { radius, noise, props, plots } = generate(seed),
    r = random(seed + "art");
  const vertices: number[] = [],
    colors: number[] = [];
  type Point = [number, number, number];
  function face(a: Point, b: Point, c: Point, tint: string) {
    vertices.push(...a, ...b, ...c);
    const color = new T.Color(tint).multiplyScalar(0.94 + r() * 0.12).toArray();
    colors.push(...color, ...color, ...color);
  }
  const box = new T.BoxGeometry(),
    stone = new T.DodecahedronGeometry(1),
    cone = new T.ConeGeometry(1, 1, 8),
    cylinder = new T.CylinderGeometry(1, 1, 1, 10);
  function shape(
    g: T.BufferGeometry,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    angle = 0,
  ) {
    const m = new T.Matrix4()
      .makeRotationY(angle)
      .scale(new T.Vector3(w, h, d))
      .setPosition(x, y, z);
    const point = (i: number) =>
      new T.Vector3()
        .fromBufferAttribute(
          g.attributes.position,
          g.index ? g.index.getX(i) : i,
        )
        .applyMatrix4(m)
        .toArray() as Point;
    for (let i = 0; i < (g.index?.count ?? g.attributes.position.count); i += 3)
      face(point(i), point(i + 1), point(i + 2), color);
  }
  const pick = (options: string[]) => options[Math.floor(r() * options.length)];
  let last: Point[] = [];
  for (const [scale, y, jitter, color] of [
    [0, 0, 0, "#a6cf60"],
    [0.42, 0, 0, "#a6cf60"],
    [0.78, 0, 0, "#a3ce60"],
    [1, 0, 0, "#99c553"],
    [0.99, -0.42, 0.14, "#779945"],
    [0.94, -1.05, 0.26, "#bc8354"],
    [0.86, -1.74, 0.42, "#986346"],
    [0.72, -2.65, 0.65, "#826054"],
    [0.49, -3.7, 0.8, "#765555"],
    [0.28, -4.5, 0.62, "#654d50"],
    [0, -5, 0, "#614952"],
  ] as const) {
    const ring = Array.from({ length: 64 }, (_, i): Point => {
      const a = (i * Math.PI) / 32,
        d = radius(a) * scale;
      return [d * Math.cos(a), y + jitter * (2 * r() - 1), d * Math.sin(a)];
    });
    if (last.length)
      ring.forEach((p, i) => {
        const j = (i + 1) % 64;
        face(last[i], ring[j], p, color);
        face(last[i], last[j], ring[j], color);
      });
    last = ring;
  }
  for (let i = 0; i < 34; i++) {
    const a = i * 2.4,
      d = radius(a) * 0.75;
    shape(
      stone,
      d * Math.cos(a),
      -2.42,
      d * Math.sin(a),
      1,
      1 + r() * 1.32,
      1,
      pick(["#93644f", "#805b50", "#795456"]),
      a,
    );
  }
  for (const [s, y, c] of [
    [1.09, 0.022, "#edd58c"],
    [1, 0.045, "#65d8cf"],
    [0.82, 0.063, "#36bccc"],
    [0.57, 0.08, "#27a8c1"],
  ] as const)
    shape(cylinder, 0, y, 6.35, 2.72 * s, 0.02, 1.9 * s, c);
  for (let i = 0; i < 18; i++)
    shape(
      box,
      r() * 3.3 - 1.65,
      0.1,
      5.5 + r() * 1.7,
      0.12 + r() * 0.52,
      0.018,
      0.048,
      "#adf5e8",
    );
  function trail(x: number, z: number, side = false) {
    shape(
      box,
      x,
      0.018,
      z,
      side ? 0.88 : 0.48,
      0.034,
      side ? 0.48 : 0.88,
      "#efd196",
      r() * 0.12 - 0.06,
    );
    if (r() < 0.6)
      shape(
        stone,
        x + r() * 0.3 - 0.15,
        0.042,
        z,
        0.11,
        0.025,
        0.08,
        "#fff0bc",
      );
  }
  for (let i = -13; i <= 13; i++) trail(i * 0.44, -0.45);
  for (let i = 0; i < 11; i++) trail(0, i * 0.44, true);
  for (const p of plots)
    for (let i = 1; i < 5; i++)
      trail(p.x, -0.45 + i * 0.43 * Math.sign(p.z), true);
  for (const { x, z, kind, size } of props) {
    const s =
      (kind === "oak" || kind === "pine") && x + z > 4 ? size * 0.63 : size;
    const a = r() * 6;
    if (kind === "rock")
      shape(
        stone,
        x,
        0.16 * s,
        z,
        s * 0.78,
        s * 0.64,
        s * 0.62,
        pick(["#acaaa0", "#d6c7a6", "#94998b"]),
        a,
      );
    else if (kind === "flowers") {
      const c = pick(["#fff3ca", "#ffad38", "#ff8062", "#79aa42"]);
      for (let j = 0; j < 3; j++)
        shape(
          stone,
          x + r() * 0.27,
          0.08,
          z + r() * 0.25,
          s * 0.32,
          s * 0.52,
          s * 0.32,
          c,
        );
    } else {
      shape(cylinder, x, 0.55 * s, z, 0.135 * s, 1.1 * s, 0.135 * s, "#885734");
      if (kind === "pine") {
        for (let j = 0; j < 3; j++)
          shape(
            cone,
            x,
            (1.12 + j * 0.53) * s,
            z,
            (0.83 - 0.14 * j) * s,
            1.4 * s,
            (0.83 - 0.14 * j) * s,
            ["#207658", "#32935a", "#58ae61"][j],
            a,
          );
      } else {
        const c = pick(["#ee9637", "#ffbf3e", "#8cbd37", "#59a743", "#ec7041"]);
        shape(stone, x, 1.45 * s, z, 0.89 * s, 1.05 * s, 0.88 * s, c, a);
        shape(
          stone,
          x + 0.53 * s,
          1.35 * s,
          z + 0.24 * s,
          0.58 * s,
          0.63 * s,
          0.56 * s,
          c,
          a,
        );
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return { geometry, plots };
}
