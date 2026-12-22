import type { RootState } from '../../../app/store';

export const selectProjects = (state: RootState) => state.projects.items;
export const selectProjectsLoad = (state: RootState) => state.projects.load;
export const selectProjectsMutation = (state: RootState) => state.projects.mutation;
