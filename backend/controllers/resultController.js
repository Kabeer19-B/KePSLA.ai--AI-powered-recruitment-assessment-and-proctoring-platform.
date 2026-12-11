import asyncHandler from "express-async-handler";
import Result from "../models/resultModel.js";
import Question from "../models/quesModel.js";
import ExamAttempt from "../models/examAttemptModel.js";
import Exam from "../models/examModel.js";
import CheatingLog from "../models/cheatingLogModel.js";
import User from "../models/userModel.js";

// @desc    Save exam result
// @route   POST /api/results
// @access  Private
const saveResult = asyncHandler(async (req, res) => {
  if (!["admin", "recruiter"].includes(req.user.role)) {
    res.status(403);
    throw new Error("Only Admin or Recruiter can access result processing");
  }
  const { examId, attemptId } = req.body;
  const attempt = await ExamAttempt.findOne({ _id: attemptId, examId, status: "submitted" }).lean();
  if (!attempt) {
    res.status(400);
    throw new Error("Results must be generated from a submitted exam attempt");
  }
  if (req.user.role === "recruiter" && !(await Exam.exists({ examId, ownerId: req.user._id }))) { res.status(404); throw new Error("Exam not found"); }
  const existing = await Result.findOne({ examId, userId: attempt.candidateId });
  if (existing) return res.status(200).json({ success: true, data: existing, alreadyExists: true });

  // Get all questions for this exam to calculate marks
  const questions = await Question.find({ examId });

  // Calculate marks
  let totalMarks = 0;
  let correctAnswers = 0;

  for (const question of questions) {
    const userAnswer = attempt.answers.get(question._id.toString());
    if (userAnswer) {
      const correctOption = question.options.find((opt) => opt.isCorrect);
      if (correctOption && correctOption._id.toString() === userAnswer) {
        totalMarks += question.ansmarks || 1;
        correctAnswers++;
      }
    }
  }

  // Calculate percentage
  const totalQuestions = questions.length;
  const percentage =
    totalQuestions > 0 ? (correctAnswers / totalQuestions) * 100 : 0;

  const result = await Result.create({
    examId,
    userId: attempt.candidateId,
    answers: attempt.answers,
    totalMarks,
    percentage,
    showToCandidate: false, // Admin controls candidate visibility
  });

  res.status(201).json({
    success: true,
    data: result,
  });
});

// @desc    Get results for a specific exam (for admins)
// @route   GET /api/results/exam/:examId
// @access  Private
const getResultsByExamId = asyncHandler(async (req, res) => {
  const { examId } = req.params;
  if (req.user.role === "recruiter" && !(await Exam.exists({ examId, ownerId: req.user._id }))) { res.status(404); throw new Error("Exam not found"); }

  // Get MCQ results
  const results = await Result.find({ examId })
    .populate("userId", "name email")
    .sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    data: results,
  });
});

// @desc    Get results for current user
// @route   GET /api/results/user
// @access  Private
const getUserResults = asyncHandler(async (req, res) => {
  const results = await Result.find({
    userId: req.user._id,
    showToCandidate: true, // Only show results that are marked as visible
  }).sort({
    createdAt: -1,
  });

  res.status(200).json({
    success: true,
    data: results,
  });
});

// @desc    Toggle showToCandidate for a result
// @route   PUT /api/results/:resultId/toggle-visibility
// @access  Private (Admin only)
const toggleResultVisibility = asyncHandler(async (req, res) => {
  const { resultId } = req.params;

  const result = await Result.findById(resultId);
  if (!result) {
    res.status(404);
    throw new Error("Result not found");
  }
  if (req.user.role === "recruiter" && !(await Exam.exists({ examId: result.examId, ownerId: req.user._id }))) {
    res.status(404);
    throw new Error("Result not found");
  }

  result.showToCandidate = !result.showToCandidate;
  await result.save();

  res.status(200).json({
    success: true,
    data: result,
  });
});

// @desc    Get all results (for admins)
// @route   GET /api/results/all
// @access  Private (Admin only)
const getAllResults = asyncHandler(async (req, res) => {
  // Check if user is an admin
  if (req.user.role !== "admin") {
    res.status(403);
    throw new Error("Not authorized to view all results");
  }

  const results = await Result.find()
    .populate("userId", "name email")
    .sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    data: results,
  });
});

const serializeHiringAttempt = async (attempt) => {
  const [candidate, exam, questions, log] = await Promise.all([
    User.findById(attempt.candidateId).select("name email").lean(),
    Exam.findOne({ examId: attempt.examId }).select("examId examName").lean(),
    Question.find({ examId: attempt.examId }).select("question ansmarks options").lean(),
    CheatingLog.findOne({ attemptId: attempt._id }).select("events").lean(),
  ]);
  const totalMarks = questions.reduce((sum, question) => sum + (question.ansmarks || 1), 0);
  const percentage = totalMarks ? Math.round(((attempt.score || 0) / totalMarks) * 10000) / 100 : 0;
  return { attemptId: attempt._id, examId: attempt.examId, candidate, exam: exam || { examId: attempt.examId, examName: `Archived exam (${attempt.examId})` }, score: attempt.score || 0, totalMarks, percentage, submittedAt: attempt.submittedAt, hiringStatus: attempt.hiringStatus, adminNotes: attempt.adminNotes, decisionHistory: attempt.decisionHistory || [], proctoringEvents: log?.events || [] };
};

const getHiringResults = asyncHandler(async (req, res) => {
  const ownedExamIds = req.user.role === "recruiter" ? (await Exam.find({ ownerId: req.user._id }).select("examId").lean()).map((exam) => exam.examId) : null;
  const attempts = await ExamAttempt.find({ status: "submitted", ...(ownedExamIds ? { examId: { $in: ownedExamIds } } : {}) }).sort({ submittedAt: -1 }).lean();
  const data = await Promise.all(attempts.map(serializeHiringAttempt));
  res.json({ success: true, data });
});

const getHiringAttempt = asyncHandler(async (req, res) => {
  const attempt = await ExamAttempt.findOne({ _id: req.params.attemptId, status: "submitted" });
  if (!attempt) { res.status(404); throw new Error("Submitted attempt not found"); }
  if (req.user.role === "recruiter" && !(await Exam.exists({ examId: attempt.examId, ownerId: req.user._id }))) { res.status(404); throw new Error("Submitted attempt not found"); }
  const questions = await Question.find({ examId: attempt.examId }).select("question ansmarks options").lean();
  const answers = questions.map((question) => { const selectedId = attempt.answers?.get?.(String(question._id)) || attempt.answers?.[String(question._id)]; const selected = question.options.find((option) => String(option._id) === String(selectedId)); const correct = question.options.find((option) => option.isCorrect); return { questionId: question._id, question: question.question, answer: selected?.optionText || null, correctAnswer: correct?.optionText || null, isCorrect: Boolean(selected && correct && String(selected._id) === String(correct._id)), marks: question.ansmarks || 1 }; });
  res.json({ success: true, data: { ...(await serializeHiringAttempt(attempt)), answers } });
});

const updateHiringDecision = asyncHandler(async (req, res) => {
  const { status, notes = "" } = req.body;
  if (!["Selected", "Rejected", "On Hold"].includes(status)) { res.status(400); throw new Error("Invalid hiring status"); }
  const attempt = await ExamAttempt.findOne({ _id: req.params.attemptId, status: "submitted" });
  if (!attempt) { res.status(404); throw new Error("Submitted attempt not found"); }
  if (req.user.role === "recruiter" && !(await Exam.exists({ examId: attempt.examId, ownerId: req.user._id }))) { res.status(404); throw new Error("Submitted attempt not found"); }
  attempt.hiringStatus = status; attempt.adminNotes = String(notes).slice(0, 5000); attempt.decisionHistory.push({ status, notes: attempt.adminNotes, decidedBy: req.user._id, decidedAt: new Date() }); await attempt.save();
  res.json({ success: true, data: await serializeHiringAttempt(attempt) });
});

const downloadHiringReport = asyncHandler(async (req, res) => {
  const reportAttempt = await ExamAttempt.findOne({ _id: req.params.attemptId, status: "submitted" }).select("examId").lean();
  if (!reportAttempt || (req.user.role === "recruiter" && !(await Exam.exists({ examId: reportAttempt.examId, ownerId: req.user._id })))) { res.status(404); throw new Error("Submitted attempt not found"); }
  const detail = await getHiringAttemptData(req.params.attemptId);
  const lines = [`Candidate: ${detail.candidate.name}`, `Email: ${detail.candidate.email}`, `Exam: ${detail.exam.examName}`, `Score: ${detail.score}/${detail.totalMarks}`, `Percentage: ${detail.percentage}%`, `Hiring status: ${detail.hiringStatus}`, `Submitted: ${detail.submittedAt}`, "", ...detail.answers.map((answer, index) => `${index + 1}. ${answer.question} | Answer: ${answer.answer || "Not answered"} | Correct: ${answer.correctAnswer}`)];
  const pdf = simplePdf(lines); res.set({ "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="candidate-${req.params.attemptId}.pdf"` }); res.send(pdf);
});

async function getHiringAttemptData(attemptId) { const attempt = await ExamAttempt.findOne({ _id: attemptId, status: "submitted" }); if (!attempt) throw new Error("Submitted attempt not found"); const response = await getHiringAttempt.__data(attempt); return response; }
getHiringAttempt.__data = async (attempt) => { const detail = await serializeHiringAttempt(attempt); const questions = await Question.find({ examId: attempt.examId }).select("question options").lean(); detail.answers = questions.map((question) => { const selectedId = attempt.answers?.get?.(String(question._id)); const selected = question.options.find((option) => String(option._id) === String(selectedId)); const correct = question.options.find((option) => option.isCorrect); return { question: question.question, answer: selected?.optionText, correctAnswer: correct?.optionText }; }); return detail; };
function simplePdf(lines) { const esc = (value) => String(value).replace(/([\\()])/g, "\\$1").slice(0, 110); const stream = ["BT", "/F1 10 Tf", "50 780 Td", ...lines.flatMap((line) => [`(${esc(line)}) Tj`, "0 -14 Td"]), "ET"].join("\n"); const objects = [`1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj`, `2 0 obj<< /Type /Pages /Kids [3 0 R] /Count 1 >>endobj`, `3 0 obj<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>endobj`, `4 0 obj<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>endobj`, `5 0 obj<< /Length ${stream.length} >>stream\n${stream}\nendstream endobj`]; let pdf = "%PDF-1.4\n"; const offsets = [0]; objects.forEach((object) => { offsets.push(pdf.length); pdf += `${object}\n`; }); const xref = pdf.length; pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n `).join("\n")}\ntrailer<< /Size ${objects.length + 1 } /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`; return Buffer.from(pdf); }

export {
  saveResult,
  getResultsByExamId,
  getUserResults,
  toggleResultVisibility,
  getAllResults,
  getHiringResults,
  getHiringAttempt,
  updateHiringDecision,
  downloadHiringReport,
};
