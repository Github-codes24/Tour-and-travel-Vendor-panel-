const userAuthService = require("../services/userAuth.service");
const { errorResponse, successResponse } = require("../utils/response");
const User = require("../models/User");
const bcrypt = require("bcryptjs");
const normalizeMobile = (value) => {
    return String(value || "").trim().replace(/^\+91/, "");
};

const validMobile = (mobile) => {
    return /^[6-9]\d{9}$/.test(mobile);
};

const smsError = (message, statusCode) => Object.assign(new Error(message), { statusCode });

const sendOtpSms = async (mobileNumber, otp) => {
    if (process.env.NODE_ENV === "production") {
        const accountSid = process.env.TWILIO_ACCOUNT_SID;
        const authToken = process.env.TWILIO_AUTH_TOKEN;
        const fromNumber = process.env.TWILIO_FROM_NUMBER;
        const messagingServiceSid = process.env.TWILIO_MESSAGING_SERVICE_SID;

        if (!accountSid || !authToken || (!fromNumber && !messagingServiceSid)) {
            throw smsError("SMS provider is not configured on the server", 503);
        }

        const form = new URLSearchParams({
            To: `+91${mobileNumber}`,
            Body: `Your Tour & Travel verification code is ${otp}. It expires in 5 minutes.`,
        });
        if (messagingServiceSid) form.set("MessagingServiceSid", messagingServiceSid);
        else form.set("From", fromNumber);

        try {
            const response = await fetch(
                `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`,
                {
                    method: "POST",
                    headers: {
                        Authorization: `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString("base64")}`,
                        "Content-Type": "application/x-www-form-urlencoded",
                    },
                    body: form.toString(),
                    signal: AbortSignal.timeout(15000),
                }
            );

            if (!response.ok) {
                throw smsError("SMS provider rejected the OTP message", 502);
            }
            return;
        } catch (error) {
            if (error.statusCode) throw error;
            throw smsError("Could not reach the SMS provider", 502);
        }
    }
    console.log(`[DEV ONLY] OTP for ${mobileNumber}: ${otp}`);
};
// register
exports.sendOtp = async (req, res, next) => {
  try {
    const { fullName } = req.body || {};
    const mobileNumber = normalizeMobile(req.body?.mobileNumber);

    if (
      typeof fullName !== "string" ||
      fullName.trim().length < 3 ||
      fullName.trim().length > 50
    ) {
      return errorResponse(res, "Full name must be 3 to 50 characters", 400);
    }

    if (!validMobile(mobileNumber)) {
      return errorResponse(res, "Enter a valid 10-digit mobile number", 400);
    }

    let user = await User.findOne({ mobileNumber }).select(
      "+otp +otpExpiresAt +otpSentAt +otpAttempts +otpVerifiedAt +password"
    );

    if (user?.password) {
      return errorResponse(
        res,
        "This mobile number is already registered. Please login.",
        409
      );
    }

    if (user?.isMobileVerified && user?.otpVerifiedAt) {
      if (Date.now() - user.otpVerifiedAt.getTime() <= 10 * 60 * 1000) {
        return errorResponse(
          res,
          "Mobile number is already verified. Please create your account.",
          400
        );
      }
    }

    if (user?.otpSentAt) {
      const elapsed = Date.now() - user.otpSentAt.getTime();

      if (elapsed < 60 * 1000) {
        return errorResponse(
          res,
          "Please wait 60 seconds before requesting another OTP",
          429
        );
      }
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    if (!user) {
      user = new User({
        fullName: fullName.trim(),
        mobileNumber,
        role: "user",
      });
    } else {
      user.fullName = fullName.trim();
    }

    user.otp = otp;
    user.otpExpiresAt = new Date(Date.now() + 5 * 60 * 1000);
    user.otpSentAt = new Date();
    user.otpAttempts = 0;
    user.otpVerifiedAt = null;
    user.isMobileVerified = false;

    await user.save();

    try {
      await sendOtpSms(mobileNumber, otp);
    } catch (smsError) {
      user.otp = null;
      user.otpExpiresAt = null;
      user.otpSentAt = null;
      user.otpAttempts = 0;
      await user.save();
      throw smsError;
    }

    return successResponse(res, "OTP sent successfully. Valid for 5 minutes.");
  } catch (error) {
    if (error.code === 11000) {
      return errorResponse(res, "Mobile number already exists", 409);
    }

    next(error);
  }
};

// ========================================
// VERIFY OTP
// POST /api/auth/verify-otp
// ========================================
exports.verifyOtp = async (req, res, next) => {
  try {
    const mobileNumber = normalizeMobile(req.body?.mobileNumber);
    const otp = String(req.body?.otp || "").trim();

    if (!validMobile(mobileNumber)) {
      return errorResponse(res, "Invalid mobile number", 400);
    }

    if (!/^\d{6}$/.test(otp)) {
      return errorResponse(res, "Enter a valid 6-digit OTP", 400);
    }

    const user = await User.findOne({ mobileNumber }).select(
      "+otp +otpExpiresAt +otpAttempts +otpVerifiedAt +password"
    );

   if (!user) {
  return errorResponse(
    res,
    "User record not found. Please call Send OTP first.",
    400
  );
}

if (user.password) {
  return errorResponse(
    res,
    "This mobile number is already registered. Please login.",
    409
  );
}
    if (user.isMobileVerified && user.otpVerifiedAt) {
      if (Date.now() - user.otpVerifiedAt.getTime() <= 10 * 60 * 1000) {
        return successResponse(res, "Mobile number already verified");
      }
    }

    if (!user.otp || !user.otpExpiresAt) {
      return errorResponse(res, "OTP not found. Please request a new OTP", 400);
    }

    if (user.otpExpiresAt.getTime() <= Date.now()) {
      user.otp = null;
      user.otpExpiresAt = null;
      user.otpAttempts = 0;
      await user.save();

      return errorResponse(res, "OTP expired. Please request a new OTP", 400);
    }

    if (user.otpAttempts >= 5) {
      user.otp = null;
      user.otpExpiresAt = null;
      await user.save();

      return errorResponse(
        res,
        "Too many incorrect attempts. Request a new OTP",
        429
      );
    }

    if (user.otp !== otp) {
      user.otpAttempts += 1;
      await user.save();

      return errorResponse(
        res,
        `Incorrect OTP. ${5 - user.otpAttempts} attempts remaining`,
        400
      );
    }

    user.isMobileVerified = true;
    user.otpVerifiedAt = new Date();
    user.otp = null;
    user.otpExpiresAt = null;
    user.otpAttempts = 0;

    await user.save();

    return successResponse(res, "Mobile number verified successfully");
  } catch (error) {
    next(error);
  }
};

// ========================================
// REGISTER USER
// POST /api/auth/register
// ========================================
exports.register = async (req, res, next) => {
  try {
    const { fullName, password, confirmPassword } = req.body || {};
    const mobileNumber = normalizeMobile(req.body?.mobileNumber);

    if (
      typeof fullName !== "string" ||
      fullName.trim().length < 3 ||
      fullName.trim().length > 50
    ) {
      return errorResponse(res, "Full name must be 3 to 50 characters", 400);
    }

    if (!validMobile(mobileNumber)) {
      return errorResponse(res, "Enter a valid 10-digit mobile number", 400);
    }

    if (
      typeof password !== "string" ||
      password.length < 8 ||
      password.length > 72
    ) {
      return errorResponse(res, "Password must be 8 to 72 characters", 400);
    }

    if (password !== confirmPassword) {
      return errorResponse(
        res,
        "Password and confirm password do not match",
        400
      );
    }

    const user = await User.findOne({ mobileNumber }).select(
      "+password +otpVerifiedAt"
    );

    if (!user) {
      return errorResponse(res, "Please verify your mobile number first", 403);
    }

    if (user.password) {
      return errorResponse(res, "Account already registered. Please login.", 409);
    }

    if (
      !user.isMobileVerified ||
      !user.otpVerifiedAt ||
      Date.now() - user.otpVerifiedAt.getTime() > 10 * 60 * 1000
    ) {
      return errorResponse(
        res,
        "Please verify your mobile number again",
        403
      );
    }

    user.fullName = fullName.trim();
    user.password = await bcrypt.hash(password, 12);
    user.role = "user";
    user.isActive = true;

    await user.save();

    return successResponse(res, "Account created successfully", {
      user: {
        id: user._id,
        fullName: user.fullName,
        mobileNumber: user.mobileNumber,
        role: user.role,
        isMobileVerified: user.isMobileVerified,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return errorResponse(res, "Account already exists", 409);
    }

    next(error);
  }
};

exports.userLogin = async (req, res, next) => {
    try {
        const { mobileNumber, password } = req.body || {};

        
        if (!mobileNumber || !password) {
            return errorResponse(
                res,
                "Mobile number and password are required",
                400
            );
        }

        const trimmedMobile = String(mobileNumber).trim();
        const rawPassword = String(password);

        if (trimmedMobile.length === 0 || rawPassword.trim().length === 0) {
            return errorResponse(
                res,
                "Mobile number and password cannot be empty",
                400
            );
        }

    
        const result = await userAuthService.loginUser({
            mobileNumber: trimmedMobile,
            password: rawPassword
        });
    //    console.log('result',result)
        return successResponse(res, "Login successful", result);
      
       
    } catch (error) {
        next(error);
    }
};

 exports.forgotPassword = async (req, res, next) => {
    try {
        const { identifier } = req.body || {};

        if (
            typeof identifier !== "string" ||
            !/^[6-9]\d{9}$/.test(identifier.trim())
        ) {
            return errorResponse(
                res,
                "Please provide a valid 10-digit mobile number",
                400
            );
        }

      const result =   await userAuthService.requestPasswordReset({
            identifier: identifier.trim(),
        });
        
           const responseData = {};

        // Expose the token only outside production for local API testing.
        if (result?.resetToken) {
            responseData.resetToken = result.resetToken;
        }
        return successResponse(
            res,
            "If the account exists, password reset instructions will be sent",
            responseData
        );
    } catch (error) {
        next(error);
    }
};

// ========================================
// RESET PASSWORD CONTROLLER
// ========================================
exports.resetPassword = async (req, res, next) => {
    try {
        const { token, newPassword } = req.body || {};

        if (
            typeof token !== "string" ||
            !token.trim() ||
            typeof newPassword !== "string" ||
            !newPassword
        ) {
            return errorResponse(
                res,
                "Token and new password are required",
                400
            );
        }

        if (newPassword.length < 8) {
            return errorResponse(
                res,
                "Password must be at least 8 characters",
                400
            );
        }

        await userAuthService.resetUserPassword({
            token: token.trim(),
            newPassword,
        });

        return successResponse(
            res,
            "Password reset successful"
        );
    } catch (error) {
        next(error);
    }
};
