import dotenv from "dotenv";

dotenv.config();

const env = {
  DATABASE_HOST: process.env.DATABASE_HOST || "localhost",
  DATABASE_PORT: process.env.DATABASE_PORT || "5432",
  DATABASE_USERNAME: process.env.DATABASE_USERNAME || "postgres",
  DATABASE_PASSWORD: process.env.DATABASE_PASSWORD || "postgress",
  DATABASE_NAME: process.env.DATABASE_NAME || "proj_mgmt",
  PORT: process.env.PORT || 3000,
  JWT_SECRET: process.env.JWT_SECRET || "secret_key",
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "7d",
  CLIENT_URL: process.env.CLIENT_URL || "http://localhost:5173",
};

if (!env.JWT_SECRET) {
  throw new Error("JWT_SECRET is missing in .env");
}

export default env;
