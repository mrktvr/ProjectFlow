import { Pencil, ArrowUpRight, Search } from 'lucide-react';
import { Link, boardLink } from '../../../app/navigation';
import { Progress, scene } from '../../../shared/ui/ProjectMark';
import type { Analytics } from '../../analytics/model/calculateAnalytics';
import type { Project } from '../../../shared/types/domain';
export function ProjectList({
  projects,
  progress,
  onEdit,
  query,
  onSearch,
}: {
  projects: Project[];
  progress: Analytics['progress'];
  onEdit: (p: Project) => void;
  query: string;
  onSearch: (q: string) => void;
}) {
  return (
    <>
      <div className="filters">
        <label className="search">
          <Search />
          <input
            aria-label="Search projects"
            type="search"
            placeholder="Search projects"
            value={query}
            onChange={(e) => onSearch(e.target.value)}
          />
        </label>
        <small>
          {projects.length} {projects.length === 1 ? 'project' : 'projects'}
        </small>
      </div>
      {!projects.length && (
        <p className="empty">
          {query ? 'No matching projects. Try a different name.' : 'Create a project to start planning.'}
        </p>
      )}
      <div className="projects-grid">
        {projects.map((p) => {
          const metrics = progress.find((m) => m.id === p.id)!;
          return (
            <article className="project-card" key={p.id}>
              <img className="cover" alt="" src={scene(p.id).cover} />
              <div className="card-body">
                <div className="row">
                  <h2>{p.name}</h2>
                  <button
                    className="icon"
                    title="Edit project"
                    onClick={() => onEdit(p)}
                    aria-label={'Edit project ' + p.name}
                  >
                    <Pencil />
                  </button>
                </div>
                <p>{p.description}</p>
                <div className="row">
                  <span>
                    {metrics.done} of {metrics.total} tasks done
                  </span>
                  <b>{metrics.percent}%</b>
                </div>
                <Progress id={p.id} percent={metrics.percent} />
                <Link className="open-board" to={boardLink(p.id)}>
                  Open board <ArrowUpRight />
                </Link>
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}
