import { test, expect } from "@playwright/test";
import { origin, paths } from "../lib/site";
test("public discovery", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  expect([...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1])).toEqual(
    paths.map((p) => origin + p),
  );
  const titles = new Set();
  for (const path of paths) {
    const r = await request.get(path);
    expect(r.status()).toBe(200);
    const html = await r.text();
    expect(new URL(html.match(/rel="canonical" href="([^"]+)"/)?.[1] ?? "").href).toBe(origin+path);
    expect(html).not.toContain("noindex");
    expect(html).toContain('name="description"');
    titles.add(html.match(/<title>(.*?)<\/title>/)?.[1]);
  }
  expect(titles.size).toBe(paths.length);
  expect((await request.get("/share")).headers()["content-type"]).toContain(
    "image/png",
  );
  expect((await request.get("/landing", { maxRedirects: 0 })).status()).toBe(
    308,
  );
  expect((await request.get("/login")).headers()["x-robots-tag"]).toContain(
    "noindex",
  );
});
test("sharing keeps discussions private", async ({
  request,
  playwright,
  baseURL,
}) => {
  const other = await playwright.request.newContext({ baseURL });
  try {
    for (const is_shared of [true, false]) {
      const created = await request.post("/api/study-spaces", {
        data: { title: "Test", is_shared },
      });
      expect(created.status()).toBe(201);
      const url = "/api/study-spaces/" + (await created.json()).space.id;
      expect(
        (await (await request.get(url)).json()).space.conversations,
      ).toHaveLength(1);
      const r = await other.get(url);
      expect(r.status()).toBe(is_shared ? 200 : 404);
      expect(r.headers()["cache-control"]).toContain("no-store");
      if (is_shared) expect((await r.json()).space.conversations).toEqual([]);
    }
  } finally {
    await other.dispose();
  }
});
test("mobile accessibility", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.locator(".skip-link")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#content")).toBeFocused();
  await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
  const issues = await page.evaluate(async () =>
    (await (window as any).axe.run()).violations.map((v: any) => [
      v.id,
      v.impact,
      v.nodes.slice(0, 2).map((n: any) => n.target),
    ]),
  );
  console.log(JSON.stringify(issues));
  expect(issues.filter((v: string[]) => v[1] === "critical")).toEqual([]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});
