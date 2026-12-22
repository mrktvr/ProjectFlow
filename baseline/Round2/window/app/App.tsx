import { useEffect, useState } from 'react';
import { useAppDispatch } from './hooks';
import { ProjectsContainer } from '../features/projects/containers/ProjectsContainer';
import { TasksContainer } from '../features/tasks/containers/TasksContainer';
import { AnalyticsContainer } from '../features/analytics/containers/AnalyticsContainer';
import { fetchProjects } from '../features/projects/model/projectsThunks';
import { fetchTasks } from '../features/tasks/model/tasksThunks';

type Page = 'analytics' | 'projects' | 'tasks';
const PAGES: { id: Page; name: string; icon: string }[] = [
  { id: 'analytics', name: 'Analytics', icon: '▦' },
  { id: 'projects', name: 'Projects', icon: '▱' },
  { id: 'tasks', name: 'Tasks', icon: '☷' },
];

export function App() {
  const dispatch = useAppDispatch();
  const [page, setPage] = useState<Page>('analytics');
  useEffect(() => {
    void dispatch(fetchProjects());
    void dispatch(fetchTasks());
  }, [dispatch]);

  return <div className="app-shell">
    <a className="skip-link" href="#main-content">Skip to content</a>
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark" aria-hidden="true">P</span><div><strong>ProjectFlow</strong><small>Project workspace</small></div></div>
      <p className="nav-label">WORKSPACE</p>
      <nav aria-label="Workspace sections">{PAGES.map((item) => <button key={item.id} type="button" className={`nav-link ${page === item.id ? 'active' : ''}`} aria-current={page === item.id ? 'page' : undefined} onClick={() => setPage(item.id)}><span aria-hidden="true">{item.icon}</span>{item.name}</button>)}</nav>
      <div className="sidebar-note"><span className="mock-dot" /> Mock API <small>Session-only demo data</small></div>
    </aside>
    <div className="workspace">
      <header className="topbar"><span>Project management</span><span className="version-label">A2 · Baseline</span></header>
      <main id="main-content" tabIndex={-1}>
        {page === 'analytics' && <AnalyticsContainer />}
        {page === 'projects' && <ProjectsContainer />}
        {page === 'tasks' && <><TasksContainer /><AnalyticsContainer compact /></>}
        <footer>ProjectFlow · Advanced Frontend · Mock data resets on page refresh.</footer>
      </main>
    </div>
  </div>;
}
