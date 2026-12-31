const mongoose = require("mongoose");

const userPaymentWebhookEventSchema = new mongoose.Schema(
  {
    eventId: { type: String, required: true, unique: true },
    eventType: { type: String, required: true },
    processedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model("UserPaymentWebhookEvent", userPaymentWebhookEventSchema);
