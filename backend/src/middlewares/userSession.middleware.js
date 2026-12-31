const jwt = require("jsonwebtoken");
const User = require("../models/User");

const userSession = async (req, res, next) => {
  try {
    const authorization = req.headers.authorization;
    if (!authorization || !authorization.startsWith("Bearer ")) {
      return res.status(401).json({ success: false, message: "Authentication token is required." });
    }
    if (!process.env.JWT_SECRET) return res.status(500).json({ success: false, message: "JWT configuration is missing." });

    const decoded = jwt.verify(authorization.slice(7).trim(), process.env.JWT_SECRET, { algorithms: ["HS256"] });
    const userId = decoded.id || decoded.sub;
    if (!userId) return res.status(401).json({ success: false, message: "Invalid authentication token." });

    const user = await User.findById(userId).select("_id fullName mobileNumber role isActive");
    if (!user || user.role !== "user" || user.isActive === false) {
      return res.status(403).json({ success: false, message: "Active customer account is required." });
    }
    req.customer = { id: String(user._id), fullName: user.fullName, mobileNumber: user.mobileNumber };
    next();
  } catch (error) {
    if (["JsonWebTokenError", "TokenExpiredError", "NotBeforeError"].includes(error.name)) {
      return res.status(401).json({ success: false, message: "Invalid or expired authentication token." });
    }
    next(error);
  }
};

module.exports = userSession;
