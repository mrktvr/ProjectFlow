import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { LoadToolbar } from '../../../shared/ui/LoadToolbar';
import { ProjectForm } from '../components/ProjectForm';
import { ProjectList } from '../components/ProjectList';
import { selectProjects, selectProjectsLoad, selectProjectsMutation } from '../model/projectsSelectors';
import { addProject, fetchProjects } from '../model/projectsThunks';

export function ProjectsContainer() {
  const dispatch = useAppDispatch();
  const projects = useAppSelector(selectProjects);
  const load = useAppSelector(selectProjectsLoad);
  const mutation = useAppSelector(selectProjectsMutation);
  return <section aria-labelledby="projects-heading">
    <div className="page-heading"><p className="eyebrow">Workspace / Projects</p><h1 id="projects-heading">Projects</h1><p>Create and organize your project portfolio.</p></div>
    <LoadToolbar load={load} mutation={mutation} onReload={(simulateError) => { void dispatch(fetchProjects({ simulateError })); }} />
    <div className="split-layout">
      <ProjectList projects={projects} />
      <ProjectForm disabled={load.status !== 'succeeded' || mutation.status === 'loading'} onSubmit={async (input) => addProject.fulfilled.match(await dispatch(addProject(input)))} />
    </div>
  </section>;
}
