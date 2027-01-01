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
    body('title').trim().isLength({ min: 2, max: 160 }).withMessage('Certificate Name is required (2–160 characters).'),
    body('issuer').trim().isLength({ min: 2, max: 140 }).withMessage('Issued By is required (2–140 characters).'),
    body('notes').optional({ values: 'falsy' }).trim().isLength({ max: 600 }).withMessage('Description cannot exceed 600 characters.'),
    body('description').optional({ values: 'falsy' }).trim().isLength({ max: 600 }).withMessage('Description cannot exceed 600 characters.'),
  ],
  handleValidation,
  certificateController.createCertificate
);

router.patch(
  '/:id',
  validateObjectIdParam('id'),
  uploadCertificateFile.single('file'),
  [
    body('title').optional().trim().isLength({ min: 2, max: 160 }).withMessage('Certificate Name must be 2–160 characters.'),
    body('issuer').optional().trim().isLength({ min: 2, max: 140 }).withMessage('Issued By must be 2–140 characters.'),
    body('notes').optional({ values: 'falsy' }).trim().isLength({ max: 600 }).withMessage('Description cannot exceed 600 characters.'),
    body('description').optional({ values: 'falsy' }).trim().isLength({ max: 600 }).withMessage('Description cannot exceed 600 characters.'),
  ],
  handleValidation,
  certificateController.updateCertificate
);

router.get('/:id/download', validateObjectIdParam('id'), certificateController.downloadCertificate);
router.delete('/:id', validateObjectIdParam('id'), certificateController.deleteCertificate);

module.exports = router;
