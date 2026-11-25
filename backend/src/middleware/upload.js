const multer = require('multer');
const path = require('path');
const fs = require('fs');

// In serverless environments (like Vercel AWS Lambda), the root filesystem is read-only.
// Use /tmp or local uploads folder safely.
const os = require('os');
const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const uploadDir = isServerless ? path.join(os.tmpdir(), 'uploads') : path.join(__dirname, '../../uploads');

try {
  if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
  }
} catch (mkdirErr) {
  console.warn('[Upload Middleware] Notice on upload directory:', mkdirErr.message);
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, `resume-${uniqueSuffix}${ext}`);
  },
});

const fileFilter = (req, file, cb) => {
  const allowedExts = ['.pdf', '.docx', '.doc'];
  const ext = path.extname(file.originalname).toLowerCase();

  if (allowedExts.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file format. Only PDF and DOCX files are allowed.'), false);
  }
};

// Allow up to 50MB resumes (or unlimited per user requirement)
const maxSizeBytes = (parseInt(process.env.MAX_RESUME_SIZE_MB, 10) || 50) * 1024 * 1024;

const upload = multer({
  storage: storage,
  limits: { fileSize: maxSizeBytes },
  fileFilter: fileFilter,
});

module.exports = upload;
