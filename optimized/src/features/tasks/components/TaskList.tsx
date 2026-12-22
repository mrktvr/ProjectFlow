import { windowRows, ROW_HEIGHT, VIEW_HEIGHT } from '../model/windowRows';
import { memo, useMemo, useState } from 'react';
import { STATUS_LABELS, TASK_STATUSES, type Project, type Task, type TaskStatus } from '../../../shared/types/domain';

interface Props {
  tasks: readonly Task[];
  projects: readonly Project[];
  filter: string;
  onFilter: (value: string) => void;
  disabled: boolean;
  onStatus: (id: string, status: TaskStatus) => void;
}

interface RowProps {
  task: Task;
  name: string;
  index: number;
  onStatus: Props['onStatus'];
}

const TaskRow = memo(function TaskRow({ task, name, index, onStatus }: RowProps) {
  return <tr aria-rowindex={index + 2} data-index={index}>
    <td title={task.title}><strong>{task.title}</strong></td>
    <td title={name}>{name}</td>
    <td><select aria-label={`Status of ${task.title}`} className={`status-select ${task.status}`}
      value={task.status} onChange={(e) => onStatus(task.id, e.target.value as TaskStatus)}>
      {TASK_STATUSES.map((status) => <option key={status} value={status}>{STATUS_LABELS[status]}</option>)}
    </select></td>
  </tr>;
});


function WindowTable({ tasks, projectNames, onStatus }: Pick<Props, 'tasks' | 'onStatus'> & {
  projectNames: Map<string, string>;
}) {
  const [top, setTop] = useState(0);
  const [focus, setFocus] = useState<number | null>(null);
  const rows = windowRows(tasks.length, top, focus);
  return <div className="table-scroll" tabIndex={0} role="region"
    aria-label="Task table. Use Page Up, Page Down, Home or End to move, then Tab to edit."
    style={{maxHeight: VIEW_HEIGHT}}
    onScroll={e => setTop(e.currentTarget.scrollTop)}
    onFocus={e => {
      const row = e.target.closest('tr[data-index]');
      setFocus(row ? Number(row.getAttribute('data-index')) : null);
    }}
    onBlur={() => setFocus(null)}
    onKeyDown={e => {
      if (e.currentTarget !== e.target) return;
      const box = e.currentTarget;
      const page = VIEW_HEIGHT - ROW_HEIGHT;
      const offsets: Record<string, number> = { Home: 0, End: box.scrollHeight,
        PageUp: box.scrollTop - page, PageDown: box.scrollTop + page };
      if (Object.hasOwn(offsets, e.key)) {
        e.preventDefault();
        box.scrollTop = offsets[e.key];
        setTop(box.scrollTop);
      }
    }}>
    <table className="task-table" aria-rowcount={tasks.length + 1}>
      <thead><tr aria-rowindex={1}><th scope="col">Task</th><th scope="col">Project</th><th scope="col">Status</th></tr></thead>
      <tbody>{rows.map(({index, gap}) => {
        if (gap) return <tr key={'gap-' + index} aria-hidden="true"><td colSpan={3}
          style={{ height: gap * ROW_HEIGHT, padding: 0, border: 0 }} /></tr>;
        const task = tasks[index];
        return <TaskRow key={task.id} index={index} task={task}
          name={projectNames.get(task.projectId) ?? task.projectId} onStatus={onStatus} />;
      })}</tbody>
    </table>
  </div>;
}

export function TaskList({ tasks, projects, filter, onFilter, disabled, onStatus }: Props) {
  const projectNames = useMemo(() => new Map(projects.map((project) => [project.id, project.name])), [projects]);
  return <section className="panel task-panel">
    <div className="panel-heading task-heading">
      <div><h2>Task board</h2><p>{tasks.length} visible task{tasks.length === 1 ? '' : 's'}</p></div>
      <div className="filter"><label htmlFor="project-filter">Filter by project</label>
        <select id="project-filter" value={filter} onChange={(e) => onFilter(e.target.value)}>
          <option value="all">All projects</option>
          {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
        </select></div>
    </div>
    {tasks.length === 0 ? <p className="empty">No tasks match the selected project.</p> :
      <fieldset className="task-controls" aria-label="Task statuses" disabled={disabled}>
        <WindowTable key={filter} tasks={tasks} projectNames={projectNames} onStatus={onStatus} />
      </fieldset>}
  </section>;
}
