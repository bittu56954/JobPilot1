import { call, put, takeLatest } from 'redux-saga/effects';
import api from '../../services/api';
import {
  fetchResumesRequest,
  fetchResumesSuccess,
  fetchResumesFailure,
} from '../slices/resumesSlice';

function* fetchResumesSaga() {
  try {
    const response = yield call(api.get, '/resumes');
    yield put(fetchResumesSuccess(response.data.resumes || []));
  } catch (error) {
    yield put(
      fetchResumesFailure(
        error.response?.data?.message ||
          error.message ||
          'Failed to fetch resumes'
      )
    );
  }
}

export function* watchResumes() {
  yield takeLatest(fetchResumesRequest.type, fetchResumesSaga);
}
