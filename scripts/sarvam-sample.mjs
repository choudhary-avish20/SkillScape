// One explicit, potentially billable request. No browser sessions or saved notes.
import { extract, model } from "../src/companion/interpret.ts";
if (process.argv[2] !== "--live")
  throw Error("Pass --live to use Sarvam credits for one synthetic note.");
const key = process.env.SARVAM_API_KEY?.trim();
if (!key || key.startsWith("replace_"))
  throw Error("Configure SARVAM_API_KEY in .env.local.");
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
const result = await extract(note, skills, key);
const correct =
  result.allocations.length === 1 &&
  result.allocations[0].skillId === "python" &&
  result.allocations[0].topicId === "loops" &&
  result.allocations[0].room === 4 &&
  /loop|लूप/i.test(result.allocations[0].progress) &&
  /nested|नेस्टेड/i.test(result.allocations[0].blocker) &&
  !result.allocations[0].intention;
console.log({
  model,
  ...result.usage,
  expectedAssignment: correct,
  allocations: result.allocations,
});
if (!correct) process.exitCode = 1;
