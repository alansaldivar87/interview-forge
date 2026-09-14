import { Attempt, Draft, Progress, Question, Session } from "./types";
import { questions } from "./questions";
import { tracks } from "./tracks";
export const STORAGE_KEY = "interview-forge-v1";
export const emptyDraft = (): Draft => ({
  answer: "",
  codes: {},
  messages: [],
  hintCount: 0,
  revealed: false,
  confidence: 2,
});
export const initialProgress = (): Progress => ({
  version: 1,
  attempts: [],
  drafts: {},
  selectedId: "java-money",
  language: "java",
  session: null,
});
export const average = (scores: number[]) =>
  scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
export function latestAttempt(attempts: Attempt[], id: string) {
  return attempts
    .filter((a) => a.questionId === id)
    .sort((a, b) => b.at - a.at)[0];
}
export function evidenceScore(a?: Attempt) {
  return a ? Math.min(average(a.scores), a.hints || a.revealed ? 2 : 4) : 0;
}
export function dueAt(a: Attempt) {
  const score = evidenceScore(a);
  return (
    a.at +
    (score < 1
      ? 10 * 60e3
      : score < 2
        ? 4 * 3600e3
        : score < 3
          ? 24 * 3600e3
          : score < 4
            ? 3 * 86400e3
            : 7 * 86400e3)
  );
}
export function recommend(
  attempts: Attempt[],
  pool: Question[] = questions,
  exclude?: string,
  now = Date.now(),
): Question {
  const candidates = pool.filter((q) => q.id !== exclude);
  if (!candidates.length) return pool[0] || questions[0];
  return [...candidates].sort(
    (a, b) => priority(b) - priority(a) || a.level - b.level,
  )[0];
  function priority(q: Question) {
    const last = latestAttempt(attempts, q.id);
    if (last)
      return (
        (dueAt(last) <= now ? 120 : 0) +
        (4 - evidenceScore(last)) * 12 -
        q.level * 2
      );
    const prerequisites = questions.filter(
      (x) => x.track === q.track && x.level < q.level,
    );
    const passed = prerequisites.filter(
      (x) => evidenceScore(latestAttempt(attempts, x.id)) >= 3,
    ).length;
    const unlocked =
      q.level === 1 || passed >= Math.min(2, prerequisites.length);
    return (unlocked ? 70 : 15) - q.level * 5;
  }
}
export function trackEvidence(attempts: Attempt[], track: string) {
  const pool = questions.filter((q) => q.track === track);
  return {
    total: pool.length,
    attempted: pool.filter((q) => latestAttempt(attempts, q.id)).length,
    independent: pool.filter(
      (q) => evidenceScore(latestAttempt(attempts, q.id)) >= 3,
    ).length,
    score: pool.length
      ? (pool.reduce(
          (sum, q) => sum + evidenceScore(latestAttempt(attempts, q.id)),
          0,
        ) /
          (pool.length * 4)) *
        100
      : 0,
  };
}
export function createSession(
  kind: "mock" | "diagnostic",
  attempts: Attempt[],
  preset = "balanced",
): Session {
  const ids =
    kind === "diagnostic"
      ? tracks.map(
          (t) => questions.find((q) => q.track === t.id && q.level === 1)!.id,
        )
      : preset === "coding"
        ? [
            "code-unique",
            "code-two-sum",
            "code-intervals",
            "code-coins",
            "code-ledger",
          ]
        : preset === "architecture"
          ? [
              "design-start",
              "spring-resilience",
              "payments-global",
              "ai-platform",
              "leadership-board",
            ]
          : [
              recommend(
                attempts,
                questions.filter((q) => q.track === "java" && q.level <= 2),
              ).id,
              "code-two-sum",
              recommend(
                attempts,
                questions.filter(
                  (q) => ["spring", "vertx"].includes(q.track) && q.level >= 2,
                ),
              ).id,
              "payments-uncertain",
              "ai-evals",
              "leadership-strategy",
            ];
  const now = Date.now();
  return {
    kind,
    ids,
    index: 0,
    startedAt: now,
    deadline: kind === "mock" ? now + 60 * 60e3 : null,
    completed: false,
    responses: {},
  };
}
export function parseProgress(raw: string): Progress {
  if (raw.length > 6_000_000)
    throw new Error("Backup is too large (maximum 6 MB).");
  const data: unknown = JSON.parse(raw);
  const fail = () => {
    throw new Error("This is not a valid Interview Forge backup.");
  };
  const obj = (v: unknown): v is Record<string, unknown> =>
    !!v && typeof v === "object" && !Array.isArray(v);
  const str = (v: unknown, max = 30000): v is string =>
    typeof v === "string" && v.length <= max;
  const num = (
    v: unknown,
    min = 0,
    max = Number.MAX_SAFE_INTEGER,
  ): v is number =>
    typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;
  const lang = (v: unknown) =>
    ["java", "python", "javascript"].includes(String(v));
  const validId = (v: unknown) =>
    typeof v === "string" && questions.some((q) => q.id === v);
  if (
    !obj(data) ||
    data.version !== 1 ||
    !Array.isArray(data.attempts) ||
    data.attempts.length > 1000 ||
    !obj(data.drafts) ||
    !validId(data.selectedId) ||
    !lang(data.language)
  )
    return fail();
  for (const a of data.attempts) {
    if (
      !obj(a) ||
      !str(a.id, 100) ||
      !validId(a.questionId) ||
      !num(a.at) ||
      !Array.isArray(a.scores) ||
      a.scores.length !== 4 ||
      !a.scores.every((s) => num(s, 0, 4) && Number.isInteger(s)) ||
      !["self", "ai"].includes(String(a.source)) ||
      !str(a.answer) ||
      !str(a.code) ||
      !lang(a.language) ||
      !num(a.hints, 0, 3) ||
      typeof a.revealed !== "boolean" ||
      !num(a.confidence, 0, 4) ||
      !["practice", "mock", "diagnostic"].includes(String(a.mode)) ||
      (a.feedback !== undefined && !str(a.feedback, 30000))
    )
      return fail();
  }
  for (const [id, d] of Object.entries(data.drafts)) {
    if (
      !validId(id) ||
      !obj(d) ||
      !str(d.answer) ||
      !obj(d.codes) ||
      !Object.entries(d.codes).every(([l, v]) => lang(l) && str(v)) ||
      !Array.isArray(d.messages) ||
      d.messages.length > 80 ||
      !d.messages.every(
        (m) =>
          obj(m) &&
          ["user", "assistant"].includes(String(m.role)) &&
          str(m.content, 30000),
      ) ||
      !num(d.hintCount, 0, 3) ||
      typeof d.revealed !== "boolean" ||
      !num(d.confidence, 0, 4)
    )
      return fail();
  }
  if (data.session !== null) {
    const s = data.session;
    if (
      !obj(s) ||
      !["mock", "diagnostic"].includes(String(s.kind)) ||
      !Array.isArray(s.ids) ||
      s.ids.length < 1 ||
      s.ids.length > 12 ||
      !s.ids.every(validId) ||
      !num(s.index, 0, s.ids.length - 1) ||
      !Number.isInteger(s.index) ||
      !num(s.startedAt) ||
      (s.deadline !== null && !num(s.deadline)) ||
      typeof s.completed !== "boolean" ||
      !obj(s.responses)
    )
      return fail();
    for (const [id, r] of Object.entries(s.responses)) {
      if (
        !s.ids.includes(id) ||
        !obj(r) ||
        !str(r.answer) ||
        !str(r.code) ||
        !lang(r.language)
      )
        return fail();
    }
  }
  // The parser checks every field used by the app; construct known top-level keys only.
  return {
    version: 1,
    attempts: data.attempts as Attempt[],
    drafts: data.drafts as Record<string, Draft>,
    selectedId: data.selectedId as string,
    language: data.language as Progress["language"],
    session: data.session as Session | null,
  };
}
