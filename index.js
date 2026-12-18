
require("dotenv").config();

const app = require("./app");
const logger = require("./src/utils/logger");
const dbconnection = require("./src/config/dbcon");

const port = process.env.PORT || 3000;

const StartServer = async () => {
  try {
    await dbconnection();

    app.listen(port, () => {
      logger.info(`Server is connected on port ${port}`);
    });

  } catch (error) {
    logger.error(error);
    process.exit(1);
  }
};

StartServer();
