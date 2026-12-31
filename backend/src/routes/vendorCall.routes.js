const express = require("express");
const controller = require("../controllers/vendorCall.controller");
const vendorAuth = require("../middlewares/vendorAuth.middleware");

const router = express.Router();

router.use(vendorAuth);

// Create Call Record for Own Enquiry
router.post("/enquiry/:enquiryId", controller.createCall);

// Get Vendor Call History
router.get("/", controller.listCalls);

module.exports = router;