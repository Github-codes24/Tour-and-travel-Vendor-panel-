const Vendor = require("../models/Vendor");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const normalizeIdentifier = (identifier) =>
  identifier.trim().toLowerCase();

const registerVendor = async ({
  name,
  email,
  username,
  mobileNumber,
  password,
}) => {
  const normalizedEmail = normalizeIdentifier(email);
  const normalizedUsername = username
    ? normalizeIdentifier(username)
    : undefined;

  const existingVendor = await Vendor.findOne({
    $or: [
      { email: normalizedEmail },
      ...(normalizedUsername
        ? [{ username: normalizedUsername }]
        : []),
    ],
  });

  if (existingVendor) {
    const error = new Error(
      "A vendor with this email or username already exists."
    );
    error.statusCode = 409;
    throw error;
  }

  const hashedPassword = await bcrypt.hash(password, 12);

  const vendor = await Vendor.create({
    name: name.trim(),
    email: normalizedEmail,
    username: normalizedUsername,
    mobileNumber,
    password: hashedPassword,
    role: "vendor",
    status: "active",
    isActive: true,
  });

  return {
    id: vendor._id,
    name: vendor.name,
    email: vendor.email,
    username: vendor.username,
    role: vendor.role,
    status: vendor.status,
  };
};

const loginVendor = async ({ identifier, password }) => {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured.");
  }

  const normalizedIdentifier = normalizeIdentifier(identifier);

  const vendor = await Vendor.findOne({
    $or: [
      { email: normalizedIdentifier },
      { username: normalizedIdentifier },
    ],
  }).select("+password");

  if (!vendor) {
    const error = new Error("Invalid credentials.");
    error.statusCode = 401;
    throw error;
  }

  if (
    vendor.status !== "active" ||
    vendor.isActive !== true ||
    vendor.role !== "vendor"
  ) {
    const error = new Error("Vendor account is inactive.");
    error.statusCode = 403;
    throw error;
  }

  const isPasswordValid = await bcrypt.compare(
    password,
    vendor.password
  );

  if (!isPasswordValid) {
    const error = new Error("Invalid credentials.");
    error.statusCode = 401;
    throw error;
  }

  const expiresIn = process.env.JWT_EXPIRES_IN || "1d";

  const token = jwt.sign(
    {
      role: "vendor",
    },
    process.env.JWT_SECRET,
    {
      subject: vendor._id.toString(),
      expiresIn,
      algorithm: "HS256",
    }
  );

  vendor.lastLoginAt = new Date();
  await vendor.save();

  return {
    token,
    tokenType: "Bearer",
    expiresIn,
    vendor: {
      id: vendor._id,
      name: vendor.name,
      email: vendor.email,
      username: vendor.username,
      role: vendor.role,
      status: vendor.status,
    },
  };
};

const requestPasswordReset = async ({ identifier }) => {
  const normalizedIdentifier = normalizeIdentifier(identifier);

  const vendor = await Vendor.findOne({
    $or: [
      { email: normalizedIdentifier },
      { username: normalizedIdentifier },
    ],
  });

  // Do not reveal whether an account exists.
  if (!vendor) {
    return {
      message:
        "If the account exists, password reset instructions will be provided.",
    };
  }

  const resetToken = crypto.randomBytes(32).toString("hex");

  vendor.passwordResetTokenHash = crypto
    .createHash("sha256")
    .update(resetToken)
    .digest("hex");

  vendor.passwordResetTokenExpiresAt = new Date(
    Date.now() + 15 * 60 * 1000
  );

  await vendor.save();

  const result = {
    message:
      "If the account exists, password reset instructions will be provided.",
  };

  // Development only. Production must deliver the token through
  // a configured, verified password-reset channel such as email.
  if (process.env.NODE_ENV === "development") {
    result.resetToken = resetToken;
    result.expiresAt = vendor.passwordResetTokenExpiresAt;
  }

  return result;
};

const resetVendorPassword = async ({ token, newPassword }) => {
  const tokenHash = crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");

  const vendor = await Vendor.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetTokenExpiresAt: { $gt: new Date() },
  }).select(
    "+passwordResetTokenHash +passwordResetTokenExpiresAt"
  );

  if (!vendor) {
    const error = new Error(
      "Invalid or expired password reset token."
    );
    error.statusCode = 400;
    throw error;
  }

  vendor.password = await bcrypt.hash(newPassword, 12);
  vendor.passwordResetTokenHash = undefined;
  vendor.passwordResetTokenExpiresAt = undefined;

  await vendor.save();

  return {
    message: "Password reset successful. You can now log in.",
  };
};

const getVendorProfile = async (vendorId) => {
  const vendor = await Vendor.findById(vendorId).select(
    "-password -passwordResetTokenHash -passwordResetTokenExpiresAt"
  );

  if (!vendor) {
    const error = new Error("Vendor not found.");
    error.statusCode = 404;
    throw error;
  }

  return vendor;
};

module.exports = {
  registerVendor,
  loginVendor,
  requestPasswordReset,
  resetVendorPassword,
  getVendorProfile,
};
