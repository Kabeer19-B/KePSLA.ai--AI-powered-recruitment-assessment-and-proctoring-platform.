import mongoose from "mongoose";

const attemptSchema = new mongoose.Schema({
  examId: { type: String, required: true },
  candidateId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  answers: { type: Map, of: String, default: {} },
  status: { type: String, enum: ["in_progress", "submitted"], default: "in_progress" },
  startedAt: { type: Date, required: true },
  expiresAt: { type: Date, required: true },
  submittedAt: { type: Date },
  score: { type: Number, default: 0 },
  hiringStatus: { type: String, enum: ["On Hold", "Selected", "Rejected"], default: "On Hold" },
  adminNotes: { type: String, default: "", maxlength: 5000 },
  decisionHistory: [{ status: { type: String, enum: ["On Hold", "Selected", "Rejected"] }, notes: String, decidedAt: { type: Date, default: Date.now }, decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" } }],
  verification: {
    camera: { type: Boolean, default: false },
    microphone: { type: Boolean, default: false },
    screen: { type: Boolean, default: false },
    fullscreen: { type: Boolean, default: false },
    internet: { type: Boolean, default: false },
    speaker: { type: Boolean, default: false },
    ai: { type: Boolean, default: false },
    consent: { type: Boolean, default: false },
  },
}, { timestamps: true });

attemptSchema.index({ examId: 1, candidateId: 1 }, { unique: true });
attemptSchema.index({ candidateId: 1, status: 1, expiresAt: 1 });
export default mongoose.model("ExamAttempt", attemptSchema);
