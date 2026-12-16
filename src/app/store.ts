import { combineReducers, configureStore } from '@reduxjs/toolkit';
import projectsReducer, { type ProjectsState } from '../features/projects/model/projectsSlice';
import tasksReducer, { type TasksState } from '../features/tasks/model/tasksSlice';
import { createMockApi, type ProjectFlowApi } from '../shared/api/mockApi';

const rootReducer = combineReducers({ projects: projectsReducer, tasks: tasksReducer });
export type RootState = { projects: ProjectsState; tasks: TasksState };

export function makeStore(api: ProjectFlowApi = createMockApi()) {
  return configureStore({
    reducer: rootReducer,
    middleware: (getDefaultMiddleware) => getDefaultMiddleware({ thunk: { extraArgument: { api } } }),
  });
}

export const store = makeStore(createMockApi({ storage: 'browser' }));
export type AppDispatch = ReturnType<typeof makeStore>['dispatch'];
