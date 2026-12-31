const vendorSettingsService = require("../services/vendorSettings.service");

const getSettings = async (req, res, next) => {
  try {
    const data = await vendorSettingsService.getVendorSettings(
      req.auth.id
    );

    return res.status(200).json({
      success: true,
      message: "Vendor settings fetched successfully.",
      data,
    });
  } catch (error) {
    next(error);
  }
};

const updateSettings = async (req, res, next) => {
  try {
    const data = await vendorSettingsService.updateVendorSettings(
      req.auth.id,
      req.body
    );

    return res.status(200).json({
      success: true,
      message: "Vendor settings updated successfully.",
      data,
    });
  } catch (error) {
    next(error);
  }
};

const changePassword = async (req, res, next) => {
  try {
    const data = await vendorSettingsService.changeVendorPassword(
      req.auth.id,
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

module.exports = {
  getSettings,
  updateSettings,
  changePassword,
};