import { createSelector } from '@reduxjs/toolkit';
import { selectProjects } from '../../projects/model/projectsSelectors';
import { selectTasks } from '../../tasks/model/tasksSelectors';
import { calculateAnalytics } from './calculateAnalytics';

export const selectAnalytics = createSelector([selectProjects, selectTasks], calculateAnalytics);
