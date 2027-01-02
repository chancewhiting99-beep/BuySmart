import test from "node:test";
import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import { describeDownloadResponse, downloadRequestUrl, normalizeTransactionId } from "../src/templates-catalog.js";

const read = path => readFile(new URL("../" + path, import.meta.url), "utf8");

test("recovery input is trimmed and lowercased before validation", () => {
  assert.equal(normalizeTransactionId("  TXN_01HZZZZZZZZZZZZZZZZZZZZZZZ "), "txn_01hzzzzzzzzzzzzzzzzzzzzzzz");
  assert.equal(normalizeTransactionId(null), "");
});

test("download request includes the optional email only when given", () => {
  assert.equal(downloadRequestUrl("txn_01hzzzzzzzzzzzzzzzzzzzzzzz"), "https://tunexspwrroyssgdwaqs.supabase.co/functions/v1/templateshop-download?txn=txn_01hzzzzzzzzzzzzzzzzzzzzzzz");
  assert.match(downloadRequestUrl("txn_01hzzzzzzzzzzzzzzzzzzzzzzz", "a+b@example.com"), /&email=a%2Bb%40example\.com$/);
});

test("download responses map to friendly outcomes", () => {
  assert.equal(describeDownloadResponse(200, { downloadUrl: "https://x.test/f" }).kind, "ready");
  assert.equal(describeDownloadResponse(200, {}).kind, "error");
  assert.equal(describeDownloadResponse(410, { error: "refunded" }).kind, "refunded");
  assert.equal(describeDownloadResponse(404, { error: "not_found" }).kind, "not_found");
  assert.equal(describeDownloadResponse(202, { error: "not_paid" }).kind, "not_paid");
  assert.equal(describeDownloadResponse(202, { error: "pending" }).kind, "not_paid");
  assert.equal(describeDownloadResponse(403, { error: "not_templateshop" }).kind, "not_template");
  assert.equal(describeDownloadResponse(429, {}).kind, "rate_limited");
  assert.equal(describeDownloadResponse(400, { error: "invalid_transaction" }).kind, "invalid");
  assert.match(describeDownloadResponse(404, {}).message, /receipt/);
});

test("recovery page has the form, validates input and is linked from templates, success, FAQ and refunds", async () => {
  const page = await read("templates-download.html");
  for (const id of ["recoveryForm", "recoveryTxn", "recoveryEmail", "recoveryResult", "downloadLink"]) assert.ok(page.includes('id="' + id + '"'), id);
  assert.match(page, /noindex/);
  for (const link of ["/terms.html", "/privacy.html", "/refunds.html"]) assert.ok(page.includes('href="' + link + '"'), link);
  const js = await read("src/templates.js");
  assert.match(js, /TRANSACTION_ID_PATTERN\.test\(txn\)/);
  assert.match(js, /EMAIL_PATTERN\.test\(email\)/);
  for (const path of ["templates.html", "templates-success.html", "index.html", "src/main.js", "public/refunds.html", "public/refunds/index.html"]) {
    assert.ok((await read(path)).includes('href="/templates/download"'), path);
  }
  assert.match(await read("templates-success.html"), /Bookmark this or use your order number later/);
});

test("vite build emits /templates/download", async () => {
  const { execFileSync } = await import("node:child_process");
  const { mkdtemp, rm } = await import("node:fs/promises");
  const { tmpdir } = await import("node:os");
  const out = await mkdtemp(tmpdir() + "/buysmart-recovery-build-");
  try {
    execFileSync(new URL("../node_modules/.bin/vite", import.meta.url).pathname, ["build", "--outDir", out, "--emptyOutDir"], {
      cwd: new URL("..", import.meta.url).pathname, stdio: "pipe",
    });
    await access(out + "/templates/download/index.html");
    await access(out + "/templates/success/index.html");
  } finally {
    await rm(out, { recursive: true, force: true });
  }
});
