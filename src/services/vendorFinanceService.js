import { apiRequest, buildQueryString } from "./apiClient";

/**
 * 17) List vendor payments and summary.
 * GET /vendor/payments?page=1&limit=20&status=captured
 */
export async function listVendorPayments({ page = 1, limit = 20, status } = {}) {
  const qs = buildQueryString({ page, limit, status });
  return apiRequest(`/vendor/payments${qs}`, {
    method: "GET",
    fallbackError: "Unable to load vendor payments.",
  });
}

/**
 * 18) Get payout summary.
 * GET /vendor/payouts/summary?currency=INR
 */
export async function getPayoutSummary({ currency = "INR" } = {}) {
  const qs = buildQueryString({ currency });
  return apiRequest(`/vendor/payouts/summary${qs}`, {
    method: "GET",
    fallbackError: "Unable to load payout summary.",
  });
}

/**
 * 19) List payout history.
 * GET /vendor/payouts?page=1&limit=20
 */
export async function listPayouts({ page = 1, limit = 20 } = {}) {
  const qs = buildQueryString({ page, limit });
  return apiRequest(`/vendor/payouts${qs}`, {
    method: "GET",
    fallbackError: "Unable to load payout history.",
  });
}

/**
 * 20) Request a payout.
 * POST /vendor/payouts/request
 */
export async function requestPayout({ amount, currency = "INR", note }) {
  return apiRequest("/vendor/payouts/request", {
    method: "POST",
    body: {
      amount: Number(amount),
      currency,
      ...(note ? { note: note.trim() } : {}),
    },
    fallbackError: "Unable to submit payout request.",
  });
}

/**
 * 21) Get linked payout bank account.
 * GET /vendor/payout-account
 */
export async function getPayoutAccount() {
  return apiRequest("/vendor/payout-account", {
    method: "GET",
    fallbackError: "Unable to load linked payout account.",
  });
}

/**
 * 22) Link payout bank account.
 * POST /vendor/payout-account
 */
export async function linkPayoutAccount({
  accountHolderName,
  accountNumber,
  ifsc,
}) {
  return apiRequest("/vendor/payout-account", {
    method: "POST",
    body: {
      accountHolderName: accountHolderName?.trim() || "",
      accountNumber: accountNumber?.trim() || "",
      ifsc: ifsc?.trim().toUpperCase() || "",
    },
    fallbackError: "Unable to link payout bank account.",
  });
}
