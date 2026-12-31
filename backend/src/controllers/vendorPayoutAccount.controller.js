const service = require("../services/vendorPayoutAccount.service");

const validateBankAccount = (req, res, next) => {
  const body = req.body || {};
  if (Object.keys(body).some((key) => !["accountHolderName", "accountNumber", "ifsc"].includes(key))) return res.status(400).json({ success: false, message: "Request contains unsupported fields." });
  if (typeof body.accountHolderName !== "string" || body.accountHolderName.trim().length < 3 || body.accountHolderName.trim().length > 80) return res.status(400).json({ success: false, message: "accountHolderName must be 3–80 characters." });
  if (typeof body.accountNumber !== "string" || !/^\d{6,24}$/.test(body.accountNumber)) return res.status(400).json({ success: false, message: "accountNumber must contain 6–24 digits." });
  if (typeof body.ifsc !== "string" || !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(body.ifsc.toUpperCase())) return res.status(400).json({ success: false, message: "Enter a valid 11-character IFSC code." });
  next();
};

const create = async (req, res, next) => {
  try {
    const account = await service.createAccount(req.auth.id, { ...req.body, accountHolderName: req.body.accountHolderName.trim(), ifsc: req.body.ifsc.toUpperCase() });
    return res.status(201).json({ success: true, message: "Payout bank account linked with RazorpayX.", data: account });
  } catch (error) { next(error); }
};

const get = async (req, res, next) => {
  try {
    const account = await service.getAccount(req.auth.id);
    return res.status(200).json({ success: true, message: account ? "Payout account fetched successfully." : "No payout account linked.", data: account });
  } catch (error) { next(error); }
};

module.exports = { create, get, validateBankAccount };
