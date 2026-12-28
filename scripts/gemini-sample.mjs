// One explicit, potentially billable request. No browser sessions or saved notes.
import { classify, model } from "../src/companion/interpret.ts";
if (process.argv[2] !== "--live")
  throw Error("Pass --live to use Gemini credits for one synthetic note.");
const key = process.env.GEMINI_API_KEY?.trim();
if (!key || key.startsWith("replace_"))
  throw Error("Configure GEMINI_API_KEY in .env.local.");
const skills = [
  {
    id: "python",
    name: "Python",
    roadmap: [{ id: "loops", unit: "Control flow", title: "Loops", room: 4 }],
  },
  { id: "guitar", name: "Guitar", roadmap: null },
  { id: "rust", name: "Rust", roadmap: null },
];
const note = {
  requestId: crypto.randomUUID(),
  text: "Aaj Python loops practice kiye, but nested loops abhi bhi confusing hain. Guitar nahi bajaya. Kal Rust padhunga.",
};
const result = await classify(key, note.text, skills);
const usage = result.usage;
const allocations = (result.result?.observations ?? [])
  .filter((a) => ["practised", "attempted"].includes(a.status) && a.skillId)
  .map((a) => ({
    ...a,
    room:
      skills
        .find((s) => s.id === a.skillId)
        ?.roadmap?.find((t) => t.id === a.topicId)?.room ?? null,
  }));
const correct =
  allocations.length === 1 &&
  allocations[0].skillId === "python" &&
  allocations[0].topicId === "loops" &&
  allocations[0].room === 4 &&
  /loop|लूप/i.test(allocations[0].progress) &&
  /nested|नेस्टेड/i.test(allocations[0].blocker) &&
  !allocations[0].intention;
console.log({
  model,
  ...result.usage,
  expectedAssignment: correct,
  allocations: allocations,
});
if (!correct) process.exitCode = 1;
