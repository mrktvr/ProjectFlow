import type { Analytics } from '../model/calculateAnalytics';
import { STATUS_LABELS, TASK_STATUSES } from '../../../shared/types/domain';

export function AnalyticsView({ data, compact }: { data: Analytics; compact: boolean }) {
  return <section className="analytics" aria-label="Project analytics">
    {compact && <div className="section-heading"><h2>Live analytics</h2><p>Updates after the API confirms your changes.</p></div>}
    <div className="metrics">
      <article className="metric"><p>Projects</p><strong>{data.projectCount}</strong><small>In the workspace</small></article>
      <article className="metric"><p>Tasks</p><strong>{data.taskCount}</strong><small>{data.counts.done} completed</small></article>
      <article className="metric highlight"><p>Completion</p><strong>{data.completion}%</strong><small>{data.counts.done} of {data.taskCount} tasks</small></article>
    </div>
    {!compact && <div className="analytics-grid">
      <article className="panel"><div className="panel-heading"><div><h2>Task status</h2><p>Distribution of work across the workspace.</p></div></div>
        <div className="status-chart" aria-label={`${data.counts.todo} to do, ${data.counts.in_progress} in progress, ${data.counts.done} done`}>
          {data.taskCount > 0 && TASK_STATUSES.map((status) => <div key={status} className={`segment ${status}`} style={{ flexGrow: data.counts[status] }} />)}
        </div>
        <ul className="legend">{TASK_STATUSES.map((status) => <li key={status}><span className={`dot ${status}`} aria-hidden="true" /><span>{STATUS_LABELS[status]}</span><strong>{data.counts[status]}</strong></li>)}</ul>
      </article>
      <article className="panel"><div className="panel-heading"><div><h2>Project progress</h2><p>Completed tasks / total tasks per project.</p></div></div>
        {data.progress.length === 0 ? <p className="empty">No projects yet.</p> : <ul className="progress-list">{data.progress.map((project) => <li key={project.id}>
          <div className="progress-heading"><strong>{project.name}</strong><span>{project.done}/{project.total} · {project.percent}%</span></div>
          <div className="progress-track" role="progressbar" aria-label={`${project.name} completion`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={project.percent}><span style={{ width: `${project.percent}%` }} /></div>
        </li>)}</ul>}
      </article>
    </div>}
  </section>;
}
