import test from "node:test";
import assert from "node:assert/strict";
import { plot, grove, citySites, focusFrame } from "../src/world/layout.ts";
test("stable generator and distinct landscapes", () => {
  assert.deepEqual(grove("a", 1), grove("a", 1));
  assert.notDeepEqual(grove("a", 1), grove("b", 1));
  assert.throws(() => grove("a", 2));
});
test("plots retain clearance across rings", () => {
  const sites = Array.from({ length: 100 }, (_, i) => plot(i));
  for (const [i, a] of sites.entries())
    for (const b of sites.slice(i + 1))
      assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > 3.4);
});
test("hall and preview plots never displace saved skills", () => {
  const skills = [{ plot: 0 }, { plot: 5 }, { plot: 9 }];
  const { hall, vacant } = citySites(skills);
  assert.equal(
    new Set([...skills.map((s) => s.plot), hall, ...vacant]).size,
    10,
  );
  for (const plot of vacant)
    assert.equal(citySites([...skills, { plot }]).hall, hall);
});
test("six-floor focus keeps the rooftop and base clear of phone controls", () => {
  for (const [width, height] of [
    [880, 844],
    [390, 439],
  ]) {
    const { targetY, zoom } = focusFrame(6, width, height);
    // Orthographic view from (18,17,18). Include the tallest pennant and front corner.
    const elevation = Math.atan2(17, Math.hypot(18, 18));
    const top = height / 2 - (8.4 - targetY) * Math.cos(elevation) * zoom;
    const bottom =
      height / 2 +
      (targetY * Math.cos(elevation) + 1.7 * Math.sin(elevation)) * zoom;
    assert.ok(top > 20);
    assert.ok(bottom < height - 56);
  }
});
