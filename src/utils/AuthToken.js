
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const ACCESS_TOKEN = process.env.JWT_ACCESS_EXPIRES || "1m";
const REFRESH_TOKEN = process.env.JWT_REFRESH_EXPIRES || "7d";

const REFRESH_DAY = 7;

// Generate Access Token
const GenearateAccessToken = (admin) => {
  return jwt.sign(
    {
      sub: admin._id.toString(),
      name: admin.name,
      email: admin.email,
      role: admin.role,
      type: "access",
    },
    process.env.JWT_ADMIN_SECRET_KEY,
    {
      expiresIn: ACCESS_TOKEN,
      issuer: "my-app",
      audience: "my-app-client",
      algorithm: "HS256",
    }
  );
};

// Generate Refresh Token
const GenerateRefreashToken = (admin) => {
  return jwt.sign(
    {
      sub: admin._id.toString(),
      role: admin.role,
      jti: crypto.randomUUID(),
      type: "refresh",
    },
    process.env.JWT_REFRESH_SECRET_KEY,
    {
      expiresIn: REFRESH_TOKEN,
      issuer: "my-app",
      audience: "my-app-client",
      algorithm: "HS256",
    }
  );
};

// Hash Refresh Token
const HashToken = (token) => {
  return crypto.createHash("sha256").update(token).digest("hex");
};

// Cookie Options
const RefreshCookieOption = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict",
  path: "/admin",
  maxAge: REFRESH_DAY * 24 * 60 * 60 * 1000,
});

// Refresh Token Expiry
const getRefreshExpiry = () => {
  return new Date(Date.now() + REFRESH_DAY * 24 * 60 * 60 * 1000);
};

module.exports = {
  GenearateAccessToken,
  GenerateRefreashToken,
  HashToken,
  RefreshCookieOption,
  getRefreshExpiry,
};
