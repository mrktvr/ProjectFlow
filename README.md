# ProjectFlow • Performance engineering
Advanced Frontend, AITU • Assignment 2 • 22 December 2026

First Tasks fell from 1,573.2 to 349.7 ms. The window-only stage took 33.3 ms. The final version preserves the requested lazy routes, and the report explains the trade-off. The end jump regressed by 20.1 ms. See docs/ProjectFlow-A2-v2.pdf and evidence/comparison.csv.

## v4.1 dependency and QA update

The report describes the measured Windows builds. See SECURITY.md for the separate maintenance checks. The application source and historical evidence are unchanged. Both endpoints now use Vite 7.3.8 and Node 24's built-in test runner. The measurement lab pins Lighthouse 13.9.1 and Playwright Core 1.66.1.

To recheck the active locks and builds on Windows, extract the archive and run this from ProjectFlow with Node 24 in PowerShell.

    node .\ProjectFlow-Audit.mjs

The helper writes to a new ProjectFlow-QA-* sibling and prints the audit-summary.json path. Use --check for lock and staging validation only. With a populated npm cache, node .\ProjectFlow-Audit.mjs --offline-tests runs both application test suites and builds in a new directory without requesting another audit. This mode skips the lab. The default mode queries the configured npm registry, checks runtime dependencies separately and skips installation of any tree with unresolved findings. It tests both applications and checks lab imports. Keep logs and full network captures private.

## Run either endpoint after dependency review
In baseline or optimized run these commands independently. Stop each preview with Ctrl+C before switching. The benchmark tools are unnecessary for the ordinary application demo.

    npm.cmd ci --ignore-scripts
    npm.cmd run test:offline
    npm.cmd test
    npm.cmd run build
    npm.cmd run preview -- --port 4173 --strictPort

Visit http://127.0.0.1:4173/. Run python verify.py from the repository root to check the stored measurements. The report includes the original environments, negative results and AI disclosure.

## Optional new experiment
Use a fresh extraction. Keep the original experiment private. The reviewed lab files are included. Use the same Node, Chrome, machine and power settings for every stage. From baseline run the reviewed Run.ps1 in Windows PowerShell and then node .\Round2\run.mjs. A Windows user must confirm the new lab workflow and review the captured results. Avoid mixing them with the supplied evidence. Move any earlier results, results.zip and Round2/measurements outside the checkout first.

## Evidence
- evidence/production contains raw sample JSON, medians, bundle sizes, UI screenshots and privacy-reduced Chrome traces. In Chrome Performance load a numbered json.gz after decompression. Event timing is preserved. Event arguments except thread and process names were removed. Use evidence/traces.csv for the original marker-based timing extracts. The stage named results in that CSV is baseline.
- evidence/network.csv includes localhost assets in HAR order. evidence/lighthouse.csv contains all six desktop scores and vitals. Unmodified HARs, full audits and unredacted traces remain in the student’s private results.zip and Round2-results.zip. They contain injected third-party traffic and should not be committed. The optional docs/verify-originals.py expects both private archives in upload, normalized extractions in results and second/measurements, and writes traces.csv in its working directory.
- evidence/profiles contains separate React profiling-build callbacks. evidence/devtools contains two Chrome extension exports, all ten original flamegraphs and commits.csv. See page 7 for the matched development commits. The 99.12% render-time reduction and the 48.27% production interaction improvement measure different things.
- docs contains the seven-page report in editable and PDF formats. No publication or submission is implied.

## AI disclosure
Artur Merkayev ran the supplied Windows experiments. OpenAI ChatGPT (Codex) reviewed ProjectFlow, generated the synthetic extension, optimization code, tests and benchmark automation, verified results and prepared the report and defense notes, reviewed dependencies and drafted the maintenance candidate. The student is responsible for reviewing the implementation and explaining the work.
