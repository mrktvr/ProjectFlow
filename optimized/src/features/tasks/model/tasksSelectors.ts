import type { RootState } from '../../../app/store';

export const selectTasks = (state: RootState) => state.tasks.items;
export const selectTasksLoad = (state: RootState) => state.tasks.load;
export const selectTasksMutation = (state: RootState) => state.tasks.mutation;
