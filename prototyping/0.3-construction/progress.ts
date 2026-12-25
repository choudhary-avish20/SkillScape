export const units = [
  ["Variables", "Types", "Operators", "Strings"],
  ["Conditions", "Loops", "Functions", "Scope"],
  ["Lists", "Tuples", "Sets", "Dictionaries"],
];
export function progress(entries: number[]) {
  const cells = Array(12).fill(0) as number[];
  for (const id of entries) cells[id]++;
  return cells;
}
export function next(entries: number[]) {
  const cells = progress(entries);
  return cells.indexOf(Math.min(...cells));
}
