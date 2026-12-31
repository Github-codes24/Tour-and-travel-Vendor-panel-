const express = require("express");
const controller = require("../controllers/vendorEnquiry.controller");
const vendorAuth = require("../middlewares/vendorAuth.middleware");

const router = express.Router();

// Vendor Authentication
router.use(vendorAuth);

// Get All Vendor Enquiries
router.get("/", controller.listEnquiries);

// Get Single Vendor Enquiry
router.get("/:enquiryId", controller.getEnquiry);

// Update Vendor Enquiry
router.patch("/:enquiryId", controller.updateEnquiry);

module.exports = router;