import { useState } from 'react';
import { useAppSelector } from '../../../app/hooks';
import { useMoveTask } from '../../../app/useWorkspace';
import type { Task } from '../../../shared/types/domain';
import { selectAnalytics } from '../model/analyticsSelectors';
import { selectTasks } from '../../tasks/model/tasksSelectors';
import { AnalyticsView } from '../components/AnalyticsView';
export function AnalyticsContainer({ onEdit }: { onEdit: (task: Task) => void }) {
  const data = useAppSelector(selectAnalytics);
  const tasks = useAppSelector(selectTasks);
  const next = tasks
    .filter((t) => t.status !== 'done')
    .sort((a, b) => (a.dueDate || 'z').localeCompare(b.dueDate || 'z'))
    .slice(0, 4);
  const [error, setError] = useState('');
  const { move, moving } = useMoveTask();
  const finish = async (id: string) => {
    setError('');
    try {
      await move(id, 'done');
    } catch (e) {
      setError(typeof e === 'string' ? e : 'Could not update this task.');
    }
  };
  return (
    <>
      {error && (
        <p role="alert" className="warning">
          {error}
        </p>
      )}
      <AnalyticsView data={data} next={next} onEdit={onEdit} onFinish={finish} busy={moving} />
    </>
  );
}
