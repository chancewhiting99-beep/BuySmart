import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const base = "https://buy-smart-s6np.onrender.com";
const read = p => readFile(new URL("../" + p, import.meta.url));
const text = async p => (await read(p)).toString("utf8");
const pages = [
  ["index.html", "/"],
  ["pricing.html", "/pricing.html"],
  ["public/terms.html", "/terms.html"],
  ["public/privacy.html", "/privacy.html"],
  ["public/refunds.html", "/refunds.html"],
];
const metas = (html, key) => [...html.matchAll(/<meta\s+(?:name|property)="([^"]+)"\s+content="([^"]*)"\s*>/g)]
  .filter(m => m[1] === key).map(m => m[2]);

test("public pages have unique titles and descriptions and complete sharing metadata", async () => {
  const titles = new Set(), descriptions = new Set();
  for (const [path, url] of pages) {
    const html = await text(path);
    const title = [...html.matchAll(/<title>(.*?)<\/title>/g)].map(m => m[1]);
    assert.equal(title.length, 1, path);
    titles.add(title[0]);
    const desc = metas(html, "description");
    assert.equal(desc.length, 1, path);
    assert.ok(desc[0].length > 20, path);
    descriptions.add(desc[0]);
    assert.deepEqual([...html.matchAll(/<link rel="canonical" href="([^"]+)">/g)].map(m => m[1]), [base + url], path);
    assert.deepEqual(metas(html, "og:url"), [base + url], path);
    assert.deepEqual(metas(html, "og:title"), title, path);
    assert.deepEqual(metas(html, "og:description"), desc, path);
    assert.deepEqual(metas(html, "og:image"), [base + "/og-image.png"], path);
    assert.deepEqual(metas(html, "twitter:card"), ["summary_large_image"], path);
    assert.deepEqual(metas(html, "twitter:title"), title, path);
    assert.deepEqual(metas(html, "twitter:image"), [base + "/og-image.png"], path);
    for (const icon of ["/favicon.svg", "/favicon-32x32.png", "/apple-touch-icon.png", "/favicon.ico"]) {
      assert.ok(html.includes('href="' + icon + '"'), path + " " + icon);
      assert.ok((await read("public" + icon)).length > 0, icon);
    }
    if (path.startsWith("public/")) {
      assert.equal(await text(path.replace(".html", "/index.html")), html, path + " directory copy");
    }
  }
  const pricingFallback = await text("public/pricing/index.html");
  assert.deepEqual([...pricingFallback.matchAll(/<title>(.*?)<\/title>/g)].map(m => m[1]), ["Pricing: Starter, Pro and Advanced | SoldMargin"]);
  assert.deepEqual(metas(pricingFallback, "og:image"), [base + "/og-image.png"]);
  assert.equal(titles.size, pages.length);
  assert.equal(descriptions.size, pages.length);
});

test("share image and favicon images have the expected dimensions", async () => {
  for (const [path, width, height] of [
    ["public/og-image.png", 1200, 630],
    ["public/favicon-32x32.png", 32, 32],
    ["public/apple-touch-icon.png", 180, 180],
  ]) {
    const png = await read(path);
    assert.equal(png.subarray(1, 4).toString(), "PNG", path);
    assert.equal(png.readUInt32BE(16), width, path);
    assert.equal(png.readUInt32BE(20), height, path);
  }
  assert.match(await text("public/favicon.svg"), /<svg/);
});

test("structured data lists free workspace and approved three-tier monthly and annual offers", async () => {
  const html = await text("index.html");
  const data = JSON.parse(html.match(/<script type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/)[1]);
  const app = data["@graph"].find(x => x["@type"] === "SoftwareApplication");
  const product = data["@graph"].find(x => x["@type"] === "Product");
  assert.ok(app.offers.some(o => o.name === "Free workspace" && o.price === "0"));
  const expected = [
    ["SoldMargin Starter Monthly", "9.00", "MON"],
    ["SoldMargin Starter Annual", "90.00", "ANN"],
    ["SoldMargin Pro Monthly", "19.00", "MON"],
    ["SoldMargin Pro Annual", "190.00", "ANN"],
    ["SoldMargin Advanced Monthly", "39.00", "MON"],
    ["SoldMargin Advanced Annual", "390.00", "ANN"],
  ];
  for (const [name, price, unitCode] of expected) {
    for (const list of [app.offers, product.offers]) {
      const offer = list.find(o => o.name === name);
      assert.ok(offer, name);
      assert.equal(offer.price, price, name);
      assert.equal(offer.priceCurrency, "USD", name);
      assert.equal(offer.priceSpecification.unitCode, unitCode, name);
    }
  }
  const fallback = await text("public/pricing/index.html");
  for (const p of ["$9", "$90", "$19", "$190", "$39", "$390"]) assert.ok(fallback.includes(p), p);
});

test("crawler files list every public page and omit private routes", async () => {
  const robots = await text("public/robots.txt");
  assert.match(robots, /^User-agent: \*$/m);
  assert.match(robots, /^Allow: \/$/m);
  assert.ok(robots.includes("Sitemap: " + base + "/sitemap.xml"));
  const locs = [...(await text("public/sitemap.xml")).matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1]);
  assert.deepEqual(locs, [base + "/", base + "/pricing.html", base + "/templates", base + "/terms.html", base + "/privacy.html", base + "/refunds.html"]);
});

test("welcome links redirect to the workspace without indexing", async () => {
  const html = await text("public/welcome.html");
  assert.equal(await text("public/welcome/index.html"), html);
  assert.match(html, /<meta http-equiv="refresh" content="0;url=\/#\/app">/);
  assert.match(html, /<a href="\/#\/app">/);
  assert.match(html, /<meta name="robots" content="noindex,follow">/);
});
