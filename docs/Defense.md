# Individual defense • about three minutes

**0:00–0:35.** Show baseline/src/shared/api/seed.ts. The original nine tasks remain. The generator creates stable IDs through t10000. Explain the three projects, the reset on reload and the identical 650 ms API timer.

**0:35–1:15.** Open baseline Tasks and show the first Tasks row of evidence/comparison.csv. The data was already loaded. The median 638.7 ms Layout and 10,000 mounted controls explain why the 100-point median Analytics audit missed the issue.

**1:15–2:00.** Compare memo, window and final. Memoization could not skip initial mounting. Show windowRows.ts, including overscan, focus retention and spacers. Filtering yields 3,335 records but only 11 mounted rows at the top. The window-only variant opened in 33.3 ms. Deferring Tasks saved initial bytes and delayed first use. Do not attribute the whole delay to downloads.

**2:00–2:40.** Change Accessibility review to Done. The count rises to 3,335 while the rounded percentage stays 33%. Focus the table, press End, change t10000, visit Projects and return. Expect 3,336 completed. Explain the 20.1 ms jump regression and why a jump does not measure sustained FPS.

**2:40–3:00.** Explain the three-run median and one diagnostic run. React actualDuration measures render work. commitTime is a timestamp. No heap or standalone commit-phase duration was measured.

## Rubric evidence
| Criterion | Maximum | Evidence | Remaining check |
|---|---:|---|---|
| Bottleneck analysis | 4 | traces.csv, profiles, six Lighthouse audits summarized in lighthouse.csv | DevTools exports and flamegraphs captured. One session per version. |
| Rendering | 6 | optimized/src/features/tasks, keyboard-status.json, 10,000 to 11 rows on first view | Check zoom, long labels and screen reader behavior. |
| Loading | 4 | optimized/src/app/App.tsx, network.csv, build.json | Consider an intent-prefetch experiment. |
| Evaluation | 4 | comparison.csv, 12 production sessions, two profiling builds and two DevTools sessions | Small fixed-order sample. Continuous scrolling was not measured. |
| Quality | 2 | Windows test logs supplied privately, README, report, written AI disclosure | Explain the v4 tooling changes in SECURITY.md and rehearse personally. |

## React DevTools demonstration
Open page 7 and evidence/devtools/commits.csv. The manual recordings covered different actions. The matching pair is 1–2 of 3 on port 5173 and 5–6 of 7 on port 5174. Both show TasksContainer, then TasksContainer with AnalyticsContainer. This pattern fits a pending write and API confirmation. The trace does not identify the Redux action by name.

Explain that the first pair used 592.7 + 407.6 ms and the second used 5.4 + 3.4 ms. Only one memoized TaskRow (t4) appears in the second optimized update. The reduction describes development render work. The production result includes a simulated 650 ms API wait. Do not add a parent’s render time to its children or treat a timestamp as a duration.

GitHub publication and Moodle submission require a separate instruction.
