import { call, put, takeLatest } from 'redux-saga/effects';
import api from '../../services/api';
import {
  fetchApplicationsRequest,
  fetchApplicationsSuccess,
  fetchApplicationsFailure,
} from '../slices/applicationsSlice';

function* fetchApplicationsSaga(action) {
  try {
    const params = action.payload ? { status: action.payload } : {};
    const response = yield call(api.get, '/applications', { params });
    yield put(
      fetchApplicationsSuccess(
        response.data.applications || response.data.data || []
      )
    );
  } catch (error) {
    yield put(
      fetchApplicationsFailure(
        error.response?.data?.message ||
          error.message ||
          'Failed to fetch applications'
      )
    );
  }
}

export function* watchApplications() {
  yield takeLatest(fetchApplicationsRequest.type, fetchApplicationsSaga);
}
