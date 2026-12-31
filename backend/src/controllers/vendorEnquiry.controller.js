const enquiryService = require("../services/enquiry.service");

// Get Vendor's Enquiries
exports.listEnquiries = async (req, res, next) => {
  try {
    const enquiries = await enquiryService.listVendorEnquiries(
      req.auth.id,
      req.query
    );

    return res.status(200).json({
      success: true,
      message: "Vendor enquiries fetched successfully.",
      data: enquiries,
    });
  } catch (error) {
    next(error);
  }
};

// Get Single Vendor Enquiry
exports.getEnquiry = async (req, res, next) => {
  try {
    const enquiry = await enquiryService.getVendorEnquiry(
      req.params.enquiryId,
      req.auth.id
    );

    if (!enquiry) {
      return res.status(404).json({
        success: false,
        message: "Enquiry not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Enquiry fetched successfully.",
      data: enquiry,
    });
  } catch (error) {
    next(error);
  }
};

// Update Vendor Enquiry
exports.updateEnquiry = async (req, res, next) => {
  try {
    const enquiry = await enquiryService.updateVendorEnquiry(
      req.params.enquiryId,
      req.auth.id,
      req.body
    );

    if (!enquiry) {
      return res.status(404).json({
        success: false,
        message: "Enquiry not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Enquiry updated successfully.",
      data: enquiry,
    });
  } catch (error) {
    next(error);
  }
};