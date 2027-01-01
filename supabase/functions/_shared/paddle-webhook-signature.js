const encoder = new TextEncoder();

function toHex(bytes) {
  return [...new Uint8Array(bytes)].map(value => value.toString(16).padStart(2, "0")).join("");
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function verifyPaddleSignature(
  rawBody,
  signature,
  secret,
  nowSeconds = Date.now() / 1000,
) {
  const parts = new Map<string, string[]>();
  for (const segment of signature.split(";")) {
    const [key, value] = segment.split("=", 2);
    if (key && value) parts.set(key, [...(parts.get(key) ?? []), value]);
  }
  const timestamp = parts.get("ts")?.[0];
  const signatures = parts.get("h1") ?? [];
  if (!timestamp || !/^\d+$/.test(timestamp) || signatures.length === 0 || !secret) return false;
  if (Math.abs(nowSeconds - Number(timestamp)) > 5) return false;

  const key = await crypto.subtle.importKey(
    "raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const digest = toHex(await crypto.subtle.sign(
    "HMAC", key, encoder.encode(timestamp + ":" + rawBody),
  ));
  return signatures.some(candidate => constantTimeEqual(candidate.toLowerCase(), digest));
}
