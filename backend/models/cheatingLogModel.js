import mongoose from "mongoose";

// Define a schema for the cheating log
const cheatingLogSchema = new mongoose.Schema(
  {
    noFaceCount: { type: Number, default: 0 },
    multipleFaceCount: { type: Number, default: 0 },
    cellPhoneCount: { type: Number, default: 0 },
    prohibitedObjectCount: { type: Number, default: 0 },

    examId: { type: String, required: true },
    attemptId: { type: mongoose.Schema.Types.ObjectId, ref: "ExamAttempt" },
    email: { type: String, required: true },
    username: { type: String, required: true },

    screenshots: [
      {
        url: { type: String, required: true },
        type: {
          type: String,
          enum: ["noFace", "multipleFace", "cellPhone", "prohibitedObject", "lookingAway", "suspiciousAudio", "screen"],
          required: true,
        },
        detectedAt: { type: Date, default: Date.now },
      },
    ],
    events: [
      {
        type: { type: String, enum: ["missing_face", "multiple_faces", "looking_away", "mobile_phone", "suspicious_audio", "monitoring_disconnect", "ai_model_ready", "ai_model_failure", "tab_switch", "window_blur", "window_focus", "fullscreen_exit"], required: true },
        confidence: { type: Number, min: 0, max: 1 },
        source: { type: String, enum: ["webcam", "screen", "audio", "system"], required: true },
        detectedAt: { type: Date, default: Date.now },
        webcamSnapshotUrl: String,
        screenSnapshotUrl: String,
        metadata: mongoose.Schema.Types.Mixed,
        reviewed: { type: Boolean, default: false },
        classification: { type: String, enum: ["Concern", "False Positive", "Inconclusive"] },
        reviewNotes: String,
      },
    ],
  },
  {
    timestamps: true,
  }
);

// Create a model using the schema
const CheatingLog = mongoose.model("CheatingLog", cheatingLogSchema);

export default CheatingLog;
