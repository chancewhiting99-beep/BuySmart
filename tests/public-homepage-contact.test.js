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

test("homepage copy presents one Pro plan and no reseller research", async () => {
  const html = await read("index.html");
  const main = await read("src/main.js");
  const publicMain = main.slice(main.indexOf("function publicView"), main.indexOf("function authView"));
  for (const [path, source] of [["index.html", html], ["src/main.js", publicMain]]) {
    assert.match(source, /Pro is \$19\/month|Pro \(\$19\/month\)/, path);
    assert.doesNotMatch(source, /Starter includes|Advanced includes|Keepa|Amazon US research|5, 25 or 100/, path);
    assert.doesNotMatch(source, /Paid plans will be considered only after/, path);
    assert.doesNotMatch(source, /Paid checkout is not open yet/, path);
  }
  assert.doesNotMatch(html, /How doesBUY SMART/);
});

test("public navigation links to the pricing page before and after JavaScript renders", async () => {
  for (const path of ["index.html", "src/main.js"]) {
    const source = await read(path);
    const nav = source.slice(source.indexOf('<nav aria-label="Main navigation">'));
    assert.ok(nav.slice(0, nav.indexOf("</nav>")).includes('href="/pricing.html"'), path);
  }
});
