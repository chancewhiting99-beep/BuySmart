import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import { TEMPLATE_PRODUCTS, downloadRequestUrl, templateCheckoutOptions } from "../src/templates-catalog.js";
import { adjustmentTransactionId, classifyAdjustmentTransaction } from "../supabase/functions/_shared/paddle-adjustment-scope.js";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");

test("template catalog lists the four approved one-time Paddle prices", () => {
  assert.deepEqual(Object.fromEntries(Object.entries(TEMPLATE_PRODUCTS).map(([slug, p]) => [slug, [p.priceId, p.price]])), {
    "pnl-spreadsheet": ["pri_01mba9dreq2pab693xnrw85vpy", "$9"],
    "inventory-tracker": ["pri_01mba9f9hbe0x61dvgdepny8en", "$7"],
    "listing-pack": ["pri_01mba9fwdk1q38dfcktk0hzqy4", "$5"],
    "complete-bundle": ["pri_01mba9gd8k3f0fhd896n87hq6m", "$15"],
  });
});

test("each Buy button opens an overlay checkout with only its own template price", () => {
  for (const [slug, product] of Object.entries(TEMPLATE_PRODUCTS)) {
    const options = templateCheckoutOptions(slug, "https://buy-smart-s6np.onrender.com");
    assert.deepEqual(options.items, [{ priceId: product.priceId, quantity: 1 }]);
    assert.equal(options.settings.displayMode, "overlay");
    assert.equal(options.settings.successUrl, "https://buy-smart-s6np.onrender.com/templates/success?txn={transaction_id}");
    assert.equal("transactionId" in options, false);
  }
  assert.throws(() => templateCheckoutOptions("pro", "https://buy-smart-s6np.onrender.com"));
  assert.throws(() => templateCheckoutOptions("__proto__", "https://buy-smart-s6np.onrender.com"));
});

test("download links come from the template shop download function", () => {
  assert.equal(downloadRequestUrl("txn_01hvcc93znj3mpqt1tenkjb04y"), "https://tunexspwrroyssgdwaqs.supabase.co/functions/v1/templateshop-download?txn=txn_01hvcc93znj3mpqt1tenkjb04y");
});

test("templates page shows every product, uses the shared live Paddle.js setup and links policies", async () => {
  const html = await read("templates.html");
  for (const slug of Object.keys(TEMPLATE_PRODUCTS)) assert.ok(html.includes('data-template="' + slug + '"'), slug);
  for (const price of ["$9", "$7", "$5", "$15"]) assert.ok(html.includes(price), price);
  assert.match(html, /cdn\.paddle\.com\/paddle\/v2\/paddle\.js/);
  assert.match(html, /\/src\/templates\.js/);
  for (const link of ["/terms.html", "/privacy.html", "/refunds.html"]) assert.ok(html.includes('href="' + link + '"'), link);
  for (const img of ["preview-pnl.png", "preview-inventory.png", "preview-listings.png"]) {
    assert.ok(html.includes("/templates/" + img), img);
    await access(new URL("../public/templates/" + img, import.meta.url));
  }
  const js = await read("src/templates.js");
  assert.match(js, /import\.meta\.env\.VITE_PADDLE_CLIENT_TOKEN/);
  assert.match(js, /initializePaddle/);
  assert.doesNotMatch(js + html, /paddle-checkout"|functions\/v1\/paddle-checkout/);
  assert.doesNotMatch(js, /sandbox/i);
  const success = await read("templates-success.html");
  assert.match(success, /id="downloadBox"/);
  assert.match(success, /noindex/);
});

test("navigation links to /templates", async () => {
  for (const path of ["index.html", "src/main.js", "pricing.html", "public/pricing/index.html"]) {
    assert.ok((await read(path)).includes('href="/templates"'), path);
  }
});

test("vite build emits /templates and /templates/success directory pages", async () => {
  const { execFileSync } = await import("node:child_process");
  const { mkdtemp, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const out = await mkdtemp(tmpdir() + "/buysmart-templates-build-");
  try {
    execFileSync(new URL("../node_modules/.bin/vite", import.meta.url).pathname, ["build", "--outDir", out, "--emptyOutDir"], {
      cwd: new URL("..", import.meta.url).pathname, stdio: "pipe",
    });
    for (const path of ["/templates.html", "/templates/index.html", "/templates/success/index.html"]) {
      await access(out + path);
    }
    const built = await readFile(out + "/templates/index.html", "utf8");
    assert.match(built, /\/assets\/templates-[^"]+\.js/);
    await access(out + "/templates/preview-pnl.png");
  } finally {
    await rm(out, { recursive: true, force: true });
  }
});

test("adjustments are scoped to transactions that contain a BUY SMART plan price", () => {
  const plans = new Map([["pri_01mb9zbydnq3e1trr2nc32vsrk", "starter"], ["pri_01mb9mkkw2gnj4sz6ty70wb0wx", "pro"]]);
  assert.equal(classifyAdjustmentTransaction({ items: [{ price: { id: "pri_01mb9mkkw2gnj4sz6ty70wb0wx" } }] }, plans), "buysmart");
  assert.equal(classifyAdjustmentTransaction({ items: [{ price_id: "pri_01mb9zbydnq3e1trr2nc32vsrk" }] }, plans), "buysmart");
  for (const product of Object.values(TEMPLATE_PRODUCTS)) {
    assert.equal(classifyAdjustmentTransaction({ subscription_id: null, items: [{ price: { id: product.priceId } }] }, plans), "other", product.name);
  }
  assert.equal(classifyAdjustmentTransaction({ items: [] }, plans), "unknown");
  assert.equal(classifyAdjustmentTransaction(null, plans), "unknown");
  assert.equal(classifyAdjustmentTransaction({ items: [{}] }, plans), "unknown");
  assert.equal(adjustmentTransactionId({ data: { transaction_id: "txn_01hvcc93znj3mpqt1tenkjb04y" } }), "txn_01hvcc93znj3mpqt1tenkjb04y");
  assert.equal(adjustmentTransactionId({ data: { transaction_id: "bad" } }), null);
});

test("paddle-webhook checks the adjusted transaction before applying an adjustment", async () => {
  const source = await read("supabase/functions/paddle-webhook/index.ts");
  assert.match(source, /adjustmentScope\(event, priceToPlan\)/);
  assert.match(source, /Ignored; adjustment is not for a BUY SMART plan/);
  assert.match(source, /"transaction\.completed"\]\.includes\(event\.event_type\)/);
});
