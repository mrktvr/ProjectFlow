# ProjectFlow v0.2.0 · QA handoff

**Run date** 15 December 2026. **Scope** developer verification of the ProjectFlow production preview. Independent review is pending. The submission deadline is 16 December 2026 at 20:00 Astana time. The defence date is separate.

## 1. Run the same version

Use a fresh copy with its own package-lock.json. No previous build or data import is required. The root includes README.md, src, public, tests, package files, Vite and TypeScript configuration. The docs folder includes the report, diagram, demo, disclosure and qa evidence.

Run the following in PowerShell at the extracted project root. Stop an older preview on the same port first. Use npm instead of npm.cmd in a Unix shell.

```powershell
node --version
npm.cmd --version
npm.cmd ci
npm.cmd ls --depth=0
npm.cmd test
npm.cmd run test:offline
npm.cmd run build
npm.cmd audit
npm.cmd audit --omit=dev
npm.cmd run preview -- --strictPort
```

Open [the preview](http://127.0.0.1:4173/) with a fresh browser profile. Check the package version before testing. The measured preview loaded index-BE7obxhC.css and index-BkC975PQ.js. Keep any new outputs separate from the reference evidence.

## 2. Recorded checks

| Layer | Result | Reference in docs/qa |
|---|---|---|
| Installation and build | Linux, Node 24.24.0, npm 11.21.3. Clean installation, strict TypeScript and Vite 7.3.8 build passed. | verification.log |
| Integration and offline checks | 14 Vitest tests and 10 domain checks passed. The offline launcher was later changed to call the pinned compiler directly and all ten checks passed again. | verification.log and compiler-recheck.log |
| Dependency audit | Both full and production-only audits reported zero known vulnerabilities at run time. The npm log includes environment and esbuild script notices. | verification.log |
| Primary browser run | Playwright 1.62.0 and headless Chromium 158.0.8127.0 on Linux. 50 logged checks passed, including CRUD, reload, blocked deletion, error recovery, keyboard navigation and viewport checks. | qa.json and 12 PNGs |
| Additional interactions | Ten grouped checks passed. These cover a drag, a direct completion, duplicate rejection, phone-size editing and overflow tests. The browser logs recorded no console warnings or errors in these runs. | interaction.json and 3 PNGs |
| Report | All seven landscape pages were visually checked. Each DOCX page rendered to the same pixels as the corresponding PDF page at 105 dpi in this environment. The four embedded app captures in the DOCX match the source PNGs byte for byte. | Projects.png, Summit.png, Progress.png, Board-mobile.png |

Desktop and phone-size captures use 1440×900, 1366×768 and 390×844 CSS pixels at DPR 1. A long project name was tested on every route at widths 320, 360, 390, 600, 780, 820, 821, 1024, 1041, 1171, 1366 and 1440. An earlier overflow at 821 px was corrected before the recorded run. A document-width check does not cover every possible overlap or accessibility issue.

## 3. Repeatable feature checks

- **F1 · Projects.** Create a fourth project and refresh the same page. Four projects remain. Rename the new one, attach a task and inspect the deletion guard. After deleting the task, delete the project, refresh and verify three remain.
- **F2 · Task board.** Start with the initial data. Choose Open board under Summit website. Clear a search that has no matches and verify four cards return. Drag Build navigation to Done. The status menu offers the same change on a narrow screen.
- **F3 · Dashboard.** After F2, confirm 3/4 for Summit and 5/9 overall after refresh. Complete Lay out the first chapter from Up next. The total becomes 6/9, rounded to 67%.
- **Recovery.** Select the three-dot menu, Simulate API error and Retry. Confirm loading, the failure message and restored data. A normal reload should also succeed.

The primary run creates a tenth task in a separate browser context. After-completion.png therefore shows 5/10. Progress.png records the original nine-task example from the additional run used in the report. Never compare those two images as consecutive steps.

## 4. Assignment evidence and remaining review

The maxima come from Assignment 1 and the Проверка A1 sheet. They are not awarded marks. The tracker belongs to HQ and has not been updated.

| Criterion | Maximum | Evidence in this release | Remaining check and action |
|---|---:|---|---|
| Architectural design and modularity | 5 | Report pp. 1–2, docs/architecture.svg, src/app/store.ts, src/features/*/containers and components, README structure | Trace the real status change from TaskList to selectAnalytics during defence. Explain why all screens need the initial workspace. |
| Components and features | 5 | Report pp. 3–5, F1–F3 above, src/app/useWorkspace.ts and src/shared/ui/Editor.tsx | Repeat the three flows on the presentation laptop. Test the status menu on a physical phone if available. |
| State and asynchronous operations | 4 | Report p. 6, src/shared/api/mockApi.ts, src/features/tasks/model/tasksThunks.ts, tests/store.test.ts, Error.png and Recovered.png | Recheck persistence in the Windows browser with the same address. Show loading and Retry live. |
| Justification and comparative analysis | 4 | Report p. 7, README trade-offs, src/features/analytics/model/analyticsSelectors.ts | Explain how the same move would work with Context and useReducer and how team editing would change the API. |
| Code quality and documentation | 2 | README.md, package-lock.json, TypeScript checks, report, diagram, DEMO.md and AI_DISCLOSURE.md | GitHub access and Moodle submission are outstanding. Confirm instructor access to the repository after publication is authorised. Rehearse the 5–7 minute defence. |

## 5. Optional browser reproduction

An installed Python environment with Playwright and Chromium is needed only for these two scripts. With the preview running, open a second terminal at the project root. On Windows use the Python launcher available on that machine.

```powershell
python -m pip install playwright==1.62.0
python -m playwright install chromium
python tests/browser.py
python tests/interaction.py
```

The scripts write new evidence to pfproof in the current folder and use temporary browser contexts. QA_OUT selects another output folder. CHROMIUM_PATH points to an alternative installed Chromium binary. For the recorded run an explicit local Chromium binary was used. Sample dates change with the calendar.

## 6. Limits

Windows, manual device testing, Safari, Firefox, native Microsoft Word pagination, independent QA and a timed oral defence are unverified for this build. The browser adapter is local to one profile and origin. The server-side implementation, authentication and multi-user sync are outside the personal planner scope. The PDF is the reference for the reviewed page breaks. No repository was published and no coursework was submitted.
