export type Topic = { id: string; unit: string; title: string; room: number };
export type Unit = { name: string; lines: string };
export function unpack(plan: Topic[]): Unit[] {
  const units: Unit[] = [];
  for (const t of plan) {
    const last = units.at(-1);
    if (last?.name === t.unit) last.lines += "\n" + t.title;
    else units.push({ name: t.unit, lines: t.title });
  }
  return units;
}
export function groupTopics(units: Unit[]) {
  const groups = units.map((u) =>
    u.lines
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean),
  );
  const total = groups.reduce((n, g) => n + g.length, 0);
  // Give each unit a floor first. Assign spare floors to the densest units.
  const spans = groups.map(() => 1);
  for (let spare = 6 - groups.length; spare > 0; spare--) {
    const density = groups.map((topics, i) => topics.length / spans[i]);
    const largest = Math.max(...density);
    if (largest <= 4) break;
    spans[density.indexOf(largest)]++;
  }
  let index = 0;
  return groups.flatMap((topics, i) =>
    topics.map((title, j) => {
      // Keep short syllabi on one floor per unit. Larger plans share adjacent rooms.
      const room =
        units.length <= 6
          ? spans.slice(0, i).reduce((sum, n) => sum + 4 * n, 0) +
            Math.floor(
              (j * Math.min(topics.length, 4 * spans[i])) / topics.length,
            )
          : Math.floor((index * Math.min(total, 24)) / total);
      index++;
      return { unit: units[i].name.trim(), title, room };
    }),
  );
}
export function achievement(plan: Topic[], done: Set<string>) {
  const units = [...new Set(plan.map((t) => t.unit))];
  const finished = units.filter((unit) =>
    plan.filter((t) => t.unit === unit).every((t) => done.has(t.id)),
  );
  return {
    units,
    finished,
    complete: units.length > 0 && finished.length === units.length,
  };
}
export function address(room: number) {
  return "Floor " + (1 + Math.floor(room / 4)) + " · Room " + ((room % 4) + 1);
}
