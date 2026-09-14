"use client";
import { useState } from "react";
const lessons = [
  {
    title: "1. Values, types & a function",
    note: "Java requires declared types and places methods inside classes. The coding lab supplies the class. Python uses indentation and optional annotations; annotations do not validate runtime input.",
    js: "function add(a, b) {\n  return a + b;\n}\nconst total = add(2, 3);",
    java: "static int add(int a, int b) {\n    return a + b;\n}\n// int: primitive, never null\n// Integer: object wrapper, may be null",
    python:
      "def add(a: int, b: int) -> int:\n    return a + b\n\ntotal = add(2, 3)\n# Type hints do not enforce types.",
  },
  {
    title: "2. Arrays, lists, maps & sets",
    note: "Use the structure that matches the operation. Java collections use reference types, so write List<Integer>, not List<int>. Hash-based containers need stable keys; do not mutate a Java key’s equality fields.",
    js: 'const values = [1, 2, 3];\nconst counts = new Map();\ncounts.set("paid", 2);\nconst unique = new Set(values);',
    java: 'int[] values = {1, 2, 3};\nList<Integer> list = new ArrayList<>();\nlist.add(1);\nMap<String, Integer> counts = new HashMap<>();\ncounts.put("paid", 2);\nSet<Integer> unique = new HashSet<>(list);',
    python:
      'values = [1, 2, 3]\ncounts = {"paid": 2}\nunique = set(values)\ncount = counts.get("pending", 0)\n# dict and set keys must be hashable.',
  },
  {
    title: "3. Loops, counting & sorting",
    note: "First be able to write the loop. Streams and comprehensions are optional. Decide what happens on ties and whether sorting mutates the original collection.",
    js: "const counts = new Map();\nfor (const id of ids) {\n  counts.set(id, (counts.get(id) ?? 0) + 1);\n}\nvalues.sort((a, b) => a - b);",
    java: "Map<String, Integer> counts = new HashMap<>();\nfor (String id : ids) {\n    counts.merge(id, 1, Integer::sum);\n}\nArrays.sort(values);\n// For a list: list.sort(Integer::compare);",
    python:
      "counts = {}\nfor key in ids:\n    counts[key] = counts.get(key, 0) + 1\n\nordered = sorted(values)  # new list\nvalues.sort()             # in place",
  },
  {
    title: "4. Equality, null & missing values",
    note: "Java == compares primitive values or object identity. Use equals for an object’s defined value equality. Python is checks identity. Avoid truthiness checks when zero or an empty value is valid.",
    js: "if (value === null) { /* null */ }\nif (value === undefined) { /* absent */ }\n// Objects compare by identity.\n({id: 1}) === ({id: 1}); // false",
    java: 'if (value == null) { /* absent */ }\nObjects.equals(a, b); // null-safe equality\n"paid".equals(status);\n// BigDecimal compares numeric value with compareTo.\n// equals also compares scale.',
    python:
      'if value is None:\n    pass\n\na == b  # equality\na is b  # same object\n"key" in data  # distinguish missing key',
  },
  {
    title: "5. Exceptions & cleanup",
    note: "Preserve the cause and translate errors at a meaningful boundary. A timeout is an observation, not proof that a payment failed. The automatic cleanup constructs apply only to compatible resources.",
    js: "try {\n  await sendPayment();\n} catch (error) {\n  // classify and preserve the cause\n} finally {\n  // cleanup resources you own\n}",
    java: "try (BufferedReader reader =\n        Files.newBufferedReader(path)) {\n    String firstLine = reader.readLine();\n} catch (IOException error) {\n    throw new UncheckedIOException(error);\n}\n// Resources close even on exceptions.",
    python:
      'try:\n    with open(path, encoding="utf-8") as file:\n        first_line = file.readline()\nexcept OSError as error:\n    raise RuntimeError("Read failed") from error',
  },
  {
    title: "6. Asynchronous composition",
    note: "Do not confuse concurrency with parallel CPU execution. async/await does not make blocking work nonblocking. Vert.x compose flattens a Future-returning step; map transforms a value. Always plan failures and deadlines.",
    js: "const merchant = await findMerchant(id);\nconst result = await authorize(merchant);\nreturn toResponse(result);\n// Bound concurrent calls and total time.",
    java: "// Vert.x sketch:\nfindMerchant(id)\n    .compose(merchant -> authorize(merchant))\n    .map(result -> toResponse(result))\n    .onSuccess(response -> reply(response))\n    .onFailure(error -> handle(error));",
    python:
      "async def payment(id):\n    merchant = await find_merchant(id)\n    result = await authorize(merchant)\n    return to_response(result)\n# Blocking requests.get would block the loop.",
  },
  {
    title: "7. Interfaces, objects & immutability",
    note: "Use an interface to describe a replaceable capability. Favor composition and explicit dependencies. A Java record is shallowly immutable; defensive copies may still be required for mutable components.",
    js: "// TypeScript-style contract:\n// interface Gateway {\n//   authorize(p: Payment): Promise<Result>;\n// }\nclass Service {\n  constructor(gateway) { this.gateway = gateway; }\n}",
    java: "interface Gateway {\n    Result authorize(Payment payment);\n}\nfinal class Service {\n    private final Gateway gateway;\n    Service(Gateway gateway) {\n        this.gateway = gateway;\n    }\n}",
    python:
      "from typing import Protocol\n\nclass Gateway(Protocol):\n    def authorize(self, payment): ...\n\nclass Service:\n    def __init__(self, gateway: Gateway):\n        self.gateway = gateway",
  },
];
export default function FieldGuide() {
  const [index, setIndex] = useState(0);
  const lesson = lessons[index];
  return (
    <section className="field-guide panel">
      <div className="field-guide-head">
        <div>
          <p className="eyebrow">START HERE IF THE SYNTAX IS NEW</p>
          <h2>The JavaScript bridge</h2>
        </div>
        <select
          aria-label="Field guide concept"
          value={index}
          onChange={(e) => setIndex(Number(e.target.value))}
        >
          {lessons.map((l, i) => (
            <option key={l.title} value={i}>
              {l.title}
            </option>
          ))}
        </select>
      </div>
      <p>{lesson.note}</p>
      <div className="language-columns">
        {(["js", "java", "python"] as const).map((lang) => (
          <div key={lang}>
            <strong>
              {lang === "js"
                ? "JavaScript / TypeScript"
                : lang === "java"
                  ? "Java"
                  : "Python"}
            </strong>
            <pre>{lesson[lang]}</pre>
          </div>
        ))}
      </div>
      <p className="small muted">
        Read once, close the guide, and write a small variation from memory.
        These are teaching snippets, not complete applications.
      </p>
    </section>
  );
}
