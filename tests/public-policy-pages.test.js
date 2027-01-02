import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";

const pages = {
  pricing: "public/pricing/index.html",
  terms: "public/terms/index.html",
  privacy: "public/privacy/index.html",
  refunds: "public/refunds/index.html",
};
const read = p => readFile(new URL("../" + p, import.meta.url), "utf8");
const ADDRESS = "1901 US Hwy 150 N, Apt 2, Galesburg, IL 61401";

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

test("legal pages describe one Pro plan and do not claim checkout or Paddle is already live", async () => {
  const [pricing, terms, refunds, privacy] = await Promise.all([
    read(pages.pricing), read(pages.terms), read(pages.refunds), read(pages.privacy)
  ]);
  assert.match(pricing, /Pro/);
  assert.match(pricing, /\$19/);
  assert.doesNotMatch(pricing, /Starter|Advanced|Keepa|Amazon research|\$9|\$39|\$90|\$190|\$390/);
  for (const [slug, html] of [["terms", terms], ["refunds", refunds], ["pricing", pricing]]) {
    assert.match(html, /checkout is not currently available|checkout is not open/i, slug);
    assert.doesNotMatch(html, /Starter \(USD \$9|Advanced \(USD \$39|Paddle\.com is the Merchant of Record for all our orders/i, slug);
  }
  assert.match(privacy, /does not currently provide Amazon\/Keepa research/);
  assert.doesNotMatch(privacy, /If you use Amazon marketplace research, your search term is sent to Keepa/);
});

test("refund policy states the 14-day first-payment refund and cancellation terms across static pages", async () => {
  const statement = "You can receive a full refund on the first payment of a new BUY SMART paid subscription if you request it within 14 days of that payment.";
  for (const path of ["public/refunds.html", "public/terms.html", pages.refunds, pages.terms]) {
    const html = await read(path);
    assert.ok(html.includes(statement), path);
    assert.match(html, /Renewal payments are non-refundable/, path);
    assert.match(html, /cancel (anytime|your subscription at any time)/i, path);
    assert.match(html, /until the end of the billing period you have already paid for/, path);
    assert.match(html, /paid-plan access is revoked/, path);
    assert.match(html, /does not limit any rights you have under applicable law|limits any rights you have under applicable law/, path);
    assert.match(html, /To request a refund, email/, path);
    assert.match(html, /Approved refunds for payments processed by a third-party provider are returned through that provider to the original payment method\./, path);
  }
  const refund = await read("public/refunds.html");
  assert.match(refund, /If a third-party provider processes your payment, its buyer terms may also apply/);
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
