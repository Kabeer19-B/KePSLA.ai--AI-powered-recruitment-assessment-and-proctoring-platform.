import path from "path";

const isZip = (buffer) => buffer?.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04;
const isPdf = (buffer) => buffer?.subarray(0, 5).toString("ascii") === "%PDF-";

const validateUploadedDocument = (req, res, next) => {
  const file = req.file;
  if (!file?.buffer) { res.status(400); return next(new Error("Uploaded file is missing")); }
  const extension = path.extname(file.originalname || "").toLowerCase();
  const valid = extension === ".pdf" ? isPdf(file.buffer) : [".docx", ".xlsx"].includes(extension) ? isZip(file.buffer) : extension === ".csv" && !file.buffer.includes(0);
  if (!valid) { res.status(400); return next(new Error("Uploaded file content does not match its extension")); }
  if (file.buffer.length > 10 * 1024 * 1024) { res.status(413); return next(new Error("Uploaded file exceeds the allowed size")); }
  return next();
};

export default validateUploadedDocument;
