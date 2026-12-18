jest.mock("../src/utils/sendMail", () => jest.fn());

const request = require("supertest");
const bcrypt = require("bcryptjs");
const app = require("../app");

const Admin = require("../src/models/admin.model");
const VerifiedMail = require("../src/utils/sendMail");

const adminData = {
  name: "Test Admin",
  email: "admin@gmail.com",
  password: "Admin@123",
  isVerified: true,
};

// Create Admin in MongoDB Memory Server
const createAdmin = async (isVerified = true) => {
  const hashedPassword = await bcrypt.hash(adminData.password, 10);

  return await Admin.create({
    name: adminData.name,
    email: adminData.email,
    password: hashedPassword,
    isVerified,
  });
};

describe("Admin Login API Testing", () => {

  test("Should return 400 when email and password are missing", async () => {
    const response = await request(app)
      .post("/admin/login")
      .send({});

    expect(response.statusCode).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.errors).toHaveLength(2);
  });

  test("Should return 401 when admin does not exist", async () => {
    const response = await request(app)
      .post("/admin/login")
      .send({
        email: "unknown@gmail.com",
        password: "Admin@123",
      });

    expect(response.statusCode).toBe(401);
    expect(response.body.success).toBe(false);
  });

  test("Should return 401 when password is incorrect", async () => {
    await createAdmin();

    const response = await request(app)
      .post("/admin/login")
      .send({
        email: adminData.email,
        password: "Wrong@123",
      });

    expect(response.statusCode).toBe(401);
    expect(response.body.success).toBe(false);
  });

  test("Should return 403 when admin email is not verified", async () => {
    await createAdmin(false);

    const response = await request(app)
      .post("/admin/login")
      .send({
        email: adminData.email,
        password: adminData.password,
      });

    expect(response.statusCode).toBe(403);
    expect(response.body.success).toBe(false);
  });

  test("Should login successfully with correct credentials", async () => {
    await createAdmin();

    const response = await request(app)
      .post("/admin/login")
      .send({
        email: adminData.email,
        password: adminData.password,
      });

    expect(response.statusCode).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.AccessToken).toBeDefined();
  });

});
describe("Admin Registration API Testing", () => {

  test("Should return 400 when registration fields are missing", async () => {
    const response = await request(app)
      .post("/admin/register")
      .send({});

    expect(response.statusCode).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe("All fields are required");
  });

  test("Should return 400 when admin already exists", async () => {
    await Admin.create({
      name: "Existing Admin",
      email: "admin@gmail.com",
      password: "hashedpassword",
    });

    const response = await request(app)
      .post("/admin/register")
      .send({
        name: "Test Admin",
        email: "admin@gmail.com",
        password: "Admin@123",
      });

    expect(response.statusCode).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.message).toBe("Admin already exists");
  });

  test("Should register admin successfully", async () => {
    const response = await request(app)
      .post("/admin/register")
      .send({
        name: "New Admin",
        email: "newadmin@gmail.com",
        password: "Admin@123",
      });

    expect(response.statusCode).toBe(201);
    expect(response.body.success).toBe(true);

    expect(response.body.message).toBe(
      "Admin registered successfully and OTP sent for email verification"
    );

    expect(response.body.data.password).toBeUndefined();

    expect(VerifiedMail).toHaveBeenCalledTimes(1);
  });

  test("Should hash admin password before saving", async () => {
    await request(app)
      .post("/admin/register")
      .send({
        name: "Hash Admin",
        email: "hashadmin@gmail.com",
        password: "Admin@123",
      });

    const admin = await Admin.findOne({
      email: "hashadmin@gmail.com",
    }).select("+password");

    expect(admin).not.toBeNull();

    expect(admin.password).not.toBe("Admin@123");

    const isMatch = await bcrypt.compare(
      "Admin@123",
      admin.password
    );

    expect(isMatch).toBe(true);
  });

});