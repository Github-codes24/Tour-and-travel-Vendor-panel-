const express = require("express");
const vendorAuth = require("../middlewares/vendorAuth.middleware");
const { updateProfile, validateProfile } = require("../controllers/vendorProfile.controller");

const router = express.Router();
router.patch("/", vendorAuth, validateProfile, updateProfile);

module.exports = router;
