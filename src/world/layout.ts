// Six more plots per ring, with stable addresses as the city grows.
export function plot(index: number) {
  if (index === 0) return { x: 0, z: 0, ring: 0 };
  const ring = Math.ceil((Math.sqrt(1 + (4 * index) / 3) - 1) / 2);
  const angle = ((index - 1 - 3 * ring * (ring - 1)) * Math.PI) / (3 * ring);
  return {
    x: 3.6 * ring * Math.cos(angle),
    z: 3.6 * ring * Math.sin(angle),
    ring,
  };
}
export function grove(seed: string, version: number) {
  if (version !== 1) throw Error("Unknown generator version");
  let state = 1;
  for (const c of seed) state = (Math.imul(31, state) + c.charCodeAt(0)) >>> 0;
  function next() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  }
  return Array.from({ length: 32 }, (_, i) => ({
    angle: ((i + next() * 0.45) * Math.PI) / 16,
    size: 0.52 + next() * 0.66,
    stone: next() < 0.26,
    color: next() < 0.5 ? "#387e69" : "#6c9948",
  }));
}

// Reserve a vacant plot for the landmark without moving existing skills.
export function citySites(skills: { plot: number }[]) {
  const used = new Set(skills.map((s) => s.plot));
  let hall = 5;
  while (used.has(hall)) hall++;
  used.add(hall);
  const vacant: number[] = [];
  for (let i = 0; vacant.length < 6; i++) if (!used.has(i)) vacant.push(i);
  return { hall, vacant };
}

// Centre taller buildings higher and leave room for the roof and camera toolbar.
export function focusFrame(floors: number, width: number, height: number) {
  const rise = Math.max(0, floors - 3);
  return {
    targetY: 1.65 + rise * 0.62,
    zoom: Math.min(width / 7, height / (8.5 + rise * 1.15)),
  };
}
