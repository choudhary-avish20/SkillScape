import test from "node:test";
import assert from "node:assert/strict";
import { plot, grove } from "../src/world/layout.ts";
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
import { citySites } from "../src/world/layout.ts";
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
