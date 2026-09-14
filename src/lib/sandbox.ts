import { Question, Language } from "./types";
export function buildSubmission(q: Question, language: Language, code: string) {
  const tests = q.code!.tests;
  const inputs = tests.map((t) => t.input);
  if (language === "java") {
    const encoded = inputs
      .map((x) => '"' + Buffer.from(x).toString("base64") + '"')
      .join(",");
    return `import java.util.*;\nimport java.math.*;\nimport java.nio.charset.StandardCharsets;\npublic class Main {\n${code}\npublic static void main(String[] args) {\nString[] cases = new String[]{${encoded}};\nfor (int i=0;i<cases.length;i++) {\n try {String result=solve(new String(Base64.getDecoder().decode(cases[i]),StandardCharsets.UTF_8));\n System.out.println("FORGE:"+i+":"+Base64.getEncoder().encodeToString(result.getBytes(StandardCharsets.UTF_8)));}\n catch(Throwable e){System.out.println("FORGEERR:"+i+":"+Base64.getEncoder().encodeToString(e.toString().getBytes(StandardCharsets.UTF_8)));}\n}\n}\n}`;
  }
  if (language === "python")
    return `${code}\n\nimport json as _forge_json, base64 as _forge_b64\n_forge_cases = _forge_json.loads(${JSON.stringify(JSON.stringify(inputs))})\nfor _forge_i, _forge_input in enumerate(_forge_cases):\n    try:\n        _forge_result = solve(_forge_input)\n        if not isinstance(_forge_result, str):\n            raise TypeError("solve must return a string")\n        print("FORGE:" + str(_forge_i) + ":" + _forge_b64.b64encode(_forge_result.encode()).decode())\n    except Exception as _forge_error:\n        print("FORGEERR:" + str(_forge_i) + ":" + _forge_b64.b64encode(str(_forge_error).encode()).decode())`;
  return `${code}\nconst _forge_cases = ${JSON.stringify(inputs)};\n(async()=>{for(let i=0;i<_forge_cases.length;i++){try{const result=await solve(_forge_cases[i]);if(typeof result!=="string")throw new Error("solve must return a string");console.log("FORGE:"+i+":"+Buffer.from(result).toString("base64"));}catch(e){console.log("FORGEERR:"+i+":"+Buffer.from(String(e)).toString("base64"));}}})();`;
}
export function parseOutput(q: Question, stdout: string) {
  return q.code!.tests.map((t, i) => {
    const line = stdout
      .split("\n")
      .find(
        (l) => l.startsWith(`FORGE:${i}:`) || l.startsWith(`FORGEERR:${i}:`),
      );
    if (!line)
      return {
        ...t,
        actual: "",
        passed: false,
        error:
          "No result returned. Check compilation, runtime errors or timeout.",
      };
    const failed = line.startsWith("FORGEERR");
    const actual = Buffer.from(
      line.split(":").slice(2).join(":").trim(),
      "base64",
    ).toString("utf8");
    return {
      ...t,
      actual,
      passed: !failed && actual === t.expected,
      ...(failed ? { error: actual } : {}),
    };
  });
}
