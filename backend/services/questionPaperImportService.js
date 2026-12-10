import mammoth from "mammoth";
import { PDFParse } from "pdf-parse";

const clean = (value) => value.replace(/\s+/g, " ").trim();

export const extractQuestionPaper = async (file) => {
  const extension = file.originalname.toLowerCase().split(".").pop();
  let text;
  if (extension === "docx") {
    const result = await mammoth.extractRawText({ buffer: file.buffer });
    text = result.value;
  } else if (extension === "pdf") {
    const parser = new PDFParse({ data: file.buffer });
    try { text = (await parser.getText()).text; } finally { await parser.destroy(); }
  } else {
    const error = new Error("Only DOCX and PDF question papers are supported");
    error.status = 400;
    throw error;
  }

  const lines = text.split(/\r?\n/).map(clean).filter(Boolean);
  if (lines.length > 10000) throw new Error("Question paper is too large to process safely");
  const answerKey = new Map();
  lines.forEach((line) => {
    const match = line.match(/^(?:question\s*)?(\d+)\s*[.)\-:]\s*([A-D])(?:\s|$)/i);
    if (match && /answer|key|correct|ans/i.test(line)) answerKey.set(Number(match[1]), match[2].toUpperCase());
  });
  // Mammoth emits Word table cells as separate lines. The final answer-key
  // table therefore appears as number/letter pairs at the end of the text.
  const tail = lines.slice(-80);
  for (let index = 0; index < tail.length - 1; index += 1) {
    const number = tail[index].match(/^(\d{1,2})$/);
    const letter = tail[index + 1].match(/^([A-D])$/i);
    if (number && letter) answerKey.set(Number(number[1]), letter[1].toUpperCase());
  }

  const extracted = [];
  let current = null;
  const save = () => { if (current) { current.question = clean(current.question); current.options = current.options.map(clean); current.missingAnswer = !current.answer; current.needsReview = current.missingAnswer || current.options.length < 2; extracted.push(current); } };
  lines.forEach((line) => {
    const questionMatch = line.match(/^Q\s*(\d+)\s*[.)\-:]\s*(.+)$/i) || line.match(/^(\d+)\s*[.)]\s*(.+)$/);
    const optionMatch = line.match(/^([A-D])\s*[.)\-:]\s*(.+)$/i);
    const answerMatch = line.match(/^(?:answer|correct\s*answer|correct|ans(?:wer)?\s*key)\s*[:\-]?\s*([A-D])/i);
    const explanationMatch = line.match(/^(?:explanation|rationale)\s*[:\-]\s*(.+)$/i);
    if (questionMatch) { save(); current = { questionNumber: Number(questionMatch[1]), question: questionMatch[2], options: [], answer: answerKey.get(Number(questionMatch[1])) || null, explanation: "", marks: 1, missingAnswer: true, needsReview: true }; }
    else if (current && optionMatch) current.options.push(optionMatch[2]);
    else if (current && answerMatch) current.answer = answerMatch[1].toUpperCase();
    else if (current && explanationMatch) current.explanation = explanationMatch[1];
  });
  save();
  return { sourceDocumentName: file.originalname, questions: extracted, warnings: extracted.length ? [] : ["No numbered MCQs could be extracted; review the document format."] };
};
