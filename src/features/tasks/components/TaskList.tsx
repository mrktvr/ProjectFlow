import { useState } from 'react';
import {
  CalendarDays,
  ChevronDown,
  CircleCheck,
  CircleDashed,
  CircleDotDashed,
  Pencil,
  Plus,
  Search,
} from 'lucide-react';
import {
  STATUS_LABELS,
  TASK_STATUSES,
  type Project,
  type Task,
  type TaskStatus,
} from '../../../shared/types/domain';
import { Dot, Due } from '../../../shared/ui/ProjectMark';

type Props = {
  tasks: Task[];
  projects: Project[];
  selected: string;
  onFilter: (id: string) => void;
  query: string;
  onSearch: (v: string) => void;
  busy: boolean;
  onEdit: (task?: Task, status?: TaskStatus) => void;
  onMove: (id: string, s: TaskStatus) => void;
};
const icons = { todo: CircleDashed, in_progress: CircleDotDashed, done: CircleCheck };

export function TaskList({
  tasks,
  projects,
  selected,
  onFilter,
  query,
  onSearch,
  busy,
  onEdit,
  onMove,
}: Props) {
  const [drag, setDrag] = useState('');
  const [over, setOver] = useState('');
  return (
    <>
      <div className="filters">
        <label className="search">
          <Search />
          <input
            type="search"
            aria-label="Search tasks"
            placeholder="Search tasks"
            value={query}
            onChange={(e) => onSearch(e.target.value)}
          />
        </label>
        <select
          aria-label="Filter by project"
          value={selected}
          onChange={(e) => onFilter(e.target.value)}
        >
          <option value="">All projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <small aria-live="polite">
          {busy ? 'Saving…' : tasks.length + (tasks.length === 1 ? ' task' : ' tasks')}
        </small>
      </div>
      {!projects.length ? (
        <p className="empty">Create a project before adding a task.</p>
      ) : (
        <>
          {query && !tasks.length && <p className="hint">No tasks match your search.</p>}
          <div className="board">
            {TASK_STATUSES.map((status) => {
              const group = tasks.filter((t) => t.status === status);
              const Icon = icons[status];
              return (
                <section
                  key={status}
                  className={'lane ' + status + (over === status ? ' target' : '')}
                  onDragOver={(e) => {
                    if (drag) {
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      setOver(status);
                    }
                  }}
                  onDrop={(e) => {
                    if (drag) {
                      e.preventDefault();
                      onMove(drag, status);
                      setDrag('');
                      setOver('');
                    }
                  }}
                >
                  <div className="row lane-head">
                    <h2>
                      <Icon />
                      {STATUS_LABELS[status]}
                      <span>{group.length}</span>
                    </h2>
                    <button
                      className="icon"
                      aria-label={'Add task to ' + STATUS_LABELS[status]}
                      disabled={busy}
                      onClick={() => onEdit(undefined, status)}
                    >
                      <Plus />
                    </button>
                  </div>
                  {group.map((t) => (
                    <article
                      className={'task-card' + (drag === t.id ? ' dragging' : '')}
                      key={t.id}
                      draggable={!busy}
                      onDragStart={(e) => {
                        setDrag(t.id);
                        e.dataTransfer.setData('text/plain', t.id);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragEnd={() => {
                        setDrag('');
                        setOver('');
                      }}
                    >
                      <div className="row">
                        <div className="task-project">
                          <Dot id={t.projectId} />
                          <span>{projects.find((p) => p.id === t.projectId)?.name}</span>
                        </div>
                        <button
                          className="icon"
                          aria-label={'Edit task ' + t.title}
                          disabled={busy}
                          onClick={() => onEdit(t)}
                        >
                          <Pencil />
                        </button>
                      </div>
                      <h3>{t.title}</h3>
                      <div className="task-meta">
                        <span className={'priority ' + t.priority}>{t.priority}</span>
                        <span>
                          <CalendarDays />
                          <Due date={t.dueDate} done={status === 'done'} />
                        </span>
                      </div>
                      <div className="move">
                        <select
                          disabled={busy}
                          value={status}
                          aria-label={'Status for ' + t.title}
                          onChange={(e) => onMove(t.id, e.target.value as TaskStatus)}
                        >
                          {TASK_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {STATUS_LABELS[s]}
                            </option>
                          ))}
                        </select>
                        <ChevronDown />
                      </div>
                    </article>
                  ))}
                  {!group.length && <div className="empty-lane">No tasks</div>}
                </section>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
