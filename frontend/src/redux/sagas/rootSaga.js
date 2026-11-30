import { all, fork } from 'redux-saga/effects';
import { watchJobs } from './jobsSaga';
import { watchApplications } from './applicationsSaga';
import { watchResumes } from './resumesSaga';
import { watchDashboard } from './dashboardSaga';

export default function* rootSaga() {
  yield all([
    fork(watchJobs),
    fork(watchApplications),
    fork(watchResumes),
    fork(watchDashboard),
  ]);
}
