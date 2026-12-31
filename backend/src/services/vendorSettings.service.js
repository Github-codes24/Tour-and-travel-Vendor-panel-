const Vendor = require("../models/Vendor");
const bcrypt = require("bcryptjs");

const getVendorSettings = async (vendorId) => {
  const vendor = await Vendor.findById(vendorId).select(
    "settings name email username mobileNumber lastLoginAt passwordChangedAt"
  );

  if (!vendor) {
    const error = new Error("Vendor not found.");
    error.statusCode = 404;
    throw error;
  }

  return {
    profile: {
      name: vendor.name,
      email: vendor.email,
      username: vendor.username,
      mobileNumber: vendor.mobileNumber,
    },
    security: {
      lastLoginAt: vendor.lastLoginAt,
      passwordChangedAt: vendor.passwordChangedAt,
    },
    settings: vendor.settings,
  };
};

const updateVendorSettings = async (vendorId, settingsData) => {
  const vendor = await Vendor.findById(vendorId);

  if (!vendor) {
    const error = new Error("Vendor not found.");
    error.statusCode = 404;
    throw error;
  }

  const allowedFields = [
    "emailNotifications",
    "smsNotifications",
    "loginAlerts",
    "twoFactorEnabled",
  ];

  for (const field of allowedFields) {
    if (settingsData[field] !== undefined) {
      vendor.set(`settings.${field}`, settingsData[field]);
    }
  }

  await vendor.save();

  return vendor.settings;
};

const changeVendorPassword = async (
  vendorId,
  { currentPassword, newPassword }
) => {
  const vendor = await Vendor.findById(vendorId).select("+password");

  if (!vendor) {
    const error = new Error("Vendor not found.");
    error.statusCode = 404;
    throw error;
  }

  const isPasswordValid = await bcrypt.compare(
    currentPassword,
    vendor.password
  );

  if (!isPasswordValid) {
    const error = new Error("Current password is incorrect.");
    error.statusCode = 400;
    throw error;
  }

  vendor.password = await bcrypt.hash(newPassword, 12);
  vendor.passwordChangedAt = new Date();

  vendor.passwordResetTokenHash = undefined;
  vendor.passwordResetTokenExpiresAt = undefined;

  await vendor.save();

  return {
    message: "Password changed successfully.",
  };
};

module.exports = {
  getVendorSettings,
  updateVendorSettings,
  changeVendorPassword,
};