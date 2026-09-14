import {
  authorized,
  authEnabled,
  limited,
  readBody,
  safeEqual,
  sameOrigin,
  sessionCookie,
} from "@/lib/server";
export const runtime = "nodejs";
export async function GET(req: Request) {
  return Response.json(
    {
      unlocked: authorized(req),
      passwordRequired: authEnabled(),
      deploymentNeedsPassword:
        process.env.NODE_ENV === "production" && !authEnabled(),
      aiConfigured: !!process.env.OPENROUTER_API_KEY,
      model: process.env.AI_MODEL || "openrouter/auto",
      sandbox: "Judge0",
      progress: "this browser only",
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
export async function POST(req: Request) {
  if (!sameOrigin(req))
    return Response.json(
      { error: "Request origin is not allowed." },
      { status: 403 },
    );
  if (limited(req, "login", 5))
    return Response.json(
      { error: "Too many attempts. Wait one minute." },
      { status: 429 },
    );
  try {
    const { password } = await readBody(req, 2000);
    if (
      typeof password !== "string" ||
      !process.env.APP_PASSWORD ||
      !safeEqual(password, process.env.APP_PASSWORD)
    )
      return Response.json(
        { error: "Incorrect workspace password." },
        { status: 401 },
      );
    return Response.json(
      { ok: true },
      {
        headers: {
          "Set-Cookie": `forge_session=${sessionCookie()}; HttpOnly; Path=/; SameSite=Strict; Max-Age=43200${process.env.NODE_ENV === "production" ? "; Secure" : ""}`,
        },
      },
    );
  } catch {
    return Response.json({ error: "Invalid login request." }, { status: 400 });
  }
}
export async function DELETE(req: Request) {
  if (!sameOrigin(req)) return new Response(null, { status: 403 });
  return Response.json(
    { ok: true },
    {
      headers: {
        "Set-Cookie":
          "forge_session=; HttpOnly; Path=/; SameSite=Strict; Max-Age=0",
      },
    },
  );
}
