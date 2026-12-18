const mongoose = require("mongoose");
const logger = require("../utils/logger");
const dns = require("dns");
dns.setServers(["8.8.8.8", "8.8.4.4"]);
const Dbconnection = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URL);
    logger.info("Database is connected");
  } catch (error) {
    logger.error(error);
  }
};
module.exports = Dbconnection;
