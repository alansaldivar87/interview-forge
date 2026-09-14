import { codingQuestions } from "../src/lib/coding";
import { buildSubmission, parseOutput } from "../src/lib/sandbox";
import { Language, Question } from "../src/lib/types";
async function verify() {
  for (const language of ["java", "python", "javascript"] as Language[]) {
    const methods = codingQuestions
      .map((q, i) =>
        q.code!.solution[language].replace(/\bsolve\b/, `solve_${i}`),
      )
      .join("\n\n");
    const selector =
      language === "java"
        ? `static String solve(String input){String[] p=input.split("\\n",2);switch(Integer.parseInt(p[0])){${codingQuestions.map((_, i) => `case ${i}: return solve_${i}(p[1]);`).join("")}default:throw new RuntimeException("Unknown case");}}`
        : language === "python"
          ? `def solve(input):\n    i, value = input.split("\\n", 1)\n    return [${codingQuestions.map((_, i) => `solve_${i}`).join(",")}][int(i)](value)`
          : `function solve(input){const pos=input.indexOf("\\n");return [${codingQuestions.map((_, i) => `solve_${i}`).join(",")}][Number(input.slice(0,pos))](input.slice(pos+1));}`;
    const suite: Question = {
      ...codingQuestions[0],
      code: {
        ...codingQuestions[0].code!,
        tests: codingQuestions.flatMap((q, i) =>
          q.code!.tests.map((t) => ({
            ...t,
            name: q.id + " / " + t.name,
            input: i + "\n" + t.input,
          })),
        ),
      },
    };
    const source = buildSubmission(suite, language, methods + "\n" + selector);
    const response = await fetch(
      "https://ce.judge0.com/submissions?base64_encoded=true&wait=false",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          language_id: { java: 91, python: 100, javascript: 102 }[language],
          source_code: Buffer.from(source).toString("base64"),
          cpu_time_limit: 5,
          wall_time_limit: 10,
          memory_limit: 128000,
          enable_network: false,
        }),
        signal: AbortSignal.timeout(15000),
      },
    );
    if (!response.ok)
      throw new Error(language + ": sandbox submit " + response.status);
    const { token } = (await response.json()) as { token: string };
    let result: any;
    for (let i = 0; i < 50; i++) {
      await new Promise((resolve) => setTimeout(resolve, 700));
      const r = await fetch(
        `https://ce.judge0.com/submissions/${token}?base64_encoded=true`,
        { signal: AbortSignal.timeout(8000) },
      );
      result = await r.json();
      if (result.status?.id > 2) break;
    }
    const decode = (s: string) =>
      s ? Buffer.from(s, "base64").toString("utf8") : "";
    const results = parseOutput(suite, decode(result.stdout));
    const failed = results.filter((r) => !r.passed);
    console.log(
      `${language}: ${results.length - failed.length}/${results.length} passed; ${result.status?.description}`,
    );
    if (failed.length) {
      console.log(decode(result.compile_output) || decode(result.stderr));
      console.log(
        failed.map((r) => ({
          name: r.name,
          expected: r.expected,
          actual: r.actual,
          error: r.error,
        })),
      );
      process.exitCode = 1;
    }
  }
}
verify().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
