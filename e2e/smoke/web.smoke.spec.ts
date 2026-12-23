import { PlaywrightWebPage } from "@midscene/web/playwright";
import { expect, test } from "@playwright/test";

import { homeScreenMissingGroups, textFromElements } from "./welcome-screen";

async function clickText(web: PlaywrightWebPage, text: RegExp) {
  await expect(async () => {
    const elements = await web.getElementsInfo();
    const target = elements.find(
      (element) => element.isVisible && text.test(element.content.trim()),
    );
    if (!target) throw new Error(`Midscene 未找到可见元素：${text}\n${textFromElements(elements)}`);
    await web.mouse.click(...target.center);
  }).toPass({ timeout: 5_000 });
}

test("Web 打开后显示媒体列表，可筛选并打开详情", async ({ page, baseURL }) => {
  if (!baseURL) throw new Error("缺少 Web 预览地址");
  const web = new PlaywrightWebPage(page);
  const readText = async () => textFromElements(await web.getElementsInfo());

  await web.navigate(baseURL);
  await expect.poll(async () => homeScreenMissingGroups(await readText())).toEqual([]);
  await expect.poll(readText).toContain("山间清晨");

  await clickText(web, /^音频$/);
  await expect.poll(readText).not.toContain("山间清晨");
  await clickText(web, /雨声备忘/);
  await expect.poll(readText).toContain("窗檐、树叶和远处的车声叠在一起，适合放着做事。");
});
