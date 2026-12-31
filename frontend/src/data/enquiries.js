import { isValidKey, todayKey, toDateKey } from "../utils/dateUtils";
import { belongsToVendor, currentVendorScope, customerIdOf, packageIdOf, recordId } from "../utils/vendorScope";
import { changeStatus, ENQUIRIES, history, ownedRows, saveRows, storedRows } from "./salesStorage";
import { customerDemo } from "./customerDemo";

export const manualStatuses = ["New", "Contacted", "Follow-up", "Not Interested"];
export const enquiryStatuses = [...manualStatuses, "Converted"];
export const isClosed = (row) => ["Converted", "Not Interested"].includes(row?.status);

function text(value) {
  return ["string", "number"].includes(typeof value) ? String(value).trim() : "";
}

function normalize(row, scope) {
  const customerId = customerIdOf(row);
  const packageId = packageIdOf(row);
  if (!customerId || !packageId) return null;
  const account = [row.customer, row.customerId, row.user].find((item) => item && typeof item === "object");
  const pkg = [row.package, row.packageId, row.tour].find((item) => item && typeof item === "object");
  if ((account && (!belongsToVendor(account, scope, true) || (recordId(account) && recordId(account) !== customerId))) ||
      (pkg && (!belongsToVendor(pkg, scope, true) || (recordId(pkg) && recordId(pkg) !== packageId)))) return null;
  const raw = text(row.status || "New").toLowerCase();
  let status = enquiryStatuses.find((s) => s.toLowerCase() === raw);
  if (raw === "interested" || raw === "no response") status = row.follow ? "Follow-up" : "Contacted";
  if (!status || (status === "Converted" && !recordId(row.bookingId))) return null;
  const travellers = Number(row.travellers ?? row.travelers);
  return {
    ...row, id: recordId(row.id), customerId, packageId, status,
    customer: text(account?.fullName ?? account?.name ?? row.customerName ?? row.customer) || customerId,
    package: text(pkg?.title ?? pkg?.name ?? row.packageName ?? row.package) || packageId,
    email: text(row.email ?? row.customerEmail ?? account?.email),
    mobile: text(row.mobile ?? row.customerPhone ?? row.customerMobile ?? account?.mobileNumber ?? account?.mobile ?? account?.phone),
    city: text(row.city ?? account?.city), message: text(row.message), remarks: text(row.remarks),
    date: toDateKey(row.date ?? row.travelDate), created: toDateKey(row.created ?? row.createdAt),
    travellers: Number.isSafeInteger(travellers) && travellers > 0 ? travellers : null,
    follow: !isClosed({ status }) && isValidKey(row.follow) ? row.follow : "",
    statusHistory: history(row.statusHistory), remarksHistory: history(row.remarksHistory),
    followUpHistory: history(row.followUpHistory), communicationHistory: history(row.communicationHistory),
  };
}

export function readEnquiries() {
  try {
    const scope = currentVendorScope();
    const live = [...ownedRows(storedRows(ENQUIRIES), scope).values()].map((row) => normalize(row, scope)).filter(Boolean);
    const demo = (customerDemo(scope.id)?.enquiries || []).map((row) => normalize(row, scope)).filter(Boolean);
    const ids = new Set(live.map((row) => row.id));
    return [...live, ...demo.filter((row) => !ids.has(row.id))];
  } catch {
    return null;
  }
}

export function closeFollowUp(row, at) {
  return !row.follow ? row : {
    ...row, follow: "", followUpHistory: [...history(row.followUpHistory), { from: row.follow, to: "", at }],
  };
}

// Only follow-up fields may be edited. There is deliberately no vendor insert
// or delete path for website enquiries.
export function writeEnquiry(patch) {
  const scope = currentVendorScope();
  const rows = storedRows(ENQUIRIES);
  const raw = ownedRows(rows, scope).get(recordId(patch.id));
  const old = raw && normalize(raw, scope);
  if (!old || old.status === "Converted" || !belongsToVendor(patch, scope, true)) {
    throw new Error("This enquiry is unavailable or already converted.");
  }
  if (patch.updatedAt !== undefined && patch.updatedAt !== (raw.updatedAt ?? "")) {
    throw new Error("This enquiry has changed. Reset to see the latest details.");
  }
  const status = patch.status ?? old.status;
  if (!manualStatuses.includes(status)) throw new Error("Invalid enquiry status.");
  const follow = status === "Not Interested" ? "" : patch.follow ?? old.follow;
  if (status === "Follow-up" && !follow) throw new Error("Select a follow-up date first.");
  if (follow && (!isValidKey(follow) || follow < todayKey())) {
    throw new Error("Select today or a future follow-up date.");
  }
  const at = new Date().toISOString();
  const remarks = patch.remarks == null ? old.remarks : text(patch.remarks);
  const next = changeStatus({ ...raw, status: old.status }, status, "Vendor follow-up", at);
  if (old.follow !== follow) next.followUpHistory = [...old.followUpHistory, { from: old.follow, to: follow, at }];
  if (old.remarks !== remarks) next.remarksHistory = [...old.remarksHistory, { from: old.remarks, to: remarks, at }];
  rows[rows.indexOf(raw)] = { ...next, follow, remarks, updatedAt: at };
  saveRows(ENQUIRIES, rows);
  return readEnquiries();
}

export function recordContact(id, channel) {
  if (!["Call", "WhatsApp"].includes(channel)) return;
  const rows = storedRows(ENQUIRIES);
  const row = ownedRows(rows).get(recordId(id));
  if (!row) throw new Error("Enquiry unavailable.");
  row.communicationHistory = [...history(row.communicationHistory),
    { type: channel, to: "Link opened", at: new Date().toISOString() }];
  saveRows(ENQUIRIES, rows);
}
