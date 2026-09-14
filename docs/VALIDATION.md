# Validation record

Verified locally on 2026-09-13/14 (Los Angeles/UTC).

- Production build: Next.js 16.3.5, successful static page generation and API route compilation.
- Dependency audit: zero reported vulnerabilities after upgrading the initial Next.js dependency to 16.3.5.
- Node tests: curriculum integrity; every JavaScript reference case; latest-attempt evidence and assisted-score cap; adaptive review selection; nested backup validation; unique mock/diagnostic questions; sandbox output parsing; signed-cookie tampering and rotation; production fail-closed behavior; same-origin/size checks; AI structured-result validation and provider error handling.
- External sandbox: 82 cases in Java 17, 82 in Python 3.12 and 82 in Node 22, **246/246 passed**. Three batched submissions to the public Judge0 instance. Network disabled in submissions.
- Browser: typed an answer, opened reference/self-review, saved rubric scores, reloaded and verified history and draft persistence. Search selected the expected coding exercise.
- Browser execution: loaded the Java unique-ID reference into the editor and ran through `/api/run`; **5/5 cases passed** with actual compiler/runtime results.
- Mock: started a 60-minute balanced round; reference and coaching were unavailable; typed a draft, reloaded, verified preservation, submitted to the next exercise, ended the round, and verified submitted / incomplete / not-reached distinctions.
- Learning guide: switched the language-bridge concept and verified all three code examples changed.
- Responsive QA: desktop and 390×844 mobile views inspected, including the editor. No unintended document-width overflow was observed at the mobile breakpoint.
- Backup: imported the empty QA fixture through the app, confirmed replacement, reloaded and verified the clean starting state. Only test-created browser progress was replaced.
- WebMCP: `read_practice_state` registered, returned the visible exercise/draft without the answer key, and deliberately rejected unexpected input.

The first browser execution exposed a Next.js development URL normalization mismatch (`localhost` versus the actual `127.0.0.1` Host). The origin check now accepts the actual browser destination without trusting arbitrary forwarded-host headers; regression coverage was added.

## Remaining external setup

Live AI responses require a valid OpenRouter key. Provider parsing and failures were tested with a mocked provider, but no real paid AI request was made without a user credential. The Vercel CLI was signed out; a production deployment requires signing into the user's Vercel account and configuring the environment variables documented in README.

The public Judge0 demo's availability and quotas are outside this repository's control. Framework and cloud behavior may differ from the interview team's versions. These are practice scenarios and examples, not verification of an employer's internal implementation or interview format.
