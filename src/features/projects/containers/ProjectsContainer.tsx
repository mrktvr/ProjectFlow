import { useState } from 'react';
import { useAppSelector } from '../../../app/hooks';
import type { Project } from '../../../shared/types/domain';
import { selectAnalytics } from '../../analytics/model/analyticsSelectors';
import { selectProjects } from '../model/projectsSelectors';
import { ProjectList } from '../components/ProjectList';
export function ProjectsContainer({ onEdit }: { onEdit: (p: Project) => void }) {
  const projects = useAppSelector(selectProjects);
  const { progress } = useAppSelector(selectAnalytics);
  const [query, setQuery] = useState('');
  const matches = projects.filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <ProjectList
      projects={matches}
      progress={progress}
      query={query}
      onSearch={setQuery}
      onEdit={onEdit}
    />
  );
}
