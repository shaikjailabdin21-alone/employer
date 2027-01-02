const fs = require('fs');
const path = require('path');
const Certificate = require('../models/Certificate');
const Team = require('../models/Team');
const Employee = require('../models/Employee');
const config = require('../config/environment');
const { logAudit } = require('../services/auditService');
const { ROLES } = require('../utils/constants');
const { isCompanyWideReader, isSelfOnlyRole } = require('../utils/permissions');
const { AppError, sendSuccess, asyncHandler } = require('../utils/responseHandler');

function cleanupUploadedFile(file) {
  if (file?.path && fs.existsSync(file.path)) {
    fs.unlinkSync(file.path);
  }
}

function serializeCertificate(cert) {
  if (!cert) return cert;
  return {
    _id: cert._id,
    user: cert.user,
    employee: cert.employee,
    title: cert.title,
    issuer: cert.issuer,
    notes: cert.notes || '',
    file: cert.file || { originalName: '', storedName: '', mimeType: '', sizeBytes: 0 },
    createdAt: cert.createdAt,
    updatedAt: cert.updatedAt,
  };
}

const listCertificates = asyncHandler(async (req, res) => {
  const { scope } = req.query;
  const filter = {};

  if (scope === 'own' || isSelfOnlyRole(req.user.role)) {
    filter.user = req.user._id;
  } else if (req.user.role === ROLES.TEAM_LEADER) {
    if (!req.employee) return sendSuccess(res, { data: { certificates: [] } });
    const ledTeams = await Team.find({ teamLeader: req.employee._id, status: 'active' }).select('members').lean();
    const memberIds = ledTeams.flatMap((t) => t.members || []);
    const primaryPeers = req.employee.primaryTeam
      ? (await Employee.find({ primaryTeam: req.employee.primaryTeam }).select('_id').lean()).map((e) => e._id)
      : [];
    const allowedIds = [...new Set([...memberIds, ...primaryPeers, req.employee._id].map(String))];
    filter.employee = { $in: allowedIds };
  }
  // Admin and HR see all company certificates when scope !== 'own'

  const certificates = await Certificate.find(filter)
    .populate('employee', 'fullName employeeId designation department employmentStatus')
    .populate('user', 'name email role')
    .sort({ createdAt: -1 })
    .lean();

  return sendSuccess(res, {
    data: { certificates: certificates.map(serializeCertificate) },
  });
});

const createCertificate = asyncHandler(async (req, res) => {
  if (!req.employee) {
    cleanupUploadedFile(req.file);
    throw new AppError('An employee profile is required to upload certificates.', 400, 'EMPLOYEE_REQUIRED');
  }

  const description = String(req.body.notes ?? req.body.description ?? '').trim();

  const certificate = await Certificate.create({
    user: req.user._id,
    employee: req.employee._id,
    title: String(req.body.title || '').trim(),
    issuer: String(req.body.issuer || '').trim(),
    notes: description,
    file: req.file
      ? {
          originalName: req.file.originalname,
          storedName: req.file.filename,
          mimeType: req.file.mimetype,
          sizeBytes: req.file.size,
        }
      : { originalName: '', storedName: '', mimeType: '', sizeBytes: 0 },
  });

  await logAudit({
    actor: req.user,
    action: 'CERTIFICATE_ADDED',
    resourceType: 'Certificate',
    resourceId: String(certificate._id),
    description: `${req.user.name} added certificate "${certificate.title}" (${certificate.issuer}).`,
    after: { title: certificate.title, issuer: certificate.issuer, employeeId: req.employee.employeeId },
    req,
  });

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Certificate added successfully.',
    data: { certificate: serializeCertificate(certificate.toObject()) },
  });
});

const updateCertificate = asyncHandler(async (req, res) => {
  const cert = await Certificate.findById(req.params.id);
  if (!cert) {
    cleanupUploadedFile(req.file);
    throw new AppError('Certificate not found.', 404, 'NOT_FOUND');
  }

  const isOwner = String(cert.user) === String(req.user._id);
  if (!isOwner && req.user.role !== ROLES.ADMIN) {
    cleanupUploadedFile(req.file);
    throw new AppError('Only the certificate owner or an Administrator can update this certificate.', 403, 'FORBIDDEN');
  }

  const before = { title: cert.title, issuer: cert.issuer, hasFile: Boolean(cert.file?.storedName) };

  if (req.body.title !== undefined) cert.title = String(req.body.title).trim();
  if (req.body.issuer !== undefined) cert.issuer = String(req.body.issuer).trim();
  if (req.body.notes !== undefined || req.body.description !== undefined) {
    cert.notes = String(req.body.notes ?? req.body.description ?? '').trim();
  }

  if (req.file) {
    const oldStored = cert.file?.storedName;
    cert.file = {
      originalName: req.file.originalname,
      storedName: req.file.filename,
      mimeType: req.file.mimetype,
      sizeBytes: req.file.size,
    };
    if (oldStored) {
      const safeBase = path.resolve(config.certificatesDir);
      const oldPath = path.resolve(config.certificatesDir, path.basename(oldStored));
      if (oldPath.startsWith(safeBase + path.sep) && fs.existsSync(oldPath)) {
        fs.unlinkSync(oldPath);
      }
    }
  }

  await cert.save();

  await logAudit({
    actor: req.user,
    action: 'CERTIFICATE_UPDATED',
    resourceType: 'Certificate',
    resourceId: String(cert._id),
    description: `${req.user.name} updated certificate "${cert.title}" (${cert.issuer}).`,
    before,
    after: { title: cert.title, issuer: cert.issuer, hasFile: Boolean(cert.file?.storedName) },
    req,
  });

  return sendSuccess(res, {
    message: 'Certificate updated successfully.',
    data: { certificate: serializeCertificate(cert.toObject()) },
  });
});

const downloadCertificate = asyncHandler(async (req, res) => {
  const cert = await Certificate.findById(req.params.id).lean();
  if (!cert) throw new AppError('Certificate not found.', 404, 'NOT_FOUND');

  const isOwner = String(cert.user) === String(req.user._id);
  const canViewAll = isCompanyWideReader(req.user.role);
  let sameTeam = false;
  if (req.user.role === ROLES.TEAM_LEADER && req.employee) {
    const ownerEmp = await Employee.findById(cert.employee).select('primaryTeam').lean();
    sameTeam = Boolean(
      ownerEmp?.primaryTeam &&
        req.employee.primaryTeam &&
        String(ownerEmp.primaryTeam) === String(req.employee.primaryTeam)
    );
  }
  if (!isOwner && !canViewAll && !sameTeam) {
    throw new AppError('You are not authorized to download this certificate.', 403, 'FORBIDDEN');
  }

  if (!cert.file?.storedName) {
    throw new AppError('No file attachment exists for this certificate.', 404, 'FILE_MISSING');
  }

  const safeBase = path.resolve(config.certificatesDir);
  const filePath = path.resolve(config.certificatesDir, path.basename(cert.file.storedName));
  if (!filePath.startsWith(safeBase + path.sep) || !fs.existsSync(filePath)) {
    throw new AppError('Certificate file is unavailable on server storage.', 404, 'FILE_MISSING');
  }

  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.download(filePath, cert.file.originalName || 'certificate');
});

const deleteCertificate = asyncHandler(async (req, res) => {
  const cert = await Certificate.findById(req.params.id);
  if (!cert) throw new AppError('Certificate not found.', 404, 'NOT_FOUND');

  const isOwner = String(cert.user) === String(req.user._id);
  if (!isOwner && req.user.role !== ROLES.ADMIN) {
    throw new AppError('Only the certificate owner or an Administrator can delete this certificate.', 403, 'FORBIDDEN');
  }

  if (cert.file?.storedName) {
    const safeBase = path.resolve(config.certificatesDir);
    const filePath = path.resolve(config.certificatesDir, path.basename(cert.file.storedName));
    if (filePath.startsWith(safeBase + path.sep) && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }

  const title = cert.title;
  await Certificate.deleteOne({ _id: cert._id });

  await logAudit({
    actor: req.user,
    action: 'CERTIFICATE_DELETED',
    resourceType: 'Certificate',
    resourceId: String(cert._id),
    description: `Deleted certificate "${title}".`,
    req,
  });

  return sendSuccess(res, { message: 'Certificate removed successfully.' });
});

module.exports = {
  listCertificates,
  createCertificate,
  updateCertificate,
  downloadCertificate,
  deleteCertificate,
};
