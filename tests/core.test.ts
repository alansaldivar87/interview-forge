import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { questions, theoryQuestions } from "../src/lib/questions";
import { codingQuestions } from "../src/lib/coding";
import { tracks } from "../src/lib/tracks";
import {
  initialProgress,
  parseProgress,
  evidenceScore,
  recommend,
  dueAt,
  createSession,
  trackEvidence,
} from "../src/lib/engine";
import { Attempt } from "../src/lib/types";
import { buildSubmission, parseOutput } from "../src/lib/sandbox";
const attempt = (overrides: Partial<Attempt> = {}): Attempt => ({
  id: "test",
  questionId: "java-money",
  at: 1000,
  scores: [4, 4, 4, 4],
  source: "self",
  answer: "An exact amount plus currency.",
  code: "",
  language: "java",
  hints: 0,
  revealed: false,
  confidence: 4,
  mode: "practice",
  ...overrides,
});
test("curriculum covers all tracks and levels with complete learning material", () => {
  assert.equal(questions.length, 100);
  assert.equal(theoryQuestions.length, 84);
  assert.equal(new Set(questions.map((q) => q.id)).size, 100);
  for (const t of tracks) {
    for (const level of [1, 2, 3, 4])
      assert(
        questions.some((q) => q.track === t.id && q.level === level),
        `${t.id} level ${level}`,
      );
  }
  for (const q of questions) {
    assert.equal(q.checkpoints.length, 4, q.id);
    assert.equal(q.hints.length, 3, q.id);
    assert.equal(q.followups.length, 3, q.id);
    assert(q.answer.length > 200, q.id);
    assert(q.sources.every((s) => s.url.startsWith("https://")));
  }
});
test("every JavaScript reference passes all specified edge cases", () => {
  for (const q of codingQuestions) {
    for (const t of q.code!.tests) {
      const actual = vm.runInNewContext(
        q.code!.solution.javascript + `\nsolve(${JSON.stringify(t.input)})`,
        {},
        { timeout: 1000 },
      );
      assert.equal(actual, t.expected, q.id + " / " + t.name);
    }
  }
});
test("latest assisted evidence is capped and unattempted topics never appear mastered", () => {
  assert.equal(evidenceScore(attempt({ hints: 1 })), 2);
  assert.equal(evidenceScore(attempt({ revealed: true })), 2);
  assert.equal(evidenceScore(attempt()), 4);
  assert.equal(trackEvidence([], "java").score, 0);
  assert.equal(
    trackEvidence(
      [
        attempt({ scores: [4, 4, 4, 4], at: 10 }),
        attempt({ scores: [1, 1, 1, 1], at: 20 }),
      ],
      "java",
    ).independent,
    0,
  );
});
test("recommendation prioritizes a due weak answer and initially favors foundations", () => {
  assert.equal(recommend([], questions).level, 1);
  assert.equal(
    recommend([attempt({ scores: [0, 0, 0, 0] })], questions, undefined, 1e9)
      .id,
    "java-money",
  );
  assert.equal(dueAt(attempt({ hints: 1 })), 1000 + 86400e3);
});
test("backup round trips drafts and sessions and rejects malformed nested payloads", () => {
  const p = initialProgress();
  p.attempts = [attempt()];
  p.session = createSession("mock", []);
  assert.deepEqual(parseProgress(JSON.stringify(p)), p);
  for (const bad of [
    { ...p, attempts: [{ ...attempt(), scores: [100, 0, 0, 0] }] },
    { ...p, drafts: { "java-money": { answer: "x" } } },
    { ...p, session: { ...p.session, index: 999 } },
    { ...p, selectedId: "not-a-question" },
    { ...p, attempts: [{ ...attempt(), source: "verified" }] },
  ])
    assert.throws(() => parseProgress(JSON.stringify(bad)));
});
test("sessions have unique questions and preserve strict round boundaries", () => {
  for (const preset of ["balanced", "coding", "architecture"]) {
    const s = createSession("mock", [], preset);
    assert.equal(s.completed, false);
    assert.equal(s.deadline! - s.startedAt, 3600000);
    assert.equal(new Set(s.ids).size, s.ids.length);
  }
  const diagnostic = createSession("diagnostic", []);
  assert.equal(diagnostic.ids.length, 12);
  assert.equal(diagnostic.deadline, null);
});
test("sandbox output distinguishes exceptions, wrong values and absent results", () => {
  const q = codingQuestions[0];
  const out = `FORGE:0:${Buffer.from("3").toString("base64")}\nFORGEERR:1:${Buffer.from("broken").toString("base64")}`;
  const results = parseOutput(q, out);
  assert(results[0].passed);
  assert(!results[1].passed);
  assert.equal(results[1].error, "broken");
  assert(results[2].error);
  assert(
    buildSubmission(q, "java", q.code!.solution.java).includes(
      "public class Main",
    ),
  );
});
