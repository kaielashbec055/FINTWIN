import axios from 'axios';

export const LOCAL_BASE_URL = "http://localhost:5000";
export const CONFIGURED_API_URL = (process.env.REACT_APP_API_URL || "").trim().replace(/\/+$/, "");
export const API_BASE_URL = CONFIGURED_API_URL || LOCAL_BASE_URL;

/**
 * Builds a full API URL for a given endpoint path using the active backend base URL.
 */
export function buildApiUrl(endpoint, baseUrl = API_BASE_URL) {
  const cleanPath = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return `${baseUrl}${cleanPath}`;
}

function isLocalBrowserHost() {
  return (
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1")
  );
}

/**
 * Builds the full backend URL for initiating OAuth social login (Google / Facebook).
 */
export function buildSocialAuthUrl(provider) {
  const base = isLocalBrowserHost() ? LOCAL_BASE_URL : API_BASE_URL;
  const endpoint = `/api/auth/${provider}`;
  const frontendOrigin = typeof window !== "undefined" ? window.location.origin : "";
  return frontendOrigin
    ? `${base}${endpoint}?frontendUrl=${encodeURIComponent(frontendOrigin)}`
    : `${base}${endpoint}`;
}

/**
 * Executes an Axios HTTP request trying the local development backend first when running locally.
 * Falls back to REACT_APP_API_URL only when configured and the local server is unreachable.
 */
export async function apiRequest(method, endpoint, data = null, config = {}) {
  if (CONFIGURED_API_URL && !isLocalBrowserHost()) {
    return axios({
      method,
      url: buildApiUrl(endpoint, CONFIGURED_API_URL),
      data,
      ...config
    });
  }

  try {
    return await axios({
      method,
      url: buildApiUrl(endpoint, LOCAL_BASE_URL),
      data,
      timeout: config.timeout ?? 15000,
      ...config
    });
  } catch (localErr) {
    if (!localErr.response && CONFIGURED_API_URL && CONFIGURED_API_URL !== LOCAL_BASE_URL) {
      return axios({
        method,
        url: buildApiUrl(endpoint, CONFIGURED_API_URL),
        data,
        ...config
      });
    }
    throw localErr;
  }
}

/**
 * Executes a Fetch API request trying the local development backend first when running locally.
 * Falls back to REACT_APP_API_URL only when configured and the local server is unreachable.
 */
export async function fetchApi(endpoint, options = {}) {
  if (CONFIGURED_API_URL && !isLocalBrowserHost()) {
    return fetch(buildApiUrl(endpoint, CONFIGURED_API_URL), options);
  }

  try {
    return await fetch(buildApiUrl(endpoint, LOCAL_BASE_URL), options);
  } catch (localErr) {
    if (CONFIGURED_API_URL && CONFIGURED_API_URL !== LOCAL_BASE_URL) {
      return fetch(buildApiUrl(endpoint, CONFIGURED_API_URL), options);
    }
    throw localErr;
  }
}
