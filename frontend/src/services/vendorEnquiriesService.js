import { apiRequest, buildQueryString } from "./apiClient";
import { toDateKey } from "../utils/dateUtils";

// Backend enum <-> labels already used by the UI.
const TO_UI_STATUS = {
  new: "New",
  contacted: "Contacted",
  follow_up: "Follow-up",
  converted: "Converted",
  rejected: "Not Interested",
};
const TO_API_STATUS = Object.fromEntries(
  Object.entries(TO_UI_STATUS).map(([api, ui]) => [ui, api]),
);

export const isServerId = (id) => /^[a-f\d]{24}$/i.test(id || "");

// travelDate and followUpDate are date-only values stored as UTC midnight.
const dayOf = (value) => (typeof value === "string" ? value.slice(0, 10) : "");

function toRow(item) {
  const status = TO_UI_STATUS[item.status] || "New";
  return {
    id: String(item._id),
    customer: item.customerName || item.customer?.fullName || "",
    mobile: item.customerPhone || item.customer?.mobileNumber || "",
    email: item.customerEmail || "",
    package: item.destination || "",
    city: "",
    travellers: item.travelers ?? null,
    message: item.message || "",
    date: dayOf(item.travelDate),
    created: toDateKey(item.createdAt),
    updatedAt: item.updatedAt || "",
    follow: ["Converted", "Not Interested"].includes(status) ? "" : dayOf(item.followUpDate),
    remarks: "",
    status,
  };
}

export async function fetchEnquiries() {
  const result = await apiRequest("/vendor/enquiries", {
    fallbackError: "Unable to load enquiries.",
  });
  return (result?.data || []).map(toRow);
}

export async function fetchEnquiry(id) {
  const result = await apiRequest(`/vendor/enquiries/${encodeURIComponent(id)}`, {
    fallbackError: "Unable to load the enquiry.",
  });
  return toRow(result.data);
}

export async function updateEnquiry(id, { status, follow }) {
  const body = {};
  if (status !== undefined) body.status = TO_API_STATUS[status];
  if (follow !== undefined) body.followUpDate = follow || null;
  const result = await apiRequest(`/vendor/enquiries/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body,
    fallbackError: "Unable to update the enquiry.",
  });
  return toRow(result.data);
}

export async function fetchCalls(enquiryId) {
  const result = await apiRequest(`/vendor/calls${buildQueryString({ enquiryId })}`, {
    fallbackError: "Unable to load callback records.",
  });
  return result?.data || [];
}

export async function createCall(enquiryId, { notes = "", follow = "" } = {}) {
  const result = await apiRequest(`/vendor/calls/enquiry/${encodeURIComponent(enquiryId)}`, {
    method: "POST",
    body: { notes, followUpDate: follow || null },
    fallbackError: "Unable to save the callback record.",
  });
  return result.data;
}
