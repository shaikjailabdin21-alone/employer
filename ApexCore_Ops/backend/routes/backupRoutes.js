const express = require('express');
const backupController = require('../controllers/backupController');
const { requireAuth } = require('../middleware/authMiddleware');
const { requireRoles } = require('../middleware/roleMiddleware');
const { requireStepUp } = require('../middleware/stepUpMiddleware');
const { validateObjectIdParam } = require('../middleware/validationMiddleware');
const { ROLES } = require('../utils/constants');

const router = express.Router();

router.use(requireAuth, requireRoles(ROLES.ADMIN));

router.get('/', backupController.listBackups);
router.post('/', requireStepUp, backupController.triggerBackup);
router.post('/:id/verify', validateObjectIdParam('id'), backupController.verifyBackupHandler);
router.post('/:id/restore', validateObjectIdParam('id'), requireStepUp, backupController.restoreBackupHandler);
router.get('/:id/download', validateObjectIdParam('id'), requireStepUp, backupController.downloadBackupHandler);
router.patch('/:id/retention', validateObjectIdParam('id'), requireStepUp, backupController.toggleRetentionProtection);
router.delete('/:id', validateObjectIdParam('id'), requireStepUp, backupController.deleteBackupHandler);

module.exports = router;
