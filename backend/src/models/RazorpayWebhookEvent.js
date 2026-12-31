const mongoose = require("mongoose");

const razorpayWebhookEventSchema = new mongoose.Schema({
  eventId: { type: String, required: true, unique: true },
  event: { type: String, required: true },
  processedAt: { type: Date, default: Date.now },
}, { timestamps: true });

module.exports = mongoose.model("RazorpayWebhookEvent", razorpayWebhookEventSchema);
