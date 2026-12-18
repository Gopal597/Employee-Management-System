
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const cookieParser = require("cookie-parser");

const AdminRoute = require("./src/router/admin.router");
const EmployeeRouter = require("./src/router/employee.router");

const app = express();

// Middleware
app.use(cookieParser());
app.use(cors());
app.use(helmet());
app.use(morgan("dev"));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use("/employee", EmployeeRouter);
app.use("/admin", AdminRoute);

// Export app
module.exports = app;
