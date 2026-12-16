import { createSlice, isAnyOf } from '@reduxjs/toolkit';
import type { Project } from '../../../shared/types/domain';
import { idleRequest, type RequestState } from '../../../shared/types/asyncState';
import { addProject, editProject, deleteProject, fetchProjects } from './projectsThunks';

export interface ProjectsState {
  items: Project[];
  load: RequestState;
  mutation: RequestState;
}

const initialState: ProjectsState = { items: [], load: idleRequest(), mutation: idleRequest() };

const projectsSlice = createSlice({
  name: 'projects',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchProjects.pending, (state) => {
        state.load = { status: 'loading', error: null };
      })
      .addCase(fetchProjects.fulfilled, (state, action) => {
        state.items = action.payload;
        state.load = { status: 'succeeded', error: null };
      })
      .addCase(fetchProjects.rejected, (state, action) => {
        state.load = {
          status: 'failed',
          error: action.payload ?? action.error.message ?? 'Request failed.',
        };
      })
      .addCase(addProject.fulfilled, (state, action) => {
        state.items.push(action.payload);
      })
      .addCase(deleteProject.fulfilled, (state, action) => {
        state.items = state.items.filter((item) => item.id !== action.payload);
      })
      .addCase(editProject.fulfilled, (state, action) => {
        const index = state.items.findIndex((item) => item.id === action.payload.id);
        if (index >= 0) state.items[index] = action.payload;
      })
      .addMatcher(isAnyOf(addProject.pending, editProject.pending, deleteProject.pending), (state) => {
        state.mutation = { status: 'loading', error: null };
      })
      .addMatcher(
        isAnyOf(addProject.fulfilled, editProject.fulfilled, deleteProject.fulfilled),
        (state) => {
          state.mutation = { status: 'succeeded', error: null };
        },
      )
      .addMatcher(
        isAnyOf(addProject.rejected, editProject.rejected, deleteProject.rejected),
        (state, action) => {
          state.mutation = {
            status: 'failed',
            error: action.payload ?? action.error.message ?? 'Request failed.',
          };
        },
      );
  },
});

export default projectsSlice.reducer;
