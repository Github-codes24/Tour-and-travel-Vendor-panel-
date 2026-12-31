import { isValidKey, todayKey } from "../utils/dateUtils";
import { belongsToVendor, currentVendorScope, customerIdOf, packageIdOf, recordId } from "../utils/vendorScope";
import { blockedDates, loadAvailableCatalog, packageTerms } from "../services/vendorCatalog";
import { changeStatus, history, ownedRows, QUOTATIONS, saveRows, storedRows } from "./salesStorage";
import { isClosed, readEnquiries } from "./enquiries";
import { paise } from "./customerPayments";
import { customerDemo } from "./customerDemo";

export const quotationTones = {
  Draft: "slate", Sent: "blue", Accepted: "green", Rejected: "red", Expired: "amber", Converted: "violet",
};
export const quotationStatuses = Object.keys(quotationTones);
export const costFields = [
  ["hotel", "Hotel"], ["transport", "Transport"], ["food", "Food"], ["sightseeing", "Sightseeing"],
];
const keys = ["base", ...costFields.map(([key]) => key), "discount", "tax"];
const text = (value) => typeof value === "string" || typeof value === "number" ? String(value).trim() : "";

function saved(scope) {
  const rows = storedRows(QUOTATIONS);
  const quotes = ownedRows(rows, scope);
  const today = todayKey();
  let changed = false;
  for (const [id, row] of quotes) {
    if (!quotationStatuses.includes(row.status) || id === "new" ||
        (row.enquiryId && !recordId(row.enquiryId)) || (row.status === "Converted" && !recordId(row.bookingId))) {
      throw new Error("Invalid saved quotation status.");
    }
    if (["Sent", "Accepted"].includes(row.status) && isValidKey(row.valid) && row.valid < today) {
      const next = changeStatus(row, "Expired", "Quotation validity period ended.");
      rows[rows.indexOf(row)] = next;
      quotes.set(id, next);
      changed = true;
    }
  }
  // Persist expiry once, without dispatching an event during React rendering.
  if (changed) localStorage.setItem(QUOTATIONS, JSON.stringify(rows));
  return { rows, quotes };
}

export function readQuotations() {
  try {
    const scope = currentVendorScope();
    const live = [...saved(scope).quotes.values()].map((row) => ({
      ...row, id: recordId(row.id), customer: text(row.customer), package: text(row.package),
      mobile: text(row.mobile), email: text(row.email),
      travellers: Number.isSafeInteger(Number(row.travellers)) ? Number(row.travellers) : null,
      enquiryId: recordId(row.enquiryId) || null, packageId: packageIdOf(row), bookingId: recordId(row.bookingId),
      statusHistory: history(row.statusHistory).map((item) => ({
        from: text(item.from), to: text(item.to), at: text(item.at), reason: text(item.reason),
      })),
      created: isValidKey(row.created) ? row.created : "", valid: isValidKey(row.valid) ? row.valid : "",
      date: isValidKey(row.date) ? row.date : "",
    }));
    const demo = (customerDemo(scope.id)?.quotations || []).map((row) => ({
      ...row,
      id: recordId(row.id),
      customer: text(row.customer),
      package: text(row.package),
      mobile: text(row.mobile),
      email: text(row.email),
      travellers: Number.isSafeInteger(Number(row.travellers)) ? Number(row.travellers) : null,
      enquiryId: recordId(row.enquiryId) || null,
      packageId: packageIdOf(row),
      bookingId: recordId(row.bookingId),
      statusHistory: history(row.statusHistory),
      created: isValidKey(row.created) ? row.created : "",
      valid: isValidKey(row.valid) ? row.valid : "",
      date: isValidKey(row.date) ? row.date : "",
    }));
    const ids = new Set(live.map((row) => row.id));
    return [...live, ...demo.filter((row) => !ids.has(row.id))];
  } catch {
    return null;
  }
}

export function getQuotationById(id) {
  return readQuotations()?.find((row) => row.id === recordId(id)) ?? null;
}

export function activeQuotation(enquiryId, quotes = readQuotations(), excluding) {
  if (!quotes) throw new Error("Unable to load saved quotations.");
  return enquiryId && quotes.find((row) => recordId(row.id) !== excluding &&
    recordId(row.enquiryId) === recordId(enquiryId) && ["Draft", "Sent", "Accepted"].includes(row.status));
}

function units(value) {
  return value === "" || value == null ? 0 : paise(value);
}

// Currency is in paise and the tax rate is in hundredths of a percent.
// Compute tax on the discounted subtotal, rounding once to the nearest paisa.
export function calculatePrice(pricing = {}) {
  const subtotal = costFields.reduce((sum, [key]) => sum + (units(pricing[key]) ?? 0), units(pricing.base) ?? 0);
  const discount = Math.min(units(pricing.discount) ?? 0, subtotal);
  const taxable = subtotal - discount;
  const rate = Math.min(units(pricing.tax) ?? 0, 10000);
  const taxAmount = Number((BigInt(taxable) * BigInt(rate) + 5000n) / 10000n);
  return {
    subtotal: subtotal / 100, discount: discount / 100, taxable: taxable / 100,
    taxAmount: taxAmount / 100, amount: (taxable + taxAmount) / 100,
  };
}

export function validateQuotation(draft, status, pkg, blocked = []) {
  if (!["Draft", "Sent"].includes(status)) throw new Error("Invalid vendor action.");
  if (!text(draft.customer)) throw new Error("Customer name is required.");
  const mobile = text(draft.mobile);
  if ((status === "Sent" || mobile) && (!/^\+?[\d\s()-]+$/.test(mobile) ||
    !/^\d{10,15}$/.test(mobile.replace(/\D/g, "")))) throw new Error("Enter a valid mobile number.");
  if (draft.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text(draft.email))) throw new Error("Enter a valid email address.");
  if (!isValidKey(draft.valid) || draft.valid < todayKey() || draft.valid > draft.date) {
    throw new Error("Validity must be between today and the travel date.");
  }
  if (!pkg || recordId(pkg) !== recordId(draft.packageId)) throw new Error("Select an available package.");
  const terms = packageTerms(pkg, draft.date, draft.travellers, blocked);
  if (terms.error) throw new Error(terms.error);
  const pricing = {};
  for (const key of keys) {
    const unit = units(draft.pricing?.[key]);
    if (unit == null) throw new Error(`Enter a non-negative ${key} value with up to two decimal places.`);
    if (unit && terms.included.has(key)) throw new Error(`The package price already includes ${key}.`);
    pricing[key] = unit / 100;
  }
  if (pricing.base !== terms.base) throw new Error("Package price changed. Review the updated price before saving.");
  const totals = calculatePrice(pricing);
  if (pricing.discount > totals.subtotal) throw new Error("Discount cannot exceed the subtotal.");
  if (pricing.tax > 100) throw new Error("Tax must be between 0 and 100 percent.");
  if (paise(totals.amount) == null || (status === "Sent" && totals.amount <= 0)) throw new Error("Enter a valid quotation amount.");
  return { pricing, totals, terms };
}

function nextId(rows) {
  const last = rows.reduce((max, row) => {
    const n = Number(/^QT-(\d+)$/.exec(row?.id)?.[1]);
    return Number.isSafeInteger(n) ? Math.max(max, n) : max;
  }, 3000);
  return `QT-${last + 1}`;
}

export async function saveQuotation(draft, status = "Draft") {
  const scope = currentVendorScope();
  if (!belongsToVendor(draft, scope, true)) throw new Error("This quotation is unavailable.");
  const catalog = await loadAvailableCatalog();
  if (currentVendorScope()?.id !== scope.id) throw new Error("Vendor session changed.");
  const pkg = catalog.find((item) => item.id === recordId(draft.packageId));
  const { rows, quotes } = saved(scope);
  const id = recordId(draft.id);
  if (draft.id != null && !id) throw new Error("Invalid quotation ID.");
  const previous = quotes.get(id);
  if (draft.id && (previous?.status !== "Draft" || previous.updatedAt !== draft.updatedAt)) {
    throw new Error("This draft changed or is no longer editable. Reload the quotation.");
  }
  const enquiryId = recordId(draft.enquiryId);
  if ((draft.enquiryId && !enquiryId) || (previous?.enquiryId && recordId(previous.enquiryId) !== enquiryId)) {
    throw new Error("The linked enquiry cannot be changed.");
  }
  const enquiry = enquiryId && readEnquiries()?.find((row) => row.id === enquiryId);
  if (enquiryId && (!enquiry || isClosed(enquiry) || packageIdOf(enquiry) !== recordId(pkg) ||
    (customerIdOf(draft) && customerIdOf(draft) !== customerIdOf(enquiry)))) {
    throw new Error("This enquiry is closed, unavailable or linked to a different customer or package.");
  }
  const existing = activeQuotation(enquiryId, [...quotes.values()], id);
  if (existing) throw new Error(`An active quotation (${existing.id}) already exists for this enquiry.`);
  const data = enquiry ? { ...draft, customer: enquiry.customer, email: enquiry.email, mobile: enquiry.mobile } : draft;
  const { pricing, totals, terms } = validateQuotation(data, status, pkg, blockedDates(scope));
  const at = new Date().toISOString();
  const quote = changeStatus({
    ...previous, id: id || nextId(rows), vendorId: scope.id, packageId: pkg.id, package: pkg.title,
    customerId: customerIdOf(enquiry) || customerIdOf(previous) || null,
    enquiryId: enquiryId || null, customer: text(data.customer), mobile: text(data.mobile), email: text(data.email),
    date: draft.date, travellers: Number(draft.travellers), valid: draft.valid,
    pricing, pricePerPerson: terms.fixed ? null : terms.price, ...totals,
    created: previous?.created || todayKey(), createdAt: previous?.createdAt || at,
    updatedAt: at, sentAt: status === "Sent" ? at : null,
  }, status, status === "Sent" ? "Quotation marked as sent." : "Quotation created.", at);
  if (previous) rows[rows.indexOf(previous)] = quote;
  else rows.unshift(quote);
  saveRows(QUOTATIONS, rows);
  return quote;
}

export function deleteQuotation(id) {
  const { rows, quotes } = saved(currentVendorScope());
  const quote = quotes.get(recordId(id));
  if (quote?.status !== "Draft") throw new Error("Only available drafts can be deleted.");
  saveRows(QUOTATIONS, rows.filter((item) => item !== quote));
}

export function sendQuotation(id) {
  const quote = getQuotationById(id);
  if (quote?.status !== "Draft") throw new Error("Only drafts can be marked as sent.");
  return saveQuotation(quote, "Sent");
}

// Existing local simulation for customer-side responses. No vendor UI action
// can accept a quote or create a booking on behalf of a customer.
export function recordQuotationResponse(id, response) {
  if (!import.meta.env.DEV || !["Accepted", "Rejected"].includes(response)) throw new Error("Invalid customer response.");
  const { rows, quotes } = saved(currentVendorScope());
  const quote = quotes.get(recordId(id));
  if (quote?.status !== "Sent" || !isValidKey(quote.valid)) throw new Error("This quotation is not open for a response.");
  const updated = changeStatus(quote, response, `Customer ${response.toLowerCase()} the quotation.`);
  rows[rows.indexOf(quote)] = updated;
  saveRows(QUOTATIONS, rows);
  return updated;
}
