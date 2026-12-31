const Vendor = require("../models/Vendor");

const updateProfile = async (req, res, next) => {
  try {
    const { name, mobileNumber } = req.body || {};
    const updates = {};
    if (name !== undefined) updates.name = name.trim();
    if (mobileNumber !== undefined) updates.mobileNumber = mobileNumber.trim();
    const vendor = await Vendor.findByIdAndUpdate(req.auth.id, { $set: updates }, { new: true, runValidators: true }).select("name email username mobileNumber role status createdAt updatedAt");
    if (!vendor) return res.status(404).json({ success: false, message: "Vendor not found." });
    return res.status(200).json({ success: true, message: "Vendor profile updated successfully.", data: vendor });
  } catch (error) { next(error); }
};

const validateProfile = (req, res, next) => {
  const body = req.body || {};
  if (Object.keys(body).length === 0 || Object.keys(body).some((key) => !["name", "mobileNumber"].includes(key))) {
    return res.status(400).json({ success: false, message: "Provide name and/or mobileNumber to update." });
  }
  if (body.name !== undefined && (typeof body.name !== "string" || !body.name.trim() || body.name.trim().length > 120)) {
    return res.status(400).json({ success: false, message: "name must be a non-empty string of at most 120 characters." });
  }
  if (body.mobileNumber !== undefined && (typeof body.mobileNumber !== "string" || (body.mobileNumber && !/^\+?[0-9\s()-]{7,20}$/.test(body.mobileNumber)))) {
    return res.status(400).json({ success: false, message: "mobileNumber must be a valid phone number." });
  }
  next();
};

module.exports = { updateProfile, validateProfile };
