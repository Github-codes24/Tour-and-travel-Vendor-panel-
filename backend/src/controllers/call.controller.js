const callService = require("../services/call.service");

// Create Call Record
exports.createCall = async (req, res, next) => {
  try {
    const call = await callService.createCall(
      req.params.enquiryId,
      req.admin.id,
      req.body
    );

    if (!call) {
      return res.status(404).json({
        success: false,
        message: "Enquiry not found",
      });
    }

    return res.status(201).json({
      success: true,
      message: "Call record created successfully",
      data: call,
    });
  } catch (error) {
    next(error);
  }
};

// Get All Call History
exports.listCalls = async (req, res, next) => {
  try {
    const calls = await callService.listCalls(req.query);

    return res.status(200).json({
      success: true,
      count: calls.length,
      data: calls,
    });
  } catch (error) {
    next(error);
  }
};

// Get Single Call
exports.getCall = async (req, res, next) => {
  try {
    const call = await callService.getCall(req.params.callId);

    if (!call) {
      return res.status(404).json({
        success: false,
        message: "Call record not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: call,
    });
  } catch (error) {
    next(error);
  }
};

// Update Call
exports.updateCall = async (req, res, next) => {
  try {
    const call = await callService.updateCall(
      req.params.callId,
      req.body
    );

    if (!call) {
      return res.status(404).json({
        success: false,
        message: "Call record not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Call record updated successfully",
      data: call,
    });
  } catch (error) {
    next(error);
  }
};

// Delete Call
exports.deleteCall = async (req, res, next) => {
  try {
    const call = await callService.deleteCall(req.params.callId);

    if (!call) {
      return res.status(404).json({
        success: false,
        message: "Call record not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Call record deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};