const express = require('express');
const { body } = require('express-validator');
const certificateController = require('../controllers/certificateController');
const { requireAuth } = require('../middleware/authMiddleware');
const { uploadCertificateFile } = require('../middleware/uploadMiddleware');
const { handleValidation, validateObjectIdParam } = require('../middleware/validationMiddleware');

const router = express.Router();

router.use(requireAuth);

router.get('/', certificateController.listCertificates);

router.post(
  '/',
  uploadCertificateFile.single('file'),
  [
    body('title').trim().isLength({ min: 2, max: 160 }).withMessage('Certificate title is required.'),
    body('issuer').trim().isLength({ min: 2, max: 140 }).withMessage('Issuing organization is required.'),
    body('issueDate').isISO8601().withMessage('Valid issue date is required.'),
  ],
  handleValidation,
  certificateController.createCertificate
);

router.get('/:id/download', validateObjectIdParam('id'), certificateController.downloadCertificate);
router.delete('/:id', validateObjectIdParam('id'), certificateController.deleteCertificate);

module.exports = router;
