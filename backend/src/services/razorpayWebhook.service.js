const PaymentAttempt = require("../models/PaymentAttempt");
const VendorBooking = require("../models/VendorBooking");
const VendorPayout = require("../models/VendorPayout");
const RazorpayWebhookEvent = require("../models/RazorpayWebhookEvent");

const applyEvent = async (payload) => {
  const eventName = payload.event;
  if (["payment.captured", "payment.failed"].includes(eventName)) {
    const payment = payload.payload?.payment?.entity;
    if (!payment?.order_id) return;
    const attempt = await PaymentAttempt.findOne({ razorpayOrderId: payment.order_id });
    if (!attempt) return;
    if (eventName === "payment.captured") {
      if (payment.amount !== attempt.amount || payment.currency !== attempt.currency) return;
      attempt.status = "captured";
      attempt.razorpayPaymentId = payment.id;
      attempt.paidAt = new Date();
      await attempt.save();
      await VendorBooking.updateOne({ _id: attempt.booking }, { $set: { paymentStatus: "paid" } });
      return;
    }
    if (attempt.status !== "captured") {
      attempt.status = "failed";
      attempt.razorpayPaymentId = payment.id || attempt.razorpayPaymentId;
      await attempt.save();
    }
    return;
  }

  if (eventName.startsWith("payout.")) {
    const payoutEntity = payload.payload?.payout?.entity;
    if (!payoutEntity?.id) return;
    const localStatus = {
      "payout.processed": "paid",
      "payout.reversed": "reversed",
      "payout.failed": "rejected",
      "payout.rejected": "rejected",
      "payout.cancelled": "rejected",
      "payout.queued": "processing",
      "payout.pending": "processing",
      "payout.initiated": "processing",
      "payout.updated": "processing",
    }[eventName];
    if (!localStatus) return;
    const update = { status: localStatus };
    if (payoutEntity.utr) update.reference = String(payoutEntity.utr);
    if (localStatus === "paid") update.paidAt = new Date();
    const filter = { razorpayPayoutId: payoutEntity.id };
    if (localStatus === "processing") filter.status = { $in: ["requested", "processing"] };
    if (localStatus === "rejected") filter.status = { $in: ["requested", "processing"] };
    if (localStatus === "paid") filter.status = { $ne: "reversed" };
    await VendorPayout.updateOne(filter, { $set: update });
  }
};

const acceptEvent = async (eventId, payload) => {
  const existing = await RazorpayWebhookEvent.exists({ eventId });
  if (existing) return false;
  await applyEvent(payload);
  try {
    await RazorpayWebhookEvent.create({ eventId, event: payload.event });
    return true;
  } catch (error) {
    if (error.code === 11000) return false;
    throw error;
  }
};

module.exports = { acceptEvent };
