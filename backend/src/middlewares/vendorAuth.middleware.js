const jwt = require("jsonwebtoken");
const Vendor = require("../models/Vendor");

const vendorAuth = async (req, res, next) => {
  try {
    const authorization = req.headers.authorization;

    if (!authorization || !authorization.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentication token is required.",
      });
    }

    const token = authorization.slice(7);

    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
    });

    if (decoded.role !== "vendor" || !decoded.sub) {
      return res.status(403).json({
        success: false,
        message: "Vendor access only.",
      });
    }

    const vendor = await Vendor.findById(decoded.sub).select(
      "_id role status isActive"
    );

    if (
      !vendor ||
      vendor.role !== "vendor" ||
      vendor.status !== "active" ||
      vendor.isActive !== true
    ) {
      return res.status(403).json({
        success: false,
        message: "Vendor account is inactive or unavailable.",
      });
    }

    req.auth = {
      id: vendor._id.toString(),
      role: vendor.role,
    };

    next();
  } catch (error) {
    if (
      error.name === "JsonWebTokenError" ||
      error.name === "TokenExpiredError"
    ) {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired authentication token.",
      });
    }

    next(error);
  }
};

module.exports = vendorAuth;