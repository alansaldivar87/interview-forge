export type Level = 1 | 2 | 3 | 4;
export type Language = "java" | "python" | "javascript";
export type TrackId =
  | "java"
  | "spring"
  | "vertx"
  | "python"
  | "algorithms"
  | "ai"
  | "payments"
  | "gcp"
  | "design"
  | "data"
  | "reliability"
  | "leadership";
export type Question = {
  id: string;
  track: TrackId;
  level: Level;
  title: string;
  prompt: string;
  answer: string;
  bridge: string;
  hints: string[];
  followups: string[];
  checkpoints: string[];
  minutes: number;
  kind: "explain" | "design" | "code";
  sources: { title: string; url: string }[];
  code?: {
    starter: Record<Language, string>;
    solution: Record<Language, string>;
    tests: { name: string; input: string; expected: string }[];
    complexity: string;
  };
};
export type Track = {
  id: TrackId;
  name: string;
  short: string;
  description: string;
  why: string;
  outcomes: string[];
  source: string;
};
export type Message = { role: "user" | "assistant"; content: string };
export type Grade = {
  scores: number[];
  feedback: string;
  strengths: string[];
  gaps: string[];
  followup: string;
};
export type Attempt = {
  id: string;
  questionId: string;
  at: number;
  scores: number[];
  source: "self" | "ai";
  answer: string;
  code: string;
  language: Language;
  hints: number;
  revealed: boolean;
  confidence: number;
  feedback?: string;
  mode: "practice" | "mock" | "diagnostic";
};
export type Draft = {
  answer: string;
  codes: Partial<Record<Language, string>>;
  messages: Message[];
  hintCount: number;
  revealed: boolean;
  confidence: number;
};
export type Session = {
  kind: "mock" | "diagnostic";
  ids: string[];
  index: number;
  startedAt: number;
  deadline: number | null;
  completed: boolean;
  responses: Record<
    string,
    { answer: string; code: string; language: Language }
  >;
};
export type Progress = {
  version: 1;
  attempts: Attempt[];
  drafts: Record<string, Draft>;
  selectedId: string;
  language: Language;
  session: Session | null;
};
export const LEVELS: Record<Level, string> = {
  1: "Foundation",
  2: "Applied",
  3: "Senior",
  4: "VP / Principal",
};
