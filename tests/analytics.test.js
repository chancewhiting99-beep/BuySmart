import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  cleanTag, referrerHost, readTouchFromLocation, resolveFirstTouch, channelFor,
  buildEventRow, checkoutAttribution, trackFunnelEvent, pageViewEventFor, FIRST_TOUCH_KEY
} from "../src/analytics.js";

const read = p => readFile(new URL("../" + p, import.meta.url), "utf8");
const memoryStorage = () => { const m = new Map(); return { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)) }; };

test("first visit captures UTM parameters and the external referrer host", () => {
  const touch = readTouchFromLocation("?utm_source=Reddit&utm_medium=Social&utm_campaign=Launch%20Week&x=1", "https://www.reddit.com/r/Flipping/comments/abc", "buy-smart-s6np.onrender.com");
  assert.deepEqual(touch, { utm_source: "reddit", utm_medium: "social", utm_campaign: "launch week", referrer_host: "reddit.com" });
});

test("same-site referrers and invalid referrers are ignored", () => {
  assert.equal(referrerHost("https://buy-smart-s6np.onrender.com/pricing.html", "buy-smart-s6np.onrender.com"), null);
  assert.equal(referrerHost("not a url", "buy-smart-s6np.onrender.com"), null);
  assert.equal(referrerHost("", "x"), null);
});

test("tags are sanitized and length limited", () => {
  assert.equal(cleanTag("  <script>alert(1)</script> "), "scriptalert1/script");
  assert.equal(cleanTag("a".repeat(200)).length, 80);
  assert.equal(cleanTag(""), null);
  assert.equal(cleanTag(null), null);
});

test("first touch wins over later visits", () => {
  const storage = memoryStorage();
  const first = resolveFirstTouch(storage, { utm_source: "x", utm_medium: "dm", utm_campaign: "launch", referrer_host: null });
  assert.equal(first.utm_source, "x");
  const later = resolveFirstTouch(storage, { utm_source: "google", utm_medium: null, utm_campaign: null, referrer_host: "google.com" });
  assert.equal(later.utm_source, "x");
  assert.equal(later.utm_medium, "dm");
  assert.ok(storage.getItem(FIRST_TOUCH_KEY));
});

test("blocked storage does not break attribution for the current page", () => {
  const blocked = { getItem() { throw new Error("blocked"); }, setItem() { throw new Error("blocked"); } };
  assert.equal(resolveFirstTouch(blocked, { utm_source: "ih", utm_medium: null, utm_campaign: null, referrer_host: null }).utm_source, "ih");
});

test("channel falls back from utm_source to referrer to direct", () => {
  assert.equal(channelFor({ utm_source: "reddit", referrer_host: "google.com" }), "reddit");
  assert.equal(channelFor({ utm_source: null, referrer_host: "google.com" }), "google.com");
  assert.equal(channelFor({}), "direct");
});

test("event rows contain only the funnel step and campaign tags", () => {
  const row = buildEventRow("pricing_view", { utm_source: "X", utm_medium: null, utm_campaign: null, referrer_host: "t.co" });
  assert.deepEqual(Object.keys(row).sort(), ["event_name", "referrer_host", "utm_campaign", "utm_medium", "utm_source"]);
  assert.equal(row.utm_source, "x");
  assert.equal(buildEventRow("signup", {}), null);
});

test("checkout attribution is flat, carries the channel and never includes personal data", () => {
  const data = checkoutAttribution({ utm_source: "reddit", utm_medium: "social", utm_campaign: null, referrer_host: "reddit.com" });
  assert.deepEqual(data, { channel: "reddit", utm_source: "reddit", utm_medium: "social" });
  for (const v of Object.values(data)) assert.equal(typeof v, "string");
  assert.deepEqual(checkoutAttribution({}), { channel: "direct" });
  assert.equal(checkoutAttribution({ referrer_host: "google.com" }).channel, "google.com");
});

test("page views map to funnel steps", () => {
  assert.equal(pageViewEventFor("/"), "landing_view");
  assert.equal(pageViewEventFor("/index.html"), "landing_view");
  assert.equal(pageViewEventFor("/pricing.html"), "pricing_view");
  assert.equal(pageViewEventFor("/pricing/"), "pricing_view");
  assert.equal(pageViewEventFor("/privacy.html"), null);
});

test("tracking posts anonymously with the public key and never throws", async () => {
  const calls = [];
  const ok = await trackFunnelEvent("landing_view", {
    supabaseUrl: "https://example.supabase.co", anonKey: "sb_publishable_test",
    fetchImpl: async (url, init) => { calls.push({ url, init }); return { ok: true }; }
  });
  assert.equal(ok, true);
  assert.equal(calls[0].url, "https://example.supabase.co/rest/v1/site_funnel_events");
  assert.equal(calls[0].init.headers.apikey, "sb_publishable_test");
  assert.equal(calls[0].init.headers.authorization, undefined);
  const body = JSON.parse(calls[0].init.body);
  assert.equal(body.event_name, "landing_view");
  assert.equal(await trackFunnelEvent("landing_view", { supabaseUrl: "https://x", anonKey: "k", fetchImpl: async () => { throw new Error("offline"); } }), false);
});

test("funnel steps are wired into the landing page, pricing page and checkout", async () => {
  const [main, pricing, checkout] = await Promise.all([read("src/main.js"), read("src/pricing.js"), read("src/paddle-checkout.js")]);
  assert.match(main, /trackFunnelEvent\(viewEvent\)/);
  assert.match(pricing, /trackFunnelEvent\(viewEvent\)/);
  assert.match(pricing, /trackFunnelEvent\("checkout_opened"\)/);
  assert.match(pricing, /checkout\.completed"\) trackFunnelEvent\("checkout_completed"\)/);
  assert.equal(pageViewEventFor("/"), "landing_view");
});

test("analytics migration is insert-only for anon, rate-limited, and stores no PII or IP", async () => {
  const sql = await read("supabase/migrations/20270102150000_site_funnel_analytics.sql");
  assert.match(sql, /enable row level security/);
  assert.match(sql, /for insert to anon/);
  assert.doesNotMatch(sql, /for select to (anon|authenticated)/);
  assert.match(sql, /grant insert \(event_name, utm_source, utm_medium, utm_campaign, referrer_host\) on table public\.site_funnel_events to anon/);
  assert.match(sql, /rate limit/);
  assert.match(sql, /security_invoker = true/);
  assert.match(sql, /create or replace view public\.site_funnel_by_channel/);
  const table = sql.slice(sql.indexOf("create table"), sql.indexOf("comment on table"));
  assert.doesNotMatch(table, /\bip\b|ip_address|user_id|email|user_agent|cookie/i);
  assert.ok("20270102150000" > "20270102140000");
});

test("privacy policy describes the first-party analytics accurately", async () => {
  for (const p of ["public/privacy.html", "public/privacy/index.html"]) {
    const html = await read(p);
    assert.doesNotMatch(html, /We do not use advertising or analytics trackers/);
    assert.match(html, /we do not use analytics cookies/);
    assert.match(html, /utm_source, utm_medium and utm_campaign/);
    assert.match(html, /no name, email address, account identifier or IP address/);
  }
});

test("analytics adds no cookies and no third-party analytics scripts", async () => {
  const src = await read("src/analytics.js");
  assert.doesNotMatch(src, /document\.cookie/);
  for (const p of ["index.html", "pricing.html"]) {
    assert.doesNotMatch(await read(p), /googletagmanager|google-analytics|plausible|goatcounter|cloudflareinsights/i);
  }
});

import { buildCheckoutCustomData, sanitizeCheckoutAttribution, cleanAttributionValue } from "../supabase/functions/_shared/checkout-attribution.js";

const server = { user_id: "user-123", plan: "pro", interval: "month", product: "BUY SMART" };

test("server merges sanitized attribution and keeps user_id, plan, interval and product authoritative", () => {
  const merged = buildCheckoutCustomData(server, { plan: "pro", interval: "month", attribution: { utm_source: "Reddit", utm_medium: "social", utm_campaign: "Launch", channel: "reddit" } });
  assert.deepEqual(merged, { utm_source: "reddit", utm_medium: "social", utm_campaign: "launch", channel: "reddit", ...server });
});

test("client values can never override the account link or plan", () => {
  const merged = buildCheckoutCustomData(server, {
    attribution: { user_id: "attacker", plan: "advanced", interval: "year", product: "x", utm_source: "x" },
    user_id: "attacker",
  });
  assert.equal(merged.user_id, "user-123");
  assert.equal(merged.plan, "pro");
  assert.equal(merged.interval, "month");
  assert.equal(merged.product, "BUY SMART");
  assert.equal(merged.utm_source, "x");
});

test("unknown keys, non-string values and malformed attribution are ignored", () => {
  assert.deepEqual(sanitizeCheckoutAttribution({ referrer_host: "google.com", email: "a@b.c", utm_source: 42, utm_medium: { a: 1 }, channel: ["x"] }), {});
  assert.deepEqual(sanitizeCheckoutAttribution("utm_source=x"), {});
  assert.deepEqual(sanitizeCheckoutAttribution(["x"]), {});
  assert.deepEqual(buildCheckoutCustomData(server, {}), server);
  assert.deepEqual(buildCheckoutCustomData(server, null), server);
  assert.deepEqual(buildCheckoutCustomData(server, { attribution: "bad" }), server);
});

test("attribution values are truncated to short strings and stripped of unsafe characters", () => {
  assert.equal(cleanAttributionValue("a".repeat(300)).length, 80);
  assert.equal(cleanAttributionValue("<script>alert(1)</script>"), "scriptalert1/script");
  assert.equal(cleanAttributionValue("   "), null);
  assert.equal(cleanAttributionValue(null), null);
});

test("browser sends attribution in the checkout request body and never passes customData to Paddle", async () => {
  assert.deepEqual(checkoutAttribution({ utm_source: "test", utm_medium: "qa", utm_campaign: "check" }), { channel: "test", utm_source: "test", utm_medium: "qa", utm_campaign: "check" });
  assert.deepEqual(checkoutAttribution({}), { channel: "direct" });
  const [pricing, opener, fn] = await Promise.all([read("src/pricing.js"), read("src/paddle-checkout.js"), read("supabase/functions/paddle-checkout/index.ts")]);
  assert.match(pricing, /body: \{ plan, interval, attribution \}/);
  assert.doesNotMatch(pricing, /customData/);
  assert.doesNotMatch(opener, /customData/);
  assert.match(fn, /custom_data: buildCheckoutCustomData\(\{ user_id: user\.id, plan, interval, product: "BUY SMART" \}, body\)/);
});
