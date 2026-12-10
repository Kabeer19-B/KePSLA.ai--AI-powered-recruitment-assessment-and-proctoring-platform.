import asyncHandler from "express-async-handler";
import Exam from "./../models/examModel.js";
import User from "../models/userModel.js";

// @desc Get all exams
// @route GET /api/exams
// @access Public
const getExams = asyncHandler(async (req, res) => {
  const now = new Date();
  const filter = req.user.role === "admin" ? {} : req.user.role === "recruiter" ? { ownerId: req.user._id } : { assignedCandidates: req.user._id, published: true, liveDate: { $lte: now }, deadDate: { $gte: now } };
  const exams = await Exam.find(filter).lean();
  res.status(200).json(exams);
});

// @desc Create a new exam
// @route POST /api/exams
// @access Private (admin)
const createExam = asyncHandler(async (req, res) => {
  const { examName, totalQuestions, duration, liveDate, deadDate, instructions, assignedCandidates = [] } = req.body;

  const candidateIds = Array.isArray(assignedCandidates) ? [...new Set(assignedCandidates)] : [];
  if (candidateIds.length) {
    const validCandidates = await User.find({ _id: { $in: candidateIds }, role: "candidate", ...(req.user.role === "recruiter" ? { ownerId: req.user._id } : {}) }).select("_id").lean();
    if (validCandidates.length !== candidateIds.length) { res.status(400); throw new Error("All assigned candidates must belong to your workspace"); }
  }
  const exam = new Exam({
    examName,
    totalQuestions,
    duration,
    liveDate,
    deadDate,
    assignedCandidates: candidateIds,
    instructions,
    createdBy: req.user._id,
    ownerId: req.user.role === "recruiter" ? req.user._id : undefined,
  });

  const createdExam = await exam.save();

  if (createdExam) {
    res.status(201).json(createdExam);
  } else {
    res.status(400);
    throw new Error("Invalid Exam Data");
  }
});

const updateExam = asyncHandler(async (req, res) => {
  const exam = await Exam.findOne({ examId: req.params.examId, ...(req.user.role === "recruiter" ? { ownerId: req.user._id } : {}) });
  if (!exam) { res.status(404); throw new Error("Exam not found"); }
  if (exam.published && req.body.published === false) exam.published = false;
  ["examName", "totalQuestions", "duration", "liveDate", "deadDate", "instructions"].forEach((field) => {
    if (req.body[field] !== undefined) exam[field] = req.body[field];
  });
  await exam.save();
  res.status(200).json(exam);
});

const publishExam = asyncHandler(async (req, res) => {
  const exam = await Exam.findOne({ examId: req.params.examId, ...(req.user.role === "recruiter" ? { ownerId: req.user._id } : {}) });
  if (!exam) { res.status(404); throw new Error("Exam not found"); }
  const mcqCount = await (await import("../models/quesModel.js")).default.countDocuments({ examId: exam.examId });
  if (!mcqCount) { res.status(400); throw new Error("Add at least one MCQ before publishing"); }
  exam.published = true;
  exam.publishedAt = new Date();
  await exam.save();
  res.status(200).json(exam);
});

const assignCandidates = asyncHandler(async (req, res) => {
  const { candidateIds } = req.body;
  if (!Array.isArray(candidateIds)) {
    res.status(400);
    throw new Error("candidateIds must be an array");
  }
  const candidates = await User.find({ _id: { $in: candidateIds }, role: "candidate", ...(req.user.role === "recruiter" ? { ownerId: req.user._id } : {}) }).select("_id");
  if (candidates.length !== candidateIds.length) {
    res.status(400);
    throw new Error("All assigned users must be candidates");
  }
  const exam = await Exam.findOneAndUpdate(
    { examId: req.params.examId, ...(req.user.role === "recruiter" ? { ownerId: req.user._id } : {}) },
    { assignedCandidates: candidateIds },
    { new: true, runValidators: true }
  );
  if (!exam) {
    res.status(404);
    throw new Error("Exam not found");
  }
  res.status(200).json(exam);
});

const DeleteExamById = asyncHandler(async (req, res) => {
  const { examId } = req.params;
  const exam = await Exam.findOneAndDelete({ examId: examId, ...(req.user.role === "recruiter" ? { ownerId: req.user._id } : {}) });
  if (!exam) {
    res.status(404);
    throw new Error("Exam not found");
  }
  console.log("deleted exam", exam);
  res.status(200).json(exam);
});

export { getExams, createExam, updateExam, publishExam, assignCandidates, DeleteExamById };
