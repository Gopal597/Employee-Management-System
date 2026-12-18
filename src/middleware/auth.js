
const jwt = require("jsonwebtoken");

const AuthMiddleware = (req, res, next) => {
  try {
    // 1. Get Authorization Header
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Bearer Access Token is required",
      });
    }
    // 2. Extract Token
    const bearerToken = authHeader.slice(7).trim();

    if (!bearerToken) {
      return res.status(401).json({
        success: false,
        message: "Access Token is missing",
      });
    }

    // 3. Verify Token
    const decoded = jwt.verify(
      bearerToken,
      process.env.JWT_ADMIN_SECRET_KEY,
      {
        issuer: "my-app",
        audience: "my-app-client",
        algorithms: ["HS256"],
      }
    );

    // 4. Store Admin Information
    if (decoded.type === "refresh") {
      return res.status(401).json({
        success: false,
        message: "Refresh Token is not allowed",
      });
    }

    req.admin = decoded;

    console.log("Authenticated Admin:", decoded.sub);

    // 5. Next Controller
    return next();

  } catch (error) {
    return res.status(401).json({
      success: false,
      message: error.name === "TokenExpiredError"
        ? "Access Token Expired"
        : "Invalid Access Token",
    });
  }
};

module.exports = AuthMiddleware;
