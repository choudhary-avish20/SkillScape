import test from "node:test";
import assert from "node:assert/strict";
import { architecture, styles, palettes } from "../src/world/design.ts";
test("nine stable building variants fit a reserved plot", () => {
  const looks = new Set();
  for (const design of Object.keys(styles))
    for (const palette of Object.keys(palettes)) {
      const look = architecture({ design, palette }, "stable-id");
      assert.deepEqual(architecture({ design, palette }, "stable-id"), look);
      assert.ok(look.width * 2.21 <= 2.36);
      looks.add(JSON.stringify(look));
    }
  assert.equal(looks.size, 9);
});
