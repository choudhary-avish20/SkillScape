import { createNoise2D } from "simplex-noise";
export const version = 1;
export function random(seed: string) {
  let state = 2166136261;
  for (const c of version + ":" + seed)
    state = Math.imul(state ^ c.charCodeAt(0), 16777619);
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
export function generate(seed: string) {
  const r = random(seed),
    noise = createNoise2D(r);
  const radius = (a: number) =>
    10.2 +
    1.3 * noise(Math.cos(a) * 2, Math.sin(a) * 2) +
    0.45 * noise(Math.cos(a) * 6, Math.sin(a) * 6);
  const plots = [
    [-4, -3],
    [0, -3],
    [4, -3],
    [-4, 1.95],
    [4, 1.95],
  ].map(([x, z]) => ({
    x: x + r() * 0.5 - 0.25,
    z: z + (z < 0 ? -r() * 0.55 : r() * 0.4),
  }));
  const lake = (x: number, z: number) => Math.hypot(x / 2.72, (z - 6.35) / 1.9);
  const path = (x: number, z: number) =>
    (Math.abs(z + 0.45) < 0.65 && Math.abs(x) < 6) ||
    (Math.abs(x) < 0.6 && z > -0.5 && z < 4.9) ||
    plots.some(
      (p) =>
        Math.abs(x - p.x) < 0.52 &&
        z >= Math.min(-0.45, p.z) &&
        z <= Math.max(-0.45, p.z),
    );
  const props: { x: number; z: number; size: number; kind: string }[] = [];
  for (let i = 0; i < 1500; i++) {
    const x = r() * 22 - 11,
      z = r() * 22 - 11,
      d = Math.hypot(x, z);
    if (
      d > radius(Math.atan2(z, x)) - 0.85 ||
      lake(x, z) < 1.23 ||
      path(x, z) ||
      plots.some((p) => Math.abs(x - p.x) < 2.05 && Math.abs(z - p.z) < 2.05)
    )
      continue;
    const tree = i < 210 && d > 6.3 && (z < 4 || r() < 0.22);
    const size = tree
      ? 0.65 + r() * 0.76
      : i < 440
        ? 0.34 + r() * 0.43
        : 0.12 + r() * 0.18;
    if (
      props.some((p) => Math.hypot(p.x - x, p.z - z) < (size + p.size) * 0.76)
    )
      continue;
    props.push({
      x,
      z,
      size,
      kind: tree ? (r() < 0.55 ? "pine" : "oak") : i < 440 ? "rock" : "flowers",
    });
  }
  return { radius, plots, props, path, noise };
}
