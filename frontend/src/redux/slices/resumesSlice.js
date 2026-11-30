import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  items: [],
  activeResume: null,
  loading: false,
  error: null,
};

const resumesSlice = createSlice({
  name: 'resumes',
  initialState,
  reducers: {
    fetchResumesRequest: (state) => {
      state.loading = true;
      state.error = null;
    },
    fetchResumesSuccess: (state, action) => {
      state.loading = false;
      state.items = action.payload || [];
      state.activeResume = action.payload.find((r) => r.isActive) || action.payload[0] || null;
    },
    fetchResumesFailure: (state, action) => {
      state.loading = false;
      state.error = action.payload;
    },
  },
});

export const {
  fetchResumesRequest,
  fetchResumesSuccess,
  fetchResumesFailure,
} = resumesSlice.actions;

export default resumesSlice.reducer;
