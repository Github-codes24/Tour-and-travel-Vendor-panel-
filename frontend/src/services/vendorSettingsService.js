import { apiRequest } from "./apiClient";

// GET /vendor/settings -> { profile, security, settings }
export const fetchSettings = async () =>
  (await apiRequest("/vendor/settings", { fallbackError: "Unable to load settings." })).data;

// PUT /vendor/settings (boolean preference fields only) -> saved settings
export const saveSettings = async (body) =>
  (await apiRequest("/vendor/settings", { method: "PUT", body, fallbackError: "Unable to save preferences." })).data;

// PUT /vendor/settings/change-password
export const changePassword = ({ currentPassword, newPassword }) =>
  apiRequest("/vendor/settings/change-password", {
    method: "PUT",
    body: { currentPassword, newPassword },
    fallbackError: "Unable to change the password.",
  });
