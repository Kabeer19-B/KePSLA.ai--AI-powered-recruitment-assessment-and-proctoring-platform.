import asyncHandler from "express-async-handler";
import Exam from "../models/examModel.js";
import Question from "../models/quesModel.js";
import ExamAttempt from "../models/examAttemptModel.js";

const candidateExam = async (examId, userId) => Exam.findOne({ examId, assignedCandidates: userId, published: true });
const isAttemptExpired = (attempt, now = new Date()) => attempt?.status === "in_progress" && attempt.expiresAt && now >= new Date(attempt.expiresAt);

const serializeAttempt = async (attempt) => {
  const mcqs = await Question.find({ examId: attempt.examId }).select("question options.optionText options._id ansmarks");
  return {
    attemptId: attempt._id,
    examId: attempt.examId,
    status: attempt.status,
    startedAt: attempt.startedAt,
    expiresAt: attempt.expiresAt,
    answers: Object.fromEntries(attempt.answers || []),
    questions: mcqs,
  };
};

const startAttempt = asyncHandler(async (req, res) => {
  const verification = req.body.verification || {};
  const exam = await candidateExam(req.params.examId, req.user._id);
  if (!exam) { res.status(403); throw new Error("Exam is not assigned, published, or available"); }
  const now = new Date();
  if (now < exam.liveDate || now > exam.deadDate) { res.status(400); throw new Error("Exam is outside its scheduled window"); }
  let attempt = await ExamAttempt.findOne({ examId: exam.examId, candidateId: req.user._id });
  if (!attempt) {
    const requiredChecks = ["camera", "microphone", "speaker", "screen", "internet", "consent"];
    if (!requiredChecks.every((check) => verification[check] === true)) {
      res.status(400);
      throw new Error("Complete all pre-exam verification checks before starting");
    }
    attempt = await ExamAttempt.create({ examId: exam.examId, candidateId: req.user._id, startedAt: now, expiresAt: new Date(now.getTime() + exam.duration * 60 * 1000), verification });
  }
  if (isAttemptExpired(attempt)) {
    attempt.status = "submitted"; attempt.submittedAt = new Date(); await attempt.save();
  }
  res.status(200).json(await serializeAttempt(attempt));
});

const saveAnswer = asyncHandler(async (req, res) => {
  const attempt = await ExamAttempt.findOne({ _id: req.params.attemptId, candidateId: req.user._id });
  if (!attempt || attempt.status !== "in_progress") { res.status(403); throw new Error("Attempt is locked"); }
  if (isAttemptExpired(attempt)) { attempt.status = "submitted"; attempt.submittedAt = new Date(); await attempt.save(); res.status(409); throw new Error("Exam time has expired"); }
  const { questionId, optionId } = req.body;
  const question = await Question.findOne({ _id: questionId, examId: attempt.examId });
  if (!question) { res.status(404); throw new Error("Question not found"); }
  if (!question.options.some((option) => option._id.toString() === optionId)) { res.status(400); throw new Error("Invalid answer"); }
  attempt.answers.set(questionId, optionId);
  await attempt.save();
  res.status(200).json({ saved: true, expiresAt: attempt.expiresAt });
});

const submitAttempt = asyncHandler(async (req, res) => {
  const attempt = await ExamAttempt.findOne({ _id: req.params.attemptId, candidateId: req.user._id });
  if (!attempt) { res.status(404); throw new Error("Attempt not found"); }
  if (attempt.status === "submitted") return res.status(200).json({ submitted: true, submittedAt: attempt.submittedAt });
  if (isAttemptExpired(attempt)) { attempt.status = "submitted"; attempt.submittedAt = new Date(); await attempt.save(); res.status(409); throw new Error("Exam time has expired"); }
  const questions = await Question.find({ examId: attempt.examId });
  let score = 0;
  for (const question of questions) {
    const answer = attempt.answers.get(question._id.toString());
    const correct = question.options.find((option) => option.isCorrect);
    if (answer && correct && answer === correct._id.toString()) score += question.ansmarks || 1;
  }
  attempt.score = score;
  attempt.status = "submitted";
  attempt.submittedAt = new Date();
  await attempt.save();
  res.status(200).json({ submitted: true, score, submittedAt: attempt.submittedAt });
});

export { startAttempt, saveAnswer, submitAttempt, isAttemptExpired };
