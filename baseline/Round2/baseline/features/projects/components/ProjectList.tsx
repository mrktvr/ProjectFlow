import type { Project } from '../../../shared/types/domain';

export function ProjectList({ projects }: { projects: readonly Project[] }) {
  return <section className="panel">
    <div className="panel-heading"><div><h2>All projects</h2><p>{projects.length} project{projects.length === 1 ? '' : 's'} in the workspace</p></div></div>
    {projects.length === 0 ? <p className="empty">No projects to display.</p> :
      <ul className="project-list">{projects.map((project) => <li className="project-card" key={project.id}>
        <span className="project-mark" aria-hidden="true">{project.name.slice(0, 2).toUpperCase()}</span>
        <div><h3>{project.name}</h3><p>{project.description || 'No description provided.'}</p></div>
      </li>)}</ul>}
  </section>;
}
