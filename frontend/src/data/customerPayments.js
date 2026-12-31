import { belongsToVendor, bookingIdOf, customerIdOf, recordId } from "../utils/vendorScope";
import { toDateKey } from "../utils/dateUtils";
import { formatCurrency } from "../utils/formatters";

const fractional = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
export const money = (value) => value == null ? "—" :
  value % 100 ? fractional.format(value / 100) : formatCurrency(value / 100);

const token = (value) => String(value ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
const settled = ["captured", "verified", "paid", "success", "successful", "completed"];
const refunded = ["refunded", "fully_refunded", "partially_refunded"];
const completedRefund = [...settled, "processed", "refunded", "fully_refunded"];
const rows = (value) => Array.isArray(value) ? value : [];

// Do arithmetic in paise. Missing or malformed money must not become a paid zero.
export function paise(value) {
  if (typeof value !== "number" && typeof value !== "string") return null;
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(String(value).trim());
  if (!match) return null;
  const n = Number(match[1] + (match[2] || "").padEnd(2, "0"));
  return Number.isSafeInteger(n) ? n : null;
}

export function paymentBookingId(row) {
  return recordId(row?.booking ?? row?.bookingId ?? row?.booking_id);
}

export function displayLabel(value) {
  return typeof value === "string"
    ? value.trim().replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
    : "";
}

function unverified(row) {
  const verification = token(row.verificationStatus ?? row.paymentVerificationStatus);
  return row.paymentVerified === false || row.verified === false || row.isVerified === false ||
    (verification && !["approved", "verified"].includes(verification));
}

function verified(row, status, allowed) {
  if (unverified(row)) return false;
  return allowed.includes(status) ||
    (!status && (row.verified === true || row.isVerified === true || token(row.verificationStatus) === "verified"));
}

function refundTotal(row, status, amount) {
  const state = token(row.refundStatus ?? row.refund?.status);
  if (state && !completedRefund.includes(state)) return 0;
  const value = row.refundedAmount ?? row.refunded_amount ?? row.refundAmount ?? row.refund_amount ?? row.refund?.amount;
  if (value != null && (state || refunded.includes(status) || row.refundedAmount != null || row.refunded_amount != null)) {
    return paise(value);
  }
  if (status === "partially_refunded") return null;
  return ["refunded", "fully_refunded"].includes(status) ? amount : 0;
}

export function bookingFinances(booking, payments, payable, scope) {
  const transactions = [];
  const seen = new Set();
  let gross = 0;
  let verifiedReceipts = 0;
  let returned = 0;
  let reportedRefunds = 0;
  let invalid = payments == null;
  let refundUnknown = false;
  const customerId = customerIdOf(booking);
  const bookingIds = [bookingIdOf(booking), recordId(booking.bookingId ?? booking.booking_id)];

  function add(row, refund = false) {
    if (!row || typeof row !== "object" || !belongsToVendor(row, scope, true)) return;
    if ((row.booking && !belongsToVendor(row.booking, scope, true)) ||
        (row.tour && !belongsToVendor(row.tour, scope, true))) return;
    if ([customerIdOf(row), customerIdOf(row.booking)].some((id) => id && id !== customerId)) return;
    if ([paymentBookingId(row), recordId(row.bookingId)].some((id) => id && !bookingIds.includes(id))) return;
    const type = token(row.type ?? row.paymentType ?? row.transactionType);
    if (/payout|earning|commission|settlement/.test(type) || row.payoutId || row.razorpayPayoutId ||
        (row.amount == null && (row.netAmount != null || row.vendorEarning != null))) return;
    refund = refund || type.includes("refund") || Boolean(!row.razorpayPaymentId && (row.refundId || row.razorpayRefundId));
    const status = token(row.status ?? (refund ? row.refundStatus : row.paymentStatus));
    const amount = paise(row.amount ?? (refund ? row.refundAmount : null));
    const date = toDateKey(row.paymentDate ?? row.refundedAt ?? row.paidAt ?? row.createdAt ?? row.date);
    const ids = [row.transactionId, refund ? row.razorpayRefundId : row.razorpayPaymentId,
      refund ? row.refundId : row.paymentId, row._id, row.id].map(recordId).filter(Boolean);
    const keys = (ids.length ? ids : [[date, type, amount, row.method].join("|")])
      .map((id) => `${refund ? "refund" : "payment"}:${id}`);
    if (keys.some((key) => seen.has(key))) return;
    keys.forEach((key) => seen.add(key));

    const counted = verified(row, status, refund ? completedRefund : [...settled, ...refunded]);
    transactions.push({
      key: keys[0], id: ids[0], date, amount, refund,
      type: refund ? "Refund" : displayLabel(type) || "Payment",
      method: displayLabel(row.paymentMethod ?? row.method).replace(/^Upi$/, "UPI"),
      status: unverified(row) ? displayLabel(row.verificationStatus) || "Unverified" :
        displayLabel(status) || (counted ? "Verified" : ""),
    });
    if (counted) {
      if (amount == null) invalid = true;
      else if (refund) returned += amount;
      else {
        gross += amount;
        if (["captured", "verified"].includes(status) || row.verified === true || row.isVerified === true ||
            ["approved", "verified"].includes(token(row.verificationStatus))) verifiedReceipts += amount;
        const refundedAmount = refundTotal(row, status, amount);
        if (refundedAmount == null) refundUnknown = true;
        else reportedRefunds += refundedAmount;
      }
    }
    if (!refund) rows(row.refunds).forEach((item) => add(item, true));
  }

  // Prefer the vendor payment ledger over embedded copies. Aggregates describe
  // the same receipts and refunds, so they are never added to transaction sums.
  payments?.forEach((row) => add(row));
  rows(booking.payments).forEach((row) => add(row));
  rows(booking.refunds).forEach((row) => add(row, true));

  const amount = paise(booking.totalAmount ?? booking.total_amount ?? booking.amount ??
    booking.total ?? booking.bookingAmount ?? booking.booking_amount);
  const status = token(booking.paymentStatus ?? booking.payment_status);
  const paidTotal = booking.paidAmount ?? booking.amountPaid ?? booking.totalPaid ?? booking.paid_amount;
  if (!transactions.some((row) => !row.refund) && !unverified(booking) &&
      !["failed", "unverified", "pending_verification", "pending", "unpaid"].includes(status)) {
    if (paidTotal != null && (verified(booking, status, [...settled, ...refunded, "fully_paid"]) || booking.paymentVerified === true)) {
      gross = paise(paidTotal);
    } else if (settled.includes(status) || status === "fully_paid") {
      gross = amount;
    } else if (status.includes("partial") && status !== "partially_refunded") {
      invalid = true;
    }
  }
  const fullRefund = ["refunded", "fully_refunded"].includes(status);
  const summaryRefund = refundTotal(booking, status, gross || null);
  const refund = Math.max(returned, reportedRefunds, summaryRefund || 0);
  if (!Number.isSafeInteger(gross) || !Number.isSafeInteger(refund) ||
      ((summaryRefund == null || refundUnknown) && !refund)) invalid = true;
  const paid = invalid ? null : Math.max(0, gross - refund);
  const eligible = payable && !fullRefund && (amount == null || amount > refund);
  // A completed refund reduces both the charge and the receipt. Never offset
  // debt on one booking with excess receipts on a different booking.
  const pending = !eligible ? 0 : invalid || amount == null ? null : Math.max(0, amount - refund - paid);
  const required = paise(booking.requiredAdvanceAmount ?? booking.advancePaymentRequiredAmount ?? 0);
  const verifiedAmount = booking.paymentVerified === true || ["approved", "verified"].includes(token(booking.paymentVerificationStatus)) ||
    ["captured", "verified"].includes(status) ? paid : Math.min(paid, verifiedReceipts);
  const verifiedAdvance = eligible && amount > 0 && verifiedAmount > 0 && !unverified(booking) &&
    required != null && verifiedAmount >= required && !["pending", "pending_verification", "unverified", "failed", "unpaid"].includes(status);
  return {
    verifiedAdvance, amount, paid, pending, refund: invalid ? null : refund, eligible, transactions,
    charge: eligible ? (amount == null || invalid ? null : amount - refund) : 0,
  };
}
