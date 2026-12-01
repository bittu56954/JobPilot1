import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Attach Bearer token automatically for cross-domain cloud deployments (e.g. Vercel -> Render/Railway)
api.interceptors.request.use(
  (config) => {
    try {
      const token = localStorage.getItem('jobpilot_auth_token');
      if (token && !config.headers.Authorization) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (_) { }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for consistent error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    let message =
      error.response?.data?.message ||
      error.message ||
      'An unexpected network error occurred';

    // Clarify 502 / Proxy errors when backend connection drops or fails
    if (error.response?.status === 502) {
      message = 'Backend server is temporarily unreachable (Bad Gateway 502). Please ensure the backend is running.';
    } else if (error.code === 'ECONNRESET') {
      message = 'Connection to the backend was reset during request processing. Please try again.';
    } else if (error.code === 'ECONNREFUSED') {
      message = 'Backend server refused connection. Please verify that the backend is running on port 5000.';
    }

    return Promise.reject(new Error(message));
  }
);

export default api;
