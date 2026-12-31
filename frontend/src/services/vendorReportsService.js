import { apiRequest, buildQueryString } from "./apiClient";
import { getVendorToken } from "../utils/vendorAuthStorage";

const pending = new Map();

// Identical requests that are still in flight share one network call.
function get(name, params) {
  const path = `/vendor/reports/${name}${buildQueryString(params)}`;
  const key = `${getVendorToken()} ${path}`;
  if (!pending.has(key)) {
    pending.set(
      key,
      apiRequest(path, { fallbackError: "Unable to load this report." })
        .then((result) => result.data)
        .finally(() => pending.delete(key)),
    );
  }
  return pending.get(key);
}

export const getReportOverview = () => get("overview");
export const getSalesReport = (params) => get("sales", params);
export const getBookingReport = (params) => get("bookings", params);
export const getRevenueReport = (params) => get("revenue", params);
export const getPackagePerformance = (params) => get("package-performance", params);
export const getCustomerInsights = (params) => get("customer-insights", params);
export const getExpensesReport = (params) => get("expenses", params);
export const getProfitLossReport = (params) => get("profit-loss", params);
