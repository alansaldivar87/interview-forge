import { createHmac, timingSafeEqual } from "node:crypto";
export function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    const supplied = new URL(origin);
    const target = new URL(req.url);
    if (supplied.origin === target.origin) return true;
    // Next may normalize a loopback URL to localhost internally. The HTTP
    // Host header still identifies the actual browser destination. Browser
    // scripts cannot forge it. Never accept an arbitrary forwarded host.
    return supplied.host === req.headers.get("host") && supplied.protocol === target.protocol;
  } catch {
    return false;
  }
}
export function authEnabled() {
  return !!process.env.APP_PASSWORD;
}
export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a),
    y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
function signature(exp: string) {
  return createHmac("sha256", process.env.APP_PASSWORD || "local-only")
    .update("interview-forge:" + exp)
    .digest("base64url");
}
export function sessionCookie() {
  const exp = String(Date.now() + 12 * 3600e3);
  return `${exp}.${signature(exp)}`;
}
export function authorized(req: Request) {
  if (!authEnabled()) return process.env.NODE_ENV !== "production";
  const cookie =
    req.headers
      .get("cookie")
      ?.split(";")
      .map((v) => v.trim())
      .find((v) => v.startsWith("forge_session="))
      ?.slice(14) || "";
  const [exp, sig] = cookie.split(".");
  return (
    !!exp &&
    !!sig &&
    /^\d+$/.test(exp) &&
    Number(exp) > Date.now() &&
    safeEqual(sig, signature(exp))
  );
}
const buckets = new Map<string, { count: number; until: number }>();
export function limited(req: Request, scope: string, limit = 20) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] || "local";
  const key = scope + ":" + ip;
  const now = Date.now();
  if (buckets.size > 1000)
    for (const [k, v] of buckets) if (v.until < now) buckets.delete(k);
  const old = buckets.get(key);
  if (!old || old.until < now) {
    buckets.set(key, { count: 1, until: now + 60e3 });
    return false;
  }
  return ++old.count > limit;
}
export function gate(req: Request) {
  if (!sameOrigin(req))
    return Response.json(
      { error: "Request origin is not allowed." },
      { status: 403 },
    );
  if (!authorized(req))
    return Response.json(
      {
        error: authEnabled()
          ? "Unlock online tools in Settings first."
          : "Online tools require APP_PASSWORD to be configured on this deployment.",
      },
      { status: 401 },
    );
  if (limited(req, "tools", 20))
    return Response.json(
      { error: "Too many requests. Wait a minute and try again." },
      { status: 429, headers: { "Retry-After": "60" } },
    );
  return null;
}
export async function readBody(req: Request, max = 80000) {
  const length = Number(req.headers.get("content-length") || 0);
  if (length > max) throw new Error("Request is too large.");
  const reader = req.body?.getReader();
  if (!reader) throw new Error("Missing request body.");
  let total = 0;
  const chunks: Uint8Array[] = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await reader.cancel();
      throw new Error("Request is too large.");
    }
    chunks.push(value);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
