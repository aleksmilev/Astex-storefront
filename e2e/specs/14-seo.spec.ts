import { expect, test } from "@playwright/test";

const PRODUCT = "/produkt/lenovo-thinkpad-e16-gen-2-16-ax-1001";

test.describe("SEO smoke (server-rendered HTML, no JavaScript)", () => {
  test("the product page has title, canonical and Product JSON-LD in EUR", async ({
    request,
  }) => {
    const res = await request.get(PRODUCT);
    expect(res.status()).toBe(200);
    const html = await res.text();

    expect(html).toMatch(/<title>[^<]*Lenovo ThinkPad E16/);
    expect(html).toMatch(
      /<link rel="canonical" href="https?:\/\/[^"]+\/produkt\/lenovo-thinkpad-e16-gen-2-16-ax-1001"/,
    );

    const blocks = [
      ...html.matchAll(
        /<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g,
      ),
    ].map((m) => JSON.parse(m[1]));
    const product = blocks.flat().find((b) => b["@type"] === "Product");
    expect(product, "a Product JSON-LD block").toBeTruthy();
    expect(product.sku).toBe("AX-1001");
    expect(product.offers.priceCurrency).toBe("EUR");
    expect(blocks.flat().some((b) => b["@type"] === "BreadcrumbList")).toBe(
      true,
    );
  });

  test("sitemap.xml lists the product and robots.txt points to it", async ({
    request,
  }) => {
    const sitemap = await request.get("/sitemap.xml");
    expect(sitemap.status()).toBe(200);
    expect(sitemap.headers()["content-type"]).toContain("xml");
    expect(await sitemap.text()).toContain(
      "/produkt/lenovo-thinkpad-e16-gen-2-16-ax-1001",
    );

    const robots = await request.get("/robots.txt");
    expect(robots.status()).toBe(200);
    expect(await robots.text()).toMatch(
      /^Sitemap: https?:\/\/.+\/sitemap\.xml$/m,
    );
  });

  test("an unknown route is a 404", async ({ request }) => {
    expect((await request.get("/nqma-takava-stranitsa")).status()).toBe(404);
  });

  test("the search page is noindex", async ({ request }) => {
    const res = await request.get("/tarsene?q=thinkpad");
    const html = await res.text();
    expect(html).toMatch(/<meta name="robots" content="noindex/);
  });

  test("personal pages are noindex through the X-Robots-Tag header", async ({
    request,
  }) => {
    for (const path of ["/kolichka", "/porachka", "/profil"]) {
      const res = await request.get(path);
      expect(res.headers()["x-robots-tag"], path).toContain("noindex");
    }
  });
});
