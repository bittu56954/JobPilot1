import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  items: [],
  selectedApplication: null,
  loading: false,
  error: null,
};

const applicationsSlice = createSlice({
  name: 'applications',
  initialState,
  reducers: {
    fetchApplicationsRequest: (state) => {
      state.loading = true;
      state.error = null;
    },
    fetchApplicationsSuccess: (state, action) => {
      state.loading = false;
      state.items = action.payload || [];
    },
    fetchApplicationsFailure: (state, action) => {
      state.loading = false;
      state.error = action.payload;
    },
    setSelectedApplication: (state, action) => {
      state.selectedApplication = action.payload;
    },
  },
});

export const {
  fetchApplicationsRequest,
  fetchApplicationsSuccess,
  fetchApplicationsFailure,
  setSelectedApplication,
} = applicationsSlice.actions;

export default applicationsSlice.reducer;
