const express = require("express");
const vendorAuth = require("../middlewares/vendorAuth.middleware");
const controller = require("../controllers/vendorTour.controller");
const { validateCreateTour, validateUpdateTour } = require("../validators/vendorTour.validator");

const router = express.Router();
router.use(vendorAuth);

router.post("/", validateCreateTour, controller.create);
router.get("/", controller.list);
router.get("/:tourId", controller.get);
router.patch("/:tourId", validateUpdateTour, controller.update);
router.delete("/:tourId", controller.remove);

module.exports = router;
