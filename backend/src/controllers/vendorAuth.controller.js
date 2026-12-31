const vendorAuthService = require("../services/vendorAuth.service");

const register = async (req, res, next) => {
  try {
    const vendor = await vendorAuthService.registerVendor(req.body);

    return res.status(201).json({
      success: true,
      message: "Vendor registered successfully.",
      data: vendor,
    });
  } catch (error) {
    next(error);
  }
};

const login = async (req, res, next) => {
  try {
    const data = await vendorAuthService.loginVendor(req.body);

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      data,
    });
  } catch (error) {
    next(error);
  }
};

const forgotPassword = async (req, res, next) => {
  try {
    const data = await vendorAuthService.requestPasswordReset(
      req.body
    );

    return res.status(200).json({
      success: true,
      ...data,
    });
  } catch (error) {
    next(error);
  }
};

const resetPassword = async (req, res, next) => {
  try {
    const data = await vendorAuthService.resetVendorPassword(
      req.body
    );

    return res.status(200).json({
      success: true,
      ...data,
    });
  } catch (error) {
    next(error);
  }
};

const profile = async (req, res, next) => {
  try {
    const vendor = await vendorAuthService.getVendorProfile(
      req.auth.id
    );

    return res.status(200).json({
      success: true,
      message: "Vendor profile fetched successfully.",
      data: vendor,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  register,
  login,
  forgotPassword,
  resetPassword,
  profile,
};