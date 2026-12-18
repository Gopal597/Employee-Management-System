
const express = require("express");
const Route = express.Router();

const Admincontroller = require("../controller/admin.controller");
const Middleman = require("../middleware/auth");

const validation = require("../validation/index");
const EmployeeValidation = require("../validation/employee.validation");

Route.post("/register", Admincontroller.AdminRegister);

Route.post("/verify", Admincontroller.VerifyEmail);

Route.put(
  "/updatepass",
  Middleman,
  Admincontroller.UpdatePassword
);

Route.post(
  "/forgatepass/link",
  Admincontroller.ForgatePasswordLink
);

Route.post(
  "/passwordForgate/:id/:token",
  Admincontroller.Forgatepassword
);

Route.post(
  "/login",
  validation.validate(EmployeeValidation.login),
  Admincontroller.AdminLogin
);

Route.post(
  "/create-employee",
  Middleman,
  validation.validate(EmployeeValidation.sighnup),
  Admincontroller.CreateEmployee
);

Route.get(
  "/get-employees",
  Middleman,
  Admincontroller.GetallEmployee
);

Route.delete(
  "/delete-employee/:id",
  Middleman,
  Admincontroller.DeleteEmployeedata
);

Route.post("/refresh-token",Admincontroller.CreateRefreshToken)
module.exports = Route;
