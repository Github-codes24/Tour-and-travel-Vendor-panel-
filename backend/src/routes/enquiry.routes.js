const express = require("express");
const controller = require("../controllers/enquiry.controller");
const { adminAuth } = require("../middlewares/adminAuth.middleware");

const router = express.Router();

// Public Route - Submit Enquiry
router.post("/", controller.createEnquiry);

// Admin Authentication
router.use(adminAuth);

// Admin Routes
router.get("/stats", controller.getEnquiryStats);
router.get("/", controller.listEnquiries);
router.get("/:enquiryId", controller.getEnquiry);
router.patch("/:enquiryId", controller.updateEnquiry);
router.delete("/:enquiryId", controller.deleteEnquiry);

module.exports = router;