import { call, put, takeLatest } from 'redux-saga/effects';
import api from '../../services/api';
import {
  fetchJobsRequest,
  fetchJobsSuccess,
  fetchJobsFailure,
} from '../slices/jobsSlice';

function* fetchJobsSaga(action) {
  try {
    const params = action.payload || {};
    const response = yield call(api.get, '/jobs', { params });
    yield put(
      fetchJobsSuccess({
        jobs: response.data.jobs || response.data.data || [],
        total: response.data.total || 0,
        page: response.data.page || 1,
        pages: response.data.pages || 1,
      })
    );
  } catch (error) {
    yield put(
      fetchJobsFailure(
        error.response?.data?.message || error.message || 'Failed to fetch jobs'
      )
    );
  }
}

export function* watchJobs() {
  yield takeLatest(fetchJobsRequest.type, fetchJobsSaga);
}
