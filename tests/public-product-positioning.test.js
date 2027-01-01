import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("public BUY SMART positioning explains profit-aware acquisition and honest $19 Pro availability", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const main = readFileSync(new URL("../src/main.js", import.meta.url), "utf8");
  for (const source of [html, main]) {
    assert.match(source, /what you can afford to spend/i);
    assert.match(source, /allowable customer acquisition cost/i);
    assert.match(source, /target ROAS/i);
    assert.match(source, /\$19/);
    assert.match(source, /checkout is not open yet/i);
  }
});
