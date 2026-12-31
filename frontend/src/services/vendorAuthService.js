import { apiRequest } from "./apiClient";

/**
 * 1) Register a new vendor account.
 * POST /vendor/auth/register
 */
export async function registerVendor({
  name,
  email,
  username,
  mobileNumber,
  password,
}) {
  const payload = {
    name: name?.trim() || "",
    email: email?.trim() || "",
    password: password || "",
  };

  if (username?.trim()) {
    payload.username = username.trim();
  }

  if (mobileNumber?.trim()) {
    payload.mobileNumber = mobileNumber.trim();
  }

  return apiRequest("/vendor/auth/register", {
    method: "POST",
    auth: false,
    body: payload,
    fallbackError: "Vendor registration failed.",
  });
}

/**
 * 2) Login vendor with email or username and password.
 * POST /vendor/auth/login
 */
export async function loginVendor({ identifier, password }) {
  return apiRequest("/vendor/auth/login", {
    method: "POST",
    auth: false,
    body: {
      identifier: identifier?.trim() || "",
      password: password || "",
    },
    fallbackError: "Invalid credentials.",
  });
}

/**
 * 3) Fetch authenticated vendor profile.
 * GET /vendor/auth/profile
 */
export async function fetchVendorProfile(tokenOverride) {
  return apiRequest("/vendor/auth/profile", {
    method: "GET",
    auth: true,
    tokenOverride,
    fallbackError: "Unable to fetch vendor profile.",
  });
}

/**
 * 4) Update authenticated vendor profile.
 * PATCH /vendor/profile
 */
export async function updateVendorProfile(payload) {
  return apiRequest("/vendor/profile", {
    method: "PATCH",
    auth: true,
    body: payload,
    fallbackError: "Unable to update vendor profile.",
  });
}

/**
 * 5) Request password reset token.
 * POST /vendor/auth/forgot-password
 */
export async function forgotPasswordVendor({ identifier }) {
  return apiRequest("/vendor/auth/forgot-password", {
    method: "POST",
    auth: false,
    body: {
      identifier: identifier?.trim() || "",
    },
    fallbackError: "Unable to process forgot password request.",
  });
}

/**
 * 6) Reset password with reset token.
 * POST /vendor/auth/reset-password
 */
export async function resetPasswordVendor({ token, newPassword }) {
  return apiRequest("/vendor/auth/reset-password", {
    method: "POST",
    auth: false,
    body: {
      token: token?.trim() || "",
      newPassword: newPassword || "",
    },
    fallbackError: "Invalid or expired password reset token.",
  });
}
