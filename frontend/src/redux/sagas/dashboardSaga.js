import { call, put, takeLatest } from 'redux-saga/effects';
import api from '../../services/api';
import {
  fetchDashboardRequest,
  fetchDashboardSuccess,
  fetchDashboardFailure,
} from '../slices/dashboardSlice';

function* fetchDashboardSaga() {
  try {
    const response = yield call(api.get, '/dashboard/summary');
    yield put(fetchDashboardSuccess(response.data?.summary || response.data));
  } catch (error) {
    yield put(
      fetchDashboardFailure(
        error.response?.data?.message ||
          error.message ||
          'Failed to fetch dashboard stats'
      )
    );
  }
}

export function* watchDashboard() {
  yield takeLatest(fetchDashboardRequest.type, fetchDashboardSaga);
}
