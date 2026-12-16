import { createAsyncThunk } from '@reduxjs/toolkit';
import type { RootState } from '../../../app/store';
import type { ApiDependencies } from '../../../shared/api/mockApi';
import type { NewTask, RequestOptions, Task, TaskUpdate } from '../../../shared/types/domain';
import { errorMessage } from '../../../shared/types/asyncState';

type Config = { state: RootState; extra: ApiDependencies; rejectValue: string };

const canMutate = (_: unknown, { getState }: { getState: () => RootState }) => {
  const { load, mutation } = getState().tasks;
  return load.status === 'succeeded' && mutation.status !== 'loading';
};

export const fetchTasks = createAsyncThunk<Task[], RequestOptions | undefined, Config>(
  'tasks/fetch',
  async (options, { extra, rejectWithValue }) => {
    try {
      return await extra.api.listTasks(options);
    } catch (error) {
      return rejectWithValue(errorMessage(error));
    }
  },
  {
    condition: (_, { getState }) => {
      const { load, mutation } = getState().tasks;
      return load.status !== 'loading' && mutation.status !== 'loading';
    },
  },
);

export const addTask = createAsyncThunk<Task, NewTask, Config>(
  'tasks/add',
  async (input, { extra, rejectWithValue }) => {
    try {
      return await extra.api.createTask(input);
    } catch (error) {
      return rejectWithValue(errorMessage(error));
    }
  },
  {
    condition: (input, api) =>
      canMutate(input, api) && api.getState().projects.load.status === 'succeeded',
  },
);

export const changeTaskStatus = createAsyncThunk<Task, TaskUpdate, Config>(
  'tasks/changeStatus',
  async (input, { extra, rejectWithValue }) => {
    try {
      return await extra.api.updateTaskStatus(input);
    } catch (error) {
      return rejectWithValue(errorMessage(error));
    }
  },
  { condition: canMutate },
);

export const editTask = createAsyncThunk<Task, Task, Config>(
  'tasks/edit',
  async (input, { extra, rejectWithValue }) => {
    try {
      return await extra.api.updateTask(input);
    } catch (error) {
      return rejectWithValue(errorMessage(error));
    }
  },
  {
    condition: (input, api) =>
      canMutate(input, api) && api.getState().projects.load.status === 'succeeded',
  },
);

export const deleteTask = createAsyncThunk<string, string, Config>(
  'tasks/delete',
  async (id, { extra, rejectWithValue }) => {
    try {
      return await extra.api.deleteTask(id);
    } catch (error) {
      return rejectWithValue(errorMessage(error));
    }
  },
  { condition: canMutate },
);
