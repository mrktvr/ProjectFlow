import { useState, useEffect, useRef } from 'react';
import {
  LayoutDashboard,
  Layers3,
  Columns3,
  Plus,
  Ellipsis,
  RotateCw,
  CloudOff,
  LoaderCircle,
  CalendarDays,
} from 'lucide-react';
import { ProjectsContainer } from '../features/projects/containers/ProjectsContainer';
import { TasksContainer } from '../features/tasks/containers/TasksContainer';
import { AnalyticsContainer } from '../features/analytics/containers/AnalyticsContainer';
import { ProjectForm } from '../features/projects/components/ProjectForm';
import { TaskForm } from '../features/tasks/components/TaskForm';
import { Dot } from '../shared/ui/ProjectMark';
import { Link, boardLink, useRoute } from './navigation';
import { useWorkspace } from './useWorkspace';
import type { Project, Task, TaskStatus } from '../shared/types/domain';

const routes = [
  { path: '/', title: 'Dashboard', icon: LayoutDashboard },
  { path: '/projects', title: 'Projects', icon: Layers3 },
  { path: '/tasks', title: 'Task board', icon: Columns3 },
];
type EditorState =
  { type: 'project'; project?: Project } | { type: 'task'; task?: Task; status?: TaskStatus };

function Options({ reload, disabled }: { reload: (fail?: boolean) => void; disabled: boolean }) {
  const [open, set] = useState(false);
  const area = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const dismiss = (e: Event) => {
      if (!area.current?.contains(e.target as Node)) set(false);
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
    };
  }, []);
  const load = (fail = false) => {
    set(false);
    reload(fail);
  };
  return (
    <div
      className="options"
      ref={area}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          set(false);
          area.current?.querySelector('button')?.focus();
        }
      }}
    >
      <button
        className="icon neutral"
        aria-label="Data options"
        title="Data options"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => set(!open)}
      >
        <Ellipsis />
      </button>
      {open && (
        <div className="popover">
          <button onClick={() => load()}>
            <RotateCw />
            Reload data
          </button>
          <button onClick={() => load(true)}>
            <CloudOff />
            Simulate API error
          </button>
          <small>Changes stay in this browser.</small>
        </div>
      )}
    </div>
  );
}

export function App() {
  const { path, projectId } = useRoute();
  const { projects, reload, error, ready, writing } = useWorkspace();
  const [editor, setEditor] = useState<EditorState | null>(null);
  const title = routes.find((r) => r.path === path)!.title;
  const projectPage = path === '/projects' || !projects.length;
  const openProject = (project?: Project) => setEditor({ type: 'project', project });
  const openTask = (task?: Task, status?: TaskStatus) => setEditor({ type: 'task', task, status });
  const close = () => setEditor(null);
  useEffect(() => {
    document.title = title + ' · ProjectFlow';
    setEditor(null);
  }, [path, projectId, title]);
  return (
    <div className="shell">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <aside className="rail">
        <Link to="/" className="brand">
          <img width={36} height={36} alt="" src="/icon.svg" />
          ProjectFlow
        </Link>
        <nav aria-label="Main">
          {routes.map(({ path: to, title, icon: Icon }) => (
            <Link key={to} to={to} active={to === path}>
              <Icon />
              {title}
            </Link>
          ))}
        </nav>
        <section className="shortcuts">
          <div className="row">
            <h2>My projects</h2>
            <button
              className="icon"
              title="Create a project"
              aria-label="Create a project"
              disabled={!ready || writing}
              onClick={() => openProject()}
            >
              <Plus />
            </button>
          </div>
          {projects.map((p) => (
            <Link
              key={p.id}
              to={boardLink(p.id)}
              className={path === '/tasks' && projectId === p.id ? 'chosen' : ''}
            >
              <Dot id={p.id} />
              <span>{p.name}</span>
            </Link>
          ))}
        </section>
        <div className="identity">
          <b>AM</b>
          <div>
            Artur Merkayev<small>Personal workspace</small>
          </div>
        </div>
      </aside>
      <main id="main" tabIndex={-1}>
        <header>
          <div>
            <h1>{title}</h1>
            <div className="date">
              <CalendarDays />
              {new Date().toLocaleDateString('en-US', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              })}
            </div>
          </div>
          <div className="header-buttons">
            <Options reload={reload} disabled={!ready || writing} />
            <button
              className="primary"
              disabled={!ready || writing}
              onClick={() => (projectPage ? openProject() : openTask())}
            >
              <Plus />
              {projectPage ? 'New project' : 'New task'}
            </button>
          </div>
        </header>
        {error ? (
          <section role="alert" className="empty">
            <CloudOff />
            <h2>Couldn’t load your workspace</h2>
            <p>{error}</p>
            <button className="primary" onClick={() => reload()}>
              Retry
            </button>
          </section>
        ) : !ready ? (
          <div className="empty" role="status">
            <LoaderCircle className="spinner" />
            Loading workspace…
          </div>
        ) : path === '/projects' ? (
          <ProjectsContainer onEdit={openProject} />
        ) : path === '/tasks' ? (
          <TasksContainer key={projectId} projectId={projectId} onEdit={openTask} />
        ) : (
          <AnalyticsContainer onEdit={openTask} />
        )}
      </main>
      {editor?.type === 'project' && <ProjectForm project={editor.project} close={close} />}
      {editor?.type === 'task' && (
        <TaskForm
          task={editor.task}
          initialProject={projectId}
          initialStatus={editor.status}
          close={close}
        />
      )}
    </div>
  );
}
