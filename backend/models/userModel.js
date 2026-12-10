import mongoose from "mongoose";
import bcrypt from "bcryptjs";
const userSchema = mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },

    password: {
      type: String,
      required: true,
    },
    role: {
      type: String,
      required: true,
    enum: ["admin", "candidate", "recruiter"],
      default: "candidate",
    },
  companyName: { type: String, trim: true, maxlength: 160 },
  phone: { type: String, trim: true, maxlength: 40 },
  details: { type: mongoose.Schema.Types.Mixed, default: {} },
  ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
    isActive: {
      type: Boolean,
      default: true,
    },
    tokenVersion: { type: Number, default: 0 },
    deactivatedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);
userSchema.index({ role: 1, isActive: 1 });
// Match user entered password to hashed password in database
userSchema.methods.matchPassword = async function (enteredPassword) {
  // this contain User Oject
  return await bcrypt.compare(enteredPassword, this.password);
};

// Encrypt password using bcrypt
userSchema.pre("save", async function (next) {
  // if this user obj is not modified mode next
  // else if user obj is create or modified like during update then hash password
  if (!this.isModified("password")) {
    return next();
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

const User = mongoose.model("User", userSchema);

export default User;
