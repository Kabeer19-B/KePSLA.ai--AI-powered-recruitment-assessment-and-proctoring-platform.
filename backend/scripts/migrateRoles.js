import dotenv from "dotenv";
import connectDB from "../config/db.js";
import User from "../models/userModel.js";

dotenv.config();

const migrateRoles = async () => {
  await connectDB();
  const legacyTeachers = await User.find({ role: "teacher" }).select("email");
  const legacyStudents = await User.countDocuments({ role: "student" });
  const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase();

  if (legacyTeachers.length > 1 || (legacyTeachers.length === 1 && legacyTeachers[0].email.toLowerCase() !== adminEmail)) {
    throw new Error("Role migration stopped: legacy teacher accounts are ambiguous. Review them before migrating.");
  }

  if (legacyTeachers.length === 1) {
    await User.updateOne({ _id: legacyTeachers[0]._id }, { $set: { role: "admin" } });
  }
  if (legacyStudents) {
    await User.updateMany({ role: "student" }, { $set: { role: "candidate" } });
  }
  console.log(`Role migration complete: ${legacyStudents} students converted; ${legacyTeachers.length} teacher converted.`);
  await User.db.close();
};

migrateRoles().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
