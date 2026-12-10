import { fetchBaseQuery, createApi } from '@reduxjs/toolkit/query/react';
import { logout } from './authSlice';

const backendUrl = process.env.REACT_APP_BACKEND_URL || '';
const rawBaseQuery = fetchBaseQuery({
  baseUrl: backendUrl,
  credentials: 'include',
});

const getCsrfToken = async () => {
  let csrfToken = document.cookie.split('; ').find((value) => value.startsWith('csrfToken='))?.split('=')[1];
  if (!csrfToken) {
    await fetch(`${backendUrl}/api/users/csrf-token`, { credentials: 'include' });
    csrfToken = document.cookie.split('; ').find((value) => value.startsWith('csrfToken='))?.split('=')[1];
  }
  return csrfToken ? decodeURIComponent(csrfToken) : '';
};

const baseQueryWithCsrf = async (args, api, extraOptions) => {
  const method = typeof args === 'string' ? 'GET' : (args.method || 'GET').toUpperCase();
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const csrfToken = await getCsrfToken();
    if (csrfToken) {
      args = typeof args === 'string'
        ? { url: args, headers: { 'X-CSRF-Token': decodeURIComponent(csrfToken) } }
        : { ...args, headers: { ...(args.headers || {}), 'X-CSRF-Token': decodeURIComponent(csrfToken) } };
    }
  }
  const result = await rawBaseQuery(args, api, extraOptions);
  const requestUrl = typeof args === 'string' ? args : args.url;
  if (result.error?.status === 401 && !requestUrl.endsWith('/auth') && !requestUrl.endsWith('/refresh')) {
    const csrfToken = await getCsrfToken();
    const refreshed = await rawBaseQuery({ url: '/api/users/refresh', method: 'POST', headers: { 'X-CSRF-Token': csrfToken } }, api, extraOptions);
    if (!refreshed.error) return rawBaseQuery(args, api, extraOptions);
    api.dispatch(logout());
  }
  return result;
};

export const apiSlice = createApi({
  baseQuery: baseQueryWithCsrf,

  tagTypes: ['User', 'Exams'],
  // it like a prent to other api
  // it a build in builder
  endpoints: (builder) => ({}),
});
