import { chromium } from "playwright";

export async function scanWebsite(url) {
  const browser = await chromium.launch({
    headless: true,
  });

  const page = await browser.newPage();

  await page.goto(url, {
    waitUntil: "networkidle",
    timeout: 60000,
  });

  const title = await page.title();

  const h1Count = await page.locator("h1").count();

  const imagesWithoutAlt = await page.locator("img:not([alt])").count();

  const imagesCount = await page.locator("img").count();

  const buttonsWithoutText = await page.evaluate(() => {
    const buttons = document.querySelectorAll("button");

    let count = 0;

    buttons.forEach((button) => {
      if (!button.innerText.trim()) {
        count++;
      }
    });

    return count;
  });

  const inputsWithoutLabel = await page.evaluate(() => {
    const inputs = document.querySelectorAll("input");

    let count = 0;

    inputs.forEach((input) => {
      const id = input.id;

      if (!id) {
        count++;
        return;
      }

      const label = document.querySelector(
        `label[for="${id}"]`
      );

      if (!label) {
        count++;
      }
    });

    return count;
  });

  const hasRTL = await page.evaluate(() => {
    return document.documentElement.dir === "rtl";
  });

  await browser.close();

  return {
    title,
    h1Count,
    imagesCount,
    imagesWithoutAlt,
    buttonsWithoutText,
    inputsWithoutLabel,
    hasRTL,
  };
}
