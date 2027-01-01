const express = require('express');
const auditController = require('../controllers/auditController');
const { requireAuth } = require('../middleware/authMiddleware');
const { requireRoles } = require('../middleware/roleMiddleware');
const { validateObjectIdParam } = require('../middleware/validationMiddleware');
const { ROLES } = require('../utils/constants');

const router = express.Router();

// Strictly read-only, Admin-only. No PUT/PATCH/DELETE routes exist.
router.use(requireAuth, requireRoles(ROLES.ADMIN));

router.get('/', auditController.listAuditLogs);
router.get('/verify-integrity', auditController.checkAuditIntegrity);
router.get('/:id', validateObjectIdParam('id'), auditController.getAuditLogById);

module.exports = router;
