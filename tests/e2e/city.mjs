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
    const notes = [],
      journal = [];
    function project(note) {
      for (let i = entries.length - 1; i >= 0; i--)
        if (entries[i].note_id === note.id) entries.splice(i, 1);
      if (note.undone || note.deleted_at) return;
      for (const a of note.observations ?? [])
        if (
          a.skillId &&
          a.status === "practised" &&
          (a.skillId !== "b" || a.topicId)
        )
          entries.unshift({
            ...note,
            id: note.id + a.skillId,
            note_id: note.id,
            skill_id: a.skillId,
            topic_id: a.topicId,
            room: a.topicId ? 0 : null,
            milestone: false,
          });
    }
    let fail = false,
      clips = 0;
    await page.route("**/*", async (route) => {
      const req = route.request(),
        url = new URL(req.url());
      if (url.pathname === "/api/journal/interpret") {
        const payload = req.postDataJSON();
        const note = journal.find((n) => n.id === payload.id);
        assert.ok(note);
        notes.push(note);
        if (
          note.body === "Offline" &&
          notes.filter((n) => n.id === note.id).length === 1
        )
          return route.fulfill({ status: 503, json: {} });
        const match = {
          evidence: note.body,
          status: "practised",
          skillId: "a",
          topicId: null,
        };
        note.observations =
          note.body === "Two skills"
            ? [match, { ...match, skillId: "b", topicId: "t" }]
            : note.body === "Pending"
              ? [{ ...match, skillId: null }]
              : [match];
        note.revision++;
        project(note);
        return route.fulfill({ json: { saved: true } });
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
        table === "journal_notes"
          ? journal
          : table === "skills"
            ? skills
            : table === "entries"
              ? entries
              : null;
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
            revision: 0,
            observations: null,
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
          if (table === "journal_notes") {
            row.revision++;
            project(row);
          }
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
    const addMockKeys = async () => {
      await click("City settings");
      await click("AI keys");
      await page.locator('input[name="Gemini"]').fill("fixture-gemini");
      await page.locator('input[name="Sarvam"]').fill("fixture-sarvam");
      await click("Use keys");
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
    await addMockKeys();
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
    await page.getByText("Watercolour only ×").waitFor();
    assert.equal(
      await page.locator("dialog textarea").inputValue(),
      "New note",
    );
    assert.equal(notes.length, 0);
    fail = true;
    await click("Save");
    await page.getByText("Simulated write failure").waitFor();
    assert.equal(notes.length, 0);
    await click("Save");
    await page
      .locator(".saved-note")
      .getByText("Watercolour updated")
      .waitFor();
    assert.equal(notes[0].scope_id, "a");
    assert.equal(entries.length, 10);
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
    await addMockKeys();
    await page.locator("canvas").waitFor();
    await openList();
    await page
      .locator(".skill-item")
      .filter({ hasText: "Watercolour" })
      .click();
    await page.getByText("New note", { exact: true }).waitFor();
    await page
      .locator("article")
      .filter({ hasText: "Practice 1" })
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
    await click("Save");
    await page
      .locator(".saved-note")
      .getByText("Watercolour updated")
      .waitFor();
    assert.equal(journal[0].scope_id, null);
    assert.equal(entries[0].transcript, "Voice sample");
    assert.equal(entries[0].body, "Corrected note");
    await openList();
    await page
      .locator(".skill-item")
      .filter({ hasText: "Watercolour" })
      .click();
    await click("Voice reflection");
    await page.getByText("Watercolour only ×").waitFor();
    await click("Close");
    await click("Close panel");
    for (const text of ["Two skills", "Offline", "Pending"]) {
      const before = entries.length;
      await click("Journal entry");
      await page.locator("dialog textarea").fill(text);
      await click("Save");
      const toast = page.locator(".saved-note");
      if (text === "Two skills") {
        await toast.getByText(/Python.*updated/).waitFor();
        assert.equal(entries.length, before + 2);
        await click("Undo");
        await toast.getByText("Growth undone").waitFor();
        assert.equal(entries.length, before);
      } else if (text === "Offline") {
        await toast.getByText(/Place practice/).click();
        await click("Retry");
        await page.locator("dialog").getByText("Watercolour updated").waitFor();
        await click("Close");
        assert.equal(entries.length, before + 1);
      } else {
        await toast.getByText("Choose placement").click();
        await click("Leave pending");
        await click("Close");
        await page.reload();
        await addMockKeys();
        await click("My journal");
        await page
          .locator(".note-row")
          .filter({ hasText: "Pending" })
          .first()
          .click();
        await page.locator("dialog select").selectOption("b");
        await page.locator("dialog select").last().selectOption("t");
        await page.locator("dialog").getByText("Python updated").waitFor();
        await click("Close");
        assert.equal(entries.length, before + 1);
      }
    }
    skills.length = 0;
    entries.length = 0;
    await page.reload();
    await addMockKeys();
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
