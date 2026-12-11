# Exam Mode WS 26/27

Exam prep app: lessons, drills, tests and spaced review per subject, with a daily study plan.
Installable web app (PWA). Progress is saved on the device; **Sync devices** keeps several devices in step through a small Cloudflare Worker (kept outside this repo, `C:\Users\k1529\ExamMode-sync`), using a private sync code. **Export / import progress** makes backups.

- `index.html`: the app
- `content/`: lessons per subject (`manifest.json` lists the subjects, exam dates and events)
- `sw.js`: offline support. Bump `VERSION` after changing any file so installed copies update.
- `manifest.webmanifest`, `icons/`: what makes it installable

The "Ask a tutor" chat needs Claude and is hidden in this standalone version.
