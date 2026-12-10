import mammoth from "mammoth";
import XLSX from "xlsx";
import { parse } from "csv-parse/sync";

const normalize = (row) => {
  const values = Object.fromEntries(Object.entries(row || {}).map(([key, value]) => [String(key).trim().toLowerCase(), String(value ?? "").trim()]));
  const find = (names) => names.map((name) => values[name]).find(Boolean) || "";
  const details = { ...values };
  ["name", "full name", "fullname", "candidate", "candidate name", "email", "email address", "phone", "phone number", "mobile", "mobile number"].forEach((key) => delete details[key]);
  return { name: find(["name", "full name", "fullname", "candidate", "candidate name"]), email: find(["email", "email address"]), phone: find(["phone", "phone number", "mobile", "mobile number"]), details };
};

export const extractCandidates = async (file) => {
  const extension = file.originalname.toLowerCase().split(".").pop();
  let rows = [];
  if (extension === "xlsx") {
    const workbook = XLSX.read(file.buffer, { type: "buffer" });
    rows = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], { defval: "" });
  } else if (extension === "csv") {
    rows = parse(file.buffer.toString("utf8"), { columns: true, skip_empty_lines: true, bom: true });
  } else if (extension === "docx") {
    const result = await mammoth.extractRawText({ buffer: file.buffer });
    rows = result.value.split(/\r?\n/).filter(Boolean).map((line) => {
      const parts = line.split(/\t|\s{2,}|\s*,\s*/).map((part) => part.trim());
      return { name: parts[0] || "", email: parts.find((part) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(part)) || "", phone: parts.find((part) => /[+\d][\d\s().-]{7,}/.test(part)) || "" };
    });
  } else { const error = new Error("Only DOCX, XLSX and CSV files are supported"); error.status = 400; throw error; }
  const records = rows.map(normalize);
  if (records.length > 2000) throw new Error("Candidate import is limited to 2,000 records");
  const seen = new Set();
  return records.map((record, index) => {
    const email = record.email.toLowerCase();
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    const duplicateInFile = Boolean(email && seen.has(email));
    if (email) seen.add(email);
    return { ...record, email, rowNumber: index + 2, validEmail, duplicateInFile, needsReview: !record.name || !validEmail || duplicateInFile };
  });
};
