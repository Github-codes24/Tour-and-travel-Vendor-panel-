const express = require("express");

const vendorAuth = require("../middlewares/vendorAuth.middleware");
const controller = require("../controllers/vendorSettings.controller");

const {
  validateUpdateSettings,
  validateChangePassword,
} = require("../validators/vendorSettings.validator");

const router = express.Router();

router.use(vendorAuth);

router.get("/", controller.getSettings);

router.put(
  "/",
  validateUpdateSettings,
  controller.updateSettings
);

router.put(
  "/change-password",
  validateChangePassword,
  controller.changePassword
);

module.exports = router;