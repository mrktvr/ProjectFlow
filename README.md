# ProjectFlow

![A personal project planner with a mountain panorama](docs/report-cover.png)

**Advanced Frontend · Assignment 1 · v0.2.0**  
A student can plan a project, move its tasks through a board and see how one completed task changes the totals. The application runs in a browser with an asynchronous mock API.

## Run the application

Use Node.js 24 LTS and npm. The Linux check used Node 24.24.0 and npm 11.21.3. Install from the included lockfile. First installation needs access to the npm registry.

Extract the archive into a new folder and open PowerShell in the folder containing `package.json`. Stop any earlier Vite preview on port 4173 with Ctrl+C in its terminal.

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd run preview -- --strictPort
```

Open [the local preview](http://127.0.0.1:4173/) and keep the terminal open. Use Ctrl+C to stop. On Linux and macOS use `npm` in place of `npm.cmd`. For development, run `npm.cmd run dev` and use the address printed by Vite. Serve the app from the site root. A static server needs a fallback to `index.html` for the two nested routes.

**Keep the same browser profile and address.** After a successful save, a refresh restores the projects and tasks. The keys for `127.0.0.1:4173`, `localhost:4173` and `127.0.0.1:5173` belong to different browser origins. For a fresh demo use a separate profile. Clearing site storage removes local changes. Avoid entering sensitive information.

## Try one change

1. Open **Projects**. Under **Summit website**, choose **Open board**. The filter shows four tasks. Search for “navigation” or clear the search to see all four.
2. Move **Build navigation** from **In progress** to **Done**. Use drag and drop on desktop or the status menu on a phone or keyboard.
3. Go to **Dashboard**. Summit now has three of four tasks complete. The whole workspace has five of nine. Refresh the tab to confirm the change.
4. Open the three-dot **Data options** menu, choose **Simulate API error** and then **Retry**. The saved work returns.

These numbers describe a fresh workspace. Dates in the sample data are relative to first use. **Up next** lists up to four unfinished tasks, ordered by due date with undated tasks last. The round control completes a task directly. The sample identity is a label for a personal workspace. There is no sign-in or remote account.

![Initial Dashboard in the production preview](docs/qa/Dashboard.png)

## Structure and responsibilities

| Route | Feature | Responsibility |
|---|---|---|
| `/projects` | Projects | Search, create, edit and delete projects. Open a board with a project filter. A project with linked tasks cannot be deleted. |
| `/tasks` | Task board | Create, edit, reassign or delete a task. Set its due date and priority. Search, filter and move cards between three columns. |
| `/` | Dashboard | Read totals and per-project progress, inspect upcoming work and complete a task directly. |

Each route has its own container and view. They share project IDs and selectors. No screen needs another screen mounted. All routes use one initial workspace load, so a failed read temporarily blocks the main content for every route.

![Components, store, API and storage](docs/architecture.svg)

| Location | What it owns |
|---|---|
| `src/main.tsx` and `src/app/` | React root, Redux Provider, store factory, typed hooks, navigation, global loading and retry. Browser history holds the route and optional project filter. |
| `src/features/projects/` | ProjectsContainer passes filtered records to ProjectList. ProjectForm handles local drafts. The model owns project requests and stored records. |
| `src/features/tasks/` | TasksContainer filters tasks and handles moves. TaskList renders cards. TaskForm owns task drafts. The model handles reads, changes and errors. |
| `src/features/analytics/` | AnalyticsContainer supplies AnalyticsView. A memoized selector reads both slices and calls calculateAnalytics. Percentages are derived from counts, with zero for an empty list. |
| `src/shared/` | Domain types, dates, validation and storage in the mock API, reusable dialog, project marks and styles. |
| `public/` | SVG landscapes, contour lines and the app mark. Three covers cycle by stable project ID. Names remain the primary identifier. |
| `tests/` | Redux integration, offline checks and optional browser scripts. |
| `docs/` | Technical report, editable diagram, cover, demo script, disclosure, verification evidence and asset licenses. |

### From a card to the dashboard

The board and dashboard call `useMoveTask`. It dispatches `changeTaskStatus`. The store passes a `ProjectFlowApi` instance as the thunk extra argument. The adapter waits about 350 ms, validates the change and writes the snapshot under `projectflow.workspace.v1`. Only a successful response replaces the task. The next selector result reflects the change wherever it is used. No component stores a second progress total.

Each Redux slice tracks reads and writes separately. Request conditions prevent overlapping operations within the same slice. The app shows a loading state and then the selected screen or a retry action. Simulating failure rejects the task read. A failed reload retains the last confirmed records in Redux. A failed write leaves them intact and shows an error.

The browser adapter checks for changed data from another tab before saving. It provides no locking, automatic synchronization or shared backend. On a stale-tab warning, refresh the page. Malformed saved data is left untouched. For a shared workspace, replace the adapter with a versioned server API and design a conflict-resolution view.

### Why this combination

TypeScript checks the task statuses and API contract. React containers can reuse Redux selectors and pass callbacks to simple views. Context with useReducer would be sufficient for one short list. For this app, completing a task from either screen needs the same request guards, failure handling and progress calculation. Redux Toolkit supplies the thunk lifecycle and a common store at the cost of more setup. Keep form input, menus and searches local to avoid dispatching every keystroke.

## Verification and supporting material

```powershell
npm.cmd test
npm.cmd run test:offline
npm.cmd run build
npm.cmd audit
npm.cmd audit --omit=dev
```

The build includes strict TypeScript checks. The second test suite runs after dependency installation without contacting an external API. The audit commands query the registry.

- [Technical report in PDF](docs/TECHNICAL_REPORT.pdf) · [Editable DOCX](docs/TECHNICAL_REPORT.docx)
- [Architecture in SVG](docs/architecture.svg) · [PNG](docs/architecture.png)
- [Demo and oral defence](docs/DEMO.md) · [QA handoff and rubric](docs/QA_HANDOFF.md)
- [AI assistance](docs/AI_DISCLOSURE.md) · [Browser evidence](docs/qa/qa.json) · [Interaction evidence](docs/qa/interaction.json)
- [DM Sans](docs/licenses/DM-Sans.txt), [Lora](docs/licenses/Lora.txt) and [Lucide](docs/licenses/Lucide.txt) are distributed under their respective licenses. Fonts and icons load locally.

The PDF preserves the reviewed page layout. The editable report uses DM Sans and Lora. Other fonts or Word settings can change pagination.
