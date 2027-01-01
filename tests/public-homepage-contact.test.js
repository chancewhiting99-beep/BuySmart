import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");

test("static homepage fallback has no owner placeholders and shows the published contact email", async () => {
  const html = await read("index.html");
  assert.doesNotMatch(html, /\[OWNER/i);
  assert.doesNotMatch(html, /Direct contact details need to be confirmed by the owner/i);
  assert.doesNotMatch(html, /Prepare message/);
  assert.match(html, /mailto:chancewhiting99@gmail\.com/);
});

test("static homepage fallback matches the published pricing and has no heading typo", async () => {
  const html = await read("index.html");
  assert.doesNotMatch(html, /Paid plans will be considered only after/);
  assert.doesNotMatch(html, /How doesBUY SMART/);
  assert.match(html, /USD \$19\.00 per month/);
});

test("public navigation links to the pricing page before and after JavaScript renders", async () => {
  for (const path of ["index.html", "src/main.js"]) {
    const source = await read(path);
    const nav = source.slice(source.indexOf('<nav aria-label="Main navigation">'));
    assert.ok(nav.slice(0, nav.indexOf("</nav>")).includes('href="/pricing.html"'), path);
  }
});
