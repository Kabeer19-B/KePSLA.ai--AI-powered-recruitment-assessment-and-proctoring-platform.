import asyncHandler from "express-async-handler";
import CheatingLog from "../models/cheatingLogModel.js";
import Exam from "../models/examModel.js";
import ExamAttempt from "../models/examAttemptModel.js";

// @desc Save cheating log data
// @route POST /api/cheatingLogs
// @access Private
const saveCheatingLog = asyncHandler(async (req, res) => {
  const {
    noFaceCount,
    multipleFaceCount,
    cellPhoneCount,
    prohibitedObjectCount,
    examId,
    screenshots,
    attemptId,
  } = req.body;
  if (req.user.role !== "candidate" || !attemptId) {
    res.status(403);
    throw new Error("An active candidate attempt is required");
  }
  const attempt = await ExamAttempt.findOne({ _id: attemptId, candidateId: req.user._id, examId, status: "in_progress" });
  if (!attempt) {
    res.status(403);
    throw new Error("You are not assigned to this exam");
  }

  const safeScreenshots = Array.isArray(screenshots) ? screenshots.slice(0, 5).filter((item) => item && typeof item.url === "string" && /^data:image\/(jpeg|png);base64,/.test(item.url) && item.url.length <= 750000 && typeof item.type === "string") : [];

  const cheatingLog = new CheatingLog({
    noFaceCount,
    multipleFaceCount,
    cellPhoneCount,
    prohibitedObjectCount,
    examId,
    username: req.user.name,
    email: req.user.email,
    attemptId: attempt._id,
    screenshots: safeScreenshots,
  });

  const savedLog = await cheatingLog.save();
  if (savedLog) {
    res.status(201).json(savedLog);
  } else {
    res.status(400);
    throw new Error("Invalid Cheating Log Data");
  }
});

// @desc Get all cheating log data for a specific exam
// @route GET /api/cheatingLogs/:examId
// @access Private
const getCheatingLogsByExamId = asyncHandler(async (req, res) => {
  const examId = req.params.examId;
  if (req.user.role === "recruiter" && !(await Exam.exists({ examId, ownerId: req.user._id }))) { res.status(404); throw new Error("Exam not found"); }
  const cheatingLogs = await CheatingLog.find({ examId });

  res.status(200).json(cheatingLogs);
});

const saveProctorEvents = asyncHandler(async (req, res) => {
  const attempt = await ExamAttempt.findOne({ _id: req.params.attemptId, candidateId: req.user._id });
  if (!attempt) { res.status(404); throw new Error("Exam attempt not found"); }
  if (attempt.status !== "in_progress") { res.status(409); throw new Error("Exam attempt is locked"); }
  const incoming = Array.isArray(req.body.events) ? req.body.events.slice(0, 20) : [];
  if (incoming.some((event) => !event || typeof event !== "object" || typeof event.type !== "string")) {
    res.status(400);
    throw new Error("Invalid proctoring event payload");
  }
  if (!incoming.length) return res.status(200).json({ saved: 0 });

  const allowed = new Set(["missing_face", "multiple_faces", "looking_away", "mobile_phone", "suspicious_audio", "monitoring_disconnect", "ai_model_ready", "ai_model_failure", "tab_switch", "window_blur", "window_focus", "fullscreen_exit"]);
  const events = incoming.filter((event) => allowed.has(event.type)).map((event) => ({
    type: event.type,
    confidence: typeof event.confidence === "number" ? Math.max(0, Math.min(1, event.confidence)) : undefined,
    source: ["webcam", "screen", "audio", "system"].includes(event.source) ? event.source : "system",
    detectedAt: new Date(),
    webcamSnapshotUrl: typeof event.webcamSnapshotUrl === "string" && /^data:image\/(jpeg|png);base64,/.test(event.webcamSnapshotUrl) && event.webcamSnapshotUrl.length <= 750000 ? event.webcamSnapshotUrl : undefined,
    screenSnapshotUrl: typeof event.screenSnapshotUrl === "string" && /^data:image\/(jpeg|png);base64,/.test(event.screenSnapshotUrl) && event.screenSnapshotUrl.length <= 750000 ? event.screenSnapshotUrl : undefined,
    metadata: event.metadata && typeof event.metadata === "object" ? event.metadata : undefined,
  }));
  if (!events.length) return res.status(200).json({ saved: 0 });

  const counts = events.reduce((result, event) => {
    const key = { missing_face: "noFaceCount", multiple_faces: "multipleFaceCount", mobile_phone: "cellPhoneCount" }[event.type];
    if (key) result[key] += 1;
    return result;
  }, { noFaceCount: 0, multipleFaceCount: 0, cellPhoneCount: 0 });
  const log = await CheatingLog.findOneAndUpdate(
    { attemptId: attempt._id },
    { $setOnInsert: { examId: attempt.examId, username: req.user.name, email: req.user.email }, $inc: counts, $push: { events } },
    { new: true, upsert: true, setDefaultsOnInsert: true },
  );
  res.status(201).json({ saved: events.length, log });
});

const reviewProctorEvent = asyncHandler(async (req, res) => {
  const classification = ["Concern", "False Positive", "Inconclusive"].includes(req.body.classification)
    ? req.body.classification
    : "Inconclusive";
  const existingLog = await CheatingLog.findOne({ _id: req.params.logId, "events._id": req.params.eventId }).select("examId");
  if (req.user.role === "recruiter" && (!existingLog || !(await Exam.exists({ examId: existingLog.examId, ownerId: req.user._id })))) { res.status(404); throw new Error("Proctoring event not found"); }
  const log = await CheatingLog.findOneAndUpdate(
    { _id: req.params.logId, "events._id": req.params.eventId },
    { $set: { "events.$.reviewed": true, "events.$.classification": classification, "events.$.reviewNotes": String(req.body.reviewNotes || "").slice(0, 1000) } },
    { new: true },
  );
  if (!log) { res.status(404); throw new Error("Proctoring event not found"); }
  res.json(log);
});

export { saveCheatingLog, saveProctorEvents, reviewProctorEvent, getCheatingLogsByExamId };
