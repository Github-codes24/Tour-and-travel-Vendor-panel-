const Vendor = require("../models/Vendor");
const VendorPayoutAccount = require("../models/VendorPayoutAccount");
const { payoutRequest } = require("../utils/razorpay.client");

const createAccount = async (vendorId, { accountHolderName, accountNumber, ifsc }) => {
  if (!process.env.RAZORPAYX_ACCOUNT_NUMBER) {
    const error = new Error("RazorpayX payout account is not configured.");
    error.statusCode = 503;
    throw error;
  }
  const existing = await VendorPayoutAccount.findOne({ vendor: vendorId });
  if (existing) {
    const error = new Error("A payout bank account is already linked. Contact support to replace it.");
    error.statusCode = 409;
    throw error;
  }
  const vendor = await Vendor.findById(vendorId).select("name email mobileNumber");
  if (!vendor) {
    const error = new Error("Vendor not found.");
    error.statusCode = 404;
    throw error;
  }
  if (!vendor.mobileNumber) {
    const error = new Error("Update your vendor mobile number before linking a payout account.");
    error.statusCode = 400;
    throw error;
  }
  const contact = await payoutRequest({
    method: "POST",
    path: "/contacts",
    body: {
      name: vendor.name,
      email: vendor.email,
      contact: vendor.mobileNumber,
      type: "vendor",
      reference_id: `vendor-${vendorId}`,
    },
  });
  const fundAccount = await payoutRequest({
    method: "POST",
    path: "/fund_accounts",
    body: {
      contact_id: contact.id,
      account_type: "bank_account",
      bank_account: { name: accountHolderName, ifsc, account_number: accountNumber },
    },
  });
  try {
    return await VendorPayoutAccount.create({
      vendor: vendorId,
      razorpayContactId: contact.id,
      razorpayFundAccountId: fundAccount.id,
      accountHolderName,
      bankLast4: accountNumber.slice(-4),
      ifsc,
    });
  } catch (error) {
    if (error.code === 11000) {
      error.statusCode = 409;
      error.message = "A payout bank account is already linked. Contact support to replace it.";
    }
    throw error;
  }
};

const getAccount = async (vendorId) => {
  const account = await VendorPayoutAccount.findOne({ vendor: vendorId }).select("accountHolderName bankLast4 ifsc createdAt updatedAt");
  return account;
};

module.exports = { createAccount, getAccount };
