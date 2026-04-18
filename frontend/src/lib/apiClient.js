import axios from 'axios';

export const AUTH_EVENT_UNAUTHORIZED = 'loan-tracker:unauthorized';

const apiClient = axios.create();

export function setAuthToken(token) {
  if (token) {
    apiClient.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete apiClient.defaults.headers.common.Authorization;
  }
}

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestAuthHeader = error?.config?.headers?.Authorization || error?.config?.headers?.authorization;
    const defaultAuthHeader = apiClient.defaults.headers?.common?.Authorization;
    const hasAuthContext = Boolean(requestAuthHeader || defaultAuthHeader);
    if (error?.response?.status === 401 && hasAuthContext && typeof window !== 'undefined') {
      window.dispatchEvent(new Event(AUTH_EVENT_UNAUTHORIZED));
    }
    return Promise.reject(error);
  }
);

export default apiClient;
