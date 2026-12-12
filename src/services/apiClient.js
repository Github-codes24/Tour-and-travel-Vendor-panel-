import { clearVendorSession, getVendorToken } from "../utils/vendorAuthStorage";

const rawBaseUrl = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api/v1"
)
  .trim()
  .replace(/\/+$/, "");

export const API_BASE_URL = rawBaseUrl.endsWith("/api/v1")
  ? rawBaseUrl
  : `${rawBaseUrl}/api/v1`;

function extractErrorMessage(result, fallbackMessage) {
  if (Array.isArray(result?.errors) && result.errors.length > 0) {
    const joined = result.errors
      .map((item) => item?.message)
      .filter(Boolean)
      .join(", ");
    if (joined) return joined;
  }

  return result?.message || fallbackMessage;
}

export function buildQueryString(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  });
  const qs = search.toString();
  return qs ? `?${qs}` : "";
}

export async function apiRequest(
  path,
  {
    method = "GET",
    body,
    auth = true,
    tokenOverride,
    headers = {},
    fallbackError = "Request failed.",
  } = {},
) {
  const url = path.startsWith("http") ? path : `${API_BASE_URL}${path}`;
  const requestHeaders = { ...headers };

  if (body !== undefined && !(body instanceof FormData)) {
    requestHeaders["Content-Type"] =
      requestHeaders["Content-Type"] || "application/json";
  }

  if (auth) {
    const token = tokenOverride || getVendorToken();
    if (token) {
      requestHeaders.Authorization = `Bearer ${token}`;
    }
  }

  let response;
  try {
    response = await fetch(url, {
      method,
      headers: requestHeaders,
      body:
        body === undefined
          ? undefined
          : body instanceof FormData
            ? body
            : JSON.stringify(body),
    });
  } catch {
    throw new Error(
      "Unable to reach the server. Please verify the backend is running and try again.",
    );
  }

  let result;
  try {
    result = await response.json();
  } catch {
    result = null;
  }

  if (!response.ok || result?.success === false) {
    if (response.status === 401 && auth) {
      clearVendorSession();
    }
    const error = new Error(extractErrorMessage(result, fallbackError));
    error.status = response.status;
    error.payload = result;
    throw error;
  }

  return result;
}
