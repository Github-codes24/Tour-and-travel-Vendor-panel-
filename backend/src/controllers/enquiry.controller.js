const enquiryService = require("../services/enquiry.service");

// Create Enquiry
exports.createEnquiry = async (req, res, next) => {
  try {
    const enquiry = await enquiryService.createEnquiry(req.body);

    return res.status(201).json({
      success: true,
      message: "Enquiry submitted successfully",
      data: enquiry,
    });
  } catch (error) {
    next(error);
  }
};

// Get All Enquiries
exports.listEnquiries = async (req, res, next) => {
  try {
    const enquiries = await enquiryService.listEnquiries(req.query);

    return res.status(200).json({
      success: true,
      count: enquiries.length,
      data: enquiries,
    });
  } catch (error) {
    next(error);
  }
};

// Get Enquiry Statistics
exports.getEnquiryStats = async (req, res, next) => {
  try {
    const stats = await enquiryService.getEnquiryStats();

    return res.status(200).json({
      success: true,
      data: stats,
    });
  } catch (error) {
    next(error);
  }
};

// Get Single Enquiry
exports.getEnquiry = async (req, res, next) => {
  try {
    const enquiry = await enquiryService.getEnquiry(req.params.enquiryId);

    if (!enquiry) {
      return res.status(404).json({
        success: false,
        message: "Enquiry not found",
      });
    }

    return res.status(200).json({
      success: true,
      data: enquiry,
    });
  } catch (error) {
    next(error);
  }
};

// Update Enquiry
exports.updateEnquiry = async (req, res, next) => {
  try {
    const enquiry = await enquiryService.updateEnquiry(
      req.params.enquiryId,
      req.body
    );

    if (!enquiry) {
      return res.status(404).json({
        success: false,
        message: "Enquiry not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Enquiry updated successfully",
      data: enquiry,
    });
  } catch (error) {
    next(error);
  }
};

// Delete Enquiry
exports.deleteEnquiry = async (req, res, next) => {
  try {
    const enquiry = await enquiryService.deleteEnquiry(req.params.enquiryId);

    if (!enquiry) {
      return res.status(404).json({
        success: false,
        message: "Enquiry not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Enquiry deleted successfully",
    });
  } catch (error) {
    next(error);
  }
};