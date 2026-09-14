import { questions } from "@/lib/questions";
import { gate, readBody } from "@/lib/server";
import { buildSubmission, parseOutput } from "@/lib/sandbox";
import { Language } from "@/lib/types";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function POST(req: Request) {
  const denied = gate(req);
  if (denied) return denied;
  try {
    const { questionId, language, code } = await readBody(req, 40000);
    const q = questions.find((q) => q.id === questionId && q.code);
    if (
      !q ||
      !["java", "python", "javascript"].includes(language) ||
      typeof code !== "string" ||
      !code.trim() ||
      code.length > 24000
    )
      return Response.json(
        {
          error:
            "Choose a coding exercise and provide up to 24,000 characters of code.",
        },
        { status: 400 },
      );
    const base = (process.env.JUDGE0_URL || "https://ce.judge0.com").replace(
      /\/$/,
      "",
    );
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (process.env.JUDGE0_API_KEY)
      headers["X-Auth-Token"] = process.env.JUDGE0_API_KEY;
    if (process.env.JUDGE0_RAPIDAPI_KEY) {
      headers["X-RapidAPI-Key"] = process.env.JUDGE0_RAPIDAPI_KEY;
      headers["X-RapidAPI-Host"] = new URL(base).hostname;
    }
    const languageIds = {
      java: Number(process.env.JUDGE0_JAVA_ID || 91),
      python: Number(process.env.JUDGE0_PYTHON_ID || 100),
      javascript: Number(process.env.JUDGE0_JS_ID || 102),
    };
    const response = await fetch(
      `${base}/submissions?base64_encoded=true&wait=false`,
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          language_id: languageIds[language as Language],
          source_code: Buffer.from(buildSubmission(q, language, code)).toString(
            "base64",
          ),
          cpu_time_limit: 3,
          wall_time_limit: 8,
          memory_limit: 128000,
          max_file_size: 256,
          enable_network: false,
        }),
        signal: AbortSignal.timeout(12000),
      },
    );
    if (!response.ok)
      return Response.json(
        {
          error: `The code sandbox is unavailable (${response.status}). Your code is saved; retry shortly or configure another Judge0 endpoint.`,
        },
        { status: 502 },
      );
    const submitted = await response.json();
    if (typeof submitted.token !== "string")
      throw new Error("Invalid sandbox submission.");
    let result: any = null;
    const until = Date.now() + 35000;
    while (Date.now() < until) {
      await new Promise((resolve) => setTimeout(resolve, 700));
      const polled = await fetch(
        `${base}/submissions/${encodeURIComponent(submitted.token)}?base64_encoded=true`,
        { headers, signal: AbortSignal.timeout(6000), cache: "no-store" },
      );
      if (!polled.ok) throw new Error("Could not retrieve the sandbox result.");
      result = await polled.json();
      if (result.status?.id > 2) break;
    }
    if (!result || result.status?.id <= 2)
      return Response.json(
        {
          error:
            "The sandbox queue timed out. Your code is saved; try again shortly.",
        },
        { status: 504 },
      );
    const decode = (s: unknown) =>
      typeof s === "string"
        ? Buffer.from(s, "base64").toString("utf8").slice(0, 30000)
        : "";
    return Response.json({
      results: parseOutput(q, decode(result.stdout)),
      stdout: decode(result.stdout)
        .split("\n")
        .filter((l) => !l.startsWith("FORGE:") && !l.startsWith("FORGEERR:"))
        .join("\n")
        .slice(0, 4000),
      stderr: decode(result.stderr),
      compileOutput: decode(result.compile_output),
      status: result.status.description,
      time: result.time,
      memory: result.memory,
      runtime:
        language === "java"
          ? "Java (Judge0 language " + languageIds.java + ")"
          : language === "python"
            ? "Python (Judge0 language " + languageIds.python + ")"
            : "JavaScript (Judge0 language " + languageIds.javascript + ")",
    });
  } catch (e) {
    return Response.json(
      {
        error:
          e instanceof SyntaxError
            ? "Invalid request JSON."
            : e instanceof Error && e.message.includes("too large")
              ? e.message
              : "The sandbox request failed or timed out. Your code is saved; please retry.",
      },
      { status: 502 },
    );
  }
}
