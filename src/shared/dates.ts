export function dateKey(date: Date) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

export function deadline(value: string, today: Date, done = false) {
  if (!value) return 'No date';
  const next = new Date(today);
  next.setDate(next.getDate() + 1);
  if (!done && value === dateKey(today)) return 'Today';
  if (!done && value === dateKey(next)) return 'Tomorrow';
  const date = new Date(value + 'T12:00:00');
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric',
  });
}
