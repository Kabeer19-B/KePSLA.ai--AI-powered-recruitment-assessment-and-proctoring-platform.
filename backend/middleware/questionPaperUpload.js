import multer from "multer";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const allowed = ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
    const extensionAllowed = /\.(pdf|docx)$/i.test(file.originalname);
    if (allowed.includes(file.mimetype) && extensionAllowed) cb(null, true);
    else cb(new Error("Only PDF and DOCX files are allowed"));
  },
});

export default upload;
