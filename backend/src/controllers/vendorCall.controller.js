const callService = require("../services/call.service");

// Create Vendor Call Record
exports.createCall = async (req, res, next) => {
  try {
    const call = await callService.createVendorCall(
      req.params.enquiryId,
      req.auth.id,
      req.body
    );

    if (!call) {
      return res.status(404).json({
        success: false,
        message: "Enquiry not found or access denied.",
      });
    }

    return res.status(201).json({
      success: true,
      message: "Vendor call record created successfully.",
      data: call,
    });
  } catch (error) {
    next(error);
  }
};

// Get Vendor Call History
exports.listCalls = async (req, res, next) => {
  try {
    const calls = await callService.listVendorCalls(
      req.auth.id,
      req.query
    );

    return res.status(200).json({
      success: true,
      message: "Vendor call history fetched successfully.",
      data: calls,
    });
  } catch (error) {
    next(error);
  }
};