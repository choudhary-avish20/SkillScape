import { chromium } from "playwright-core";
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => console.error(e.message));
  await page.goto("http://127.0.0.1:3041");
  for (const [width, height] of [
    [1024, 720],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(2200);
    await page.mouse.click(...(width === 390 ? [189, 353] : [500, 226]));
    await page.locator("aside").waitFor({ timeout: 3000 });
    await page.screenshot({ path: "/tmp/skill" + width + ".png" });
  }
  for (const title of [
    "Rotate right",
    "Zoom in",
    "Reset camera",
    "Random seed",
  ]) {
    await page.getByTitle(title).click();
    await page.waitForTimeout(450);
  }
  if ((await page.locator("input").inputValue()) === "Meadow")
    throw Error("seed unchanged");
} finally {
  await browser.close();
}
