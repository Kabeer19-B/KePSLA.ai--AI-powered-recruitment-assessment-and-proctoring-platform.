import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/roleMiddleware.js";
import {
  saveResult,
  getResultsByExamId,
  getUserResults,
  toggleResultVisibility,
  getAllResults,
  getHiringResults,
  getHiringAttempt,
  updateHiringDecision,
  downloadHiringReport,
} from "../controllers/resultController.js";

const resultRoutes = express.Router();

// All routes are protected
resultRoutes.use(protect);

// Save result
resultRoutes.post("/results", requireRole("admin", "recruiter"), saveResult);

// Get all results (for admins)
resultRoutes.get("/results/all", requireRole("admin"), getAllResults);
resultRoutes.get("/results/hiring", requireRole("admin", "recruiter"), getHiringResults);
resultRoutes.get("/results/hiring/:attemptId", requireRole("admin", "recruiter"), getHiringAttempt);
resultRoutes.patch("/results/hiring/:attemptId", requireRole("admin", "recruiter"), updateHiringDecision);
resultRoutes.get("/results/hiring/:attemptId/report", requireRole("admin", "recruiter"), downloadHiringReport);

// Get results for a specific exam (for admins)
resultRoutes.get("/results/exam/:examId", requireRole("admin", "recruiter"), getResultsByExamId);

// Get results for current user
resultRoutes.get("/results/user", getUserResults);

// Toggle result visibility
resultRoutes.put(
  "/results/:resultId/toggle-visibility",
  requireRole("admin"),
  toggleResultVisibility
);

export default resultRoutes;
