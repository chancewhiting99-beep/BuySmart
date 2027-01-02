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

test("homepage FAQ has no stale pricing answer and no heading typo, before and after JavaScript renders", async () => {
  for (const path of ["index.html", "src/main.js"]) {
    const source = await read(path);
    assert.doesNotMatch(source, /Paid plans will be considered only after/, path);
    assert.match(source, /Starter includes 5|5 on Starter/ , path);
    assert.match(source, /Pro includes 25|25 on Pro/, path);
    assert.match(source, /Advanced includes 100|100 on Advanced/, path);
    assert.doesNotMatch(source, /BUY SMART Pro is available now at USD \$19\/month, billed through Paddle/, path);
    assert.doesNotMatch(source, /Paid checkout is not open yet/, path);
  }
  assert.doesNotMatch(await read("index.html"), /How doesBUY SMART/);
});

test("public navigation links to the pricing page before and after JavaScript renders", async () => {
  for (const path of ["index.html", "src/main.js"]) {
    const source = await read(path);
    const nav = source.slice(source.indexOf('<nav aria-label="Main navigation">'));
    assert.ok(nav.slice(0, nav.indexOf("</nav>")).includes('href="/pricing.html"'), path);
  }
});
