import { dateKey, deadline } from '../dates';
const scenes = [
  { cover: '/art/ridge.svg', color: '#c55229' },
  { cover: '/art/tide.svg', color: '#4267a0' },
  { cover: '/art/grove.svg', color: '#25745f' },
];
export function scene(id: string) {
  return scenes[(Number(id.slice(1)) - 1) % scenes.length] ?? scenes[0];
}
export function Dot({ id }: { id: string }) {
  return <span className="dot" aria-hidden="true" style={{ background: scene(id).color }} />;
}
export function Progress({ percent, id }: { percent: number; id: string }) {
  return (
    <div className="meter" aria-hidden="true">
      <span style={{ width: percent + '%', background: scene(id).color }} />
    </div>
  );
}
export function Due({ date, done = false }: { date: string; done?: boolean }) {
  const now = new Date();
  const overdue = !!date && !done && date < dateKey(now);
  return (
    <span className={'due' + (overdue ? ' late' : !done && date === dateKey(now) ? ' today' : '')}>
      {overdue ? 'Overdue · ' : ''}
      {deadline(date, now, done)}
    </span>
  );
}
