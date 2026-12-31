const User = require("../models/User");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const authError = (message, statusCode) => Object.assign(new Error(message), { statusCode });


// ========================================
// USER LOGIN SERVICE
// ========================================
exports.loginUser = async ({ mobileNumber, password }) => {
    // 1. Required fields validation
    if (
        typeof mobileNumber !== "string" ||
        !mobileNumber.trim() ||
        typeof password !== "string" ||
        !password
    ) {
        throw authError("Mobile number and password are required", 400);
    }

    // 2. Mobile number validation
    const mobile = mobileNumber.trim();

    if (!/^[6-9]\d{9}$/.test(mobile)) {
        throw authError("Please enter a valid 10-digit mobile number", 400);
    }

    // 3. Password validation
    if (password.trim().length === 0) {
        throw authError("Password cannot be empty", 400);
    }

    // 4. JWT secret validation
    if (!process.env.JWT_SECRET) {
        throw authError("Authentication configuration error", 500);
    }

    // 5. Find user by mobile number
    const user = await User.findOne({
        mobileNumber: mobile,
    }).select("+password");
    // console.log(user)
    if (!user) {
        throw authError("Invalid mobile number or password", 401);
    }

    // 6. Check account status
    if (user.isActive === false) {
        throw authError("Your account is inactive. Please contact support", 403);
    }

    // 7. Compare password with hashed password
    const isPasswordValid = await bcrypt.compare(
        password,
        user.password
    );

    if (!isPasswordValid) {
        throw authError("Invalid mobile number or password", 401);
    }
      const expiresIn = "2d";
    // 8. Generate JWT token after successful login
    const token = jwt.sign(
        {
            id: user._id.toString(),
        },
        process.env.JWT_SECRET,
        {
            expiresIn,
            algorithm: "HS256",
        }
    );

    // 9. Return safe user data
    return {
        token,
        tokenType: "Bearer",
        expiresIn,
          user: {
            id: user._id,
            fullName: user.fullName,
            mobileNumber: user.mobileNumber,
            role: user.role,
        },
    };
};

// ========================================
// FORGOT PASSWORD
// ========================================
exports.requestPasswordReset = async ({ identifier }) => {
    if (
        typeof identifier !== "string" ||
        !/^[6-9]\d{9}$/.test(identifier.trim())
        
    ) {
        
        return  ;
    }

    const user = await User.findOne({
        mobileNumber: identifier.trim(),
        role: "user",
        isActive: true,
    });
  
 
    // console.log("User found:", user1);
    if (!user) {
        return;
    }

    const resetToken = crypto.randomBytes(32).toString("hex");
//  console.log("Reset token generated:", !!resetToken);
    const hashedToken = crypto
        .createHash("sha256")
        .update(resetToken)
        .digest("hex");

    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpires = new Date(
        Date.now() + 15 * 60 * 1000
    );

    await user.save();

    // TODO: Send resetToken using a verified SMS provider.
    // The raw token is returned only in local development for manual testing.
    if (process.env.NODE_ENV !== "production") return { resetToken };
    return {};
};

// ========================================
// RESET PASSWORD
// ========================================
exports.resetUserPassword = async ({ token, newPassword }) => {
    if (
        typeof token !== "string" ||
        !token.trim() ||
        typeof newPassword !== "string" ||
        newPassword.length < 8
    ) {
        const error = new Error(
            "Valid token and password of at least 8 characters are required"
        );
        error.statusCode = 400;
        throw error;
    }

    const hashedToken = crypto
        .createHash("sha256")
        .update(token.trim())
        .digest("hex");
// console.log(hashedToken)
    const user = await User.findOne({
        resetPasswordToken: hashedToken,
        resetPasswordExpires: { $gt: new Date() },
        role: "user",
        isActive: true,
    }).select("+resetPasswordToken +resetPasswordExpires");

    if (!user) {
        const error = new Error(
            "Invalid or expired reset token"
        );
        error.statusCode = 400;
        throw error;
    }

    user.password = await bcrypt.hash(newPassword, 10);
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;

    await user.save();
     return { message: "Password reset successful" };
};
