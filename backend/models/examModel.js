import mongoose from "mongoose";
import { v4 as uuidv4 } from "uuid";

const examSchema = mongoose.Schema(
  {
    examName: {
      type: String,
      required: true,
    },
    totalQuestions: {
      type: Number,
      required: true,
    },
    duration: {
      type: Number,
      required: true,
    },
    liveDate: {
      type: Date,
      required: true,
    },
    deadDate: {
      type: Date,
      required: true,
    },
    // Define examId field with UUID generation
    examId: {
      type: String,
      default: uuidv4, // Generate a new UUID for each document
      unique: true, // Ensure uniqueness of UUIDs
    },
    assignedCandidates: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    instructions: { type: String, default: "Read each question carefully before submitting." },
    published: { type: Boolean, default: false },
    publishedAt: { type: Date },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
  },
  {
    timestamps: true,
  }
);

// Covers the dashboard ownership/publication queries and candidate availability lookups.
examSchema.index({ ownerId: 1, published: 1, liveDate: 1, deadDate: 1 });
examSchema.index({ assignedCandidates: 1, published: 1, liveDate: 1, deadDate: 1 });

const Exam = mongoose.model("Exam", examSchema);

export default Exam;
