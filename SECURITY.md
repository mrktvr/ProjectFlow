# Dependency and release checks • 22 December 2026

| Scope | Measured version | Interim v3 | Active v4 |
|---|---:|---:|---:|
| Application including development tools | 4 | 3 | 0 |
| Runtime only | 0 | 0 | 0 |
| Measurement tools | 30 | 0 | 0 (same reviewed lock) |

Counts refer to npm findings. The runtime row is a subset. Both applications and the stage runner share one dependency lock. Findings can change as advisories are published.

## Remediation

The Windows audit in evidence/qa/windows-extract.json covers the original and interim versions. Its build skip applies to v3. The remaining findings were vitest and tinypool (critical) and @vitest/mocker (moderate). See [Vitest](https://github.com/advisories/GHSA-82fw-gwwq-j7x9), [mocker](https://github.com/advisories/GHSA-qxg6-89mg-rqv8) and [both](https://github.com/advisories/GHSA-5gmw-xhrv-c9v3) [Tinypool advisories](https://github.com/advisories/GHSA-85c8-ppgw-ccpr).

The six Redux integration cases now use node:test and node:assert/strict with a small declaration file for the Node APIs they use. All three flagged packages are absent from active application locks. Vite stays at 7.3.8. The 15 runtime entries match the measured lock. Historical JSON in evidence/measured-locks is retained for provenance only. Do not install those versions.

## Verification

- Linux x64, Node 24.24.0, npm 11.21.3. The full and runtime-only npm audits are in evidence/qa/app.json and runtime.json. The application lock SHA-256 is 7613b5ff15466e97a26fcb877d2c434bacbf89a0837494647e81538b70915301.
- Both endpoints passed clean offline installation from cache with lifecycle scripts disabled, 9 domain tests and 6 Redux tests each, TypeScript checking and production builds. Both previews served HTML, JS and CSS over local HTTP. The Redux development middleware occasionally logged a timing warning during testing. It remains enabled.
- All four comparison stages passed the domain and Redux suites, type checks and builds. The window suite passed 6 cases. Both profiling builds compiled. The evidence verifier checked 36 rows and the matched React commits.
- The lab lock matches the Windows audit, install and import checks byte for byte (SHA-256 ac37e55bcca45596107e62d35ae4f6818cfc5f25896dbc475403104886194201). No new Chrome or Lighthouse session was collected on v4. The report timings belong to the recorded versions. Recheck the Windows workflow before attributing new timings to this release.
- Two independent Linux lab audit attempts timed out during automatic permission review. The lab result above comes from the supplied Windows run.

## v4.1 QA runner correction

The Windows v4 report in evidence/qa/windows-v4.json confirms zero findings across all three audits, all installations and lab imports. Its two assertion errors occurred before either application test suite ran. The original argument filter rejected the colon in test:offline. The corrected runner permits that exact script name and shares the application test and build commands between online and offline modes. Application code, locks and measured data are unchanged. The corrected Windows run reached all eight steps and printed no errors in the supplied console transcript. See evidence/qa/windows-v4.1.txt. The offline run did not query the registry.

The Linux offline run of the corrected helper passed both clean installs, all 30 tests and both builds. See evidence/qa/linux-v4.1.json.
