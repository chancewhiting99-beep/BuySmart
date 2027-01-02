// These deployed functions allow only authorization, apikey and content-type.
// Omit the optional Supabase client metadata header so browsers can call them.
const COMPATIBLE_FUNCTIONS = new Set([
  "paddle-checkout",
  "paddle-pricing-config",
  "paddle-portal-session",
  "generate-growth-pack",
  "keepa-search",
]);

export function createSupabaseFetch(supabaseUrl, fetcher = (...args) => globalThis.fetch(...args)) {
  return (input, init) => {
    const raw = typeof input === "string" || input instanceof URL ? String(input) : input.url;
    const target = new URL(raw);
    const base = new URL(supabaseUrl);
    const prefix = "/functions/v1/";
    const name = target.pathname.startsWith(prefix) ? target.pathname.slice(prefix.length) : "";
    if (target.origin !== base.origin || !COMPATIBLE_FUNCTIONS.has(name)) {
      return fetcher(input, init);
    }
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    headers.delete("x-client-info");
    return fetcher(input, { ...init, headers });
  };
}
