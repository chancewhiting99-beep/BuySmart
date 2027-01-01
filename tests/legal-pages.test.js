import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const drafts = [
  "docs/legal/TERMS_OF_SERVICE_DRAFT.md",
  "docs/legal/PRIVACY_POLICY_DRAFT.md",
  "docs/legal/CANCELLATION_AND_REFUND_POLICY_DRAFT.md",
];

test("defines only the three legal preview routes", () => {
  const source = read("src/legal-pages.js");
  const open = source.indexOf("const pages = {");
  const block = source.slice(open, source.indexOf("};", open));
  const routes = [...block.matchAll(/^\s*"([^"]+)":/gm)].map(match => match[1]).sort();
  assert.deepEqual(routes, ["/legal/privacy", "/legal/refunds", "/legal/terms"]);
  // Route lookup must not match inherited object properties.
  assert.match(source, /Object\.hasOwn\(pages, route\)/);
});

test("every legal draft stays marked as a non-effective review draft", () => {
  for (const path of drafts) {
    const text = read(path);
    assert.match(text, /DRAFT FOR .*REVIEW — NOT EFFECTIVE/i, path);
    assert.match(text, /\[DATE — OWNER TO APPROVE\]/, path);
    assert.match(text, /\[OWNER'S VERIFIED LEGAL NAME\]/, path);
    assert.match(text, /\[BUSINESS MAILING ADDRESS\]/, path);
  }
  assert.match(read("docs/legal/TERMS_OF_SERVICE_DRAFT.md"), /\[STATE TO CONFIRM\]/);
  assert.match(read("docs/legal/TERMS_OF_SERVICE_DRAFT.md"), /\[COUNTY AND STATE TO CONFIRM\]/);
});

test("legal preview page warns that drafts are not for customer acceptance", () => {
  const source = read("src/legal-pages.js");
  assert.match(source, /not effective, not legally approved, and not for customer acceptance/);
  assert.match(source, /function escapeHtml/);
  // Draft markdown is escaped before any inline formatting is applied.
  assert.ok(source.indexOf("return escapeHtml(value)") > 0);
});

test("legal preview routes survive sign-in state changes and are linked as drafts", () => {
  const main = read("src/main.js");
  const guards = main.match(/isLegalRoute\(currentRoute\(\)\)/g) ?? [];
  assert.ok(guards.length >= 4, "expected legal route guards on initial load, public view, hash change, and auth change");
  for (const route of ["#/legal/terms", "#/legal/privacy", "#/legal/refunds"]) {
    assert.ok(main.includes('href="' + route + '"'), route);
  }
  assert.match(main, /Terms · draft/);
  // Preview links must not be wired as acceptance checkboxes or checkout consent.
  assert.doesNotMatch(main, /accept[-_ ]?(terms|legal)/i);
});
