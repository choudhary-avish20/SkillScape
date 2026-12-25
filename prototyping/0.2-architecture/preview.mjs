import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.error(e.message));
  await page.goto("http://127.0.0.1:3042");
  for (const [width, height] of [
    [1024, 720],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(1800);
    await page.screenshot({ path: "/tmp/arch" + width + ".png" });
    for (const name of ["Glass tower", "Timber hall", "Brick studio"]) {
      const button = page.getByText(name);
      await button.click();
      assert.equal(await button.getAttribute("aria-pressed"), "true");
    }
    await page.getByText("Variant").click();
    await page.getByTitle("Next plot").click();
    await page.getByText("Timber hall").click();
  }
} finally {
  await browser.close();
}
