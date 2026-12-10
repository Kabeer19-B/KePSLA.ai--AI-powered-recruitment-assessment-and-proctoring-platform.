import express from "express";
import {
  authUser,
  getUserProfile,
  logoutUser,
  updateUserProfile,
  createCandidate,
  listCandidates,
  updateCandidate,
  deleteCandidate,
  generateCandidateCredentials,
  generateAllCandidateCredentials,
  refreshUser,
  registerRecruiter,
  previewCandidateImport,
  importCandidates,
} from "../controllers/userController.js";
import { protect } from "../middleware/authMiddleware.js";
import { requireRole } from "../middleware/roleMiddleware.js";
import { loginLimiter } from "../middleware/rateLimiters.js";
import candidateUpload from "../middleware/candidateUpload.js";
import validateUploadedDocument from "../middleware/validateUploadedDocument.js";
const userRoutes = express.Router();
// Public registration is intentionally disabled. The preconfigured admin creates candidates.
userRoutes.post("/auth", loginLimiter, authUser);
userRoutes.post("/recruiters/register", loginLimiter, registerRecruiter);
userRoutes.post("/logout", protect, logoutUser);
userRoutes.post("/refresh", refreshUser);
userRoutes.post("/candidates", protect, requireRole("admin", "recruiter"), createCandidate);
userRoutes.post("/candidates/import/preview", protect, requireRole("admin", "recruiter"), candidateUpload.single("document"), validateUploadedDocument, previewCandidateImport);
userRoutes.post("/candidates/import", protect, requireRole("admin", "recruiter"), importCandidates);
userRoutes.get("/candidates", protect, requireRole("admin", "recruiter"), listCandidates);
userRoutes.put("/candidates/:candidateId", protect, requireRole("admin", "recruiter"), updateCandidate);
userRoutes.delete("/candidates/:candidateId", protect, requireRole("admin", "recruiter"), deleteCandidate);
userRoutes.post("/candidates/:candidateId/credentials", protect, requireRole("admin", "recruiter"), generateCandidateCredentials);
userRoutes.post("/candidates/credentials/regenerate-all", protect, requireRole("admin", "recruiter"), generateAllCandidateCredentials);
// protecting profile route using auth middleware protect
userRoutes
  .route("/profile")
  .get(protect, getUserProfile)
  .put(protect, updateUserProfile);

export default userRoutes;
