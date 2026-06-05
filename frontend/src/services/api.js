import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 30000,
});

// Attach token to every request
api.interceptors.request.use((config) => {
  // Get token directly from localStorage to avoid circular imports
  try {
    const authData = JSON.parse(localStorage.getItem('aws-prep-auth') || '{}');
    const token = authData?.state?.accessToken;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  } catch (_) {}
  return config;
});

// Auto-refresh on 401
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true;
      try {
        const authData = JSON.parse(localStorage.getItem('aws-prep-auth') || '{}');
        const refreshToken = authData?.state?.refreshToken;
        if (!refreshToken) throw new Error('No refresh token');

        const { data } = await axios.post('/api/auth/refresh', { refreshToken });

        // Update stored tokens
        authData.state.accessToken = data.accessToken;
        authData.state.refreshToken = data.refreshToken;
        localStorage.setItem('aws-prep-auth', JSON.stringify(authData));

        original.headers.Authorization = `Bearer ${data.accessToken}`;
        return api(original);
      } catch (_) {
        // Clear auth and redirect to login
        localStorage.removeItem('aws-prep-auth');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
