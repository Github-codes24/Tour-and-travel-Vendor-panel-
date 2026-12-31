const jwt = require("jsonwebtoken");
const Admin = require("../models/Admin");

exports.adminAuth = async (req, res, next) => {
    try {
        // 1. Get token from Authorization header
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Authentication token is required"
            });
        }

        const token = authHeader.slice(7).trim();

        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Authentication token is required"
            });
        }

        // 2. Check JWT configuration
        if (!process.env.JWT_SECRET) {
            return res.status(500).json({
                success: false,
                message: "JWT configuration is missing"
            });
        }

        // 3. Verify JWT signature and expiration
        let decoded;

        try {
            decoded = jwt.verify(
                token,
                process.env.JWT_SECRET,
                { algorithms: ["HS256"] }
            );
        } catch (error) {
            if (
                error.name === "TokenExpiredError" ||
                error.name === "JsonWebTokenError" ||
                error.name === "NotBeforeError"
            ) {
                return res.status(401).json({
                    success: false,
                    message: "Invalid or expired authentication token"
                });
            }

            throw error;
        }

        // 4. Verify admin role and ID exist in token
        if (
            !decoded.sub ||
            String(decoded.role).toLowerCase() !== "admin"
        ) {
            return res.status(403).json({
                success: false,
                message: "Admin access is required"
            });
        }

        // 5. Find admin in MongoDB
        const admin = await Admin.findById(decoded.sub).select(
            "_id name email username role isActive status"
        );

        if (!admin) {
            return res.status(401).json({
                success: false,
                message: "Admin account not found"
            });
        }

        // 6. Verify current account status
        if (
            admin.isActive !== true ||
            admin.status !== "active" ||
            admin.role !== "admin"
        ) {
            return res.status(403).json({
                success: false,
                message: "Admin account is inactive or unauthorized"
            });
        }

        // 7. Attach admin details to request
        req.admin = {
            id: String(admin._id),
            name: admin.name,
            email: admin.email,
            username: admin.username || null,
            role: admin.role
        };

        return next();
    } catch (error) {
        return next(error);
    }
};