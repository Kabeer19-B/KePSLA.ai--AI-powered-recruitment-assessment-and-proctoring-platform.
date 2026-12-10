import asyncHandler from "express-async-handler";
import User from "../models/userModel.js";
import Exam from "../models/examModel.js";
import ExamAttempt from "../models/examAttemptModel.js";
import Question from "../models/quesModel.js";
import CheatingLog from "../models/cheatingLogModel.js";

const getMonitoring = asyncHandler(async (req, res) => {
  const examFilter = req.user.role === "recruiter" ? { ownerId: req.user._id } : {};
  const ownedExams = await Exam.find(examFilter).select("examId examName duration assignedCandidates").lean();
  const ownedExamIds = ownedExams.map((exam) => exam.examId);
  const [candidates, exams, attempts] = await Promise.all([
    User.find({ role: "candidate", ...(req.user.role === "recruiter" ? { ownerId: req.user._id } : {}) }).select("_id name email isActive").lean(),
    Promise.resolve(ownedExams),
    ExamAttempt.find({ ...(req.user.role === "recruiter" ? { examId: { $in: ownedExamIds } } : {}) }).select("examId candidateId status startedAt expiresAt submittedAt score answers verification").lean(),
  ]);
  const attemptIds = attempts.map((attempt) => attempt._id);
  const logs = await CheatingLog.find({ attemptId: { $in: attemptIds } }).select("attemptId events").lean();
  const logMap = new Map(logs.map((log) => [String(log.attemptId), log]));
  const counts = await Question.aggregate([{ $match: { examId: { $in: ownedExamIds } } }, { $group: { _id: "$examId", mcq: { $sum: 1 } } }]);
  const questionCounts = counts.map((item) => [item._id, { mcq: item.mcq }]);
  const countMap = new Map(questionCounts);
  const attemptMap = new Map(attempts.map((attempt) => [`${attempt.examId}:${attempt.candidateId}`, attempt]));
  const rows = [];
  for (const candidate of candidates) for (const exam of exams.filter((item) => item.assignedCandidates?.some((id) => String(id) === String(candidate._id)))) {
    const attempt = attemptMap.get(`${exam.examId}:${candidate._id}`); const counts = countMap.get(exam.examId) || { mcq: 0 }; const log = attempt && logMap.get(String(attempt._id));
    const expired = attempt?.status === "in_progress" && new Date(attempt.expiresAt) <= new Date();
    const latestEvents = (log?.events || []).sort((a, b) => new Date(b.detectedAt) - new Date(a.detectedAt)).slice(0, 5).map((event) => ({ type: event.type, detectedAt: event.detectedAt, confidence: event.confidence, reviewed: event.reviewed, webcamSnapshotUrl: event.webcamSnapshotUrl, screenSnapshotUrl: event.screenSnapshotUrl }));
    rows.push({ candidate: { _id: candidate._id, name: candidate.name, email: candidate.email, isActive: candidate.isActive }, exam: { examId: exam.examId, examName: exam.examName, duration: exam.duration }, attempt: attempt ? { attemptId: attempt._id, status: expired ? "expired" : attempt.status, startedAt: attempt.startedAt, expiresAt: attempt.expiresAt, submittedAt: attempt.submittedAt, score: attempt.score, answeredMcq: attempt.answers ? Object.keys(attempt.answers).length : 0, totalMcq: counts.mcq, verification: attempt.verification } : { status: "not_started", answeredMcq: 0, totalMcq: counts.mcq }, monitoring: { webcam: Boolean(attempt?.verification?.camera), microphone: Boolean(attempt?.verification?.microphone), screen: Boolean(attempt?.verification?.screen), latestDisconnect: log?.events?.filter((event) => event.type === "monitoring_disconnect").sort((a, b) => new Date(b.detectedAt) - new Date(a.detectedAt))[0]?.detectedAt || null }, flags: { total: log?.events?.length || 0, pending: log?.events?.filter((event) => !event.reviewed).length || 0, latest: latestEvents } });
  }
  const mcqRows = rows.map((row) => {
    const { submittedCoding, totalCoding, ...mcqAttempt } = row.attempt;
    return { ...row, attempt: mcqAttempt };
  });
  res.json(mcqRows);
});

export { getMonitoring };
