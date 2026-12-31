const express = require("express");

const controller = require("../controllers/vendorAuth.controller");
const vendorAuth = require("../middlewares/vendorAuth.middleware");

const {
  validateRegister,
  validateLogin,
  validateForgotPassword,
  validateResetPassword,
} = require("../validators/vendorAuth.validator");

const router = express.Router();

router.post("/register", validateRegister, controller.register);

router.post("/login", validateLogin, controller.login);

router.post(
  "/forgot-password",
  validateForgotPassword,
  controller.forgotPassword
);

router.post(
  "/reset-password",
  validateResetPassword,
  controller.resetPassword
);

router.get("/profile", vendorAuth, controller.profile);

module.exports = router;