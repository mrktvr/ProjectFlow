import { useAppSelector } from '../../../app/hooks';
import { selectProjectsLoad } from '../../projects/model/projectsSelectors';
import { selectTasksLoad } from '../../tasks/model/tasksSelectors';
import { AnalyticsView } from '../components/AnalyticsView';
import { selectAnalytics } from '../model/analyticsSelectors';

export function AnalyticsContainer({ compact = false }: { compact?: boolean }) {
  const projectsLoad = useAppSelector(selectProjectsLoad);
  const tasksLoad = useAppSelector(selectTasksLoad);
  const data = useAppSelector(selectAnalytics);
  const ready = projectsLoad.status === 'succeeded' && tasksLoad.status === 'succeeded';
  const failed = projectsLoad.status === 'failed' || tasksLoad.status === 'failed';
  return <section aria-label={compact ? 'Live summary' : 'Analytics overview'}>
    {!compact && <div className="page-heading"><p className="eyebrow">Workspace / Analytics</p><h1>Project overview</h1><p>Track project delivery and task completion in one place.</p></div>}
    {ready ? <AnalyticsView data={data} compact={compact} /> :
      <div className="panel" role={failed ? 'alert' : 'status'}>
        <h2>{failed ? 'Analytics unavailable' : 'Loading analytics…'}</h2>
        <p className="muted">{failed ? 'Retry the failed request in Projects or Tasks. Analytics waits for both datasets to load successfully.' : 'Waiting for projects and tasks from the mock API.'}</p>
      </div>}
  </section>;
}
