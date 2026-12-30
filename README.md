# ProjectFlow · Assignment 3 · v0.4.2

Reactive data processing, nested client-side routing and role-based access control (AF1302).

ProjectFlow uses React, Redux Toolkit, React Router and a local Node.js API. The initial workspace has three projects and 10,000 synthetic tasks. Version 0.4.2 retains the existing controls, layout and permissions. It changes how unusually long project text wraps.

## QA-14 in v0.4.2

The board description and Reports headings now use `overflow-wrap: anywhere`. A Reports card can shrink within its grid column because its minimum width is zero. The API limits and stored text stay unchanged.

The regression in `tests/zzz-regression.spec.ts` creates a project with a 120-character name and a 200-character description, each without spaces. It checks both screens at 320, 390 and 1280 CSS pixels, including the width of each text block. A page-level check alone would miss a title clipped inside a card. Run this check after the build and Chromium setup described below.

```powershell
npm.cmd run e2e -- -g QA-14
```

At a 390 px viewport the board occupied 1,618 px in v0.4.1 and 390 px in v0.4.2. The report title occupied 2,196 px in a 301 px container before the fix and wrapped within 301 px afterwards. See [release measurements](docs/verification.txt).

## Changes in v0.4.1

| QA | Behavior | Evidence |
|---|---|---|
| 08 | A project link from Reports triggers a fresh list request when the project is absent from the cached list. Only a successful check can lead to Page not found. | src/main.tsx, tests/zzz-regression.spec.ts |
| 09 | Returning focus refreshes the profile and projects. A task write returning 409 also refreshes project metadata. The board hides New task for archives. | src/store.ts, tests/consistency.test.ts |
| 10 | The task dialog blocks Escape and Close during create, edit, status change and deletion. A failed request leaves an alert and preserves the draft. | src/pages/NewTask.tsx, Detail.tsx, TaskForm.tsx |
| 11 | Project editing, archiving and restoration use the version seen when the form opened. A stale change triggers 409 and a Reload option. | server/index.ts, src/pages/ProjectEditor.tsx, tests/api.test.ts |
| 12 | Shared task fields, priorities, permission checks and a separate tested workload calculation keep UI and API rules aligned. | shared/access.ts, shared/domain.ts, shared/reports.ts |
| 13 | The report enlarges the role controls and workload table, explains synchronization and documents the test run. | Report pages 3–6, docs/verification.txt |

## Run locally

Use Node.js 24.x (24.16 or newer recommended) with npm. Clone the assignment-3 branch or extract its ZIP and open PowerShell in the directory containing package.json. Installation requires access to the dependency registry.

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd test
npm.cmd start
```

Open http://127.0.0.1:4173/ with the exact host shown. The Node.js server serves the compiled application and API. Rebuild after changing client code. Stop with Ctrl+C. If the port is already in use, stop the other local ProjectFlow process or set `$env:PORT = "4174"` before starting and use that URL.

## Accounts and permissions

| Demo profile | Password | List, read, status updates | Projects / task maintenance | Reports | Access |
|---|---|---|---|---|---|
| Lea Park · Regular User | summit3 | Own tasks | Denied | Denied | Denied |
| Max Reed · Manager | summit2 | Team | Allowed | Read | Denied |
| Aya Kim · Administrator | summit1 | Team | Allowed | Read | Read and edit roles |

The initial profiles are for classroom simulation only. Use one tab and sign out between roles, or use separate browser profiles. Tabs in the same browser profile share the login cookie. An administrator may change another user's role, but a self-role change and removal of the last administrator are prohibited. The server checks the current role for every protected request. Login, browser refresh and tab focus update client permissions. The API restricts task listing, detail reads and changes by ownership when using a Regular User account. Archived projects keep their data and cannot be edited through task operations until restored.

Never enter real credentials or confidential data in this server. The session is local, intentionally simple, and has no explicit expiry. Use production authentication, TLS, persistent session and database infrastructure for actual deployment.

## Workspace workflow

- Use **New project** in the sidebar to create a project. Use **Edit project** inside the board to edit its name and description, archive it, or restore an archived project.
- In an active project, managers and administrators use **New task** to enter a title, description, assignee, priority, due date and status. A task card supports a quick status update and, for privileged roles, **Edit details** and **Delete task**.
- The search matches titles/IDs. Status, assignee, priority and pagination operate together from the URL. Filters reset paging. A task detail sits inside the board route, preserving the list's query.
- **Reports** includes totals by status, progress, overdue open tasks and assignee workload. Creating, editing, assigning, completing or deleting tasks affects the next report read.
- **Access** lets administrators inspect the roles and update another user's role. Sign in or refresh after a role change to see the updated client-level controls.

## Concurrent sessions

Run one server and use two browser profiles for separate users. A second tab of the same profile uses the same session cookie. The project list stays visible during a background refresh. Incoming project versions are merged by ID so an older list cannot undo a completed save. When refresh fails the app marks the cached list as potentially stale and offers a retry.

Updates are event-driven. The server does not push changes to an idle tab. Task lists and reports load on navigation or the relevant local refresh. Changing the project list in the background leaves open forms and URL filters intact. Task drafts live in the current form, so navigating away or reloading the page can discard them.

If two editors open project version 1, the first successful PATCH returns version 2. A second PATCH with version 1 returns 409 and leaves the stored project unchanged. The editor retains its original version when focus changes. **Reload** explicitly replaces the local draft with the current server values. Copy any text you want to keep before pressing it, then review and resubmit. A duplicate project name is a separate validation conflict and can be corrected in place.

## Local persistence

By default, the local API saves project, task and role changes to `data/workspace.json` with a temporary sibling file and atomic rename. The file is created from seed data for a new workspace. Edits survive server restarts. Sessions are held in memory and end when the server restarts. Keep the data folder private and do not commit it.

### Upgrading from v0.4.1

This release uses the same schema 2. To keep your data, stop the old server, back up `data/workspace.json` and copy it into the new project's empty `data` directory before starting the server. Keep a single running server per workspace file.

### Upgrading from v0.4.0

Stop the old server before moving data. If you want to retain existing work, back up the old `data/workspace.json`, then copy it into the new, empty `data` directory before the first start. If the destination already contains a workspace, use a separate file via `PROJECTFLOW_DATA_FILE`. The server loads schema 1 in memory and assigns project version 1. The next successful mutation persists schema 2. A v0.4.0 server cannot open schema 2, so keep the backup for rollback. Starting with an empty folder creates a fresh workspace.

To rehearse from the original dataset without losing your saved work, stop the server (Ctrl+C) first. Preserve the old file by moving it to a unique backup name:

```powershell
if (Test-Path ".\data\workspace.json") {
    $stamp = Get-Date -Format "yyyyMMdd-HHmmss"
    Move-Item ".\data\workspace.json" ".\data\workspace-$stamp.backup.json"
}
npm.cmd start
```

Alternatively, set a separate data path with the `PROJECTFLOW_DATA_FILE` environment variable. Do not run two server processes with the same data file. Different browser profiles share the same server data but have separate sessions. Report deadlines are compared against the current UTC calendar date and include archived project tasks.

In-memory mode is reserved for disposable demos and automated tests:

```powershell
$env:PROJECTFLOW_DATA_FILE = ":memory:"
npm.cmd start
# After stopping the server:
Remove-Item Env:PROJECTFLOW_DATA_FILE -ErrorAction SilentlyContinue
```

In-memory mode does not retain changes after a restart. It is not the default. To demonstrate saving across restart, use the normal persisted mode.

## Code and architectural evidence

| Mechanism | Where to look | Explanation |
|---|---|---|
| Async state | src/store.ts | Redux Toolkit createAsyncThunk and loading, success, error transitions |
| Debounce | src/pages/Tasks.tsx | Commit text to the URL after 300 ms |
| Cancellation | src/ui.tsx | Abort superseded reads on effect cleanup |
| Stale response guard | src/store.ts | Active requestId determines the result accepted by the reducer |
| Nested routing | src/main.tsx | BrowserRouter, Shell, Outlet, dynamic project/task routes and lazy components |
| Role checks | shared/access.ts and server/index.ts | UI controls and guards plus API enforcement using current role and task ownership |
| Conflict protection | server/index.ts and task detail | Compare project or task versions before writes and increment on update |
| Data persistence | server/ and shared/ | Atomic persistence of tasks, projects and roles in the local workspace |

The route diagram is in [docs/routing.png](docs/routing.png). The separate report is Artur_Merkayev_Assignment_3_ProjectFlow_v0.4.2.pdf. The demo instructions are in [docs/DEMO.md](docs/DEMO.md).

### API overview

Workspace data and write operations require a local session. The public classroom account list only provides the demo profile names and roles. The server validates role, ownership, supplied values and version where required. The HTTP server binds to 127.0.0.1 and requires the same Host and port. Non-GET API requests also require the server’s exact local Origin and application/json. External browser origins cannot use the API to mutate data. A local command-line program with valid demo credentials and required headers can still call the API. Only an administrator can access the role-management endpoint.

| Method and path | Purpose |
|---|---|
| GET /api/accounts | Demo login account labels and roles |
| POST /api/session | Sign in with demo account ID and password |
| GET /api/session | Read the active profile |
| DELETE /api/session | Confirm sign-out |
| GET /api/projects | Load projects |
| POST /api/projects | Create a project (manager or administrator) |
| PATCH /api/projects/:projectId | Edit, archive or restore with the current version (manager or administrator) |
| GET /api/people | Load assignee options |
| GET /api/projects/:projectId/tasks | Read scoped, filtered, paged tasks |
| POST /api/projects/:projectId/tasks | Create a task (manager or administrator) |
| GET /api/projects/:projectId/tasks/:taskId | Read a scoped task |
| PATCH /api/projects/:projectId/tasks/:taskId | Edit a task with current version, according to role |
| DELETE /api/projects/:projectId/tasks/:taskId | Delete a task with current version (manager or administrator) |
| GET /api/reports | Team reports (manager or administrator) |
| GET /api/access | Account list (administrator) |
| PATCH /api/access/:userId | Update another user's role (administrator) |

The task list accepts q, status, owner, priority and page. Valid status values are todo, in_progress and done. Priority values are low, medium and high.

Project PATCH accepts a JSON body such as `{"version":1,"archived":true}`. Read the version from GET /api/projects. An absent version yields 400. A stale version yields 409. Projects and tasks have independent version counters. It does not provide a multi-server database transaction. The API also rejects malformed requests and disallowed changes.

## Automated checks

Run browser checks after building. Playwright starts its temporary server on 4193 with an isolated in-memory workspace, leaving saved demonstration data unchanged.

```powershell
npx.cmd playwright install chromium
npm.cmd run e2e
```

Set `$env:CAPTURE = "1"` to regenerate test screenshots. The optional CHROMIUM_PATH selects an installed Chromium executable. See `tests/` for the test assertions and `docs/verification.txt` for the actual release run.

The suite has 15 Node tests and 21 Chromium scenarios, including nine browser regressions for QA-08 through QA-11 and QA-14. Run the focused browser group with `npm.cmd run e2e -- zzz-regression`. It uses a separate authenticated request context for the administrator, dispatches a focus event to the manager page and simulates delayed HTTP 500 responses. The API migration test uses a temporary schema 1 fixture. See [the captured project conflict](docs/project-conflict.png) and [the task conflict](docs/conflict.png).

### Recovery scenarios

- A simulated 503 offers Retry. Invalid filter values (e.g. status=broken) produce 400 and Reset filters.
- A stale project or task write produces HTTP 409. Reload reads the latest API version and permits a fresh edit.
- Failed sign-out keeps the active profile and offers a retry. A confirmed sign-out ends the session.

Tests and screenshots describe local behavior only. This is a local teaching release; no Windows-specific or production deployment claim is made without a separate run.

## AI assistance and delivery

OpenAI ChatGPT / Codex generated substantial portions of the A3 application, local API, persistence, tests, analysis, screenshots, diagrams and report from the A3 brief and earlier ProjectFlow code, including the v0.4.2 layout fix and regression test. It ran local checks. The student is responsible for studying and understanding the implementation, confirming permissible AI use with the instructor, and explaining the work during individual defense.

Assignment 3 source code is on the [assignment-3 branch](https://github.com/mrktvr/ProjectFlow/tree/assignment-3). The seven-page technical report is provided separately for Moodle.
