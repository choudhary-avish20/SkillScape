import test from "node:test";
import assert from "node:assert/strict";
import { POST } from "./app/api/test/route.ts";
async function send(task) {
  const f = new FormData();
  f.set("task", task);
  f.set("text", "I practiced Rust");
  f.set("file", new File(["fixture"], "sample.pdf"));
  return POST(
    new Request("http://localhost/api/test", {
      method: "POST",
      body: f,
      headers: { "x-skillscape": "lab" },
    }),
  );
}
test("placeholder and simulated responses only", async (t) => {
  const responses = [];
  const mock = t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(init.headers["api-subscription-key"], "mock");
    assert.ok(url.startsWith("https://api.sarvam.ai/"));
    return Response.json(responses.shift());
  });
  process.env.SARVAM_API_KEY = "replace_with_your_sarvam_key";
  assert.equal((await send("speech")).status, 503);
  assert.equal(mock.mock.callCount(), 0);
  process.env.SARVAM_API_KEY = "mock";
  const chat = (output) => ({
    choices: [{ message: { content: JSON.stringify(output) } }],
  });
  responses.push(
    { transcript: "hi" },
    chat({
      skills: [
        {
          name: "Rust",
          evidence: "Rust",
          progress: "",
          blocker: "",
          intention: "",
        },
        {
          name: "SQL",
          evidence: "SQL",
          progress: "",
          blocker: "",
          intention: "",
        },
      ],
    }),
    { job_id: "test" },
    { status: "completed" },
    {
      documents: [
        {
          pages: [
            {
              blocks: [
                { text: "B", reading_order: 2 },
                { text: "A", reading_order: 1 },
              ],
            },
          ],
        },
      ],
    },
    chat({ subjects: [] }),
    chat({ script: "Hello", sources: [] }),
    { audios: ["fixture"] },
  );
  const run = async (task) => (await send(task)).json();
  assert.equal((await run("speech")).text, "hi");
  assert.deepEqual(
    (await run("extract")).output.skills.map((s) => s.verified),
    [true, false],
  );
  assert.equal((await run("pdf")).text, "A\nB");
  assert.deepEqual((await run("map")).output.subjects, []);
  assert.equal((await run("recap")).output.script, "Hello");
  assert.equal((await run("voice")).audio, "fixture");
  assert.equal(mock.mock.callCount(), 8);
});
test("schema contracts, empty skill sets, fenced JSON and truncation", async (t) => {
  process.env.SARVAM_API_KEY = "mock";
  const cases = [
    ["extract", '{"skills":[]}', 200],
    ["extract", '\x60\x60\x60json\n{"skills":[]}\n\x60\x60\x60', 200],
    [
      "recap",
      { script: "आज Rust practice ki.", sources: ["I practiced Rust"] },
      200,
    ],
    ["recap", '{"script":""}', 502],
    ["extract", '{"skills":', 502],
    ["extract", "invalid", 502],
  ];
  const mock = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ choices: [] }),
  );
  for (const [task, content, code] of cases) {
    mock.mock.mockImplementationOnce(async (_, init) => {
      const format = JSON.parse(init.body).response_format;
      assert.equal(format.type, "json_schema");
      assert.equal(format.json_schema.strict, true);
      assert.deepEqual(
        format.json_schema.schema.required,
        task === "extract" ? ["skills"] : ["script", "sources"],
      );
      return Response.json({
        choices: [
          {
            message: { content },
            finish_reason: content === '{"skills":' ? "length" : "stop",
          },
        ],
      });
    });
    const res = await send(task);
    assert.equal(res.status, code);
    if (content === '{"skills":')
      assert.match((await res.json()).error, /output limit/);
  }
});
