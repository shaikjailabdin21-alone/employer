const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const config = require('../config/environment');
const { AppError } = require('../utils/responseHandler');

if (!fs.existsSync(config.uploadsDir)) {
  fs.mkdirSync(config.uploadsDir, { recursive: true });
}
if (!fs.existsSync(config.certificatesDir)) {
  fs.mkdirSync(config.certificatesDir, { recursive: true });
}

const ALLOWED_EXTENSIONS = new Set([
  '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.csv', '.ppt', '.pptx',
  '.txt', '.md', '.png', '.jpg', '.jpeg', '.webp', '.zip',
]);

const CERT_EXTENSIONS = new Set(['.pdf', '.png', '.jpg', '.jpeg', '.webp', '.doc', '.docx']);

function createStorage(targetDir) {
  return multer.diskStorage({
    destination: (_req, _file, cb) => {
      fs.mkdirSync(targetDir, { recursive: true });
      cb(null, targetDir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || '').toLowerCase();
      const safeName = `${Date.now()}-${crypto.randomBytes(10).toString('hex')}${ext}`;
      cb(null, safeName);
    },
  });
}

const uploadProjectDoc = multer({
  storage: createStorage(config.uploadsDir),
  limits: { fileSize: 15 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return cb(new AppError(`File type "${ext}" is not permitted for project documents.`, 400, 'INVALID_FILE_TYPE'));
    }
    return cb(null, true);
  },
});

const uploadCertificateFile = multer({
  storage: createStorage(config.certificatesDir),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!CERT_EXTENSIONS.has(ext)) {
      return cb(new AppError(`File type "${ext}" is not permitted for certificates. Allowed: PDF, PNG, JPG, WEBP, DOC, DOCX.`, 400, 'INVALID_FILE_TYPE'));
    }
    return cb(null, true);
  },
});

module.exports = { uploadProjectDoc, uploadCertificateFile };
