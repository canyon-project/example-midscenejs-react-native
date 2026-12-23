/**
 * 首页断言（不调 AI）。
 *
 * 首屏是媒体列表，底部悬浮着首页 / 广场 / 设置。
 * RN Fabric 下 Midscene getElementsInfo 常抽不到 StaticText，
 * iOS 用 WDA /source，Android 用 uiautomator dump。
 */
export const HOME_TITLE = "媒体列表";

export const HOME_SCREEN_REQUIRED = [[HOME_TITLE], ["首页"], ["广场"], ["设置"]] as const;

export type TextBlobSource = () => Promise<string>;

export function normalizeUiText(blob: string): string {
  return blob.replace(/\u00a0/g, " ").replace(/\s+/g, " ");
}

export function homeScreenMissingGroups(blob: string): string[] {
  const text = normalizeUiText(blob);
  const missing: string[] = [];
  for (const group of HOME_SCREEN_REQUIRED) {
    if (!group.some((needle) => text.includes(needle))) {
      missing.push(group.join(" | "));
    }
  }
  return missing;
}

/** 从 Midscene ElementInfo[] 抽可见文案（Android 可用；iOS Fabric 常为空） */
export function textFromElements(
  elements: Array<{
    content?: string;
    attributes?: Record<string, string>;
    isVisible?: boolean;
  }>,
): string {
  const parts: string[] = [];
  for (const el of elements) {
    if (el.isVisible === false) continue;
    if (el.content?.trim()) parts.push(el.content.trim());
    const attrs = el.attributes ?? {};
    for (const key of [
      "label",
      "name",
      "value",
      "text",
      "content-desc",
      "resource-id",
      "accessibilityLabel",
      "testID",
    ]) {
      const v = attrs[key];
      if (typeof v === "string" && v.trim()) parts.push(v.trim());
    }
  }
  return parts.join("\n");
}

/** 从 WDA / uiautomator / uitest XML 抽 name/label/value/text */
export function textFromAccessibilityXml(xml: string): string {
  const parts: string[] = [];
  const attrRe =
    /\b(?:label|name|value|text|content-desc|accessibilityLabel|resource-id)="([^"]*)"/g;
  let m: RegExpExecArray | null;
  while ((m = attrRe.exec(xml)) !== null) {
    const v = m[1]?.trim();
    if (v) parts.push(v);
  }
  parts.push(xml);
  return parts.join("\n");
}

export async function waitForHomeScreen(
  getBlob: TextBlobSource,
  options?: { timeoutMs?: number; intervalMs?: number },
): Promise<string> {
  const timeoutMs = options?.timeoutMs ?? 90_000;
  const intervalMs = options?.intervalMs ?? 1_500;
  const started = Date.now();
  let lastBlob = "";
  let lastMissing = HOME_SCREEN_REQUIRED.map((g) => g.join(" | "));

  while (Date.now() - started < timeoutMs) {
    lastBlob = await getBlob();
    lastMissing = homeScreenMissingGroups(lastBlob);
    if (lastMissing.length === 0) {
      return lastBlob;
    }
    await new Promise((r) => setTimeout(r, intervalMs));
  }

  const preview = normalizeUiText(lastBlob).slice(0, 1200);
  throw new Error(
    `首屏未出现预期内容（缺: ${lastMissing.join("; ")}）\n--- UI 文本预览 ---\n${preview || "(空)"}`,
  );
}
