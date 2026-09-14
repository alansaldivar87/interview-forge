"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import {
  ArrowRight,
  ArrowLeft,
  BookOpen,
  Code2,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Download,
  Flame,
  Lightbulb,
  MessageSquare,
  Play,
  RotateCcw,
  Search,
  Send,
  Settings2,
  ShieldCheck,
  Target,
  Upload,
  X,
  Square,
  GraduationCap,
  BarChart3,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import Markdown from "react-markdown";
import Editor from "react-simple-code-editor";
import Prism from "prismjs";
import "prismjs/components/prism-java";
import "prismjs/components/prism-python";
import FieldGuide from "./FieldGuide";
import {useWebMcp} from '@/lib/use-webmcp';
import { questions } from "@/lib/questions";
import { tracks } from "@/lib/tracks";
import {
  Attempt,
  Grade,
  Language,
  LEVELS,
  Progress,
  Question,
  TrackId,
} from "@/lib/types";
import {
  average,
  createSession,
  dueAt,
  emptyDraft,
  evidenceScore,
  initialProgress,
  latestAttempt,
  parseProgress,
  recommend,
  STORAGE_KEY,
  trackEvidence,
} from "@/lib/engine";
type View = "practice" | "curriculum" | "mock" | "progress";
type Status = {
  unlocked: boolean;
  passwordRequired: boolean;
  deploymentNeedsPassword: boolean;
  aiConfigured: boolean;
  model: string;
  sandbox: string;
};
type RunResult = {
  results: {
    name: string;
    input: string;
    expected: string;
    actual: string;
    passed: boolean;
    error?: string;
  }[];
  stdout: string;
  stderr: string;
  compileOutput: string;
  status: string;
  time: string;
  memory: number;
  runtime: string;
};
const rubricLabels = [
  "0 · Not yet",
  "1 · Fragments",
  "2 · With gaps",
  "3 · Can defend",
  "4 · Deep & precise",
];
const formatTime = (ms: number) =>
  `${Math.max(0, Math.floor(ms / 60000))
    .toString()
    .padStart(2, "0")}:${Math.max(0, Math.floor(ms / 1000) % 60)
    .toString()
    .padStart(2, "0")}`;
function MD({ text }: { text: string }) {
  return (
    <div className="markdown">
      <Markdown>{text}</Markdown>
    </div>
  );
}
function IconButton({
  label,
  children,
  onClick,
  disabled = false,
}: {
  label: string;
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      className="icon-button"
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  );
}
export default function Forge() {
  const [progress, setProgress] = useState<Progress>(initialProgress);
  const [ready, setReady] = useState(false);
  const [view, setView] = useState<View>("practice");
  const [track, setTrack] = useState<TrackId | "all">("all");
  const [level, setLevel] = useState("all");
  const [search, setSearch] = useState("");
  const [sidebar, setSidebar] = useState(true);
  const [settings, setSettings] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("openrouter/auto");
  const [password, setPassword] = useState("");
  const [notice, setNotice] = useState("");
  const [storageError, setStorageError] = useState("");
  const [busy, setBusy] = useState<"chat" | "grade" | "run" | "login" | null>(
    null,
  );
  const [chatInput, setChatInput] = useState("");
  const [chatMode, setChatMode] = useState<"coach" | "interviewer">("coach");
  const [tab, setTab] = useState<"brief" | "reference" | "history">("brief");
  const [grade, setGrade] = useState<Grade | null>(null);
  const [selfScores, setSelfScores] = useState([0, 0, 0, 0]);
  const [review, setReview] = useState(false);
  const [run, setRun] = useState<RunResult | null>(null);
  const [now, setNow] = useState(Date.now());
  const [preset, setPreset] = useState("balanced");
  const [resetConfirm, setResetConfirm] = useState(false);
  const [importPending, setImportPending] = useState<Progress | null>(null);
  const [endConfirm, setEndConfirm] = useState(false);
  const [reviewingSession, setReviewingSession] = useState(false);
  const [selfEvidence, setSelfEvidence] = useState<{
    hints: number;
    revealed: boolean;
  } | null>(null);
  const abort = useRef<AbortController | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const chatEnd = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);
  const q = questions.find((q) => q.id === progress.selectedId) || questions[0];
  const draft = progress.drafts[q.id] || emptyDraft();
  const code =
    draft.codes[progress.language] ?? q.code?.starter[progress.language] ?? "";
  const active = progress.session && !progress.session.completed;
  const strict = !!active;
  const saved = latestAttempt(progress.attempts, q.id);
  const selectedTrack = tracks.find((t) => t.id === q.track)!;
  useWebMcp({questionId:q.id,title:q.title,track:q.track,level:q.level,prompt:q.prompt,answer:draft.answer,code:q.code?code:null,language:progress.language,strictRound:strict,latestScores:saved?.scores||null,scoreSource:saved?.source||null});
  const pool = questions.filter(
    (q) =>
      (track === "all" || q.track === track) &&
      (level === "all" || q.level === Number(level)) &&
      (!search ||
        `${q.title} ${q.prompt} ${q.track}`
          .toLowerCase()
          .includes(search.toLowerCase())),
  );
  const updateStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/settings");
      const data = await res.json();
      setStatus(data);
      setModel((current) =>
        current === "openrouter/auto" ? data.model : current,
      );
    } catch {
      setNotice("Could not check online tools. The question bank still works.");
    }
  }, []);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = parseProgress(raw);
        setProgress(saved);
        if (saved.session && !saved.session.completed) setView("practice");
      }
    } catch {
      setStorageError(
        "Saved progress could not be read. Export any recovered work before replacing it.",
      );
    }
    setReady(true);
    void updateStatus();
  }, [updateStatus]);
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      setStorageError(
        "Your browser could not save progress. Export a backup now.",
      );
    }
  }, [progress, ready]);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (settings) {
      lastFocus.current = document.activeElement as HTMLElement;
      dialogRef.current?.showModal();
    } else {
      dialogRef.current?.close();
      lastFocus.current?.focus();
    }
  }, [settings]);
  useEffect(() => {
    chatEnd.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [draft.messages.length, busy]);
  useEffect(() => () => abort.current?.abort(), []);
  function updateDraft(change: Partial<typeof draft>) {
    if ("answer" in change || "codes" in change) {
      setReviewingSession(false);
      setSelfEvidence(null);
    }
    setProgress((p) => ({
      ...p,
      drafts: {
        ...p.drafts,
        [q.id]: { ...(p.drafts[q.id] || emptyDraft()), ...change },
      },
    }));
  }
  function startSelfReview() {
    setSelfEvidence({ hints: draft.hintCount, revealed: draft.revealed });
    setGrade(null);
    setReview(true);
    reveal();
  }
  function choose(question: Question) {
    if (busy || strict) return;
    setProgress((p) => ({ ...p, selectedId: question.id }));
    setTab("brief");
    setGrade(null);
    setReview(false);
    setRun(null);
    setSelfScores([0, 0, 0, 0]);
    setChatInput("");
    setNotice("");
    setView("practice");
    setReviewingSession(false);
    setSelfEvidence(null);
  }
  function changeLanguage(language: Language) {
    setProgress((p) => ({ ...p, language }));
    setRun(null);
  }
  function addAttempt(
    scores: number[],
    source: "self" | "ai",
    feedback?: string,
  ) {
    const sessionResponse =
      reviewingSession && progress.session?.completed
        ? progress.session.responses[q.id]
        : undefined;
    const evidence =
      source === "self" && selfEvidence
        ? selfEvidence
        : { hints: draft.hintCount, revealed: draft.revealed };
    const attempt: Attempt = {
      id: crypto.randomUUID(),
      questionId: q.id,
      at: Date.now(),
      scores,
      source,
      answer: sessionResponse?.answer ?? draft.answer,
      code: sessionResponse?.code ?? code,
      language: sessionResponse?.language ?? progress.language,
      hints: sessionResponse ? 0 : evidence.hints,
      revealed: sessionResponse ? false : evidence.revealed,
      confidence: draft.confidence,
      feedback,
      mode: sessionResponse ? progress.session!.kind : "practice",
    };
    setProgress((p) => ({
      ...p,
      attempts: [...p.attempts, attempt].slice(-1000),
    }));
    setNotice(
      `${source === "ai" ? "AI evaluation" : "Self-review"} saved. ${attempt.hints || attempt.revealed ? "Marked as assisted practice." : "Independent attempt recorded."}`,
    );
  }
  async function requestAI(
    mode: "coach" | "interviewer" | "grade",
    message?: string,
  ) {
    if (busy || strict) return;
    if (!status?.unlocked || (!apiKey && !status.aiConfigured)) {
      setSettings(true);
      setNotice(
        "Connect online tools to use the live interviewer. Built-in hints and answers are ready now.",
      );
      return;
    }
    const previous = draft.messages;
    const messages =
      mode === "grade"
        ? []
        : [
            ...previous,
            ...(message ? [{ role: "user" as const, content: message }] : []),
          ].slice(-24);
    if (message) {
      updateDraft({ messages: messages.slice(-80) });
      setChatInput("");
    }
    setBusy(mode === "grade" ? "grade" : "chat");
    setNotice("");
    abort.current = new AbortController();
    try {
      const sessionResponse =
        reviewingSession && progress.session?.completed
          ? progress.session.responses[q.id]
          : undefined;
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(apiKey ? { "x-ai-key": apiKey } : {}),
        },
        body: JSON.stringify({
          questionId: q.id,
          language: sessionResponse?.language ?? progress.language,
          answer: sessionResponse?.answer ?? draft.answer,
          code: sessionResponse?.code ?? code,
          messages,
          mode,
          model,
        }),
        signal: abort.current.signal,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "The AI request failed.");
      if (mode === "grade") {
        setGrade(data.grade);
        setReview(true);
        addAttempt(data.grade.scores, "ai", data.grade.feedback);
      } else
        updateDraft({
          messages: [
            ...messages,
            { role: "assistant" as const, content: data.content },
          ].slice(-80),
        });
    } catch (e) {
      setNotice(
        e instanceof Error && e.name === "AbortError"
          ? "Request stopped. Your draft is saved."
          : e instanceof Error
            ? e.message
            : "The AI request failed.",
      );
    } finally {
      setBusy(null);
    }
  }
  async function runCode() {
    if (busy || !q.code) return;
    if (!status?.unlocked) {
      setSettings(true);
      setNotice("Unlock the code sandbox in Settings.");
      return;
    }
    setBusy("run");
    setRun(null);
    setNotice("");
    abort.current = new AbortController();
    try {
      const res = await fetch("/api/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          questionId: q.id,
          language: progress.language,
          code,
        }),
        signal: abort.current.signal,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setRun(data);
    } catch (e) {
      setNotice(
        e instanceof Error && e.name === "AbortError"
          ? "Stopped waiting. The sandbox process has a bounded runtime."
          : e instanceof Error
            ? e.message
            : "Code execution failed.",
      );
    } finally {
      setBusy(null);
    }
  }
  function reveal() {
    if (strict) return;
    updateDraft({ revealed: true });
    setTab("reference");
  }
  function freshAttempt() {
    if (busy || strict) return;
    setProgress((p) => ({
      ...p,
      drafts: { ...p.drafts, [q.id]: emptyDraft() },
    }));
    setGrade(null);
    setReview(false);
    setRun(null);
    setTab("brief");
    setResetConfirm(false);
    setReviewingSession(false);
    setSelfEvidence(null);
    setNotice(
      "Fresh attempt started. Previous graded attempts remain in History.",
    );
  }
  function startSession(kind: "mock" | "diagnostic") {
    if (busy || active) return;
    const session = createSession(kind, progress.attempts, preset);
    const drafts = { ...progress.drafts };
    for (const id of session.ids) drafts[id] = emptyDraft();
    setProgress((p) => ({ ...p, session, drafts, selectedId: session.ids[0] }));
    setView("practice");
    setTab("brief");
    setReview(false);
    setRun(null);
    setGrade(null);
    setReviewingSession(false);
    setSelfEvidence(null);
    setNotice("Round started. Answers and hints unlock when the round ends.");
  }
  function advanceSession(end = false) {
    if (!progress.session || progress.session.completed) return;
    const s = progress.session;
    const responses = {
      ...s.responses,
      [q.id]: {
        answer: draft.answer,
        code: q.code ? code : "",
        language: progress.language,
      },
    };
    const done = end || s.index === s.ids.length - 1;
    const next = {
      ...s,
      responses,
      index: done ? s.index : s.index + 1,
      completed: done,
    };
    setProgress((p) => ({
      ...p,
      session: next,
      selectedId: done ? p.selectedId : s.ids[s.index + 1],
    }));
    setTab("brief");
    setRun(null);
    setReview(false);
    setGrade(null);
    setEndConfirm(false);
    if (done) {
      setView("mock");
      setNotice(
        "Round complete. Review each response against the rubric; no score has been guessed.",
      );
    }
  }
  const deadline = progress.session?.deadline;
  useEffect(() => {
    if (active && deadline && now >= deadline) {
      abort.current?.abort();
      advanceSession(true);
    }
  }, [now, deadline, active]); // Uses the current draft at the deadline.
  function reviewResponse(id: string) {
    if (!progress.session) return;
    const r = progress.session.responses[id];
    setProgress((p) => ({
      ...p,
      selectedId: id,
      language: r?.language || p.language,
      drafts: {
        ...p.drafts,
        [id]: {
          ...emptyDraft(),
          answer: r?.answer || "",
          codes: r ? { [r.language]: r.code } : {},
        },
      },
    }));
    setTab("brief");
    setReview(false);
    setRun(null);
    setGrade(null);
    setView("practice");
    setReviewingSession(true);
    setSelfEvidence(null);
  }
  function exportProgress() {
    const blob = new Blob([JSON.stringify(progress, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `interview-forge-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function importFile(file?: File) {
    if (!file) return;
    try {
      const backup = parseProgress(await file.text());
      setImportPending(backup);
      setSettings(true);
    } catch (e) {
      setNotice(
        e instanceof Error ? e.message : "Could not import this backup.",
      );
    }
    if (fileInput.current) fileInput.current.value = "";
  }
  async function unlock() {
    if (busy) return;
    setBusy("login");
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setPassword("");
      await updateStatus();
      setNotice("Online tools unlocked for 12 hours.");
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Unable to unlock.");
    } finally {
      setBusy(null);
    }
  }
  const completed = questions.filter((q) =>
    latestAttempt(progress.attempts, q.id),
  ).length;
  const independent = questions.filter(
    (q) => evidenceScore(latestAttempt(progress.attempts, q.id)) >= 3,
  ).length;
  if (!ready)
    return (
      <div className="loading">
        <Flame size={32} />
        <p>Opening your practice workspace…</p>
      </div>
    );
  return (
    <>
      <header className="topbar">
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            if (!busy) setView("practice");
          }}
        >
          <span className="brand-icon">
            <Code2 size={23} />
          </span>
          <span>
            interview<span className="brand-light">forge</span>
          </span>
        </a>
        <div className="header-context">
          DIGITAL PAYMENTS <span>/</span> ENGINEERING
        </div>
        <div className="header-right">
          <span className="save-state">
            <span className={storageError ? "bad-dot" : "save-dot"} />
            {storageError ? "Backup needed" : "Saved in this browser"}
          </span>
          <IconButton
            label="Settings and AI connection"
            onClick={() => setSettings(true)}
          >
            <Settings2 size={19} />
          </IconButton>
        </div>
      </header>
      <nav className="topnav" aria-label="Main navigation">
        <div className="nav-items">
          {(
            [
              ["practice", "Practice", Code2],
              ["curriculum", "Learning path", BookOpen],
              ["mock", "Mock interviews", Target],
              ["progress", "Progress", BarChart3],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              className={view === id ? "nav-active" : ""}
              onClick={() => setView(id)}
              disabled={!!busy || (strict && id === 'curriculum')}
            >
              <Icon size={17} />
              {label}
            </button>
          ))}
        </div>
        <div className="nav-count">
          <strong>{completed}</strong> / {questions.length} reviewed
        </div>
      </nav>
      {storageError && (
        <div className="alert" role="alert">
          {storageError}
          <button onClick={exportProgress}>Export backup</button>
        </div>
      )}
      {notice && (
        <div className="notice" role="status">
          <span>{notice}</span>
          <IconButton label="Dismiss message" onClick={() => setNotice("")}>
            <X size={16} />
          </IconButton>
        </div>
      )}
      {strict && progress.session && (
        <div className="session-bar">
          <div>
            <Target size={18} />
            <strong>
              {progress.session.kind === "mock"
                ? "Interview simulation"
                : "Baseline diagnostic"}
            </strong>
            <span>
              Question {progress.session.index + 1} of{" "}
              {progress.session.ids.length} · No hints or AI coaching
            </span>
          </div>
          <div>
            {deadline && (
              <strong className="timer">{formatTime(deadline - now)}</strong>
            )}
            <button
              onClick={() => {
                setView("practice");
                setProgress((p) => ({
                  ...p,
                  selectedId: p.session!.ids[p.session!.index],
                }));
              }}
            >
              Return to question
            </button>
            <button onClick={() => setEndConfirm(true)}>End round</button>
          </div>
        </div>
      )}
      {endConfirm && (
        <div className="confirm-inline" role="alert">
          <span>End this round and review the responses submitted so far?</span>
          <button
            className="primary"
            onClick={() => {
              abort.current?.abort();
              advanceSession(true);
            }}
          >
            End and review
          </button>
          <button onClick={() => setEndConfirm(false)}>Keep going</button>
        </div>
      )}
      {view === "practice" && (
        <div className={`workspace ${sidebar ? "" : "sidebar-hidden"}`}>
          <aside className="question-sidebar">
            <div className="sidebar-heading">
              <span className="eyebrow">YOUR PRACTICE</span>
              <IconButton
                label={sidebar ? "Hide question list" : "Show question list"}
                onClick={() => setSidebar(!sidebar)}
              >
                {sidebar ? (
                  <PanelLeftClose size={17} />
                ) : (
                  <PanelLeftOpen size={17} />
                )}
              </IconButton>
            </div>
            {sidebar && (
              <>
                <label className="search-input">
                  <Search size={16} />
                  <input
                    aria-label="Search exercises"
                    placeholder="Find a topic…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    disabled={strict}
                  />
                </label>
                <div className="sidebar-filters">
                  <select
                    aria-label="Filter by topic"
                    value={track}
                    onChange={(e) =>
                      setTrack(e.target.value as TrackId | "all")
                    }
                    disabled={strict}
                  >
                    <option value="all">All topics</option>
                    {tracks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.short}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Filter by difficulty"
                    value={level}
                    onChange={(e) => setLevel(e.target.value)}
                    disabled={strict}
                  >
                    <option value="all">All levels</option>
                    {Object.entries(LEVELS).map(([n, label]) => (
                      <option key={n} value={n}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <p className="list-count">
                  {pool.length} exercises <span>FOUNDATION → VP</span>
                </p>
                <div className="question-list">
                  {pool.map((item) => {
                    const a = latestAttempt(progress.attempts, item.id);
                    return (
                      <button
                        key={item.id}
                        disabled={!!busy || strict}
                        className={`question-item ${item.id === q.id ? "selected" : ""}`}
                        onClick={() => choose(item)}
                      >
                        <span className="question-item-top">
                          {tracks.find((t) => t.id === item.track)?.short}
                          <span>
                            {item.kind === "code" ? (
                              <Code2 size={13} />
                            ) : evidenceScore(a) >= 3 ? (
                              <Check size={13} />
                            ) : null}{" "}
                            L{item.level}
                          </span>
                        </span>
                        <span>{item.title}</span>
                      </button>
                    );
                  })}
                  {!pool.length && (
                    <p className="empty">
                      No matching exercises. Try a different topic or search.
                    </p>
                  )}
                </div>
                <div className="sidebar-footer">
                  <GraduationCap size={18} />
                  <span>
                    Understand it.
                    <br />
                    <strong>Then explain why.</strong>
                  </span>
                </div>
              </>
            )}
          </aside>
          <main className="practice-main">
            <div className="practice-heading">
              <div>
                <div className="breadcrumb">
                  {selectedTrack.name}
                  <ChevronRight size={14} />
                  {q.kind === "code"
                    ? "Coding lab"
                    : q.kind === "design"
                      ? "Architecture defense"
                      : "Technical conversation"}
                </div>
                <h1>{q.title}</h1>
              </div>
              <div className="exercise-meta">
                <span className={`level level-${q.level}`}>
                  {LEVELS[q.level]}
                </span>
                <span>
                  <Clock3 size={14} />
                  {q.minutes} min target
                </span>
                {saved && (
                  <span className="reviewed-tag">
                    <Check size={14} />
                    Reviewed
                  </span>
                )}
              </div>
            </div>
            <section className="exercise-panel panel">
              <div className="panel-tabs">
                <button
                  className={tab === "brief" ? "active" : ""}
                  onClick={() => setTab("brief")}
                >
                  The question
                </button>
                <button
                  className={tab === "reference" ? "active" : ""}
                  disabled={strict}
                  onClick={reveal}
                >
                  Answer & rationale
                </button>
                <button
                  className={tab === "history" ? "active" : ""}
                  disabled={strict}
                  onClick={() => setTab("history")}
                >
                  History{" "}
                  <span>
                    {
                      progress.attempts.filter((a) => a.questionId === q.id)
                        .length
                    }
                  </span>
                </button>
              </div>
              {tab === "brief" && (
                <div className="question-content">
                  <div className="section-label">
                    <MessageSquare size={16} /> THE INTERVIEWER ASKS
                  </div>
                  <MD text={q.prompt} />
                  {q.code && (
                    <div className="example-row">
                      <div>
                        <span>EXAMPLE INPUT</span>
                        <pre>{q.code.tests[0].input || "(empty)"}</pre>
                      </div>
                      <div>
                        <span>EXPECTED OUTPUT</span>
                        <pre>{q.code.tests[0].expected || "(empty)"}</pre>
                      </div>
                    </div>
                  )}
                  {!strict && (
                    <>
                      <div className="bridge-note">
                        <span className="bridge-label">
                          FROM YOUR JS EXPERIENCE
                        </span>
                        <p>{q.bridge}</p>
                      </div>
                      {draft.hintCount > 0 && (
                        <div className="hints">
                          {q.hints.slice(0, draft.hintCount).map((hint, i) => (
                            <p key={i}>
                              <Lightbulb size={16} />
                              <span>
                                <strong>Hint {i + 1}.</strong> {hint}
                              </span>
                            </p>
                          ))}
                        </div>
                      )}
                      <div className="brief-actions">
                        <button
                          className="text-button"
                          disabled={draft.hintCount >= q.hints.length || !!busy}
                          onClick={() =>
                            updateDraft({ hintCount: draft.hintCount + 1 })
                          }
                        >
                          <Lightbulb size={16} />
                          {draft.hintCount === 0
                            ? "Give me a hint"
                            : draft.hintCount >= 3
                              ? "All hints revealed"
                              : "Next hint"}
                          <span>{draft.hintCount}/3</span>
                        </button>
                        <span className="muted small">
                          Try an answer before revealing the solution.
                        </span>
                      </div>
                    </>
                  )}
                </div>
              )}
              {tab === "reference" && !strict && (
                <div className="question-content">
                  <div className="section-label">
                    <BookOpen size={16} /> A DEFENSIBLE ANSWER
                  </div>
                  <MD text={q.answer} />
                  {q.code && (
                    <>
                      <div className="solution-heading">
                        <strong>Reference · {progress.language}</strong>
                        <select
                          aria-label="Reference language"
                          value={progress.language}
                          onChange={(e) =>
                            changeLanguage(e.target.value as Language)
                          }
                        >
                          <option value="java">Java</option>
                          <option value="python">Python</option>
                          <option value="javascript">JavaScript</option>
                        </select>
                      </div>
                      <pre className="reference-code">
                        <code>{q.code.solution[progress.language]}</code>
                      </pre>
                      <p className="complexity">
                        <strong>Complexity:</strong> {q.code.complexity}
                      </p>
                      <button
                        onClick={() => {
                          updateDraft({
                            codes: {
                              ...draft.codes,
                              [progress.language]:
                                q.code!.solution[progress.language],
                            },
                            revealed: true,
                          });
                          setTab("brief");
                          setRun(null);
                        }}
                      >
                        Load reference into editor
                      </button>
                    </>
                  )}
                  <h3 className="spaced-heading">Be ready for “why?”</h3>
                  <ol className="followups">
                    {q.followups.map((f) => (
                      <li key={f}>{f}</li>
                    ))}
                  </ol>
                  <div className="sources">
                    {q.sources.map((s) => (
                      <a
                        key={s.url}
                        href={s.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {s.title} ↗
                      </a>
                    ))}
                  </div>
                  <p className="small muted">
                    A reference is one strong approach. Defensible alternatives
                    are welcome. Validate framework details against your team’s
                    deployed version.
                  </p>
                </div>
              )}
              {tab === "history" && !strict && (
                <div className="question-content">
                  {progress.attempts
                    .filter((a) => a.questionId === q.id)
                    .reverse()
                    .map((a) => (
                      <details className="history-item" key={a.id}>
                        <summary>
                          <span>
                            {new Date(a.at).toLocaleString()} ·{" "}
                            {a.source === "ai"
                              ? "AI evaluation"
                              : "Self-review"}
                          </span>
                          <strong>{average(a.scores).toFixed(1)}/4</strong>
                        </summary>
                        <p className="small muted">
                          {a.hints || a.revealed ? "Assisted" : "Independent"} ·{" "}
                          {a.language} · {a.mode}
                        </p>
                        <MD text={a.answer || "(No written answer)"} />
                        {a.code && (
                          <pre className="reference-code">{a.code}</pre>
                        )}
                        {a.feedback && <MD text={a.feedback} />}
                      </details>
                    ))}
                  {!progress.attempts.some((a) => a.questionId === q.id) && (
                    <div className="empty">
                      <Clock3 size={24} />
                      <p>
                        No graded attempts yet. Write your answer, then use AI
                        evaluation or self-review.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </section>
            <section className="answer-panel panel">
              <div className="answer-header">
                <div>
                  <Code2 size={17} />
                  <strong>
                    {q.code ? "Your implementation" : "Your answer"}
                  </strong>
                  {q.code && (
                    <span className="small muted">solve(input) → string</span>
                  )}
                </div>
                {q.code && (
                  <select
                    aria-label="Coding language"
                    value={progress.language}
                    onChange={(e) => changeLanguage(e.target.value as Language)}
                    disabled={!!busy}
                  >
                    <option value="java">Java</option>
                    <option value="python">Python</option>
                    <option value="javascript">JavaScript</option>
                  </select>
                )}
              </div>
              {q.code && (
                <>
                  <div className="code-editor">
                    <div className="editor-filename">
                      <span className="file-dot" />
                      {progress.language === "java"
                        ? "Solution.java"
                        : progress.language === "python"
                          ? "solution.py"
                          : "solution.js"}
                      <span>NO AUTOCOMPLETE · BUILD FROM MEMORY</span>
                    </div>
                    <label className="sr-only" htmlFor="code-editor">Code editor</label>
                    <Editor
                      value={code}
                      onValueChange={(value) => {
                        updateDraft({
                          codes: {
                            ...draft.codes,
                            [progress.language]: value.slice(0, 24000),
                          },
                        });
                        setRun(null);
                      }}
                      highlight={(value) =>
                        Prism.highlight(
                          value,
                          Prism.languages[progress.language] ||
                            Prism.languages.javascript,
                          progress.language,
                        )
                      }
                      padding={20}
                      textareaId="code-editor"
                      textareaClassName="editor-textarea"
                      style={{
                        fontFamily: "var(--mono)",
                        fontSize: 14,
                        minHeight: 245,
                      }}
                      tabSize={4}
                      insertSpaces
                      ignoreTabKey={false}
                    />
                  </div>
                  <div className="run-bar">
                    <button
                      className="run-button"
                      onClick={runCode}
                      disabled={!!busy || !code.trim()}
                    >
                      <Play size={15} />
                      {busy === "run" ? "Compiling & running…" : "Run tests"}
                    </button>
                    <span className="small muted">
                      {q.code.tests.length} cases · Code is sent to Judge0 ·
                      Java 17 / Python 3.12 / Node 22
                    </span>
                    {busy === "run" && (
                      <IconButton
                        label="Stop waiting for code execution"
                        onClick={() => abort.current?.abort()}
                      >
                        <Square size={15} />
                      </IconButton>
                    )}
                  </div>
                  {run && (
                    <div className="run-output" aria-live="polite">
                      <div className="run-summary">
                        <strong
                          className={
                            run.results.every((r) => r.passed)
                              ? "success"
                              : "error-text"
                          }
                        >
                          {run.results.filter((r) => r.passed).length}/
                          {run.results.length} tests passed
                        </strong>
                        <span>
                          {run.runtime} · {run.time || "—"}s · {run.status}
                        </span>
                      </div>
                      {run.results.map((r, i) => (
                        <details
                          key={i}
                          className={r.passed ? "test-pass" : "test-fail"}
                        >
                          <summary>
                            {r.passed ? (
                              <CheckCircle2 size={15} />
                            ) : (
                              <X size={15} />
                            )}
                            Case {i + 1} · {r.name}
                            <span>{r.passed ? "Passed" : "Failed"}</span>
                          </summary>
                          <div className="test-details">
                            <div>
                              <strong>Input</strong>
                              <pre>{JSON.stringify(r.input)}</pre>
                            </div>
                            <div>
                              <strong>Expected</strong>
                              <pre>{JSON.stringify(r.expected)}</pre>
                            </div>
                            <div>
                              <strong>Actual</strong>
                              <pre>{r.error || JSON.stringify(r.actual)}</pre>
                            </div>
                          </div>
                        </details>
                      ))}
                      {(run.compileOutput || run.stderr || run.stdout) && (
                        <pre className="error-output">
                          {run.compileOutput || run.stderr || run.stdout}
                        </pre>
                      )}
                      <p className="small muted">
                        These tests verify examples and edges, not a proof of
                        correctness. Defend your invariant and complexity too.
                      </p>
                    </div>
                  )}
                </>
              )}
              <div className="answer-writing">
                {q.code && (
                  <label htmlFor="answer">
                    Explain your approach and complexity
                  </label>
                )}
                <textarea
                  id="answer"
                  aria-label={q.code ? "Explain your approach" : "Your answer"}
                  value={draft.answer}
                  maxLength={30000}
                  onChange={(e) => updateDraft({ answer: e.target.value })}
                  rows={q.code ? 5 : 9}
                  placeholder={
                    q.kind === "design"
                      ? "Start with requirements and invariants. Sketch components, APIs, data, failure handling and the trade-offs you would defend."
                      : q.code
                        ? "State the invariant. Explain time and space, edge cases, and why you chose this data structure."
                        : "Think aloud in writing. State your assumptions, explain the mechanism, give an example, and defend your choice."
                  }
                />
                <div className="answer-footnote">
                  <span>
                    Plain text or Markdown · Your work saves automatically
                  </span>
                  <span>{draft.answer.length.toLocaleString()} / 30,000</span>
                </div>
              </div>
              {!strict && (
                <div className="confidence-row">
                  <label htmlFor="confidence">How confident are you?</label>
                  <select
                    id="confidence"
                    value={draft.confidence}
                    onChange={(e) =>
                      updateDraft({ confidence: Number(e.target.value) })
                    }
                  >
                    <option value={0}>0 · Guessing</option>
                    <option value={1}>1 · Uncertain</option>
                    <option value={2}>2 · Some gaps</option>
                    <option value={3}>3 · Can explain</option>
                    <option value={4}>4 · Can defend deeply</option>
                  </select>
                </div>
              )}
              <div className="answer-actions">
                {strict ? (
                  <>
                    <button
                      className="primary"
                      onClick={() => advanceSession()}
                      disabled={!!busy}
                    >
                      Submit &{" "}
                      {progress.session!.index ===
                      progress.session!.ids.length - 1
                        ? "finish"
                        : "continue"}
                      <ArrowRight size={16} />
                    </button>
                    <span className="small muted">
                      You may submit an incomplete answer. It will remain
                      visible in review.
                    </span>
                  </>
                ) : (
                  <>
                    <button
                      className="primary"
                      disabled={!!busy || (!draft.answer.trim() && !q.code)}
                      onClick={() => requestAI("grade")}
                    >
                      <MessageSquare size={16} />
                      {busy === "grade" ? "Evaluating…" : "Evaluate with AI"}
                    </button>
                    <button disabled={!!busy} onClick={startSelfReview}>
                      Self-review
                    </button>
                    <div className="spacer" />
                    <IconButton
                      label="Start a fresh attempt"
                      onClick={() => setResetConfirm(true)}
                      disabled={!!busy}
                    >
                      <RotateCcw size={17} />
                    </IconButton>
                  </>
                )}
              </div>
              {resetConfirm && !strict && (
                <div className="confirm-inline">
                  <span>
                    Clear this draft and start again? Graded history is kept.
                  </span>
                  <button onClick={freshAttempt}>Start fresh</button>
                  <button onClick={() => setResetConfirm(false)}>Cancel</button>
                </div>
              )}
            </section>
            {review && !strict && (
              <section className="review-panel panel">
                <div className="section-label">
                  <ShieldCheck size={17} />
                  {grade
                    ? "AI EVALUATION · VERIFY THE REASONING"
                    : "SELF-REVIEW · COMPARE WITH THE REFERENCE"}
                </div>
                {grade ? (
                  <>
                    <div className="grade-head">
                      <strong>
                        {average(grade.scores).toFixed(1)}
                        <span>/4</span>
                      </strong>
                      <p>
                        Feedback on this attempt
                        <br />
                        <span className="small muted">
                          AI judgment is fallible. Execution results are
                          separate.
                        </span>
                      </p>
                    </div>
                    <MD text={grade.feedback} />
                    {grade.strengths.length > 0 && (
                      <>
                        <h3>What worked</h3>
                        <ul>
                          {grade.strengths.map((s, i) => (
                            <li key={i}>{s}</li>
                          ))}
                        </ul>
                      </>
                    )}
                    {grade.gaps.length > 0 && (
                      <>
                        <h3>Work on next</h3>
                        <ul>
                          {grade.gaps.map((s, i) => (
                            <li key={i}>{s}</li>
                          ))}
                        </ul>
                      </>
                    )}
                    <div className="why-card">
                      <strong>Defend this</strong>
                      <p>{grade.followup}</p>
                      <button
                        onClick={() => {
                          updateDraft({
                            messages: [
                              ...draft.messages,
                              { role: "assistant", content: grade.followup },
                            ],
                          });
                          setChatMode("interviewer");
                        }}
                      >
                        Discuss with interviewer
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="muted">
                    Score only what your answer demonstrated before this review.
                    Earlier hints or reference use mark the attempt as assisted.
                    Editing after seeing the reference also counts as assisted.
                  </p>
                )}
                {q.checkpoints.map((criterion, i) => (
                  <div className="rubric-row" key={criterion}>
                    <span>
                      <span className="rubric-number">{i + 1}</span>
                      {criterion}
                    </span>
                    {grade ? (
                      <strong>{grade.scores[i]}/4</strong>
                    ) : (
                      <select
                        aria-label={`Score criterion ${i + 1}`}
                        value={selfScores[i]}
                        onChange={(e) =>
                          setSelfScores((s) =>
                            s.map((v, j) =>
                              j === i ? Number(e.target.value) : v,
                            ),
                          )
                        }
                      >
                        {rubricLabels.map((label, n) => (
                          <option value={n} key={label}>
                            {label}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                ))}
                {!grade && (
                  <button
                    className="primary"
                    onClick={() => {
                      addAttempt(selfScores, "self");
                      setReview(false);
                    }}
                  >
                    Save self-review
                  </button>
                )}
                <button
                  className="next-button"
                  onClick={() =>
                    choose(recommend(progress.attempts, questions, q.id))
                  }
                  disabled={!!busy}
                >
                  Next recommended exercise
                  <ArrowRight size={16} />
                </button>
              </section>
            )}
          </main>
          <aside className="coach-panel">
            <div className="coach-header">
              <div className="coach-avatar">
                <Flame size={19} />
              </div>
              <div>
                <strong>Your interview partner</strong>
                <span>
                  {strict
                    ? "Feedback held until the round ends"
                    : status?.aiConfigured || apiKey
                      ? "AI key connected"
                      : "Connect AI for a live conversation"}
                </span>
              </div>
            </div>
            {strict ? (
              <div className="strict-note">
                <ShieldCheck size={30} />
                <h3>You’re in the interview.</h3>
                <p>
                  Explain your assumptions. Think aloud. If you get stuck,
                  describe a simpler approach and what you would verify.
                </p>
                <p className="small muted">
                  Coaching, hints and model answers unlock after the round. The
                  code editor and test runner remain available.
                </p>
              </div>
            ) : (
              <>
                <div className="coach-switch">
                  <button
                    className={chatMode === "coach" ? "active" : ""}
                    onClick={() => setChatMode("coach")}
                  >
                    Teach me
                  </button>
                  <button
                    className={chatMode === "interviewer" ? "active" : ""}
                    onClick={() => setChatMode("interviewer")}
                  >
                    Challenge me
                  </button>
                </div>
                <div className="chat-messages">
                  <div className="coach-intro">
                    <span className="eyebrow">LET’S MAKE IT CLICK</span>
                    <p>
                      {chatMode === "coach"
                        ? "Ask about anything you do not understand. We’ll connect it to what you already know in JavaScript."
                        : "Defend a decision. I’ll press on assumptions, alternatives and what happens when things fail."}
                    </p>
                  </div>
                  {draft.messages.map((m, i) => (
                    <div className={`chat-message ${m.role}`} key={i}>
                      <span className="chat-role">
                        {m.role === "user" ? "YOU" : "INTERVIEW PARTNER"}
                      </span>
                      <MD text={m.content} />
                    </div>
                  ))}
                  {busy === "chat" && (
                    <div className="thinking" role="status">
                      Thinking through your answer…
                    </div>
                  )}
                  <div ref={chatEnd} />
                </div>
                <div className="chat-bottom">
                  {draft.messages.length === 0 && (
                    <div className="quick-prompts">
                      {[
                        "Explain this using JavaScript",
                        "Give me a small example",
                        "Why not the alternative?",
                      ].map((p) => (
                        <button
                          key={p}
                          onClick={() => requestAI(chatMode, p)}
                          disabled={!!busy}
                        >
                          {p}
                          <ArrowRight size={13} />
                        </button>
                      ))}
                    </div>
                  )}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (chatInput.trim())
                        void requestAI(chatMode, chatInput.trim());
                    }}
                  >
                    <textarea
                      aria-label="Ask the interview partner"
                      rows={3}
                      value={chatInput}
                      maxLength={5000}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Ask a question, or defend your answer…"
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                          e.preventDefault();
                          if (chatInput.trim())
                            void requestAI(chatMode, chatInput.trim());
                        }
                      }}
                    />
                    <div>
                      <span>Ctrl / ⌘ + Enter to send</span>
                      {busy === "chat" ? (
                        <IconButton
                          label="Stop AI response"
                          onClick={() => abort.current?.abort()}
                        >
                          <Square size={16} />
                        </IconButton>
                      ) : (
                        <button
                          className="send-button"
                          type="submit"
                          aria-label="Send message"
                          disabled={!!busy || !chatInput.trim()}
                        >
                          <Send size={16} />
                        </button>
                      )}
                    </div>
                  </form>
                  <p className="chat-disclosure">
                    Chat sends this exercise, your answer and code to
                    OpenRouter. Use synthetic examples.
                  </p>
                  {!apiKey && !status?.aiConfigured && (
                    <button
                      className="connect-button"
                      onClick={() => setSettings(true)}
                    >
                      Connect AI
                      <ArrowRight size={14} />
                    </button>
                  )}
                </div>
              </>
            )}
          </aside>
        </div>
      )}
      {view === "curriculum" && (
        <main className="wide-page">
          <div className="page-heading">
            <div>
              <p className="eyebrow">ZERO → FLUENT → DEFENSIBLE</p>
              <h1>Your complete learning path.</h1>
              <p>
                Advance by evidence, not by the calendar. Learn the idea,
                implement it, explain why, then repeat without help.
              </p>
            </div>
            <button
              className="primary"
              disabled={!!busy || !!active}
              onClick={() => startSession("diagnostic")}
            >
              <Target size={17} />
              Find my starting point
            </button>
          </div>
          <div className="path-strip">
            {[
              ["01", "Get fluent", "Java & Python foundations"],
              ["02", "Build by hand", "Algorithms & working code"],
              ["03", "Ship services", "Spring, Vert.x & data"],
              ["04", "Survive failure", "Payments, GCP & reliability"],
              ["05", "Defend the design", "Systems & production AI"],
              ["06", "Lead the decision", "Strategy & full mock rounds"],
            ].map(([n, title, detail]) => (
              <div key={n}>
                <span>{n}</span>
                <strong>{title}</strong>
                <p>{detail}</p>
              </div>
            ))}
          </div>
          <div className="learning-instructions panel">
            <div>
              <strong>The practice loop</strong>
              <p>
                Attempt from memory → reveal only the hint you need → compare
                the reasoning → explain an alternative → come back later without
                help.
              </p>
            </div>
            <div>
              <strong>The readiness gate</strong>
              <p>
                Score 3+ independently on each rubric, solve boundary cases, and
                survive a follow-up. Assisted attempts are capped at 2 for
                progress evidence.
              </p>
            </div>
          </div>
          <FieldGuide />
          <div className="track-grid">
            {tracks.map((t, index) => {
              const evidence = trackEvidence(progress.attempts, t.id),
                next = recommend(
                  progress.attempts,
                  questions.filter((q) => q.track === t.id),
                );
              return (
                <article className="track-card panel" key={t.id}>
                  <div className="track-number">
                    {String(index + 1).padStart(2, "0")}
                    <span>
                      {questions.filter((q) => q.track === t.id).length}{" "}
                      exercises
                    </span>
                  </div>
                  <h2>{t.name}</h2>
                  <p>{t.description}</p>
                  <ul>
                    {t.outcomes.map((o) => (
                      <li key={o}>
                        <Check size={14} />
                        {o}
                      </li>
                    ))}
                  </ul>
                  <div className="mini-progress">
                    <span style={{ width: evidence.score + "%" }} />
                  </div>
                  <div className="track-card-footer">
                    <span>{evidence.independent} independently defended</span>
                    <button
                      aria-label={`Practice ${t.name}`}
                      onClick={() => {
                        setTrack(t.id);
                        setLevel("all");
                        setSearch("");
                        choose(next);
                      }}
                      disabled={!!busy || strict}
                    >
                      Practice
                      <ArrowRight size={15} />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
          <div className="honesty-note">
            <ShieldCheck size={20} />
            <p>
              These are original practice scenarios for the skills you named.
              They are not Amex interview questions or a claim about internal
              systems. Use your real experience, and say what you would verify
              when you do not know.
            </p>
          </div>
        </main>
      )}
      {view === "mock" && (
        <main className="wide-page">
          <div className="page-heading">
            <div>
              <p className="eyebrow">PRACTICE UNDER PRESSURE</p>
              <h1>Make the interview familiar.</h1>
              <p>
                Code, reason and defend a design. No hints or AI assistance
                during a round. Review every answer afterward.
              </p>
            </div>
          </div>
          {progress.session?.completed && (
            <section className="session-report panel">
              <div className="section-label">
                <CheckCircle2 size={18} /> YOUR LAST ROUND
              </div>
              <h2>
                {progress.session.kind === "diagnostic"
                  ? "Baseline diagnostic"
                  : "Interview simulation"}{" "}
                complete
              </h2>
              <p>
                Review the submitted work, then use the reference and rubric or
                ask AI to evaluate it. Unanswered questions are shown
                explicitly.
              </p>
              <div className="report-list">
                {progress.session.ids.map((id, i) => {
                  const item = questions.find((q) => q.id === id)!;
                  const response = progress.session!.responses[id];
                  return (
                    <div key={id}>
                      <span className="report-index">{i + 1}</span>
                      <div>
                        <strong>{item.title}</strong>
                        <span>
                          {!response
                            ? "Not reached"
                            : !response.answer.trim() &&
                                (!item.code ||
                                  response.code ===
                                    item.code.starter[response.language])
                              ? "No completed answer"
                              : "Response saved"}{" "}
                          · {LEVELS[item.level]}
                        </span>
                      </div>
                      <button
                        onClick={() => reviewResponse(id)}
                        disabled={!!busy}
                      >
                        Review
                        <ArrowRight size={15} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
          <div className="mock-grid">
            <section className="mock-card panel">
              <span className="mock-symbol">
                <Target size={26} />
              </span>
              <p className="eyebrow">60 MINUTES · INTERVIEW MODE</p>
              <h2>A full technical round</h2>
              <p>
                The timer keeps running if you navigate away or reload. Write
                your reasoning alongside the code, just as you would explain it
                aloud.
              </p>
              <label htmlFor="preset">Choose your round</label>
              <select
                id="preset"
                value={preset}
                onChange={(e) => setPreset(e.target.value)}
                disabled={!!active}
              >
                <option value="balanced">
                  Balanced · code, services, AI & leadership
                </option>
                <option value="coding">
                  Coding intensive · 5 increasing challenges
                </option>
                <option value="architecture">
                  Architecture defense · 5 senior scenarios
                </option>
              </select>
              <ul>
                <li>Fresh drafts for every question in the round</li>
                <li>Test execution available; reference solutions hidden</li>
                <li>End-of-round review with preserved responses</li>
              </ul>
              <button
                className="primary"
                disabled={!!busy || !!active}
                onClick={() => startSession("mock")}
              >
                Start 60-minute mock
                <Play size={16} />
              </button>
            </section>
            <section className="mock-card panel">
              <span className="mock-symbol">
                <GraduationCap size={26} />
              </span>
              <p className="eyebrow">12 QUESTIONS · UNTIMED BASELINE</p>
              <h2>Find the gaps first</h2>
              <p>
                One foundation question from every track. Say what you know
                without looking it up, then compare your answer with the
                reference.
              </p>
              <ul>
                <li>Java, Python, Spring and Vert.x</li>
                <li>Algorithms, AI, payments and GCP</li>
                <li>System design, data, reliability and leadership</li>
              </ul>
              <p className="small muted">
                This is a starting-point diagnostic, not a hiring prediction.
              </p>
              <button
                disabled={!!busy || !!active}
                onClick={() => startSession("diagnostic")}
              >
                Start baseline diagnostic
                <ArrowRight size={16} />
              </button>
            </section>
          </div>
          <section className="interview-playbook panel">
            <h2>When the interviewer says “why?”</h2>
            <div>
              {[
                [
                  "State the requirement",
                  "“We need one economic effect even when a client retries.”",
                ],
                [
                  "Explain the mechanism",
                  "“A durable unique key makes concurrent requests converge on one operation.”",
                ],
                [
                  "Compare an alternative",
                  "“An in-memory cache would lose state on restart and differ between replicas.”",
                ],
                [
                  "Name the limitation",
                  "“The remote processor is a separate commit boundary; I need a pending state and reconciliation.”",
                ],
                [
                  "Show how you verify it",
                  "“I would test concurrent duplicates and a crash after the remote success.”",
                ],
              ].map(([title, text], i) => (
                <article key={title}>
                  <span>{i + 1}</span>
                  <div>
                    <strong>{title}</strong>
                    <p>{text}</p>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </main>
      )}
      {view === "progress" && (
        <main className="wide-page">
          <div className="page-heading">
            <div>
              <p className="eyebrow">EVIDENCE OVER CONFIDENCE</p>
              <h1>See what you can defend.</h1>
              <p>
                Latest attempts drive your next exercise. Hints and revealed
                answers count as assisted practice; revisit them independently.
              </p>
            </div>
            <button onClick={exportProgress}>
              <Download size={17} />
              Export progress
            </button>
          </div>
          <div className="stats-grid">
            <div className="stat-card panel">
              <span>Exercises reviewed</span>
              <strong>
                {completed}
                <small> / {questions.length}</small>
              </strong>
            </div>
            <div className="stat-card panel">
              <span>Independently defended</span>
              <strong>{independent}</strong>
            </div>
            <div className="stat-card panel">
              <span>Due for another attempt</span>
              <strong>
                {
                  questions.filter((q) => {
                    const a = latestAttempt(progress.attempts, q.id);
                    return a && dueAt(a) <= now;
                  }).length
                }
              </strong>
            </div>
            <div className="stat-card panel">
              <span>Total graded attempts</span>
              <strong>{progress.attempts.length}</strong>
            </div>
          </div>
          <div className="progress-layout">
            <section className="panel track-progress">
              <h2>Topic evidence</h2>
              <p className="small muted">
                Unattempted questions contribute zero. A high self-score is
                still self-reported, not independently verified.
              </p>
              {tracks.map((t) => {
                const e = trackEvidence(progress.attempts, t.id);
                return (
                  <button
                    className="topic-progress-row"
                    key={t.id}
                    onClick={() => {
                      setTrack(t.id);
                      choose(
                        recommend(
                          progress.attempts,
                          questions.filter((q) => q.track === t.id),
                        ),
                      );
                    }}
                    disabled={!!busy || strict}
                  >
                    <div>
                      <strong>{t.short}</strong>
                      <span>
                        {e.attempted}/{e.total} reviewed · {e.independent}{" "}
                        independent
                      </span>
                    </div>
                    <div className="mini-progress">
                      <span style={{ width: e.score + "%" }} />
                    </div>
                    <ChevronRight size={16} />
                  </button>
                );
              })}
            </section>
            <div>
              <section className="panel next-review">
                <p className="eyebrow">YOUR NEXT USEFUL REP</p>
                <h2>{recommend(progress.attempts).title}</h2>
                <p>
                  {LEVELS[recommend(progress.attempts).level]} ·{" "}
                  {
                    tracks.find(
                      (t) => t.id === recommend(progress.attempts).track,
                    )?.short
                  }
                </p>
                <button
                  className="primary"
                  disabled={!!busy || strict}
                  onClick={() => choose(recommend(progress.attempts))}
                >
                  Practice this
                  <ArrowRight size={16} />
                </button>
              </section>
              <section className="panel next-review">
                <h3>Confidence calibration</h3>
                {progress.attempts.length ? (
                  <p>
                    Your average self-confidence is{" "}
                    <strong>
                      {(
                        progress.attempts.reduce(
                          (s, a) => s + a.confidence,
                          0,
                        ) / progress.attempts.length
                      ).toFixed(1)}
                      /4
                    </strong>
                    . Average rubric score is{" "}
                    <strong>
                      {(
                        progress.attempts.reduce(
                          (s, a) => s + average(a.scores),
                          0,
                        ) / progress.attempts.length
                      ).toFixed(1)}
                      /4
                    </strong>
                    . Explore where those disagree.
                  </p>
                ) : (
                  <p>
                    Confidence and rubric scores will appear after your first
                    review.
                  </p>
                )}
                <p className="small muted">
                  Review spacing: 10 minutes for a missing foundation, 4 hours
                  for fragments, 1 day for partial/assisted work, 3 days for a
                  defensible answer, 7 days for a precise answer. Revisit sooner
                  whenever useful.
                </p>
              </section>
            </div>
          </div>
          <section className="panel attempt-table">
            <h2>Recent attempts</h2>
            {progress.attempts.length ? (
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Exercise</th>
                      <th>Evidence</th>
                      <th>Score</th>
                      <th>Review</th>
                    </tr>
                  </thead>
                  <tbody>
                    {progress.attempts
                      .slice(-20)
                      .reverse()
                      .map((a) => (
                        <tr key={a.id}>
                          <td>
                            <button
                              className="text-button"
                              disabled={!!busy || strict}
                              onClick={() =>
                                choose(
                                  questions.find((q) => q.id === a.questionId)!,
                                )
                              }
                            >
                              {
                                questions.find((q) => q.id === a.questionId)
                                  ?.title
                              }
                            </button>
                            <span>
                              {new Date(a.at).toLocaleDateString()} ·{" "}
                              {a.source === "ai"
                                ? "AI evaluation"
                                : "Self-review"}
                            </span>
                          </td>
                          <td>
                            {a.hints || a.revealed ? "Assisted" : "Independent"}
                          </td>
                          <td>{average(a.scores).toFixed(1)}/4</td>
                          <td>
                            {dueAt(a) <= now
                              ? "Due now"
                              : new Date(dueAt(a)).toLocaleDateString()}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty">
                <p>
                  No scores yet. Complete a practice answer and review it to
                  start building evidence.
                </p>
                <button onClick={() => setView("practice")}>
                  Open practice
                  <ArrowRight size={15} />
                </button>
              </div>
            )}
          </section>
        </main>
      )}
      <footer className="site-footer">
        <span>Interview Forge</span>
        <span>
          Original practice material · Java 21 concepts · Framework behavior
          varies by version
        </span>
        <button className="text-button" onClick={() => setSettings(true)}>
          AI & workspace settings
        </button>
      </footer>
      <input
        ref={fileInput}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => void importFile(e.target.files?.[0])}
      />
      <dialog
        ref={dialogRef}
        className="settings-dialog"
        onCancel={() => setSettings(false)}
        onClick={(e) => {
          if (e.target === e.currentTarget) setSettings(false);
        }}
      >
        <div className="dialog-heading">
          <div>
            <p className="eyebrow">YOUR WORKSPACE</p>
            <h2>AI & practice settings</h2>
          </div>
          <IconButton label="Close settings" onClick={() => setSettings(false)}>
            <X size={20} />
          </IconButton>
        </div>
        <p className="muted">
          The full question bank, hints, answers and self-review work without an
          AI key. Online tools add live conversation and code execution.
        </p>
        {notice && (
          <p className="dialog-notice" role="status">
            {notice}
          </p>
        )}
        <section>
          <h3>Online tools</h3>
          <p className="connection-status">
            <span className={status?.unlocked ? "save-dot" : "neutral-dot"} />
            {status?.unlocked
              ? "Unlocked on this browser"
              : status?.deploymentNeedsPassword
                ? "Deployment setup needed"
                : "Locked"}
          </p>
          {status?.deploymentNeedsPassword && (
            <p>
              Set <code>APP_PASSWORD</code> in Vercel’s environment variables
              and redeploy to enable online tools.
            </p>
          )}
          {status?.passwordRequired && !status.unlocked && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void unlock();
              }}
            >
              <label htmlFor="password">Workspace password</label>
              <div className="input-button">
                <input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  maxLength={200}
                />
                <button className="primary" disabled={!!busy || !password}>
                  {busy === "login" ? "Unlocking…" : "Unlock"}
                </button>
              </div>
            </form>
          )}
          {status?.passwordRequired && status.unlocked && (
            <button
              onClick={async () => {
                await fetch("/api/settings", { method: "DELETE" });
                await updateStatus();
                setApiKey("");
              }}
            >
              Lock online tools
            </button>
          )}
          <p className="small muted">
            Java, Python and JavaScript run in an external Judge0 sandbox with
            CPU, memory and network limits. The public demo service can be
            unavailable; a private endpoint can be configured for deployment.
          </p>
        </section>
        <section>
          <h3>Live AI interviewer</h3>
          <label htmlFor="api-key">
            OpenRouter API key{" "}
            {status?.aiConfigured && (
              <span className="small muted">
                · Server key is already configured
              </span>
            )}
          </label>
          <input
            id="api-key"
            type="password"
            autoComplete="off"
            spellCheck={false}
            placeholder={
              status?.aiConfigured
                ? "Optional: override the server key"
                : "sk-or-…"
            }
            value={apiKey}
            maxLength={500}
            onChange={(e) => setApiKey(e.target.value)}
          />
          <p className="small muted">
            A key entered here stays in memory until refresh; it is never saved
            in your progress backup. Provider usage may incur charges.
          </p>
          <label htmlFor="model">Model ID</label>
          <input
            id="model"
            value={model}
            maxLength={140}
            spellCheck={false}
            onChange={(e) => setModel(e.target.value)}
          />
          <p className="small muted">
            Use an available{" "}
            <a
              href="https://openrouter.ai/models"
              target="_blank"
              rel="noreferrer"
            >
              OpenRouter model
            </a>
            . Evaluations require JSON-output support. A server key can be set
            as <code>OPENROUTER_API_KEY</code> with <code>AI_MODEL</code> in
            Vercel.
          </p>
          <div className="dialog-actions">
            <button
              className="primary"
              onClick={() => {
                setSettings(false);
                setNotice(
                  apiKey || status?.aiConfigured
                    ? "AI connection settings applied. Ask the interview partner to verify the connection."
                    : "Built-in practice is ready. Add an AI key whenever you want live coaching.",
                );
              }}
            >
              Use these settings
            </button>
            {apiKey && (
              <button onClick={() => setApiKey("")}>Forget key</button>
            )}
          </div>
        </section>
        <section>
          <h3>Your progress</h3>
          <p>
            Drafts, conversations and scores stay in this browser. Export a
            backup to move between devices or protect against cleared browser
            storage. Exported backups contain your answers and chat, so keep
            them private.
          </p>
          <div className="dialog-actions">
            <button onClick={exportProgress}>
              <Download size={16} />
              Export backup
            </button>
            <button
              disabled={!!busy || strict}
              onClick={() => fileInput.current?.click()}
            >
              <Upload size={16} />
              Import backup
            </button>
          </div>
          {importPending && (
            <div className="import-confirm">
              <p>
                This backup has {importPending.attempts.length} attempts.
                Importing replaces this browser’s current progress.
              </p>
              <button
                className="primary"
                onClick={() => {
                  setProgress(importPending);
                  setImportPending(null);
                  setSettings(false);
                  setView("practice");
                  setRun(null);
                  setGrade(null);
                  setReview(false);
                  setTab("brief");
                  setNotice("Progress restored from backup.");
                }}
              >
                Replace with backup
              </button>
              <button onClick={() => setImportPending(null)}>Cancel</button>
            </div>
          )}
        </section>
      </dialog>
    </>
  );
}
