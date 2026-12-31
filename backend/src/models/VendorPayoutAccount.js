const mongoose = require("mongoose");

const vendorPayoutAccountSchema = new mongoose.Schema({
  vendor: { type: mongoose.Schema.Types.ObjectId, ref: "Vendor", required: true, unique: true, index: true },
  razorpayContactId: { type: String, required: true },
  razorpayFundAccountId: { type: String, required: true },
  accountHolderName: { type: String, required: true, trim: true },
  bankLast4: { type: String, required: true },
  ifsc: { type: String, required: true, uppercase: true },
}, { timestamps: true });

module.exports = mongoose.model("VendorPayoutAccount", vendorPayoutAccountSchema);
