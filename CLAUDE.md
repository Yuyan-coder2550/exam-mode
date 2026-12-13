# Exam Mode WS 26/27: notes for Claude

Static exam-prep web app (PWA) served by GitHub Pages from `main` at https://yuyan-coder2550.github.io/exam-mode/.
No build step: `index.html` is the whole engine, `content/*.json` is the course material, `sw.js` handles offline use.

## Golden rules
1. **Never overwrite `index.html` with a version from an update zip.** This repo's copy has device sync and PWA code
   that the upstream app doesn't have. Apply `engine-changes.diff` (or the delta between two upstream `index.html`
   versions) as a patch, and resolve conflicts by hand, keeping the sync lines. Afterwards, `diff` the upstream
   `index.html` against ours: the only remaining differences should be the sync/PWA code.
2. **Question IDs are positional; only ever append.** IDs are `topicId:L<n>` (learn steps), `:Q<n>` (quiz),
   `:D<n>` (drill), `:E<n>` (exe), using the index in each array. Never reorder, insert or delete items or topics,
   or saved progress attaches to the wrong questions. Adding fields to an existing item (e.g. `gtk`, `imp`, `w`) is fine.
   Before replacing content files, check that every old item still has the same `k`/`q`/`p`/`a` at the same index.
3. **Bump `VERSION` in `sw.js` after changing any file**, and list any new content file in its `FILES` array,
   or installed copies on phones keep the old app.
4. **Keep the two `mergeP` copies identical**: `index.html` and the sync server's `src/merge.js`
   (`C:\Users\k1529\ExamMode-sync`, outside this repo). If the merge rules change, update both and redeploy the worker.
5. Progress backups (`*progress*.json`, `zz-*`) never go into this public repo (see `.gitignore`).

## Content format
- `content/manifest.json`: `subjects[]` (`id, name, short, sym, color, file, examInfo, sources`, optional `strict`, `paperExe`),
  `events[]` (`date, text, subj, topic, prep`), `examWindow`, `examDefault`, `revisionStart`, `practiceStart`, `practiceEnd`, `updateNote`.
- `content/<subject>.json`: `{id, name, short, color, examInfo, topics[]}`; each topic has `{id, t, src, learn[], quiz[], drill[], exe[]}`.
  - `learn`: `k:"read"` (`t` title, `b` body), `k:"ex"` worked example (`t, q, s[] steps, a`), `k:"mc"` (`q, o[], c, w, h`), `k:"try"` (`q`, text answers `a[]` or number `n` + `tol` + `u`, `sol`, `h`).
  - `quiz` / `exe`: `mc` or `try` items as above; `exe` items may have `ref` (exercise sheet / textbook source).
  - `drill`: fill-the-blank `{p: "text with ___", a: [answers], x: optional explanation}`.
  - Text fields use the app's small markdown (`md()`, `mdi()` for inline: hints and titles).
- `content/papers.json`: `{"papers":[{id, subj, title, source, minutes, questions[]}]}`; question kinds `mc`, `try`,
  `open` (`model` answer, self-marked), `multi` (`c` = array of correct indices; each correct tick +1/nCorrect,
  each wrong tick −1/nCorrect, floor 0). `subj` must be a manifest subject id; `topic` is optional.

## Biology-specific settings
- `strict: true` (biology in manifest): `textMatch(input, answers, strict)` accepts no one-letter misspellings;
  a near miss shows "spelling must be exact". The subject is looked up via `TS[topicId]` / `strictFor(id, x)`.
- Item flags (any learn/quiz/drill/exe item):
  - `gtk: true` = 🍿 "good to know" (the professor's popcorn slides, not exam material): shown in Learn and Drill
    with a badge, but **left out of** confidence (`topicConf`), topic tests, mock exams and generated papers.
  - `imp: true` = ⭐ the exact scheme may be asked: gets up to ~35% of test slots and comes first in generated papers.
  - Badges come from `badge(x)`.
- `paperExe: true` (physics, maths): generated papers draw mostly from `exe` items.

## Progress (`localStorage['examMode.v1']`, object `P`) and how it merges
`mergeP(a, b)` merges two copies so nothing is lost:
- `d` (drill item boxes): per item, the further-along record wins (`c`, then `b`, then `due`).
- `t` (per topic): first-try results united, tests united and deduped by `d+':'+s`, furthest `step` wins.
- `days` (answers per day): maximum per day. `u`: latest timestamp.
- `plan`, `exams`, `load` (settings): from the copy changed last; `planStart`: the earlier one.
- `ds` = `{topicId: ["YYYY-MM-DD", ...]}` finished drill sets: **union, sort, keep last 20**.
- `px` = `{subjectId: [{d, id, t, s, n, mins}]}` practice-paper attempts: **dedupe by `d+':'+s`, sort by `d`, keep last 40**.
Any new progress field needs a merge rule in both `mergeP` copies, or sync keeps only one device's version.

## How device sync works
- Server: a Cloudflare Worker `exam-sync` (https://exam-sync.exam-sync.workers.dev), code in `C:\Users\k1529\ExamMode-sync`,
  storage in the KV namespace `SYNC` (id pinned in `wrangler.jsonc`; keep it pinned so a deploy never creates an empty store).
  It accepts only requests from the GitHub Pages origin. `GET /progress` returns the stored copy; `PUT /progress` merges
  the device's copy into it with `mergeP` and returns the result. Progress is stored under a SHA-256 hash of the sync code;
  the code travels in the `x-sync-code` header, never in the URL.
- App (`index.html`, "device sync" block, `SYNC_URL` / `syncCode` / `pushSync` / `pullSync` / `openSync`):
  a private 24-character code is kept in `localStorage['examMode.sync']`, set up via **Sync devices** on the dashboard.
  - Push: `persist()` calls `schedSync()`, which sends 20 s after the last answer; also when the app is hidden
    (`keepalive`) and when the device comes back online.
  - Pull: only at safe moments (app start, dashboard, review and calendar pages; `route()` and boot), never mid-lesson or drill.
    The pulled copy is merged with `mergeP`.
  - Disabled inside Claude (`window.claude`), where the older Firestore `docRef`/`pushRemote` path is used instead.
- Deploy the worker with `npm run deploy` in `ExamMode-sync`; back up the KV value first.

## Testing changes
Serve locally (`python -m http.server`), load a progress backup into `localStorage['examMode.v1']` from a page on the
same origin that doesn't run the app (e.g. the JSON file itself), then open `/#dashboard`. Compare topic confidences,
streak and item counts with the previous version. Clear localStorage, service workers and caches afterwards.
