// Exercise the actual Next.js UI against a browser-local Supabase fixture.
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const host = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname;
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--enable-unsafe-swiftshader",
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
try {
  for (const width of [1280, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 820 } });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.text().includes("same key")) errors.push(m.text());
    });
    const skills = [
      {
        id: "a",
        name: "Watercolour",
        plot: 0,
        design: "brick",
        palette: "clay",
        started: false,
        roadmap: null,
      },
      {
        id: "b",
        name: "Python",
        plot: 1,
        design: "glass",
        palette: "mist",
        started: true,
        roadmap: [{ id: "t", unit: "Basics", title: "Types", room: 0 }],
      },
    ];
    const entries = Array.from({ length: 9 }, (_, i) => ({
      id: String(i),
      created_at: new Date(i * 1000).toISOString(),
      body: "Practice " + i,
      skill_id: i ? "a" : "b",
      topic_id: i ? null : "t",
      room: i ? null : 0,
      deleted_at: null,
      milestone: false,
    }));
    const notes = [];
    let fail = false,
      clips = 0;
    await page.route("**/*", async (route) => {
      const req = route.request(),
        url = new URL(req.url());
      if (url.pathname === "/api/journal/interpret") {
        const note = req.postDataJSON();
        notes.push(note);
        if (note.text === "Offline")
          return route.fulfill({ status: 503, json: { error: "unavailable" } });
        const match = {
          skillId: "a",
          topicId: null,
          room: null,
          evidence: note.text,
          progress: "Practice",
          blocker: "",
          intention: "",
        };
        const python = { ...match, skillId: "b", topicId: "t", room: 0 };
        const allocations =
          note.text === "First. Second."
            ? ["First", "Second"].map((evidence) => ({
                ...match,
                evidence,
                progress: evidence,
              }))
            : note.text === "Skipped"
              ? []
              : note.text === "Two skills"
                ? [match, python]
                : note.text === "Python practice"
                  ? [python]
                  : [match];
        return route.fulfill({
          json: {
            requestId: note.requestId,
            allocations,
            review: allocations.map((a, index) => ({
              ...a,
              index,
              original: "practised",
              status: "practised",
              reason: "Suggested",
              alternatives: [],
            })),
          },
        });
      }
      if (url.pathname === "/api/journal/transcribe") {
        assert.ok(req.postDataBuffer()?.length);
        clips++;
        return route.fulfill({ json: { transcript: "Voice sample" } });
      }
      if (url.origin === "http://localhost:3000") return route.continue();
      if (url.hostname !== host) return route.abort();
      const table = url.pathname.split("/").at(-1);
      let json = {};
      const rows =
        table === "skills" ? skills : table === "entries" ? entries : null;
      if (table === "worlds") json = { seed: "test", generator_version: 1 };
      if (rows) {
        const data = req.postDataJSON();
        if (req.method() === "POST") {
          if (fail) {
            fail = false;
            return route.fulfill({
              status: 400,
              json: { message: "Simulated write failure" },
            });
          }
          const row = {
            started: false,
            created_at: new Date().toISOString(),
            milestone: false,
            deleted_at: null,
            ...data,
          };
          if (!rows.some((r) => r.id === row.id)) rows.unshift(row);
          json = [row];
        } else if (req.method() === "PATCH") {
          const row = rows.find(
            (r) => "eq." + r.id === url.searchParams.get("id"),
          );
          Object.assign(row, data);
          json = row;
        } else json = rows;
      }
      await route.fulfill({
        json,
        headers: { "access-control-allow-origin": "*" },
      });
    });
    await page.addInitScript(
      (key) =>
        localStorage.setItem(
          key,
          JSON.stringify({
            access_token: "mock",
            refresh_token: "mock",
            expires_at: Math.floor(Date.now() / 1000) + 3600,
            user: { id: "sample" },
          }),
        ),
      "sb-" + host.split(".")[0] + "-auth-token",
    );
    const click = (name) =>
      page.getByRole("button", { name, exact: true }).click();
    const shot = async (name) => {
      if (process.env.CITY_SHOTS) {
        await page.waitForTimeout(800);
        await page.screenshot({
          path: process.env.CITY_SHOTS + "/" + name + width + ".png",
        });
      }
    };
    const openList = async () => {
      if (!(await page.locator(".skills").isVisible()))
        await page.locator(".skill-toggle").click();
    };
    await page.goto("http://localhost:3000");
    await page.locator("canvas").waitFor();
    await page.getByRole("button", { name: "Journal entry" }).waitFor();
    await page
      .locator("canvas")
      .evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() =>
              requestAnimationFrame(() => resolve(true)),
            ),
          ),
      );
    await shot("home");
    await page.locator("canvas").click();
    await page.getByRole("heading", { name: "Watercolour" }).waitFor();
    await click("Close panel");
    await click("Rotate right");
    await click("Zoom in");
    await click("Show whole island");
    await openList();
    await page
      .locator(".skill-item")
      .filter({ hasText: "Watercolour" })
      .click();
    await shot("panel");
    await click("Add reflection");
    await page.locator("dialog textarea").fill("New note");
    await click("Close");
    await click("Close panel");
    await openList();
    await page.locator(".skill-item").filter({ hasText: "Python" }).click();
    await page
      .locator(".panel-tabs button")
      .filter({ hasText: "curriculum" })
      .click();
    await page.getByText("Curriculum progress").waitFor();
    await click("Resume reflection");
    assert.equal(await page.locator("dialog select").first().inputValue(), "a");
    assert.equal(
      await page.locator("dialog textarea").inputValue(),
      "New note",
    );
    assert.equal(notes.length, 0);
    await click("Review reflection");
    await page.getByLabel("Practice or progress").fill("Painted");
    assert.equal(notes[0].skillId, "a");
    assert.equal(entries.length, 9);
    fail = true;
    await click("Save reflection");
    await page.getByText("Simulated write failure").waitFor();
    assert.equal(entries.length, 9);
    await click("Save reflection");
    await page.locator("dialog").waitFor({ state: "detached" });
    assert.equal(entries.length, 10);
    assert.equal(notes.length, 1);
    assert.equal(entries[0].progress, "Painted");
    assert.equal(entries[0].skill_id, "a");
    await click("Add a skill");
    await page.getByPlaceholder("e.g. Watercolour").fill("Guitar");
    await click("Choose a plot");
    await page.locator(".site").first().waitFor();
    await shot("plots");
    await page.locator(".site").nth(1).click();
    await click("Preview design");
    await page.getByLabel("Architecture").selectOption("timber");
    await shot("preview");
    await click("Create skill");
    await page.getByText("Your saved reflections will appear here.").waitFor();
    assert.equal(skills[0].plot, 3);
    assert.equal(skills[0].design, "timber");
    await page
      .locator(".panel-tabs button")
      .filter({ hasText: "design" })
      .click();
    await page.locator("summary").filter({ hasText: "Rename skill" }).click();
    await page.locator("input[name=name]").fill("Acoustic guitar");
    await click("Save name");
    await page.getByRole("heading", { name: "Acoustic guitar" }).waitFor();
    await click("Close panel");
    await page.reload();
    await page.locator("canvas").waitFor();
    await openList();
    await page
      .locator(".skill-item")
      .filter({ hasText: "Watercolour" })
      .click();
    await page.getByText("New note", { exact: true }).waitFor();
    await page
      .locator("article")
      .filter({ hasText: "New note" })
      .getByText("Delete")
      .click();
    await click("Move to Trash");
    await click("Trash (1)");
    await click("Restore");
    await click("Reflections (9)");
    assert.equal(entries.filter((e) => e.skill_id === "b").length, 1);
    assert.equal(skills[0].name, "Acoustic guitar");
    assert.equal(
      await page.locator("body").evaluate((el) => el.scrollWidth <= innerWidth),
      true,
    );
    await click("Close panel");
    await click("Voice journal");
    const record = async () => {
      await click("Start recording");
      await page.getByText("Stop recording", { exact: true }).waitFor();
      await page.waitForTimeout(600);
      await click("Stop recording");
      await page.getByText("Transcribe", { exact: true }).waitFor();
    };
    await record();
    await click("Cancel recording");
    assert.equal(clips, 0);
    await record();
    await click("Transcribe");
    await page.waitForFunction(
      () => document.querySelector("dialog textarea")?.value === "Voice sample",
    );
    assert.equal(clips, 1);
    await page.locator("dialog textarea").fill("Corrected note");
    await click("Review reflection");
    await page.getByLabel("Practice or progress").waitFor();
    assert.equal(notes.at(-1).text, "Corrected note");
    assert.equal(notes.at(-1).skillId, undefined);
    assert.equal(await page.locator("dialog select").first().inputValue(), "a");
    await click("Save reflection");
    await page.locator("dialog").waitFor({ state: "detached" });
    assert.equal(entries[0].transcript, "Voice sample");
    assert.equal(entries[0].body, "Corrected note");
    await openList();
    await page
      .locator(".skill-item")
      .filter({ hasText: "Watercolour" })
      .click();
    await click("Voice reflection");
    assert.equal(await page.locator("dialog select").first().inputValue(), "a");
    await click("Close");
    await click("Close panel");
    for (const text of [
      "Two skills",
      "Skipped",
      "Offline",
      "Python practice",
    ]) {
      const before = entries.length;
      await click("Journal entry");
      if (text === "Skipped")
        await page.locator("dialog select").first().selectOption("a");
      await page.locator("dialog textarea").fill(text);
      await click("Review reflection");
      const save = page.getByRole("button", { name: "Save reflection" });
      await save.waitFor();
      assert.equal(entries.length, before);
      const selects = page.locator("dialog select");
      if (text === "Python practice") {
        assert.equal(await selects.first().inputValue(), "b");
        assert.equal(await selects.last().inputValue(), "t");
      } else {
        assert.ok(await save.isDisabled());
        if (text === "Two skills")
          await page
            .locator(".match-choice")
            .filter({ hasText: "Python" })
            .click();
        else {
          await selects.first().selectOption("b");
          assert.ok(await save.isDisabled());
          await selects.last().selectOption("t");
        }
      }
      await click("Save reflection");
      await page.locator("dialog").waitFor({ state: "detached" });
      assert.equal(entries.length, before + 1);
      assert.equal(entries[0].room, 0);
      assert.equal(entries[0].skill_id, "b");
    }
    await click("Journal entry");
    await page.locator("dialog textarea").fill("First. Second.");
    await click("Review reflection");
    const checks = page.locator(".clause input");
    await checks.first().uncheck();
    await checks.last().uncheck();
    assert.ok(
      await page.getByRole("button", { name: "Save reflection" }).isDisabled(),
    );
    await checks.last().check();
    await checks.first().check();
    await click("Save reflection");
    await page.locator("dialog").waitFor({ state: "detached" });
    assert.deepEqual(entries[0].evidence_spans, ["First", "Second"]);
    skills.length = 0;
    entries.length = 0;
    await page.reload();
    await page.locator("canvas").waitFor();
    await click("Create your first skill");
    await page.getByPlaceholder("e.g. Watercolour").fill("French");
    await page.getByLabel("Learning mode").selectOption("course");
    await page.getByLabel("Unit 1").fill("Basics");
    await page.getByLabel("Topics").fill("Greetings\nNumbers");
    await click("Choose a plot");
    await click("Preview design");
    await click("Create skill");
    await page.getByRole("heading", { name: "French", level: 2 }).waitFor();
    assert.equal(skills[0].roadmap.length, 2);
    assert.deepEqual(errors, []);
    console.log(width, "city checks passed");
    await page.close();
  }
} finally {
  await browser.close();
}
