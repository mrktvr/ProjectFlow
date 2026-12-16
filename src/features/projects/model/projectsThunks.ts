import { createAsyncThunk } from '@reduxjs/toolkit';
import type { RootState } from '../../../app/store';
import type { ApiDependencies } from '../../../shared/api/mockApi';
import type { NewProject, Project, RequestOptions } from '../../../shared/types/domain';
import { errorMessage } from '../../../shared/types/asyncState';

type Config = { state: RootState; extra: ApiDependencies; rejectValue: string };

const canMutate = (_: unknown, { getState }: { getState: () => RootState }) => {
  const { load, mutation } = getState().projects;
  return load.status === 'succeeded' && mutation.status !== 'loading';
};

export const fetchProjects = createAsyncThunk<Project[], RequestOptions | undefined, Config>(
  'projects/fetch',
  async (options, { extra, rejectWithValue }) => {
    try {
      return await extra.api.listProjects(options);
    } catch (error) {
      return rejectWithValue(errorMessage(error));
    }
  },
  {
    condition: (_, { getState }) => {
      const { load, mutation } = getState().projects;
      return load.status !== 'loading' && mutation.status !== 'loading';
    },
  },
);

export const addProject = createAsyncThunk<Project, NewProject, Config>(
  'projects/add',
  async (input, { extra, rejectWithValue }) => {
    try {
      return await extra.api.createProject(input);
    } catch (error) {
      return rejectWithValue(errorMessage(error));
    }
  },
  { condition: canMutate },
);

export const editProject = createAsyncThunk<Project, Project, Config>(
  'projects/edit',
  async (input, { extra, rejectWithValue }) => {
    try {
      return await extra.api.updateProject(input);
    } catch (error) {
      return rejectWithValue(errorMessage(error));
    }
  },
  { condition: canMutate },
);

export const deleteProject = createAsyncThunk<string, string, Config>(
  'projects/delete',
  async (id, { extra, rejectWithValue }) => {
    try {
      return await extra.api.deleteProject(id);
    } catch (error) {
      return rejectWithValue(errorMessage(error));
    }
  },
  { condition: canMutate },
);
