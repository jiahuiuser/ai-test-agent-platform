const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  page.on("console", msg => console.log("CONSOLE:", msg.type(), msg.text()));
  page.on("pageerror", err => console.log("PAGE_ERROR:", err.message));
  await page.goto("http://localhost:8890", { waitUntil: "networkidle", timeout: 10000 });
  await page.waitForTimeout(2000);
  const content = await page.content();
  console.log("BODY_LENGTH:", content.length);
  await browser.close();
})().catch(e => console.log("ERROR_CATCH:", e.message));
