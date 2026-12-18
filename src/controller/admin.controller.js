const Admin = require("../models/admin.model");
const Employee = require("../models/employee.model");
const Otp = require("../models/otpmodel");
const transpoter = require("../config/emailconfig");
const VerifiedMail = require("../utils/sendMail");
const logger = require("../utils/logger");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const {
  GenearateAccessToken,
  GenerateRefreashToken,
  HashToken,
  RefreshCookieOption,
  getRefreshExpiry,
} = require("../utils/AuthToken");
class Admincontroller {
  async AdminRegister(req, res) {
    try {
      const { name, email, password } = req.body;
      if (!name || !email || !password) {
        return res.status(400).json({
          success: false,
          message: "All fields are required",
        });
      }

      const emailadmin = await Admin.findOne({
        email: email.trim().toLowerCase(),
      });
      if (emailadmin) {
        return res.status(400).json({
          success: false,
          message: "Admin already exists",
        });
      }

      // const salt = await bcrypt.genSalt(10);
      // this is the different way
      const hashPassword = await bcrypt.hash(password, 10);
      const AdminData = new Admin({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password: hashPassword,
      });

      const data = await AdminData.save();
      await VerifiedMail(req, data);

      logger.info("Admin registered successfully", { adminId: data._id });

      const safeData = data.toObject();
      delete safeData.password;

      return res.status(201).json({
        success: true,
        message:
          "Admin registered successfully and OTP sent for email verification",
        data: safeData,
      });
    } catch (error) {
      logger.error("AdminRegister failed", { error: error.message });
      return res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  }
  async VerifyEmail(req, res) {
    try {
      const { email, otp } = req.body;
      if (!email || !otp) {
        return res.status(400).json({
          success: false,
          message: "All fields are required",
        });
      }
      const EmailAdmin = await Admin.findOne({ email });
      if (!EmailAdmin) {
        return res.status(402).json({
          success: false,
          message: "Admin does not exsits",
        });
      }

      if (EmailAdmin.isVerified) {
        return res.status(402).josn({
          success: false,
          message: "Email is Already Verified",
        });
      }
      const EmailVerification = await Otp.findOne({
        adminId: EmailAdmin._id,
        otp,
      });
      if (!EmailVerification && !EmailAdmin.isVerified) {
        await VerifiedMail(req, EmailAdmin);
        return res.status(402).json({
          success: false,
          message: "Invalid Otp, new Otp sent to ypur email",
        });
      } else if (!EmailVerification) {
        return res.status(400).json({
          success: false,
          messgae: "Invalid Otp",
        });
      }
      const CurrentTime = new Date();
      const ExpireTime = new Date(
        EmailVerification.createdAt.getTime() * 10 * 60 * 1000,
      );
      if (CurrentTime > ExpireTime) {
        await VerifiedMail(req, EmailAdmin);
        return res.status(402).json({
          success: false,
          message: "Otp is Expired, New Otp sent to your Email",
        });
      }
      EmailAdmin.isVerified = true;
      await EmailAdmin.save();
      await Otp.deleteMany({ adminId: EmailAdmin._id });
      return res.status(400).json({
        success: true,
        message: "Email Verified Successfully",
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  }
async AdminLogin(req, res) {
  try {
    const { email, password } = req.body;

    // 1. Validate input
    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }

    // 2. Find Admin
    const admin = await Admin.findOne({
      email: email.trim().toLowerCase(),
    }).select("+password");

    if (!admin) {
      return res.status(401).json({
        success: false,
        message: "Invalid Email or Password",
      });
    }

    // 3. Compare Password
    const matchPass = await bcrypt.compare(
      password,
      admin.password
    );

    if (!matchPass) {
      return res.status(401).json({
        success: false,
        message: "Invalid Email or Password",
      });
    }

    // 4. Check Email Verification
    if (!admin.isVerified) {
      return res.status(403).json({
        success: false,
        message: "Please verify your email",
      });
    }

    // 5. Generate Tokens
    const AccessToken = GenearateAccessToken(admin);
    const RefreshToken = GenerateRefreashToken(admin);

    // 6. Save Refresh Token Hash
    admin.RefreshTokenHash = HashToken(RefreshToken);
    admin.RefreshTokenExpiresAt = getRefreshExpiry();
    admin.lastLogin = new Date();

    await admin.save();

    // 7. Set Refresh Token Cookie
    res.cookie(
      "RefreshToken",
      RefreshToken,
      RefreshCookieOption()
    );

    // 8. Send Response
    return res.status(200).json({
      success: true,
      message: "Admin Login Successfully",
      admin: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        lastLogin: admin.lastLogin,
      },
      AccessToken,
    });

  } catch (error) {
    console.error("Admin Login Error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
}
async CreateRefreshToken(req, res) {
  try {
    // 1. Get Refresh Token from Cookie
    const refreshToken = req.cookies?.RefreshToken;

    if (!refreshToken) {
      return res.status(401).json({
        success: false,
        message: "Refresh token is required",
      });
    }

    // 2. Verify Refresh Token
    let decoded;

    try {
      decoded = jwt.verify(
        refreshToken,
        process.env.JWT_REFRESH_SECRET_KEY,
        {
          algorithms: ["HS256"],
          issuer: "my-app",
          audience: "my-app-client",
        }
      );
    } catch (error) {
      res.clearCookie("RefreshToken", RefreshCookieOption());

      return res.status(401).json({
        success: false,
        message:
          error.name === "TokenExpiredError"
            ? "Refresh token expired. Please login again"
            : "Invalid refresh token",
      });
    }

    // 3. Validate Token Payload
    if (
      decoded.type !== "refresh" ||
      !decoded.sub ||
      !decoded.jti
    ) {
      res.clearCookie("RefreshToken", RefreshCookieOption());

      return res.status(401).json({
        success: false,
        message: "Invalid refresh token",
      });
    }

    // 4. Hash Incoming Refresh Token
    const incomingHash = HashToken(refreshToken);

    // 5. Find Admin
    const admin = await Admin.findOne({
      _id: decoded.sub,
      RefreshTokenHash: incomingHash,
      RefreshTokenExpiresAt: {
        $gt: new Date(),
      },
    }).select("+RefreshTokenHash");

    if (!admin) {
      res.clearCookie("RefreshToken", RefreshCookieOption());

      return res.status(401).json({
        success: false,
        message: "Unauthorized. Please login again",
      });
    }

    // 6. Generate New Tokens
    const newAccessToken = GenearateAccessToken(admin);
    const newRefreshToken = GenerateRefreashToken(admin);

    // 7. Hash New Refresh Token
    const newRefreshTokenHash = HashToken(newRefreshToken);

    // 8. Atomically Replace Old Refresh Token
    const result = await Admin.updateOne(
      {
        _id: admin._id,
        RefreshTokenHash: incomingHash,
        RefreshTokenExpiresAt: {
          $gt: new Date(),
        },
      },
      {
        $set: {
          RefreshTokenHash: newRefreshTokenHash,
          RefreshTokenExpiresAt: getRefreshExpiry(),
        },
      }
    );

    // 9. Check Token Rotation
    if (result.modifiedCount !== 1) {
      res.clearCookie("RefreshToken", RefreshCookieOption());

      return res.status(401).json({
        success: false,
        message: "Refresh token already used or invalid",
      });
    }

    // 10. Set New Refresh Token Cookie
    res.cookie(
      "RefreshToken",
      newRefreshToken,
      RefreshCookieOption()
    );

    // 11. Return New Access Token
    return res.status(200).json({
      success: true,
      message: "Token refreshed successfully",
      accessToken: newAccessToken,
    });

  } catch (error) {
    console.error("Refresh Token Error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
}
  async UpdatePassword(req, res) {
    try {
      const { OldPassword, NewPassword, ConfirmPassword } = req.body;
      if (!OldPassword || !NewPassword || !ConfirmPassword) {
        return res.status(402).json({
          success: false,
          message: "All fields are required",
        });
      }
      if (NewPassword !== ConfirmPassword) {
        return res.status(400).json({
          success: false,
          message: "New password and confirm password are not same ",
        });
      }
      if (!req.admin?.id) {
        logger.error("Unauthorized: Admin context missing");
        return res.status(401).json({
          success: false,
          message: "Unauthorized: Admin context missing",
        });
      }

      const admin = await Admin.findById(req.admin.id);
      if (!admin) {
        return res.status(400).json({
          success: false,
          message: "Admin does not exist",
        });
      }

      const isMatch = await bcrypt.compare(OldPassword, admin.password);
      if (!isMatch) {
        return res.status(402).json({
          success: false,
          message: "Oldpassword is incorect ",
        });
      }
      const isSamepassword = await bcrypt.compare(NewPassword, admin.password);
      if (isSamepassword) {
        return res.status(402).json({
          success: false,
          message: "New passwrod Must be different to Oldpassword",
        });
      }
      const HashPassword = await bcrypt.hash(NewPassword, 10);
      if (!HashPassword) {
        return res.status(400).json({
          success: false,
          message: "Require password must be hashed",
        });
      }
      admin.password = HashPassword;
      const detail = await admin.save();
      return res.status(200).json({
        success: true,
        message: "Password Updated Successfully",
        detail,
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  }
  async ForgatePasswordLink(req, res) {
    try {
      const { email } = req.body;
      if (!email) {
        return res.status(400).json({
          success: false,
          message: "Email must be required",
        });
      }
      const AdminEmail = await Admin.findOne({ email });
      if (!AdminEmail) {
        return res.status(402).json({
          success: false,
          message: "Email does not exsits",
        });
      }
      const secretToken = AdminEmail._id + process.env.JWT_PASSWORD_KEY;
      const ForgatePassToken = jwt.sign(
        {
          adminId: AdminEmail._id,
        },
        secretToken,
        { expiresIn: "20m" },
      );
      const ForgateLink = `${process.env.FRONTEND_HOST}/account/reset-password-confirm/${AdminEmail._id}/${ForgatePassToken}`;
      await transpoter.sendMail({
        from: process.env.EMAIL_FROM,
        to: AdminEmail.email,
        subject: "Forgate Password Link",
        html: `<p>Hello ${AdminEmail.name},</p><p>Please <u><h1 style="background-color: #1410df; color: white;"><a href="${ForgateLink}">Click Here to reset your password</a></h1></u> to reset your password.</p>`,
      });
      return res.status(201).json({
        status: true,
        message: "Password reset email sent. Please check your email.",
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  }
  async Forgatepassword(req, res) {
    try {
      const { password, ConfirmPassword } = req.body;
      const { id, token } = req.params;
      const admin = await Admin.findById(id);
      if (!admin) {
        return res.status(400).json({
          success: false,
          message: "Admin does not found",
        });
      }
      const NewsecretToken = admin._id + process.env.JWT_PASSWORD_KEY;
      const isMatchLink = jwt.verify(token, NewsecretToken);
      if (!isMatchLink) {
        return res.status(402).json({
          success: false,
          message: "Could not match previus Link",
        });
      }

      if (!password || !ConfirmPassword) {
        return res.status(402).json({
          success: false,
          message: "New password and confirm password are must be required",
        });
      }
      if (password !== ConfirmPassword) {
        return res.status(400).json({
          success: false,
          message: "Newpassword and confirm password are not match",
        });
      }
      const passSalt = await bcrypt.genSalt(10);
      const NewHashPassword = await bcrypt.hash(password, passSalt);
      const Updateadmin = await Admin.findById(id);
      Updateadmin.password = NewHashPassword;
      const data = await Updateadmin.save();
      return res.status(200).json({
        success: true,
        message: "Forgate Password Successfully",
        data,
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  }
  async CreateEmployee(req, res) {
    try {
      const { name, email, password, phone } = req.body;
      if (!name || !email || !password || !phone) {
        return res.status(402).json({
          success: false,
          message: "All fileds are required",
        });
      }
      const adminexist = await Employee.findOne({ email });
      if (adminexist) {
        return res.status(402).json({
          success: false,
          message: "Employee already Exsits",
        });
      }
      const randomDigits = Math.floor(10000 + Math.random() * 90000).toString();
      // const tempPass =`${password}${randomDigits}`
      const employeedata = new Employee({
        name,
        email,
        phone,
        password: randomDigits,
      });
      const employeeinfo = await employeedata.save();
      return res.status(200).json({
        success: true,
        message: "Employee created Successfully",
        employee: {
          id: employeeinfo._id,
          name: employeeinfo.name,
          email: employeeinfo.email,
          phone: employeeinfo.phone,
        },
        TemporaryPass: randomDigits,
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  }
  async GetallEmployee(req, res) {
    try {
      const getall = await Employee.find();
      // logger.info(getall);
      return res.status(200).json({
        success: true,
        message: "Getall Employee data Successfully",
        total: getall.length,
        getall,
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  }
  async DeleteEmployeedata(req, res) {
    try {
      const { email } = req.body;
      const employee = await Employee.findOne({ email });
      const id = req.params.id;
      const deletedata = await Employee.findByIdAndDelete(id);
      return res.status(200).json({
        success: true,
        message: `Delete  ${employee.email}  data Successfully`,
        deletedata,
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  }
}
module.exports = new Admincontroller();
