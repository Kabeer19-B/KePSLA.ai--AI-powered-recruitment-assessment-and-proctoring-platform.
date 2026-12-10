import multer from "multer";
const upload = multer({
  storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const allowed = ["text/csv", "application/vnd.ms-excel", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
    if (allowed.includes(file.mimetype) && /\.(csv|xlsx|docx)$/i.test(file.originalname)) cb(null, true);
    else cb(new Error("Only DOCX, XLSX and CSV files are allowed"));
  },
});
export default upload;
