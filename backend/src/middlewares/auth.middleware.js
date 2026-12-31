import jwt from 'jsonwebtoken'

export const authenticate = (req,res,next)=>{
    try{
        
        let token = null
        const authorization =
        req.headers.authorization || req.headers.Authorization;
        
        if (authorization && typeof authorization === "string") {
        const trimmedAuth = authorization.trim();

        if (trimmedAuth.toLowerCase().startsWith("bearer ")) {
        token = trimmedAuth.substring(7).trim();
        } else {
        token = trimmedAuth;
      }
    }
       if (
      (!token ||
        token === "null" ||
        token === "undefined") &&
      req.headers["x-access-token"]
    ) {
      token = String(req.headers["x-access-token"]).trim();
    }
        if (
      (!token ||
        token === "null" ||
        token === "undefined") &&
      req.cookies
    ) {
      token =
        req.cookies.token ||
        req.cookies.accessToken ||
        req.cookies.jwt;

      if (typeof token === "string") {
        token = token.trim();
      }
    }
        if (
      !token ||
      token === "null" ||
      token === "undefined"
    ) {
      return res.status(401).json({
        success: false,
        error: "Unauthorized access. Token is missing.",
      });
    }
        const secret = process.env.JWT_SECRET;

    if (!secret) {
      console.error(
        "[AUTH ERROR] JWT_SECRET is not configured in environment variables."
      );

      return res.status(500).json({
        success: false,
        error: "Authentication configuration error.",
      });
    }
    
    const decoded = jwt.verify(token, secret);

    if (!decoded || typeof decoded !== "object") {
      return res.status(401).json({
        success: false,
        error: "Invalid authentication token.",
      });
    } 
    req.user = decoded
    next()
    
    }
    catch(error){
        if(error.name === 'TokenExpiredError'){
             return res.status(401).json({
             success: false,
             error: "Token has expired. Please login again.",
      })}
         if(error.name === 'JsonWebTokenError'){
            return res.status(401).json({
                success:false,
                error:'Authentication fail'
            })
         }
        
    }
}

export const authoriseRole = (...allowedRole) =>{
   return (req, res, next) => {
    // 1. Check authentication
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Please login to access this resource.",
      });
    }

    // 2. Check user role
    if (!req.user.role) {
      return res.status(403).json({
        success: false,
        message: "User role is missing.",
      });
    }

    // 3. Normalize roles
    const userRole = String(req.user.role)
      .trim()
      .toLowerCase();

    const normalizedAllowedRoles = allowedRoles
      .filter(Boolean)
      .map((role) => String(role).trim().toLowerCase());

    // 4. Strict role validation
    if (!normalizedAllowedRoles.includes(userRole)) {
      return res.status(403).json({
        success: false,
        message: "Access denied. You do not have permission.",
      });
    }

    // 5. Allow authorized role
    next();
  };
}