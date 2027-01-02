export async function readFunctionError(error) {
  const response = error && typeof error === "object" ? error.context : null;
  if (!response || typeof response.status !== "number") return { status: 0, body: null };
  let body = null;
  try {
    body = typeof response.clone === "function" ? await response.clone().json() : await response.json();
  } catch {
    body = null;
  }
  return { status: response.status, body };
}
