import { useEffect, useState, type ReactNode } from 'react';

const current = () => window.location.pathname + window.location.search;
export const boardLink = (projectId = '') =>
  '/tasks' + (projectId ? '?project=' + encodeURIComponent(projectId) : '');

export function useRoute() {
  const [route, setRoute] = useState(current);
  useEffect(() => {
    const sync = () => setRoute(current());
    window.addEventListener('popstate', sync);
    return () => window.removeEventListener('popstate', sync);
  }, []);
  const url = new URL(route, window.location.origin);
  return {
    path: ['/projects', '/tasks'].includes(url.pathname) ? url.pathname : '/',
    projectId: url.searchParams.get('project') || '',
  };
}

export function navigate(to: string) {
  if (current() === to) return;
  window.history.pushState(null, '', to);
  window.dispatchEvent(new PopStateEvent('popstate'));
  window.scrollTo(0, 0);
}

export function Link({
  to,
  children,
  active,
  className,
}: {
  to: string;
  children: ReactNode;
  active?: boolean;
  className?: string;
}) {
  return (
    <a
      href={to}
      className={className}
      aria-current={active ? 'page' : undefined}
      onClick={(e) => {
        if (!e.ctrlKey && !e.shiftKey && !e.metaKey && !e.altKey && e.button === 0) {
          e.preventDefault();
          navigate(to);
        }
      }}
    >
      {children}
    </a>
  );
}
