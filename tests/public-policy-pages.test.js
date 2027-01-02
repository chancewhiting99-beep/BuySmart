import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";

const pages = {
  pricing: "public/pricing/index.html",
  terms: "public/terms/index.html",
  privacy: "public/privacy/index.html",
  refunds: "public/refunds/index.html",
};
const read = (p) => readFile(new URL("../" + p, import.meta.url), "utf8");
const ADDRESS = "1901 US Hwy 150 N, Apt 2, Galesburg, IL 61401";
const MOR = "Our order process is conducted by our online reseller Paddle.com. Paddle.com is the Merchant of Record for all our orders.";

test("public policy pages are static files with full text and no scripts", async () => {
  for (const [slug, path] of Object.entries(pages)) {
    const html = await read(path);
    assert.match(html, /<main>/, slug);
    assert.doesNotMatch(html, /<script/i, slug + " must not depend on JavaScript");
    assert.ok(html.replace(/<[^>]+>/g, " ").split(/\s+/).length > 150, slug + " should contain full text");
    assert.match(html, /Chance Alan Whiting/, slug);
    assert.ok(html.includes(ADDRESS), slug + " address");
    assert.match(html, /chancewhiting99@gmail\.com/, slug);
    assert.doesNotMatch(html, /DRAFT FOR [A-Z]|NOT EFFECTIVE|\{\{|\[(OWNER|SUPPORT|DATE|STATE|BUSINESS)/i, slug);
    assert.doesNotMatch(html, /SavageDeals|SIRRAVEX/i, slug);
    for (const other of Object.keys(pages)) assert.ok(html.includes('href="/' + other + '.html"'), slug + " links " + other);
  }
  await access(new URL("../public/legal.css", import.meta.url));
});

test("legal pages carry the effective date and seller details", async () => {
  for (const slug of ["terms", "privacy", "refunds"]) {
    assert.match(await read(pages[slug]), /Effective date: January 1, 2027/, slug);
  }
  const terms = await read(pages.terms);
  assert.match(terms, /laws of the State of Illinois/);
  assert.match(terms, /state and federal courts located in Illinois/);
});

test("terms, refund and pricing policy include the Paddle Merchant of Record disclosure", async () => {
  for (const slug of ["terms", "refunds", "pricing"]) assert.ok((await read(pages[slug])).includes(MOR), slug);
});

test("static pricing fallback lists all three plans and six base price points", async () => {
  const html = await read(pages.pricing);
  assert.match(html, /Starter/);
  assert.match(html, /Pro/);
  assert.match(html, /Advanced/);
  for (const price of ["$9", "$90", "$19", "$190", "$39", "$390"]) assert.ok(html.includes(price), price);
  assert.match(html, /5 complete campaign kits/);
  assert.match(html, /25 complete campaign kits/);
  assert.match(html, /100 complete campaign kits/);
  assert.match(html, /href="\/terms\.html"/);
  assert.match(html, /href="\/refunds\.html"/);
});

test("refund policy states the 14-day first-payment refund and cancellation terms across static pages", async () => {
  const statement = "You can receive a full refund on the first payment of a new SoldMargin paid subscription if you request it within 14 days of that payment.";
  for (const path of ["public/refunds.html", "public/terms.html", pages.refunds, pages.terms]) {
    const html = await read(path);
    assert.ok(html.includes(statement), path);
    assert.match(html, /Renewal payments are non-refundable/, path);
    assert.match(html, /cancel (anytime|your subscription at any time)/i, path);
    assert.match(html, /until the end of the billing period you have already paid for/, path);
    assert.match(html, /paid-plan access is revoked/, path);
    assert.match(html, /does not limit any rights you have under applicable law|limits any rights you have under applicable law/, path);
    assert.match(html, /To request a refund, email/, path);
    assert.match(html, /Paddle is the Merchant of Record and issues refunds to the original payment method\./, path);
  }
  const refund = await read("public/refunds.html");
  assert.match(refund, /Paddle may also handle refund requests under its/);
  const pricing = await read(pages.pricing);
  assert.ok(pricing.includes(statement));
  assert.match(pricing, /Renewal payments are non-refundable/);
  assert.match(pricing, /paid-plan access is revoked/);
  assert.equal(await read("public/refunds.html"), await read(pages.refunds), "refund copies match");
  assert.equal(await read("public/terms.html"), await read(pages.terms), "terms copies match");
});

test("main site footers link to pricing and policy pages", async () => {
  for (const path of ["index.html", "src/main.js"]) {
    const source = await read(path);
    const footer = source.slice(source.indexOf('<footer class="marketing-footer">'));
    for (const slug of Object.keys(pages)) assert.ok(footer.includes('href="/' + slug + '.html"'), path + " " + slug);
  }
});

test("vite build copies public policy pages and emits the interactive pricing page", async () => {
  const { execFileSync } = await import("node:child_process");
  const { mkdtemp, rm, readFile } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const out = await mkdtemp(tmpdir() + "/buysmart-policy-build-");
  try {
    execFileSync(new URL("../node_modules/.bin/vite", import.meta.url).pathname, ["build", "--outDir", out, "--emptyOutDir"], {
      cwd: new URL("..", import.meta.url).pathname, stdio: "pipe",
    });
    for (const slug of Object.keys(pages)) {
      const html = await readFile(out + "/" + slug + "/index.html", "utf8");
      assert.match(html, /Chance Alan Whiting/, slug);
    }
    const interactivePricing = await readFile(out + "/pricing.html", "utf8");
    assert.match(interactivePricing, /paddle\.js/);
    assert.match(interactivePricing, /\/assets\/.*\.js/);
    await access(out + "/legal.css");
    await access(out + "/welcome/index.html");
  } finally {
    await rm(out, { recursive: true, force: true });
  }
});
