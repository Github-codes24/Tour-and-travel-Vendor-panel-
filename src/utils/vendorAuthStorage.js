import {
  LOCAL_AUTH_ENABLED,
  hasLocalVendorSession,
  getLocalVendorIdentity,
  signOutLocalVendor,
} from "./localVendorAuth";

const PERSISTENT_SESSION_KEY = "safar2you.vendor.auth.persistent";
const TEMPORARY_SESSION_KEY = "safar2you.vendor.auth.temporary";

function readSessionEntry(storage, key) {
  const raw = storage.getItem(key);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.token !== "string" || !parsed.token) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function getVendorSession() {
  return (
    readSessionEntry(window.localStorage, PERSISTENT_SESSION_KEY) ||
    readSessionEntry(window.sessionStorage, TEMPORARY_SESSION_KEY)
  );
}

export function saveVendorSession({ token, vendor }, rememberMe = false) {
  if (!token) {
    throw new Error("Authentication response did not include a token.");
  }

  const sessionPayload = JSON.stringify({
    token,
    vendor: vendor || null,
  });

  window.localStorage.removeItem(PERSISTENT_SESSION_KEY);
  window.sessionStorage.removeItem(TEMPORARY_SESSION_KEY);

  if (rememberMe) {
    window.localStorage.setItem(PERSISTENT_SESSION_KEY, sessionPayload);
  } else {
    window.sessionStorage.setItem(TEMPORARY_SESSION_KEY, sessionPayload);
  }
}

export function updateStoredVendorProfile(vendor) {
  if (!vendor) return;

  const persistent = readSessionEntry(
    window.localStorage,
    PERSISTENT_SESSION_KEY,
  );
  if (persistent) {
    window.localStorage.setItem(
      PERSISTENT_SESSION_KEY,
      JSON.stringify({ ...persistent, vendor }),
    );
    window.dispatchEvent(new CustomEvent("vendor-profile-updated", { detail: vendor }));
    return;
  }

  const temporary = readSessionEntry(
    window.sessionStorage,
    TEMPORARY_SESSION_KEY,
  );
  if (temporary) {
    window.sessionStorage.setItem(
      TEMPORARY_SESSION_KEY,
      JSON.stringify({ ...temporary, vendor }),
    );
    window.dispatchEvent(new CustomEvent("vendor-profile-updated", { detail: vendor }));
  }
}

export function getVendorToken() {
  return getVendorSession()?.token || null;
}

export function getVendorAuthorizationHeader() {
  const token = getVendorToken();
  return token ? `Bearer ${token}` : null;
}

export function getVendorProfile() {
  const stored = getVendorSession()?.vendor || null;
  if (stored) return stored;
  if (!LOCAL_AUTH_ENABLED) return null;
  const email = getLocalVendorIdentity();
  return email
    ? { name: "Travel Vendor", businessName: "Safar2You Vendor", email, accountType: "Business Account", accountStatus: "APPROVED" }
    : null;
}

export function hasVendorSession() {
  if (LOCAL_AUTH_ENABLED) return hasLocalVendorSession();
  return Boolean(getVendorToken());
}

export function clearVendorSession() {
  if (LOCAL_AUTH_ENABLED) signOutLocalVendor();
  window.localStorage.removeItem(PERSISTENT_SESSION_KEY);
  window.sessionStorage.removeItem(TEMPORARY_SESSION_KEY);
}
