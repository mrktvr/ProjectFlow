# Baseline
Read the repository README and SECURITY.md before installing dependencies. This endpoint keeps the measured application source. The build tools are a separate maintenance candidate. Results in the report use the earlier lockfiles under evidence/measured-locks.

The 10,000-task generator creates a deterministic demo in memory. Use Node 24 and run npm run test:offline or npm run bench:domain without a network connection. The domain benchmark excludes React rendering. Its historical results are in evidence/domain.json within this folder.

The original Windows trials passed both test suites, type checking, Vite builds and Chrome recordings. See the root evidence folder and report. A new trial must use identical tooling on both sides.
