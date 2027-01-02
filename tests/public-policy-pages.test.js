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

test("terms and refund policy include the Paddle Merchant of Record disclosure", async () => {
  for (const slug of ["terms", "refunds", "pricing"]) {
    assert.ok((await read(pages[slug])).includes(MOR), slug);
  }
});

test("pricing shows Free and Pro at $19 per month and links policies", async () => {
  const html = await read(pages.pricing);
  assert.match(html, /Free workspace/);
  assert.match(html, /BUY SMART Pro/);
  assert.match(html, /\$19\.00/);
  assert.match(html, /per month/);
  assert.match(html, /Customer Acquisition Economics/i);
  assert.match(html, /checkout is not open/i);
  assert.doesNotMatch(html, /Amazon US marketplace research|Keepa catalog|active inventory items/i);
  assert.match(html, /href="\/terms\.html"/);
  assert.match(html, /href="\/refunds\.html"/);
});

test("refund policy states 14-day first-payment refund, cancel anytime, access until period end", async () => {
  const html = await read(pages.refunds);
  assert.match(html, /cancel anytime/i);
  assert.match(html, /until the end of the billing period you have already paid for/);
  assert.match(html, /does not limit any rights you have under applicable law/);
  assert.match(html, /Paddle may also handle refund requests under its/);
  for (const slug of ["refunds", "terms", "pricing"]) {
    for (const path of ["public/" + slug + ".html", pages[slug]]) {
      const page = await read(path);
      assert.ok(page.includes("You can receive a full refund on the first payment of a new BUY SMART Pro subscription (USD $19.00 per month) if you request it within 14 days of that payment."), path);
      assert.match(page, /Renewal payments are non-refundable/, path);
      assert.ok(page.includes('To request a refund, email <a href="mailto:chancewhiting99@gmail.com">chancewhiting99@gmail.com</a> or contact Paddle at <a href="https://paddle.net">paddle.net</a>.'), path);
      assert.match(page, /Paddle is the Merchant of Record and issues refunds to the original payment method\./, path);
      assert.match(page, /If your subscription is refunded, you lose Pro access\./, path);
      assert.doesNotMatch(page, /Subscription fees are non-refundable|no refunds/i, path);
    }
    assert.equal(await read("public/" + slug + ".html"), await read(pages[slug]), slug + " copies match");
  }
});

test("main site footers link to pricing and policy pages", async () => {
  for (const path of ["index.html", "src/main.js"]) {
    const source = await read(path);
    const footer = source.slice(source.indexOf('<footer class="marketing-footer">'));
    for (const slug of Object.keys(pages)) assert.ok(footer.includes('href="/' + slug + '.html"'), path + " " + slug);
  }
});

test("vite build copies the public policy pages into dist", async () => {
  const { execFileSync } = await import("node:child_process");
  const { mkdtemp, rm } = await import("node:fs/promises");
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
    await access(out + "/legal.css");
  } finally {
    await rm(out, { recursive: true, force: true });
  }
});
