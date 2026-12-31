const jwt = require("jsonwebtoken");
const User = require("../models/User");

exports.requireUser = async (req, res, next) => {
  try {
    const authorization = req.get("authorization") || "";
    const [scheme, token] = authorization.split(" ");

    if (scheme?.toLowerCase() !== "bearer" || !token) {
      return res.status(401).json({ success: false, message: "User login is required" });
    }

    if (!process.env.JWT_SECRET) {
      return res.status(500).json({ success: false, message: "Authentication is not configured" });
    }

    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (!payload || typeof payload !== "object" || !payload.id) {
      return res.status(401).json({ success: false, message: "Invalid authentication token" });
    }

    const user = await User.findOne({ _id: payload.id, role: "user", isActive: { $ne: false } }).select("_id fullName mobileNumber role");
    if (!user) {
      return res.status(401).json({ success: false, message: "User account is unavailable" });
    }

    req.user = user;
    return next();
  } catch (error) {
    if (error.name === "TokenExpiredError" || error.name === "JsonWebTokenError") {
      return res.status(401).json({ success: false, message: "Invalid or expired authentication token" });
    }
    return next(error);
  }
};
