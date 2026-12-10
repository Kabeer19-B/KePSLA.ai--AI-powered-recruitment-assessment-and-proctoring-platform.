import axios from 'axios';

const API_URL = process.env.REACT_APP_BACKEND_URL || '';
console.log(API_URL);

const axiosInstance = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  // you can add other defaults here if needed
});
axiosInstance.interceptors.request.use(async (config) => { let token = document.cookie.split('; ').find((value) => value.startsWith('csrfToken='))?.split('=')[1]; if (!token && !config.url.includes('/csrf-token')) { await fetch(`${API_URL}/api/users/csrf-token`, { credentials: 'include' }); token = document.cookie.split('; ').find((value) => value.startsWith('csrfToken='))?.split('=')[1]; } if (token) config.headers['X-CSRF-Token'] = decodeURIComponent(token); return config; });

axiosInstance.interceptors.response.use((response) => response, async (error) => {
  const original = error.config;
  const status = error.response?.status;
  if (status !== 401 || !original || original._retry || original.url?.endsWith('/auth') || original.url?.endsWith('/refresh')) return Promise.reject(error);
  original._retry = true;
  try {
    let csrf = document.cookie.split('; ').find((value) => value.startsWith('csrfToken='))?.split('=')[1];
    if (!csrf) { await fetch(`${API_URL}/api/users/csrf-token`, { credentials: 'include' }); csrf = document.cookie.split('; ').find((value) => value.startsWith('csrfToken='))?.split('=')[1]; }
    await axiosInstance.post('/api/users/refresh', {}, { headers: { 'X-CSRF-Token': csrf ? decodeURIComponent(csrf) : '' }, withCredentials: true, _retry: true });
    return axiosInstance(original);
  } catch (refreshError) { return Promise.reject(refreshError); }
});

export default axiosInstance;
