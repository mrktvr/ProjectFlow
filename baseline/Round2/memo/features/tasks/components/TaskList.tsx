import { memo, useMemo } from 'react';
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
        <div className="table-scroll"><table className="task-table">
          <thead><tr><th scope="col">Task</th><th scope="col">Project</th><th scope="col">Status</th></tr></thead>
          <tbody>{tasks.map((task,index) => <TaskRow key={task.id} index={index} task={task}
            name={projectNames.get(task.projectId) ?? task.projectId} onStatus={onStatus} />)}</tbody>
        </table></div>
      </fieldset>}
  </section>;
}
