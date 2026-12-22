import { createAsyncThunk } from '@reduxjs/toolkit';
import type { RootState } from '../../../app/store';
import type { ApiDependencies } from '../../../shared/api/mockApi';
import type { NewProject, Project, RequestOptions } from '../../../shared/types/domain';
import { errorMessage } from '../../../shared/types/asyncState';

type Config = { state: RootState; extra: ApiDependencies; rejectValue: string };

export const fetchProjects = createAsyncThunk<Project[], RequestOptions | undefined, Config>(
  'projects/fetch',
  async (options, { extra, rejectWithValue }) => {
    try { return await extra.api.listProjects(options); }
    catch (error) { return rejectWithValue(errorMessage(error)); }
  },
  { condition: (_, { getState }) => {
    const { load, mutation } = getState().projects;
    return load.status !== 'loading' && mutation.status !== 'loading';
  } },
);

export const addProject = createAsyncThunk<Project, NewProject, Config>(
  'projects/add',
  async (input, { extra, rejectWithValue }) => {
    try { return await extra.api.createProject(input); }
    catch (error) { return rejectWithValue(errorMessage(error)); }
  },
  { condition: (_, { getState }) => {
    const { load, mutation } = getState().projects;
    return load.status === 'succeeded' && mutation.status !== 'loading';
  } },
);
