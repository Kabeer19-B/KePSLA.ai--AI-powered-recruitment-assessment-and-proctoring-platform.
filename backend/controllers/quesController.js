import asyncHandler from "express-async-handler";
import Question from "../models/quesModel.js";
import Exam from "../models/examModel.js";
import { extractQuestionPaper } from "../services/questionPaperImportService.js";

const getQuestionsByExamId = asyncHandler(async (req, res) => {
  const { examId } = req.params;
  console.log("Question Exam id ", examId);

  if (!examId) {
    return res.status(400).json({ error: "examId is missing or invalid" });
  }
  if (req.user.role === "recruiter" && !(await Exam.exists({ examId, ownerId: req.user._id }))) { res.status(404); throw new Error("Exam not found"); }
  if (req.user.role === "candidate" && !(await Exam.exists({ examId, assignedCandidates: req.user._id, published: true, liveDate: { $lte: new Date() }, deadDate: { $gte: new Date() } }))) {
    res.status(403);
    throw new Error("You are not assigned to this exam");
  }

  let questions = await Question.find({ examId });
  if (req.user.role === "candidate") {
    questions = questions.map((item) => {
      const question = item.toObject();
      question.options = question.options.map(({ optionText, _id }) => ({ optionText, _id }));
      return question;
    });
  }
  console.log("Question Exam  ", questions);

  res.status(200).json(questions);
});

const createQuestion = asyncHandler(async (req, res) => {
  const { question, options, examId, ansmarks } = req.body;

  if (!examId) {
    return res.status(400).json({ error: "examId is missing or invalid" });
  }
  if (req.user.role === "recruiter" && !(await Exam.exists({ examId, ownerId: req.user._id }))) { res.status(404); throw new Error("Exam not found"); }

  const newQuestion = new Question({
    question,
    options,
    examId,
    ansmarks,
  });

  const createdQuestion = await newQuestion.save();

  if (createdQuestion) {
    res.status(201).json(createdQuestion);
  } else {
    res.status(400);
    throw new Error("Invalid Question Data");
  }
});

const updateQuestion = asyncHandler(async (req, res) => {
  if (req.user.role === "recruiter" && !(await Exam.exists({ examId: req.body.examId, ownerId: req.user._id }))) { res.status(404); throw new Error("Exam not found"); }
  const question = await Question.findOneAndUpdate({ _id: req.params.questionId, examId: req.body.examId }, { question: req.body.question, options: req.body.options, ansmarks: req.body.ansmarks }, { new: true, runValidators: true });
  if (!question) { res.status(404); throw new Error("Question not found"); }
  res.status(200).json(question);
});

const deleteQuestion = asyncHandler(async (req, res) => {
  const existing = await Question.findById(req.params.questionId);
  if (req.user.role === "recruiter" && (!existing || !(await Exam.exists({ examId: existing.examId, ownerId: req.user._id })))) { res.status(404); throw new Error("Question not found"); }
  const question = await Question.findByIdAndDelete(req.params.questionId);
  if (!question) { res.status(404); throw new Error("Question not found"); }
  res.status(200).json({ message: "Question deleted" });
});

const ownedExam = (req, examId) => Exam.findOne({ examId, ...(req.user.role === "recruiter" ? { ownerId: req.user._id } : {}) });

const previewQuestionPaper = asyncHandler(async (req, res) => {
  if (!req.file) { res.status(400); throw new Error("Upload a DOCX or PDF question paper"); }
  if (!req.body.examId) { res.status(400); throw new Error("examId is required"); }
  if (!(await ownedExam(req, req.body.examId))) { res.status(404); throw new Error("Exam not found"); }
  res.json(await extractQuestionPaper(req.file));
});

const importQuestionPaper = asyncHandler(async (req, res) => {
  const { examId, questions } = req.body;
  if (!examId || !Array.isArray(questions)) { res.status(400); throw new Error("examId and questions are required"); }
  if (!(await ownedExam(req, examId))) { res.status(404); throw new Error("Exam not found"); }
  const valid = questions.filter((item) => item && typeof item.question === "string" && item.question.trim() && Array.isArray(item.options) && item.options.length >= 2 && item.options.every((option) => typeof option.optionText === "string" && option.optionText.trim()) && Number(item.correctIndex) >= 0 && Number(item.correctIndex) < item.options.length);
  if (valid.length !== questions.length) { res.status(400); throw new Error("Every imported question needs text, options and a confirmed correct answer"); }
  const saved = await Question.insertMany(valid.map((item) => ({ question: item.question.trim(), questionNumber: Number(item.questionNumber) || undefined, explanation: typeof item.explanation === "string" ? item.explanation : "", sourceDocumentName: typeof item.sourceDocumentName === "string" ? item.sourceDocumentName : "", ansmarks: Number(item.marks) > 0 ? Number(item.marks) : 1, examId, options: item.options.map((option, index) => ({ optionText: option.optionText.trim(), isCorrect: index === Number(item.correctIndex) })) })));
  res.status(201).json({ imported: saved.length, questions: saved });
});

export { getQuestionsByExamId, createQuestion, updateQuestion, deleteQuestion, previewQuestionPaper, importQuestionPaper };
