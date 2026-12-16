import { createSlice, isAnyOf } from '@reduxjs/toolkit';
import type { Task } from '../../../shared/types/domain';
import { idleRequest, type RequestState } from '../../../shared/types/asyncState';
import { addTask, editTask, deleteTask, changeTaskStatus, fetchTasks } from './tasksThunks';

export interface TasksState {
  items: Task[];
  load: RequestState;
  mutation: RequestState;
}

const initialState: TasksState = { items: [], load: idleRequest(), mutation: idleRequest() };

const tasksSlice = createSlice({
  name: 'tasks',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchTasks.pending, (state) => {
        state.load = { status: 'loading', error: null };
      })
      .addCase(fetchTasks.fulfilled, (state, action) => {
        state.items = action.payload;
        state.load = { status: 'succeeded', error: null };
      })
      .addCase(fetchTasks.rejected, (state, action) => {
        state.load = {
          status: 'failed',
          error: action.payload ?? action.error.message ?? 'Request failed.',
        };
      })
      .addCase(addTask.fulfilled, (state, action) => {
        state.items.push(action.payload);
      })
      .addCase(deleteTask.fulfilled, (state, action) => {
        state.items = state.items.filter((item) => item.id !== action.payload);
      })
      .addMatcher(isAnyOf(editTask.fulfilled, changeTaskStatus.fulfilled), (state, action) => {
        const index = state.items.findIndex((item) => item.id === action.payload.id);
        if (index >= 0) state.items[index] = action.payload;
      })
      .addMatcher(
        isAnyOf(addTask.pending, editTask.pending, deleteTask.pending, changeTaskStatus.pending),
        (state) => {
          state.mutation = { status: 'loading', error: null };
        },
      )
      .addMatcher(
        isAnyOf(addTask.fulfilled, editTask.fulfilled, deleteTask.fulfilled, changeTaskStatus.fulfilled),
        (state) => {
          state.mutation = { status: 'succeeded', error: null };
        },
      )
      .addMatcher(
        isAnyOf(addTask.rejected, editTask.rejected, deleteTask.rejected, changeTaskStatus.rejected),
        (state, action) => {
          state.mutation = {
            status: 'failed',
            error: action.payload ?? action.error.message ?? 'Request failed.',
          };
        },
      );
  },
});

export default tasksSlice.reducer;
