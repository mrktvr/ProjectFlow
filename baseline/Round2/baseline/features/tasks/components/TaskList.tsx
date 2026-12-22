import { STATUS_LABELS, TASK_STATUSES, type Project, type Task, type TaskStatus } from '../../../shared/types/domain';

interface Props {
  tasks: readonly Task[];
  projects: readonly Project[];
  filter: string;
  onFilter: (value: string) => void;
  disabled: boolean;
  onStatus: (id: string, status: TaskStatus) => void;
}

export function TaskList({ tasks, projects, filter, onFilter, disabled, onStatus }: Props) {
  const projectNames = new Map(projects.map((project) => [project.id, project.name]));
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
      <div className="table-scroll"><table className="task-table">
        <thead><tr><th scope="col">Task</th><th scope="col">Project</th><th scope="col">Status</th></tr></thead>
        <tbody>{tasks.map((task) => <tr key={task.id}>
          <td><strong>{task.title}</strong></td>
          <td>{projectNames.get(task.projectId) ?? task.projectId}</td>
          <td><select aria-label={`Status of ${task.title}`} className={`status-select ${task.status}`} value={task.status} disabled={disabled} onChange={(e) => onStatus(task.id, e.target.value as TaskStatus)}>
            {TASK_STATUSES.map((status) => <option key={status} value={status}>{STATUS_LABELS[status]}</option>)}
          </select></td>
        </tr>)}</tbody>
      </table></div>}
  </section>;
}
