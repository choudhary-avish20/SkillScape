import { generate } from "./world.ts";
import test from "node:test";
import assert from "node:assert/strict";
test("100 seeds have reproducible clear plots with path access", () => {
  for (let i = 0; i < 100; i++) {
    const { plots, props, radius, path } = generate(String(i));
    const repeat = generate(String(i));
    assert.deepEqual(plots, repeat.plots);
    assert.deepEqual(props, repeat.props);
    for (const p of plots) {
      assert(path(p.x, (p.z - 0.45) / 2));
      for (const q of plots)
        if (q !== p) assert(Math.hypot(q.x - p.x, q.z - p.z) > 3);
      for (const dx of [-1.5, 1.5])
        for (const dz of [-1.5, 1.5])
          assert(
            Math.hypot(p.x + dx, p.z + dz) <
              radius(Math.atan2(p.z + dz, p.x + dx)),
          );
      assert(
        !props.some((q) => Math.abs(p.x - q.x) < 2 && Math.abs(p.z - q.z) < 2),
      );
    }
  }
});
import { next, progress } from "./progress.ts";
test("freeform adds 12 blocks then lights the first window", () => {
  const entries = [];
  for (let i = 0; i < 13; i++) entries.push(next(entries));
  assert.deepEqual(progress(entries), [2, ...Array(11).fill(1)]);
});
test("later units leave earlier units empty on replay", () => {
  assert.deepEqual(progress([8, 10, 8]), [0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 1, 0]);
});
