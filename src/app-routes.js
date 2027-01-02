// Hash-route helpers for the SoldMargin single-page app.
// Routes look like #/login and #/app. Homepage section links (#value, #faq, ...) are plain anchors,
// and Supabase auth links can arrive as #access_token=...&type=..., so neither is treated as a route.

export const PUBLIC_SECTION_IDS = new Set(["value", "workflow", "faq", "offer", "contact", "contact-form"]);
export const KNOWN_ROUTES = new Set(["/", "/login", "/app", "/reset-password", "/forgot-password"]);

export function classifyHash(hash) {
  const raw = String(hash ?? "").replace(/^#/, "");
  if (!raw || raw === "/") return { kind: "route", route: "/" };
  if (PUBLIC_SECTION_IDS.has(raw)) return { kind: "section", route: "/", section: raw };
  // Supabase implicit-flow callbacks: access_token=..., error=..., error_description=...
  if (!raw.startsWith("/") && /(^|&)(access_token|refresh_token|error|error_code|error_description|type)=/.test(raw)) {
    return { kind: "auth-callback", route: "/" };
  }
  const route = raw.startsWith("/") ? raw.replace(/\/+$/, "") || "/" : "/" + raw;
  if (KNOWN_ROUTES.has(route)) return { kind: "route", route };
  return { kind: "unknown", route };
}

// Polls a loader until the entitlement grants paid access or attempts run out.
export async function waitForPaidEntitlement(loadEntitlement, isPaid, { attempts = 10, delayMs = 3000, sleep = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
  let last = null;
  let lastError = null;
  for (let i = 0; i < attempts; i++) {
    try {
      last = await loadEntitlement();
      lastError = null;
      if (isPaid(last)) return { paid: true, entitlement: last, error: null, attempts: i + 1 };
    } catch (error) {
      lastError = error;
    }
    if (i < attempts - 1) await sleep(delayMs);
  }
  return { paid: false, entitlement: last, error: lastError, attempts };
}
