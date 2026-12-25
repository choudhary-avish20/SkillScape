import { chromium } from "playwright-core";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1080, height: 720 } });
  p.on("pageerror", (e) => console.error(e.message));
  await p.goto("http://127.0.0.1:3043");
  const click = (name) =>
    p.getByRole("button", { name }).click({ timeout: 5000 });
  const check = (text) => p.getByText(text).waitFor({ timeout: 4000 });
  await p.waitForTimeout(1500);
  for (let i = 1; i <= 13; i++) {
    await click("Journal entry");
    await check(
      i +
        " " +
        (i === 1 ? "entry" : "entries") +
        " · " +
        Math.min(i, 12) +
        "/12",
    );
    if (i === 6) {
      await p.waitForTimeout(800);
      await p.screenshot({ path: "/tmp/build6.png" });
    }
  }
  await click("Curriculum");
  await click("Unit 3");
  await click("Lists");
  await p.reload();
  await check("1 entry · 1/12");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(900);
  await p.screenshot({ path: "/tmp/buildphone.png" });
  await click("Undo");
  await check("0 entries");
  await click("Freeform");
  await check("13 entries");
  await click("Reset freeform");
  await check("0 entries");
} finally {
  await browser.close();
}
