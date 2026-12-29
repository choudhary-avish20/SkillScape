import assert from "node:assert/strict";
import test from "node:test";
import { supportsCity } from "../src/world/availability.ts";

function canvas(gl: unknown) {
  return () =>
    ({
      getContext: (type: string) => (type === "webgl2" ? gl : null),
    }) as unknown as HTMLCanvasElement;
}
test("journal mode handles blocked, missing or already lost WebGL2", () => {
  assert.equal(
    supportsCity(() => {
      throw Error("blocked");
    }),
    false,
  );
  assert.equal(supportsCity(canvas(null)), false);
  assert.equal(supportsCity(canvas({ isContextLost: () => true })), false);
});
test("city probe releases its temporary context when supported", () => {
  let released = false;
  assert.equal(
    supportsCity(
      canvas({
        isContextLost: () => false,
        getExtension: () => ({
          loseContext: () => {
            released = true;
          },
        }),
      }),
    ),
    true,
  );
  assert.equal(released, true);
  assert.equal(
    supportsCity(
      canvas({ isContextLost: () => false, getExtension: () => null }),
    ),
    true,
  );
});
