# LaunchGuard Learning Checklist

This is the running teaching checklist for the LaunchGuard V1 build. Each stage
is not "done" until Ullas can explain the problem, solution, design decisions,
edge cases, and broader career relevance in his own words.

## Current Project State

- [x] V1 app scaffolded in `web/`.
- [x] Local scanner API implemented at `/api/scan`.
- [x] Scanner checks implemented for secrets, Supabase service role usage, API
  auth, Stripe webhook signatures, and AI cost controls.
- [x] Broken fixture added in `fixtures/broken-next-app`.
- [x] UI verified in browser.
- [x] Proof screenshot saved at `docs/launchguard-v1-report.png`.
- [x] Working checkpoint committed: `e5f123d Build LaunchGuard v1 scanner`.
- [x] Scanner eval harness added at `web/scripts/eval-scanner.ts`.
- [x] Hosted app now accepts public GitHub repo URLs; the broken app remains an
  internal eval fixture only.
- [x] Public demo UI polish added with a risk-map hero visual.
- [x] Production browser proof saved at `docs/launchguard-public-demo.png` and
  `docs/launchguard-public-demo-mobile.png`.
- [x] Hosted-safe public GitHub repo URL scanning added.
- [x] Downloadable standalone HTML report generator added.
- [x] Production deployed at `https://launchguard-v1.vercel.app`.
- [x] Production verified: page returned 200, public GitHub scan returned a
  report, and `demo:broken-next-app` was rejected with 403.

## Stage 1: Scope, Next.js, TypeScript, And Project Shape

Status: Complete.

### Latest Ullas Restatement

Date: 2026-06-05, checkpoint 5

- Scope: Improved. Ullas explained that V1 is local so the tool can be tested
  before adding more complexity.
- Frontend/backend split: Good. Ullas explained that `page.tsx` renders the UI,
  sends a request to the scan API route, the backend scans files on the server,
  returns JSON, and the UI shows the report in plain English.
- Hosted safety: Partial. Ullas knows local scanning is okay but hosted scanning
  is not okay; still needs to restate the filesystem-risk reason.
- Next.js: Partial-to-good. Ullas identified it as the framework that connects
  frontend and backend.
- TypeScript: Good correction. Ullas explained that TypeScript checks whether
  code reads and passes data with the correct expected types.
- Project shape: Improved. Ullas explained that `web/` keeps the repo cleaner
  for future use.
- Browser filesystem boundary: Good enough. Ullas explained that frontend UI
  code does not have access/permission to scan local system files.
- Nested Git: Good. Ullas explained that nested Git creates multiple histories
  for project files, so it was avoided in `web/`.
- Public scan risk: Good. Ullas explained that public users could scan vulnerable
  details in local/server folders, including `.env` and confidential data.
- Package-manager judgment: Good. Ullas explained that `npm audit fix --force`
  was risky because it wanted to install Next.js into a breaking version.

### Stage 1 Completion Note

Ullas has demonstrated the Stage 1 mental model: keep V1 small, use Next.js for
the app structure, use TypeScript for correctness checks, keep filesystem work on
the server, keep the app in `web/` for repo growth, avoid nested Git, and treat
public filesystem-scanning APIs and force dependency fixes as human-judgment
decisions.

### Stage 1 Lesson Card

LaunchGuard V1 was intentionally reduced from "full SaaS" to "local scanner"
because shipped proof matters more than a large unfinished product. The smallest
useful proof is: enter a local project path, scan files on the server, and show a
readable report.

Next.js is the app framework. It gives the project a frontend page at
`web/src/app/page.tsx` and a backend API route at
`web/src/app/api/scan/route.ts`. The key first principle is that browser code
handles interaction, while server code handles privileged work like reading local
files.

TypeScript is the correctness layer. It lets us define shapes like `Finding` and
`ScanReport` so the scanner and UI agree on what data exists. TypeScript does
not make the app magically secure, but it catches many shape and state mistakes
before runtime.

The app lives inside `web/` so the root repo can hold docs, fixtures, and future
packages. `--disable-git` mattered because a nested `.git` inside `web/` would
split project history and make commits confusing.

V1 is local-only because `/api/scan` reads filesystem paths. A public hosted
version would need a safer architecture, such as a CLI, uploaded archive,
sandboxed worker, or repository integration.

### Stage 1 Remaining Gaps Card

Browser code cannot directly scan local folders because that would let any
website read private files from a user's machine. The browser is intentionally
restricted; server code can use Node.js filesystem APIs because it runs in a
trusted local/server environment.

`web/src/app/page.tsx` maps to `/` because Next.js uses file-based routing.
`web/src/app/api/scan/route.ts` maps to `/api/scan` for the same reason.
Folders and special files define routes.

`web/` keeps the app separate from docs, fixtures, and possible future packages.
That makes the repo easier to grow. A nested `.git` inside `web/` would be
confusing because one project would have two histories, and the root repo might
not track the web app changes the way Ullas expects.

`npm audit fix --force` was not run because it proposed a breaking downgrade of
Next.js. Package-manager fixes still need human judgment. Missing `npm`/`npx`
was solved with a local cache bootstrap because that got the project moving
without changing the whole machine setup.

### Problem To Understand

- [x] Why building the full SaaS immediately would be risky.
- [x] Why V1 was reduced to a local scanner.
- [x] Why a local scanner still needs both frontend and backend code.
- [x] Why browser code cannot directly do the filesystem scanning.
- [x] Why `web/` was created inside the root repo instead of making the whole
  repo a Next.js app.

### Solution To Understand

- [x] What Next.js gives this project.
- [x] What TypeScript gives this project.
- [x] How file-based routing maps `page.tsx` to `/`.
- [x] How file-based routing maps `app/api/scan/route.ts` to `/api/scan`.
- [x] Why `--disable-git` mattered during scaffolding.
- [x] Why we kept V1 local-only.

### Edge Cases / Branches To Understand

- [x] What would go wrong if `web/` had its own nested `.git`.
- [x] What would go wrong if `/api/scan` were deployed publicly as-is.
- [x] Why `npm audit fix --force` was not blindly run.
- [x] Why missing `npm`/`npx` was solved with a local bootstrap instead of
  changing the whole system.

### Broader Career Context

- [x] Explain "reduce the idea to shipped proof."
- [x] Explain "framework handles app structure; language/types handle correctness."
- [x] Explain why local developer tools can become products later, but should
  first work as small reliable tools.

### Demonstrated Understanding

- [x] Ullas can restate the Stage 1 mental model.
- [x] Ullas can answer at least three why/how questions about Stage 1.
- [x] Ullas can point to the key files for frontend and backend entry points.

## Stage 2: Report Types And Data Contracts

Status: Complete.

### Latest Ullas Restatement

Date: 2026-06-05, checkpoint 5

- Type contract: Good correction. Ullas explained that TypeScript checks whether
  data is in the right format/shape. Keep reinforcing that runtime code still
  creates and moves the data.
- Severity: Good. Ullas explained that severity only allows four values so the
  scanner and UI use the same labels in the UI.
- Finding: Good. Ullas explained that a finding is an issue or anything the
  scanner found.
- ScanReport: Good. Ullas explained that a scan report is the full dashboard of
  results, issues, problems, vulnerabilities, and everything found by the
  scanner.
- Optional fields: Good. Ullas explained that `file` is optional. Keep
  reinforcing that if the field exists, it must still be a string.

### Stage 2 Misconception Repair Card

Wrong model: "TypeScript arranges the data."

Right model: Runtime code arranges, creates, sends, and receives data.
TypeScript describes the expected shape and checks whether code matches that
shape. In LaunchGuard, the backend still sends JSON and the frontend still reads
JSON. TypeScript helps both sides agree that a `ScanReport` should include
fields like `score: number` and `findings: Finding[]`.

`file?: string` means the `file` field is optional. If it exists, it must be a
string. If the finding is project-level and has no exact file, the field can be
missing.

### Stage 2 Closure Quiz

Latest answer from Ullas: `1. A`, `2. A`.

Result:

- Question 1 incorrect. Correct answer is B: `Severity` only allows four values
  so scanner and UI use the same labels and the UI can group findings correctly.
- Question 2 correct. Sharing `ScanReport` matters so both sides agree on the
  report shape and TypeScript can catch mismatches earlier.

Final retry: Ullas restated the correct idea that severity keeps scanner and UI
labels aligned.

1. Why does `Severity` only allow four values?
   - A. So TypeScript can automatically fix scanner bugs.
   - B. So the scanner and UI use the same labels, and the UI can group findings
     correctly.
   - C. So the backend does not need to send JSON.
2. Why share `ScanReport` between backend and frontend?
   - A. So both sides agree on the report shape and TypeScript can catch
     mismatches earlier.
   - B. So the frontend can scan local files directly.
   - C. So every finding must always have a file and line.

- [x] Explain `Severity`.
- [x] Explain `Finding`.
- [x] Explain `ScanReport`.
- [x] Explain optional fields like `file?: string`.
- [x] Explain why frontend and backend sharing a type matters.

## Stage 3: File Walker

Status: Previewed; not yet mastered.

### Stage 3 Lesson Card

The file walker is the scanner's intake system. It turns "a project folder path"
into a list of source files that the checks can inspect.

Key file: `web/src/lib/scanner/fileWalker.ts`.

First principles:

- A project folder is a tree: folders contain files and more folders.
- Recursive walking means entering a folder, reading its entries, and entering
  child folders until there are no more useful folders to scan.
- The scanner must ignore heavy/generated folders like `node_modules`, `.git`,
  `.next`, `dist`, and `build`, or it will waste time and produce noisy results.
- Limits protect the tool from reading too much: max files, max single-file
  bytes, and max total bytes.
- Absolute paths are for the machine; relative paths are for the report UI.
- Filesystem walking is server-only because browser code should not have direct
  access to local folders.

- [ ] Explain recursive directory walking.
- [ ] Explain ignored folders.
- [ ] Explain file size and total scan limits.
- [ ] Explain relative path vs absolute path.
- [ ] Explain why filesystem code is server-only.

## Stage 4: Scanner Checks

Status: Not started.

- [ ] Explain heuristic checks.
- [ ] Explain false positives and false negatives.
- [ ] Explain secret redaction.
- [ ] Explain client vs server risk.
- [ ] Explain auth, Stripe webhook, and AI cost-control checks.

## Stage 5: API Route

Status: Not started.

- [ ] Explain `POST`.
- [ ] Explain request JSON parsing.
- [ ] Explain `Response.json`.
- [ ] Explain status codes.
- [ ] Explain the localhost guard.

## Stage 6: Frontend UI And State

Status: Not started.

- [ ] Explain `"use client"`.
- [ ] Explain React state.
- [ ] Explain `ScanState`.
- [ ] Explain the fetch call.
- [ ] Explain grouped findings rendering.
- [ ] Explain clipboard fallback.

## Stage 7: Broken Fixture As Eval

Status: Started; eval harness added, not yet mastered.

- [ ] Explain what an eval is.
- [ ] Explain why known-bad input helps scanner development.
- [ ] Explain expected findings from the fixture.

## Stage 8: Verification And Git

Status: Not started.

- [ ] Explain why HTTP 200 is not enough.
- [ ] Explain lint vs build vs browser verification.
- [ ] Explain screenshot proof.
- [ ] Explain small Git commits as durable checkpoints.
