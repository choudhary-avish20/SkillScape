// Each invocation sends exactly one synthetic note and uses provider credits.
import { extract } from "../src/companion/interpret.ts";
import assert from "node:assert/strict";
const mode = process.argv[3];
if (process.argv[2] !== "--live" || !["topic", "general"].includes(mode))
  throw Error(
    "Use --live topic or --live general for one paid synthetic check.",
  );
const key = process.env.SARVAM_API_KEY?.trim();
if (!key) throw Error("Configure SARVAM_API_KEY in .env.local.");
const roadmap = [{ id: "loops", unit: "Basics", title: "Loops", room: 0 }];
if (mode === "topic")
  roadmap.push({
    id: "oop",
    unit: "Object Oriented Programming",
    title: "Classes and inheritance",
    room: 4,
  });
const skills = ["code", "python", "painting", "singing"].map((name) => ({
  id: name,
  name,
  roadmap: name === "python" ? roadmap : null,
}));
const text =
  "सुबह Object Oriented Programming में inheritance और classes पढ़ीं फिर सोचा शायद अगले हफ्ते Java देखूंगी और शाम को आधे घंटे guitar बजाया और painting मुश्किल लगती है लेकिन आज नए brush strokes सीखे।";
const { allocations, usage } = await extract(
  { text, requestId: crypto.randomUUID() },
  skills,
  key,
);
console.log({ usage, allocations });
assert.equal(usage.outcome, "ok");
const programming = mode === "topic" ? "python" : "code";
assert.deepEqual(
  allocations.map((a) => a.skillId).sort(),
  [programming, "painting"].sort(),
);
const study = allocations.find((a) => a.skillId === programming);
assert.equal(study.topicId, mode === "topic" ? "oop" : null);
assert.equal(study.room, mode === "topic" ? 4 : null);
assert.match(study.evidence, /inheritance|classes|object oriented/i);
const art = allocations.find((a) => a.skillId === "painting");
assert.match(art.evidence, /brush|strokes/i);
assert.ok(art.blocker);
