const mongoose = require("mongoose");
const adminSchema = new mongoose.Schema(
  {
    name: {
      type: String,
    },
    email: {
      type: String,
    },
    password: {
      type: String,
    },
    role: {
      type: String,
      enum: ["admin", "employee"],
      default: "admin",
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    RefreshTokenHash: {
      type: String,
      default: null,
      select: false,
    },
    RefreshTokenExpiresAt: {
      type: Date,
      default: null,
    },
    lastLogin: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);
const ModelSchema = mongoose.model("admin", adminSchema);
module.exports = ModelSchema;
