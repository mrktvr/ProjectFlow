import { ArrowRight, Check, Flag } from 'lucide-react';
import { Link, boardLink } from '../../../app/navigation';
import { Due, Progress, scene } from '../../../shared/ui/ProjectMark';
import type { Analytics } from '../model/calculateAnalytics';
import type { Task } from '../../../shared/types/domain';

export function AnalyticsView({
  data,
  next,
  onEdit,
  onFinish,
  busy,
}: {
  data: Analytics;
  next: Task[];
  onEdit: (task: Task) => void;
  onFinish: (id: string) => void;
  busy: boolean;
}) {
  return (
    <>
      <section className="hero" aria-label="Overall progress">
        <img alt="" src="/art/summit.svg" />
        <div className="summary">
          <div className="eyebrow">
            <Flag />
            Overall progress
          </div>
          <strong>
            {data.completion}
            <span>%</span>
          </strong>
          <p>
            {data.taskCount
              ? data.counts.done + ' of ' + data.taskCount + ' tasks completed'
              : 'No tasks yet'}
          </p>
          <div className="track" aria-hidden="true">
            <i style={{ width: data.completion + '%' }} />
          </div>
        </div>
      </section>
      <div className="dashboard-grid">
        <section className="box">
          <div className="row">
            <h2>Project progress</h2>
            <Link to="/projects" className="more">
              View all <ArrowRight />
            </Link>
          </div>
          {!data.progress.length && <p className="hint">Create your first project to get started.</p>}
          {data.progress.slice(0, 4).map((p) => (
            <Link key={p.id} className="progress-row" to={boardLink(p.id)}>
              <img src={scene(p.id).cover} alt="" />
              <div>
                <div className="row">
                  <b>{p.name}</b>
                  <strong>{p.percent}%</strong>
                </div>
                <small>
                  {p.done} of {p.total} completed
                </small>
                <Progress id={p.id} percent={p.percent} />
              </div>
            </Link>
          ))}
        </section>
        <section className="box">
          <div className="row">
            <h2>Up next</h2>
            <Link to="/tasks" className="more">
              Open board <ArrowRight />
            </Link>
          </div>
          {!next.length && (
            <p className="hint">
              {data.taskCount ? 'All tasks complete.' : 'Add a task to see it here.'}
            </p>
          )}
          {next.map((t) => (
            <div className="next-item" key={t.id}>
              <button
                className="check"
                title="Mark as done"
                aria-label={'Complete ' + t.title}
                disabled={busy}
                onClick={() => onFinish(t.id)}
              >
                <Check />
              </button>
              <button className="text" onClick={() => onEdit(t)} disabled={busy}>
                <b>{t.title}</b>
                <small>{data.progress.find((p) => p.id === t.projectId)?.name}</small>
              </button>
              <Due date={t.dueDate} />
            </div>
          ))}
        </section>
      </div>
    </>
  );
}
