import { Router } from 'express';
import { noticeController } from '../controllers/noticeController.js';
import { authenticateJWT, optionalJWT, requirePrincipal, requireAdminRole } from '../middleware/auth.js';

const router = Router();

// ==========================================
// BASEPIC ATTACHMENT VALIDATION (Principal & HOD)
// ==========================================

// POST /api/notices/validate-attachment - Validate BasePic HTTPS link & inspect preview compatibility
router.post(
  '/validate-attachment',
  authenticateJWT,
  requireAdminRole,
  noticeController.validateAttachment
);

// POST /api/notices/preview-pdf - On-demand in-memory PDF stream for pre-publish preview/download (Principal & HOD)
router.post(
  '/preview-pdf',
  authenticateJWT,
  requireAdminRole,
  noticeController.previewBasePicPdf
);

// ==========================================
// PUBLIC & ADMIN VIEW ENDPOINTS
// ==========================================

// GET /api/notices - List notices (public sees published only; Principal sees all; HOD sees their branch)
router.get('/', optionalJWT, noticeController.getNotices);

// GET /api/notices/:id/attachment/stream - On-demand in-memory PDF stream (called ONLY on explicit Preview/Download click)
router.get('/:id/attachment/stream', optionalJWT, noticeController.streamNoticePdf);

// GET /api/notices/:id - View single notice
router.get('/:id', optionalJWT, noticeController.getNoticeById);

// ==========================================
// PROTECTED WRITE OPERATIONS (Principal & HOD)
// ==========================================

// POST /api/notices - Create notice (JSON body with BasePic attachment metadata)
router.post(
  '/',
  authenticateJWT,
  requireAdminRole,
  noticeController.createNotice
);

// PUT /api/notices/:id - Update notice (JSON body with BasePic attachment metadata)
router.put(
  '/:id',
  authenticateJWT,
  requireAdminRole,
  noticeController.updateNotice
);

// DELETE /api/notices/:id - Delete notice
router.delete(
  '/:id',
  authenticateJWT,
  requireAdminRole,
  noticeController.deleteNotice
);

// PATCH /api/notices/:id/publish - Publish or submit for approval
router.patch(
  '/:id/publish',
  authenticateJWT,
  requireAdminRole,
  noticeController.publishNotice
);

// PATCH /api/notices/:id/unpublish - Unpublish
router.patch(
  '/:id/unpublish',
  authenticateJWT,
  requireAdminRole,
  noticeController.unpublishNotice
);

// ==========================================
// PRINCIPAL-ONLY APPROVAL WORKFLOW
// ==========================================

// POST /api/notices/:id/approve - Principal approves pending notice
router.post(
  '/:id/approve',
  authenticateJWT,
  requirePrincipal,
  noticeController.approveNotice
);

// POST /api/notices/:id/reject - Principal rejects pending notice
router.post(
  '/:id/reject',
  authenticateJWT,
  requirePrincipal,
  noticeController.rejectNotice
);

// ==========================================
// ATTACHMENT REFERENCE MANAGEMENT
// ==========================================

// PUT /api/notices/:id/attachment - Add or replace BasePic attachment reference
router.put(
  '/:id/attachment',
  authenticateJWT,
  requireAdminRole,
  noticeController.updateAttachment
);

// DELETE /api/notices/:id/attachment - Remove attachment reference from MongoDB only
router.delete(
  '/:id/attachment',
  authenticateJWT,
  requireAdminRole,
  noticeController.removeAttachment
);

// Legacy alias preserved for backwards compatibility
router.delete(
  '/:id/document',
  authenticateJWT,
  requireAdminRole,
  noticeController.removeAttachment
);

export default router;
