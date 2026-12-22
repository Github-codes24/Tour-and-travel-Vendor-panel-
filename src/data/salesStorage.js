import { belongsToVendor, currentVendorScope, recordId } from "../utils/vendorScope";

export const ENQUIRIES = "vendor_enquiries";
export const QUOTATIONS = "vendor_quotations";
export const SALES_EVENT = "sales:updated";

export function storedRows(key) {
  const rows = JSON.parse(localStorage.getItem(key) ?? "[]");
  if (!Array.isArray(rows)) throw new Error("Invalid saved records.");
  return rows;
}

export function saveRows(key, rows) {
  localStorage.setItem(key, JSON.stringify(rows));
  window.dispatchEvent(new Event(SALES_EVENT));
}

// Keep other accounts' and legacy unowned rows intact when saving. Ambiguous
// identifiers must not resolve to whichever object happened to appear first.
export function ownedRows(rows, scope = currentVendorScope()) {
  if (!scope) throw new Error("Sign in to your vendor account.");
  const result = new Map();
  for (const row of rows) {
    if (!belongsToVendor(row, scope) || [row.customer, row.tour, row.package, row.booking].some(
      (linked) => linked && !belongsToVendor(linked, scope, true))) continue;
    const id = recordId(row.id);
    if (!id || result.has(id)) throw new Error("Missing or duplicate record ID.");
    result.set(id, row);
  }
  return result;
}

export function history(items) {
  return Array.isArray(items) ? items.filter((item) => item && typeof item === "object") : [];
}

export function changeStatus(row, status, reason, at = new Date().toISOString()) {
  if (row.status === status) return row;
  return { ...row, status, updatedAt: at, statusHistory: [
    ...history(row.statusHistory), { from: row.status || null, to: status, reason, at },
  ] };
}
