import { createSlice } from '@reduxjs/toolkit';
import type { Project } from '../../../shared/types/domain';
import { idleRequest, type RequestState } from '../../../shared/types/asyncState';
import { addProject, fetchProjects } from './projectsThunks';

export interface ProjectsState {
  items: Project[];
  load: RequestState;
  mutation: RequestState;
}

const initialState: ProjectsState = { items: [], load: idleRequest(), mutation: idleRequest() };

const projectsSlice = createSlice({
  name: 'projects', initialState, reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchProjects.pending, (state) => { state.load = { status: 'loading', error: null }; })
      .addCase(fetchProjects.fulfilled, (state, action) => {
        state.items = action.payload;
        state.load = { status: 'succeeded', error: null };
      })
      .addCase(fetchProjects.rejected, (state, action) => {
        state.load = { status: 'failed', error: action.payload ?? action.error.message ?? 'Request failed.' };
      })
      .addCase(addProject.pending, (state) => { state.mutation = { status: 'loading', error: null }; })
      .addCase(addProject.fulfilled, (state, action) => {
        state.items.push(action.payload);
        state.mutation = { status: 'succeeded', error: null };
      })
      .addCase(addProject.rejected, (state, action) => {
        state.mutation = { status: 'failed', error: action.payload ?? action.error.message ?? 'Request failed.' };
      });
  },
});

export default projectsSlice.reducer;
