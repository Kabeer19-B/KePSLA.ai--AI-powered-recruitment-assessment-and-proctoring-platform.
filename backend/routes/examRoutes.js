import express from "express";

import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/roleMiddleware.js";
import { startAttempt, saveAnswer, submitAttempt } from "../controllers/attemptController.js";
import {
  createExam,
  DeleteExamById,
  getExams,
  assignCandidates,
  updateExam,
  publishExam,
} from "../controllers/examController.js";
import {
  createQuestion,
  getQuestionsByExamId,
  updateQuestion,
  deleteQuestion,
  previewQuestionPaper,
  importQuestionPaper,
} from "../controllers/quesController.js";
import questionPaperUpload from "../middleware/questionPaperUpload.js";
import validateUploadedDocument from "../middleware/validateUploadedDocument.js";
import {
  getCheatingLogsByExamId,
  saveCheatingLog,
  saveProctorEvents,
  reviewProctorEvent,
} from "../controllers/cheatingLogController.js";
import { getMonitoring } from "../controllers/monitoringController.js";
const examRoutes = express.Router();

// protecting Exam route using auth middleware protect /api/users/
examRoutes.route("/exam").get(protect, getExams).post(protect, requireRole("admin", "recruiter"), createExam);
examRoutes.route("/exam/questions").post(protect, requireRole("admin", "recruiter"), createQuestion);
examRoutes.post("/exam/question-paper/preview", protect, requireRole("admin", "recruiter"), questionPaperUpload.single("document"), validateUploadedDocument, previewQuestionPaper);
examRoutes.post("/exam/question-paper/import", protect, requireRole("admin", "recruiter"), importQuestionPaper);
examRoutes.route("/exam/questions/:examId").get(protect, getQuestionsByExamId);
examRoutes.put("/exam/questions/:questionId", protect, requireRole("admin", "recruiter"), updateQuestion);
examRoutes.delete("/exam/questions/:questionId", protect, requireRole("admin", "recruiter"), deleteQuestion);
examRoutes.route("/cheatingLogs/:examId").get(protect, requireRole("admin", "recruiter"), getCheatingLogsByExamId);
examRoutes.route("/cheatingLogs/").post(protect, saveCheatingLog);
examRoutes.post("/attempts/:attemptId/proctor-events", protect, requireRole("candidate"), saveProctorEvents);
examRoutes.patch("/cheatingLogs/:logId/events/:eventId/review", protect, requireRole("admin", "recruiter"), reviewProctorEvent);
examRoutes.get("/monitoring", protect, requireRole("admin", "recruiter"), getMonitoring);
examRoutes.route("/exam/:examId").post(protect, requireRole("admin", "recruiter"), DeleteExamById);
examRoutes.route("/exam/:examId/assign").put(protect, requireRole("admin", "recruiter"), assignCandidates);
examRoutes.route("/exam/:examId").put(protect, requireRole("admin", "recruiter"), updateExam);
examRoutes.route("/exam/:examId/publish").post(protect, requireRole("admin", "recruiter"), publishExam);
examRoutes.post("/exam/:examId/attempts", protect, requireRole("candidate"), startAttempt);
examRoutes.put("/attempts/:attemptId/answers", protect, requireRole("candidate"), saveAnswer);
examRoutes.post("/attempts/:attemptId/submit", protect, requireRole("candidate"), submitAttempt);

export default examRoutes;
