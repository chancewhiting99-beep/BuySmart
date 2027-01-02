import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");

const customerFacing = [
  "index.html", "pricing.html", "public/pricing/index.html",
  "public/privacy.html", "public/privacy/index.html",
  "public/terms.html", "public/terms/index.html",
  "public/refunds.html", "public/refunds/index.html",
  "src/main.js", "src/pricing.js", "src/growth-studio-ui.js", "src/workspace-tabs.js",
];

test("customer pages and active app code do not advertise Amazon or Keepa research", async () => {
  for (const path of customerFacing) {
    const source = await read(path);
    assert.doesNotMatch(source, /amazon|keepa/i, path);
  }
});

test("pricing and legal pages describe one Pro monthly offer with checkout still locked", async () => {
  for (const path of ["pricing.html", "public/pricing/index.html", "public/terms.html", "public/terms/index.html", "public/refunds.html", "public/refunds/index.html", "src/pricing.js"]) {
    const source = await read(path);
    assert.doesNotMatch(source, /Starter|Advanced|annual|yearly/i, path);
  }
  const fallback = await read("public/pricing/index.html");
  assert.match(fallback, /Pro/);
  assert.match(fallback, /\$19/);
  assert.match(fallback, /25 complete campaign kits/);
  assert.match(fallback, /checkout is not yet activated/i);
});
