# Interview Forge

A personal interview-practice app for a JavaScript engineer preparing for senior/VP-scope digital-payments interviews. Built with Next.js and deployable to Vercel.

## What is included

- **100 original exercises**: 84 discussion/design scenarios and 16 executable problems, from foundations through senior architecture and leadership.
- **12 tracks**: Java/JVM, Spring, Vert.x, Python, algorithms, AI/RAG/agents, digital payments, GCP, system design, SQL/distributed data, reliability/security, and leadership.
- A seven-part JavaScript → Java → Python field guide, progressive hints, detailed reference answers, four-criterion rubrics and 300 “why?” follow-up prompts.
- Java, Python and JavaScript editor with syntax highlighting, no autocomplete, reference implementations and 82 test cases per language.
- A real AI coach/interviewer and structured answer evaluation through OpenRouter, when you connect a key.
- A 12-topic diagnostic and three 60-minute mock presets. Hints, chat and answers are held until a round ends. Timer and submitted work survive reloads.
- Adaptive recommendations, spaced review, confidence comparison, attempt history, local persistence, and validated JSON backup/import.

This is original practice material, not a leaked or verified Amex question bank. It cannot predict a hiring outcome. Use synthetic examples and your own honest experience.

## Run locally

Use Node.js 22 or newer.

```sh
npm ci
npm run dev
```

Open [http://127.0.0.1:3040](http://127.0.0.1:3040). The server binds to loopback. In development, online tools are available locally without a workspace password unless `APP_PASSWORD` is set.

Optional: copy `.env.example` to `.env.local`, fill the values you need, and restart the server. Do not commit `.env.local`.

## Deploy to your personal Vercel account

1. In [Vercel New Project](https://vercel.com/new), import `alansaldivar87/interview-forge`. Use the **Next.js** preset and the repository root. Install command: `npm ci`; build command: `npm run build`; leave output settings at the framework default.
2. Add **`APP_PASSWORD`** as a private environment variable for Production (and Preview if you use it). Choose a long, unique passphrase. Deployed online tools fail closed if this is missing. The public question bank can still load.
3. For a ready-to-use AI interviewer, also add **`OPENROUTER_API_KEY`** and optionally **`AI_MODEL`** (default `openrouter/auto`). Alternatively, enter your own key in the app each browser session. A valid funded provider account and supported model are required; model availability and charges are controlled by the provider.
4. Deploy. Open Settings in the app and unlock online tools with your workspace password. Changes to Vercel environment variables require a new deployment.
5. Connect the Vercel project to the GitHub repository so subsequent pushes build automatically. An optional GitHub Actions configuration is in `docs/github-actions-ci.yml`; copy it to `.github/workflows/ci.yml` using a credential with workflow-write permission. The current GitHub credential cannot create workflows, so Actions CI is not enabled automatically. Local tests and the production build were run successfully.

The CLI path is `npx vercel login`, then `npx vercel` to link/configure and `npx vercel --prod` to deploy. Enter secrets through Vercel's environment-variable UI or `vercel env add`, not command-line arguments or Git.

## AI behavior and data

The coach explains concepts and connects them to JavaScript. Interviewer mode asks one probing follow-up at a time. Evaluations return four integer rubric scores with strengths, gaps and a next question. Invalid provider output produces an error and **does not save a guessed score**. AI feedback is fallible and is separate from actual code execution.

The server sends the selected exercise, your current answer/code and recent conversation to OpenRouter. It does not send your whole progress history. A browser-entered key stays in React memory, travels to this app's server in an HTTPS header, and is forwarded only to OpenRouter; it is not placed in local storage or backups. A server key is never sent to the browser. No key is bundled in the repository. Provider retention and pricing policies apply.

Progress and conversations are stored **only in this browser's local storage**, not in a hosted database. Export a backup before switching browsers/devices, clearing storage or deleting a deployment. Backups contain your answers and chats. Import validates nested data and asks before replacing existing progress. Model choice and browser-entered keys are not exported.

## Code execution

All three languages run on an external **Judge0 CE** sandbox. The Vercel/Next server never evaluates or spawns user code. Each submission contains the user's `solve(input)` implementation and a generated harness. Java gets `java.util.*`, `java.math.*`, `java.nio.charset.StandardCharsets` imports and a `Main` class. Do not add a second `Main` class in the editor.

The default endpoint is the public demonstration instance at `https://ce.judge0.com`, verified during development. Its availability, quotas and future access policy are external and are not guaranteed. Requests specify a 3-second CPU limit, 8-second wall limit, 128 MB memory limit, 256 KB file limit and disabled network. A private maintained Judge0 endpoint is configurable with `JUDGE0_URL` and `JUDGE0_API_KEY`, or the RapidAPI-specific credential field. Check the chosen host's `/languages` and limits.

Default runtime IDs verified against the public endpoint:

| Language | ID | Runtime |
| --- | --- | --- |
| Java | 91 | JDK 17.0.6 |
| Python | 100 | Python 3.12.5 |
| JavaScript | 102 | Node.js 22.08.0 |

Discussion questions cover Java 21 concepts (including virtual threads). The default Java coding runtime is 17, and all supplied solutions work there. Spring/Vert.x examples are discussion material; this sandbox is for standard-library algorithms, not a full Maven/Gradle application with framework dependencies. Error output, compiler failures, missing results and wrong answers are shown explicitly. Passing the supplied examples is evidence, not a proof; discuss invariants and complexity too.

## Learning method

Start with **Learning path → Find my starting point**, then review the diagnostic. Use the language field guide if syntax is blocking you. For each topic:

1. Explain your understanding without help. State assumptions and a concrete example.
2. For code, produce a correct baseline, then optimize; run boundary cases.
3. Use one hint at a time. Ask the AI to explain the mechanism and a rejected alternative.
4. Compare the answer to the rubric. Self-review scores are explicitly self-reported. The self-review captures whether help was used before opening the reference; edits after reveal are assisted.
5. Start a fresh attempt later. Defend the choice and answer a follow-up without reading the solution.

The path is mastery-based, not a three-day calendar. It progresses from language fluency through working algorithms, service construction, failure handling, system design and leadership. See [docs/PRACTICE_PLAYBOOK.md](docs/PRACTICE_PLAYBOOK.md) for completion gates and interview tactics.

Recommendations use latest evidence, due weak questions and foundation prerequisites. Assistance caps progress evidence at 2/4 even if a raw rubric score is higher. Review spacing is 10 minutes, 4 hours, 1 day, 3 days or 7 days according to demonstrated evidence. The app does not lock advanced material. A mock starts fresh drafts for its questions; graded history remains. This is a self-practice simulator, not a tamper-proof proctoring product.

## Validation

```sh
npm test
npm run build
npm run test:sandbox
```

`npm test` covers curriculum integrity, all JavaScript reference cases, progression, strict-session selection, backup validation, signed sessions, origin/body checks and AI response/error parsing with a mocked provider. `test:sandbox` makes **three real external submissions**, one per language, to verify all 246 reference-case executions. It requires internet access and an available public sandbox.

Browser QA covers answer entry, persistence, self-review, editor execution, strict mock behavior, settings, backup restore and responsive layouts. Live AI requires a user-provided credential and is not claimed as tested with a real provider until one is connected.

## Implementation and operations

- `src/lib/questions.ts`, `coding.ts`, `tracks.ts`: original curriculum and executable contracts.
- `src/lib/engine.ts`: progress validation, review scheduling and recommendations.
- `src/components/Forge.tsx`: practice, learning path, mocks, progress and settings.
- `src/app/api/chat`: server-only OpenRouter gateway with input/output validation and deadlines.
- `src/app/api/run`: server-only sandbox gateway; no host code execution.
- `src/lib/server.ts`: signed 12-hour HttpOnly session cookie and online-tool guards.

The workspace passphrase protects online tools. Public curriculum assets are readable. The in-memory per-IP rate limiter is best-effort per instance, not a global distributed quota; use Vercel platform controls and provider budgets if exposing this beyond personal use. Rotate `APP_PASSWORD` to invalidate sessions. Abort stops the browser waiting; provider work already submitted may continue within its configured limits. No analytics or employer-system integrations are included.

Official references are linked from exercises. Framework details must be checked against the interview team's actual versions, especially Spring transaction configuration, Vert.x APIs, CPython build behavior and cloud guarantees.
