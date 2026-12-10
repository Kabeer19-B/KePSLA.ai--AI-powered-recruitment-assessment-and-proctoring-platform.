import asyncHandler from "express-async-handler";
import User from "./../models/userModel.js";
import generateToken from "../utils/generateToken.js";
import crypto from "crypto";
import Exam from "../models/examModel.js";
import jwt from "jsonwebtoken";
import RefreshSession from "../models/refreshSessionModel.js";
import { hashToken } from "../utils/tokenSecurity.js";
import { extractCandidates } from "../services/candidateImportService.js";

const authUser = asyncHandler(async (req, res) => {
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const { password } = req.body;
  const escapedEmail = email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const user = await User.findOne({ email: { $regex: `^${escapedEmail}$`, $options: "i" } });

  if (user && user.isActive && (await user.matchPassword(password))) {
    await generateToken(res, user);

    res.status(201).json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      message: "User Successfully login with role: " + user.role,
    });
  } else {
    res.status(401);
    throw new Error("Invalid User email or password ");
  }
});

const registerUser = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  const userExist = await User.findOne({ email });

  if (userExist) {
    res.status(400);
    throw new Error("User Already Exists");
  }

  const user = await User.create({
    name,
    email,
    password,
    role: "candidate",
  });

  if (user) {
    await generateToken(res, user);

    res.status(201).json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      message: "User Successfully created with role: " + user.role,
    });
  } else {
    res.status(400);
    throw new Error("Invalid User Data");
  }
});

const registerRecruiter = asyncHandler(async (req, res) => {
  const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body.password === "string" ? req.body.password : "";
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8) { res.status(400); throw new Error("Full name, valid work email and password of at least 8 characters are required"); }
  if (await User.exists({ email })) { res.status(409); throw new Error("An account with this email already exists"); }
  let recruiter;
  try {
    recruiter = await User.create({ name, email, password, role: "recruiter", isActive: true });
  } catch (error) {
    if (error?.code === 11000) { res.status(409); throw new Error("An account with this email already exists"); }
    throw error;
  }
  res.status(201).json({ _id: recruiter._id, name: recruiter.name, email: recruiter.email, role: recruiter.role, isActive: recruiter.isActive });
});

const createCandidateAccount = async ({ name, email, password, phone = "", details = {}, ownerId }) => {
  const candidate = await User.create({ name, email, password, phone, details, role: "candidate", ownerId });
  return { candidate, password };
};

const createCandidate = asyncHandler(async (req, res) => {
  const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
  const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const requestedPassword = typeof req.body.password === "string" ? req.body.password : "";
  if (!name || !email) {
    res.status(400);
    throw new Error("Name, email and password are required");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { res.status(400); throw new Error("Enter a valid email address"); }
  if (requestedPassword && requestedPassword.length < 8) { res.status(400); throw new Error("Password must be at least 8 characters"); }
  const userExist = await User.findOne({ email });
  if (userExist) {
    res.status(400);
    throw new Error("User Already Exists");
  }
  const password = requestedPassword || crypto.randomBytes(6).toString("base64url");
  const examIds = Array.isArray(req.body.examIds) ? [...new Set(req.body.examIds.filter((id) => typeof id === "string" && id.trim()))] : [];
  const publishedExams = examIds.length ? await Exam.find({ examId: { $in: examIds }, published: true, ...(req.user.role === "recruiter" ? { ownerId: req.user._id } : {}) }).select("examId") : [];
  if (publishedExams.length !== examIds.length) { res.status(400); throw new Error("Only published exams can be assigned during candidate creation"); }
  let candidate;
  try { ({ candidate } = await createCandidateAccount({ name, email, password, ownerId: req.user.role === "recruiter" ? req.user._id : undefined })); } catch (error) {
    if (error?.code === 11000) { res.status(409); throw new Error("A candidate with this email already exists"); }
    throw error;
  }
  if (publishedExams.length) await Exam.updateMany({ examId: { $in: publishedExams.map((exam) => exam.examId), ...(req.user.role === "recruiter" ? { ownerId: req.user._id } : {}) } }, { $addToSet: { assignedCandidates: candidate._id } });
  res.status(201).json({ _id: candidate._id, name: candidate.name, email: candidate.email, role: candidate.role, isActive: candidate.isActive, assignedExamIds: examIds, temporaryPassword: password });
});

const previewCandidateImport = asyncHandler(async (req, res) => {
  if (!req.file) { res.status(400); throw new Error("Upload a DOCX, XLSX or CSV candidate list"); }
  const records = await extractCandidates(req.file);
  const emails = records.map((record) => record.email).filter(Boolean);
  const existing = await User.find({ email: { $in: emails }, role: "candidate" }).select("email").lean();
  const existingEmails = new Set(existing.map((item) => item.email.toLowerCase()));
  res.json({ sourceDocumentName: req.file.originalname, records: records.map((record) => ({ ...record, duplicateExisting: existingEmails.has(record.email), needsReview: record.needsReview || existingEmails.has(record.email) })) });
});

const importCandidates = asyncHandler(async (req, res) => {
  const records = Array.isArray(req.body.records) ? req.body.records : [];
  if (!records.length) { res.status(400); throw new Error("No candidate records to import"); }
  const emails = records.map((record) => typeof record.email === "string" ? record.email.trim().toLowerCase() : "");
  const existing = new Set((await User.find({ email: { $in: emails }, role: "candidate" }).select("email").lean()).map((item) => item.email.toLowerCase()));
  const seen = new Set(); const result = { imported: [], failed: [] };
  for (const record of records) {
    const name = typeof record.name === "string" ? record.name.trim() : ""; const email = typeof record.email === "string" ? record.email.trim().toLowerCase() : "";
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || existing.has(email) || seen.has(email)) { result.failed.push({ rowNumber: record.rowNumber, email, reason: "Missing/invalid email or duplicate candidate" }); continue; }
    seen.add(email);
    const password = crypto.randomBytes(18).toString("base64url");
    const { candidate } = await createCandidateAccount({ name, email, password, phone: typeof record.phone === "string" ? record.phone.trim() : "", details: record.details && typeof record.details === "object" ? record.details : {}, ownerId: req.user.role === "recruiter" ? req.user._id : undefined });
    result.imported.push({ _id: candidate._id, name: candidate.name, email: candidate.email, phone: candidate.phone, password });
  }
  res.status(201).json(result);
});

const listCandidates = asyncHandler(async (req, res) => {
  const search = (req.query.search || "").trim();
  const filter = { role: "candidate", ...(req.user.role === "recruiter" ? { ownerId: req.user._id } : {}) };
  if (search) filter.$or = [{ name: { $regex: search, $options: "i" } }, { email: { $regex: search, $options: "i" } }];
  const candidates = await User.find(filter).select("-password").sort({ createdAt: -1 }).lean();
  const candidateIds = candidates.map((candidate) => candidate._id);
  const exams = candidateIds.length ? await Exam.find({ assignedCandidates: { $in: candidateIds }, ...(req.user.role === "recruiter" ? { ownerId: req.user._id } : {}) }).select("examId examName published liveDate deadDate assignedCandidates").lean() : [];
  const examsByCandidate = new Map(candidateIds.map((id) => [String(id), []]));
  for (const exam of exams) for (const candidateId of exam.assignedCandidates || []) {
    const list = examsByCandidate.get(String(candidateId));
    if (list) list.push({ examId: exam.examId, examName: exam.examName, published: exam.published, liveDate: exam.liveDate, deadDate: exam.deadDate });
  }
  res.status(200).json(candidates.map((candidate) => ({ ...candidate, assignedExams: examsByCandidate.get(String(candidate._id)) || [] })));
});

const updateCandidate = asyncHandler(async (req, res) => {
  const candidate = await User.findOne({ _id: req.params.candidateId, role: "candidate", ...(req.user.role === "recruiter" ? { ownerId: req.user._id } : {}) });
  if (!candidate) { res.status(404); throw new Error("Candidate not found"); }
  if (req.body.name !== undefined) {
    if (typeof req.body.name !== "string" || !req.body.name.trim()) { res.status(400); throw new Error("Name is required"); }
    candidate.name = req.body.name.trim();
  }
  if (req.body.email !== undefined) {
    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { res.status(400); throw new Error("Enter a valid email address"); }
    const duplicate = await User.exists({ email, _id: { $ne: candidate._id } });
    if (duplicate) { res.status(409); throw new Error("A candidate with this email already exists"); }
    candidate.email = email;
  }
  if (typeof req.body.isActive === "boolean") {
    candidate.isActive = req.body.isActive;
    candidate.deactivatedAt = req.body.isActive ? undefined : new Date();
  }
  await candidate.save();
  res.status(200).json({ _id: candidate._id, name: candidate.name, email: candidate.email, role: candidate.role, isActive: candidate.isActive });
});

const deleteCandidate = asyncHandler(async (req, res) => {
  const candidate = await User.findOneAndDelete({ _id: req.params.candidateId, role: "candidate", ...(req.user.role === "recruiter" ? { ownerId: req.user._id } : {}) });
  if (!candidate) { res.status(404); throw new Error("Candidate not found"); }
  await Exam.updateMany({ assignedCandidates: candidate._id }, { $pull: { assignedCandidates: candidate._id } });
  res.status(200).json({ message: "Candidate deleted" });
});

const generateCandidateCredentials = asyncHandler(async (req, res) => {
  const candidate = await User.findOne({ _id: req.params.candidateId, role: "candidate", ...(req.user.role === "recruiter" ? { ownerId: req.user._id } : {}) });
  if (!candidate) { res.status(404); throw new Error("Candidate not found"); }
  const temporaryPassword = crypto.randomBytes(6).toString("base64url");
  candidate.password = temporaryPassword;
  candidate.isActive = true;
  candidate.deactivatedAt = undefined;
  await candidate.save();
  res.status(200).json({ email: candidate.email, temporaryPassword });
});

const generateAllCandidateCredentials = asyncHandler(async (req, res) => {
  const candidates = await User.find({ role: "candidate", isActive: true, ...(req.user.role === "recruiter" ? { ownerId: req.user._id } : {}) });
  const credentials = [];
  for (const candidate of candidates) {
    const password = crypto.randomBytes(18).toString("base64url");
    candidate.password = password;
    await candidate.save();
    credentials.push({ _id: candidate._id, name: candidate.name, email: candidate.email, phone: candidate.phone || "", password });
  }
  res.json({ resetCount: credentials.length, credentials });
});

const logoutUser = asyncHandler(async (req, res) => {
  if (req.user) {
    await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });
    await RefreshSession.updateMany({ userId: req.user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
  }
  res.cookie("jwt", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.COOKIE_SAMESITE || (process.env.NODE_ENV === "production" ? "none" : "lax"),
    expires: new Date(0),
  });
  res.cookie("refreshToken", "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: process.env.COOKIE_SAMESITE || (process.env.NODE_ENV === "production" ? "none" : "lax"), expires: new Date(0) });
  res.status(200).json({ message: " User logout User" });
});

const refreshUser = asyncHandler(async (req, res) => {
  const token = req.cookies.refreshToken;
  if (!token) { res.status(401); throw new Error("Refresh token required"); }
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.type !== "refresh" || !decoded.tokenId) throw new Error("Invalid refresh token");
    const session = await RefreshSession.findOne({ tokenId: decoded.tokenId, tokenHash: hashToken(token), revokedAt: null });
    const user = await User.findById(decoded.userId);
    if (!session || !user || !user.isActive || session.expiresAt <= new Date()) {
      if (user) {
        await RefreshSession.updateMany({ userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
        await User.updateOne({ _id: user._id }, { $inc: { tokenVersion: 1 } });
      }
      throw new Error("Invalid refresh token");
    }
    await RefreshSession.updateOne({ _id: session._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
    await generateToken(res, user);
    res.json({ _id: user._id, name: user.name, email: user.email, role: user.role });
  } catch {
    res.status(401);
    throw new Error("Invalid refresh token");
  }
});

const getUserProfile = asyncHandler(async (req, res) => {
  const user = {
    _id: req.user._id,
    name: req.user.name,
    email: req.user.email,
    role: req.user.role,
  };
  res.status(200).json(user);
});

const updateUserProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);

  if (user) {
    const name = typeof req.body.name === "string" ? req.body.name.trim() : user.name;
    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : user.email;
    if (!name || name.length > 160) { res.status(400); throw new Error("Name is required and must be at most 160 characters"); }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { res.status(400); throw new Error("Enter a valid email address"); }
    if (email !== user.email && await User.exists({ email, _id: { $ne: user._id } })) { res.status(409); throw new Error("An account with this email already exists"); }
    user.name = name;
    user.email = email;

    if (req.body.password) {
      if (typeof req.body.password !== "string" || req.body.password.length < 8 || req.body.password.length > 128) { res.status(400); throw new Error("Password must be between 8 and 128 characters"); }
      user.password = req.body.password;
    }

    const updatedUser = await user.save();
    res.status(200).json({
      _id: updatedUser._id,
      name: updatedUser.name,
      email: updatedUser.email,
      role: updatedUser.role,
    });
  } else {
    res.status(404);
    throw new Error("User Not Found");
  }
});
export {
  authUser,
  registerUser,
  registerRecruiter,
  logoutUser,
  getUserProfile,
  updateUserProfile,
  createCandidate,
  previewCandidateImport,
  importCandidates,
  listCandidates,
  updateCandidate,
  deleteCandidate,
  generateCandidateCredentials,
  generateAllCandidateCredentials,
  refreshUser,
};
