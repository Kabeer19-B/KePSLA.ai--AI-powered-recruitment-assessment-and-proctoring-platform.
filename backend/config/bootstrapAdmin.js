import User from "../models/userModel.js";

const ensureSingleAdmin = async () => {
  const legacyCount = await User.countDocuments({ role: { $in: ["student", "teacher"] } });
  if (legacyCount) {
    throw new Error("Legacy roles detected. Run npm run migrate:roles before starting the server.");
  }
  const adminCount = await User.countDocuments({ role: "admin" });
  if (adminCount > 1) throw new Error("Security configuration error: more than one admin account exists");
  if (adminCount === 1) return;

  const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME = "Admin" } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    throw new Error("ADMIN_EMAIL and ADMIN_PASSWORD must be configured for the preconfigured admin");
  }

  await User.create({ name: ADMIN_NAME, email: ADMIN_EMAIL, password: ADMIN_PASSWORD, role: "admin" });
};

export default ensureSingleAdmin;
