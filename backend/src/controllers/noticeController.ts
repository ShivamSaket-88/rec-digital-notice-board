import { Request, Response } from 'express';
import {
  db,
  AttachmentProvider,
  AttachmentType,
  NoticeRecord,
  NoticeStatus,
  VisibilityScope,
  OFFICIAL_CATEGORIES,
} from '../config/database.js';
import {
  AttachmentValidationError,
  PdfStreamError,
  fetchBasePicPdfBuffer,
  inspectBasePicAttachment,
  validateAttachmentPayload,
} from '../validators/attachmentValidator.js';

/**
 * Sanitizes input text to prevent XSS injection
 */
function sanitizeText(input: string): string {
  if (!input) return '';
  return input
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/javascript:/gi, '')
    .replace(/onload=/gi, '')
    .replace(/onerror=/gi, '')
    .trim();
}

/**
 * Public & Admin Notice DTO
 * Stores/returns BasePic attachment metadata while preserving read-only legacy document fields.
 */
function toNoticeDTO(n: NoticeRecord) {
  const branch = n.branch_id ? db.getBranchById(n.branch_id) : null;
  const attachmentType: AttachmentType =
    n.attachmentType && (n.attachmentType === 'image' || n.attachmentType === 'pdf') && n.attachmentUrl
      ? n.attachmentType
      : 'none';
  const attachmentUrl = attachmentType !== 'none' ? (n.attachmentUrl || null) : null;
  const attachmentName = attachmentType !== 'none' ? (n.attachmentName || null) : null;
  const attachmentProvider: AttachmentProvider =
    attachmentType !== 'none' ? (n.attachmentProvider || 'basepic') : null;

  return {
    id: n.id,
    title: n.title,
    description: n.description,
    category: n.category,
    notice_date: n.notice_date,
    visibility_scope: n.visibility_scope,
    branch_id: n.branch_id,
    branch: branch ? { id: branch.id, code: branch.code, name: branch.name } : null,
    attachmentType,
    attachmentUrl,
    attachmentName,
    attachmentProvider,
    // Preserve legacy document fields read-only for pre-existing notices
    document_name: n.document_name || null,
    document_path: n.document_path || null,
    document_key: n.document_key || null,
    is_important: n.is_important,
    status: n.status,
    rejection_reason: n.rejection_reason,
    published_at: n.published_at,
    created_at: n.created_at,
    updated_at: n.updated_at,
  };
}

export const noticeController = {
  /**
   * POST /api/notices/validate-attachment (Principal or HOD)
   * Validates a BasePic HTTPS attachment URL and checks direct file vs HTML share page / embeddability.
   */
  async validateAttachment(req: Request, res: Response): Promise<void> {
    try {
      const rawType = typeof req.body?.attachmentType === 'string' ? req.body.attachmentType.trim().toLowerCase() : '';
      const rawUrl = typeof req.body?.attachmentUrl === 'string' ? req.body.attachmentUrl.trim() : '';
      const rawName = typeof req.body?.attachmentName === 'string' ? req.body.attachmentName.trim() : undefined;

      if (rawType !== 'image' && rawType !== 'pdf') {
        res.status(400).json({
          success: false,
          message: 'Please select either "image" or "pdf" attachment type to validate a BasePic link.',
        });
        return;
      }

      const result = await inspectBasePicAttachment(rawType, rawUrl, rawName);

      if (!result.valid) {
        res.status(400).json({
          success: false,
          message: result.message,
          data: result,
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: result.message,
        data: result,
      });
    } catch (error: any) {
      if (error instanceof AttachmentValidationError) {
        res.status(error.statusCode).json({
          success: false,
          message: error.message,
        });
        return;
      }
      console.error('[noticeController.validateAttachment] Internal error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to validate attachment URL. Please check the link and try again.',
      });
    }
  },

  /**
   * POST /api/notices/preview-pdf (Principal or HOD)
   * Streams a validated BasePic PDF on explicit user click (pre-publish preview/download).
   * Never writes or persists files on the server or in MongoDB.
   */
  async previewBasePicPdf(req: Request, res: Response): Promise<void> {
    try {
      const rawUrl = typeof req.body?.attachmentUrl === 'string' ? req.body.attachmentUrl.trim() : '';
      const rawName = typeof req.body?.attachmentName === 'string' ? req.body.attachmentName.trim() : undefined;
      const mode = req.body?.mode === 'download' ? 'download' : 'preview';

      const pdf = await fetchBasePicPdfBuffer(rawUrl, rawName);
      const safeHeaderName = pdf.filename.replace(/"/g, '');

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `${mode === 'download' ? 'attachment' : 'inline'}; filename="${safeHeaderName}"`
      );
      res.setHeader('Content-Length', String(pdf.buffer.length));
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.status(200).send(pdf.buffer);
    } catch (error: any) {
      if (error instanceof AttachmentValidationError) {
        res.status(error.statusCode).json({
          success: false,
          code: 'INVALID_URL',
          isHtmlSharePage: false,
          message: error.message,
        });
        return;
      }
      if (error instanceof PdfStreamError) {
        res.status(error.statusCode).json({
          success: false,
          code: error.code,
          isHtmlSharePage: error.isHtmlSharePage,
          message: error.message,
        });
        return;
      }
      console.error('[noticeController.previewBasePicPdf] Internal error:', error);
      res.status(500).json({
        success: false,
        code: 'STREAM_FAILED',
        isHtmlSharePage: false,
        message: 'Unable to load PDF preview at this time. Use "Open Original Link" instead.',
      });
    }
  },

  /**
   * GET /api/notices/:id/attachment/stream?mode=preview|download
   * On-demand same-origin stream for an existing notice's BasePic PDF attachment.
   * Respects notice publication and branch-level RBAC. Never persists PDFs on server disk.
   */
  async streamNoticePdf(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id) || id <= 0) {
        res.status(400).json({ success: false, code: 'INVALID_ID', message: 'Invalid notice ID.' });
        return;
      }

      const notice = db.getNoticeById(id);
      if (!notice) {
        res.status(404).json({ success: false, code: 'NOTICE_NOT_FOUND', message: 'Notice not found.' });
        return;
      }

      if (notice.status !== 'PUBLISHED') {
        if (!req.user) {
          res.status(404).json({ success: false, code: 'NOTICE_NOT_FOUND', message: 'Notice not found.' });
          return;
        }
        if (req.user.role === 'HOD' && notice.branch_id !== req.user.branch_id) {
          res.status(403).json({
            success: false,
            code: 'FORBIDDEN',
            message: 'Forbidden: Access denied to other branch notice.',
          });
          return;
        }
      }

      if (notice.attachmentType !== 'pdf' || !notice.attachmentUrl) {
        res.status(404).json({
          success: false,
          code: 'NO_PDF_ATTACHMENT',
          message: 'This notice does not have a BasePic PDF attachment.',
        });
        return;
      }

      const mode = req.query.mode === 'download' ? 'download' : 'preview';
      const pdf = await fetchBasePicPdfBuffer(notice.attachmentUrl, notice.attachmentName);
      const safeHeaderName = pdf.filename.replace(/"/g, '');

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `${mode === 'download' ? 'attachment' : 'inline'}; filename="${safeHeaderName}"`
      );
      res.setHeader('Content-Length', String(pdf.buffer.length));
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.status(200).send(pdf.buffer);
    } catch (error: any) {
      if (error instanceof AttachmentValidationError) {
        res.status(error.statusCode).json({
          success: false,
          code: 'INVALID_URL',
          isHtmlSharePage: false,
          message: error.message,
        });
        return;
      }
      if (error instanceof PdfStreamError) {
        res.status(error.statusCode).json({
          success: false,
          code: error.code,
          isHtmlSharePage: error.isHtmlSharePage,
          message: error.message,
        });
        return;
      }
      console.error('[noticeController.streamNoticePdf] Internal error:', error);
      res.status(500).json({
        success: false,
        code: 'STREAM_FAILED',
        isHtmlSharePage: false,
        message: 'Unable to load this PDF right now. Use "Open Original Link" instead.',
      });
    }
  },

  /**
   * GET /api/notices
   * Public: returns published notices (college-wide or branch-filtered).
   * Principal: can view all notices across all branches.
   * HOD: can view all notices belonging strictly to their assigned branch.
   */
  async getNotices(req: Request, res: Response): Promise<void> {
    try {
      const { search, category, branch, status } = req.query;

      const user = req.user;
      let branchFilter: number | 'ALL' | 'COLLEGE_WIDE' = 'ALL';

      if (branch === 'COLLEGE_WIDE') {
        branchFilter = 'COLLEGE_WIDE';
      } else if (branch && branch !== 'ALL' && !isNaN(Number(branch))) {
        branchFilter = Number(branch);
      }

      let statusFilter: NoticeStatus | 'ALL' = 'ALL';
      if (status && typeof status === 'string' && status !== 'ALL') {
        statusFilter = status.toUpperCase() as NoticeStatus;
      }

      const notices = db.getNotices({
        search: typeof search === 'string' ? sanitizeText(search) : undefined,
        category: typeof category === 'string' ? category : undefined,
        branchId: branchFilter,
        status: statusFilter,
        userRole: user ? user.role : undefined,
        userBranchId: user ? user.branch_id : null,
      });

      res.status(200).json({
        success: true,
        count: notices.length,
        data: notices.map(toNoticeDTO),
      });
    } catch (error: any) {
      console.error('[noticeController.getNotices] Internal error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to retrieve notices. Please try again.',
      });
    }
  },

  /**
   * GET /api/notices/:id
   */
  async getNoticeById(req: Request, res: Response): Promise<void> {
    try {
      const id = parseInt(req.params.id, 10);
      if (isNaN(id) || id <= 0) {
        res.status(400).json({ success: false, message: 'Invalid notice ID.' });
        return;
      }

      const notice = db.getNoticeById(id);
      if (!notice) {
        res.status(404).json({ success: false, message: 'Notice not found.' });
        return;
      }

      // If not published, enforce authorization
      if (notice.status !== 'PUBLISHED') {
        if (!req.user) {
          res.status(404).json({ success: false, message: 'Notice not found.' });
          return;
        }

        if (req.user.role === 'HOD' && notice.branch_id !== req.user.branch_id) {
          res.status(403).json({ success: false, message: 'Forbidden: Access denied to other branch notice.' });
          return;
        }
      }

      res.status(200).json({
        success: true,
        data: toNoticeDTO(notice),
      });
    } catch (error: any) {
      console.error('[noticeController.getNoticeById] Internal error:', error);
      res.status(500).json({
        success: false,
        message: 'Error fetching notice.',
      });
    }
  },

  /**
   * POST /api/notices (Principal or HOD)
   * Stores only validated BasePic attachment URL & metadata in MongoDB (no binary/Base64/server files).
   */
  async createNotice(req: Request, res: Response): Promise<void> {
    try {
      const user = req.user!;
      const {
        title,
        description,
        category,
        notice_date,
        visibility_scope,
        branch_id,
        is_important,
        requested_action,
        attachmentType,
        attachmentUrl,
        attachmentName,
      } = req.body;

      if (!title || !description) {
        res.status(400).json({
          success: false,
          message: 'Notice title and description are required.',
        });
        return;
      }

      const cleanTitle = sanitizeText(title);
      const cleanDesc = sanitizeText(description);
      const finalCat = OFFICIAL_CATEGORIES.includes(category) ? category : 'General';

      let finalDate = new Date().toISOString().split('T')[0];
      if (notice_date && /^\d{4}-\d{2}-\d{2}$/.test(String(notice_date).trim())) {
        finalDate = String(notice_date).trim();
      }

      let finalScope: VisibilityScope = 'COLLEGE_WIDE';
      let finalBranchId: number | null = null;

      // Role-Based Authorization on Scope and Branch Assignment:
      if (user.role === 'HOD') {
        // HOD is strictly restricted to their assigned branch
        finalScope = 'BRANCH_SPECIFIC';
        finalBranchId = user.branch_id;
      } else if (user.role === 'PRINCIPAL') {
        if (visibility_scope === 'BRANCH_SPECIFIC') {
          finalScope = 'BRANCH_SPECIFIC';
          finalBranchId = branch_id ? Number(branch_id) : null;
          if (!finalBranchId || !db.getBranchById(finalBranchId)) {
            res.status(400).json({
              success: false,
              message: 'Branch-specific notices must specify a valid college branch.',
            });
            return;
          }
        } else {
          finalScope = 'COLLEGE_WIDE';
          finalBranchId = null;
        }
      }

      // Strictly validate BasePic attachment metadata (rejects non-HTTPS, non-BasePic, malicious/unsupported links)
      const validatedAttachment = validateAttachmentPayload({
        attachmentType,
        attachmentUrl,
        attachmentName,
      });

      // Determine Status & Approval Workflow
      const settings = db.getSettings();
      let initialStatus: NoticeStatus = 'DRAFT';

      if (requested_action === 'DRAFT') {
        initialStatus = 'DRAFT';
      } else {
        if (user.role === 'PRINCIPAL') {
          initialStatus = 'PUBLISHED';
        } else if (user.role === 'HOD') {
          if (settings.approval_workflow_enabled) {
            initialStatus = 'PENDING';
          } else {
            initialStatus = 'PUBLISHED';
          }
        }
      }

      const created = db.createNotice({
        title: cleanTitle,
        description: cleanDesc,
        category: finalCat,
        notice_date: finalDate,
        visibility_scope: finalScope,
        branch_id: finalBranchId,
        attachmentType: validatedAttachment.attachmentType,
        attachmentUrl: validatedAttachment.attachmentUrl,
        attachmentName: validatedAttachment.attachmentName,
        attachmentProvider: validatedAttachment.attachmentProvider,
        is_important: is_important === '1' || is_important === 1 || is_important === true ? 1 : 0,
        status: initialStatus,
        created_by: user.id,
      });

      // Audit Log
      db.logAudit({
        user_id: user.id,
        user_name: user.name,
        user_role: user.role,
        action: 'CREATE_NOTICE',
        details: `${user.role} created notice "${created.title}" [Status: ${created.status}, Scope: ${created.visibility_scope}, Attachment: ${validatedAttachment.attachmentType}]`,
        ip_address: req.ip,
      });

      let responseMsg = 'Notice created successfully.';
      if (initialStatus === 'PUBLISHED') {
        responseMsg = 'Notice published successfully to the Notice Board.';
      } else if (initialStatus === 'PENDING') {
        responseMsg = 'Notice submitted successfully and is pending Principal review and approval.';
      } else if (initialStatus === 'DRAFT') {
        responseMsg = 'Notice saved as draft.';
      }

      res.status(201).json({
        success: true,
        message: responseMsg,
        data: toNoticeDTO(created),
      });
    } catch (error: any) {
      if (error instanceof AttachmentValidationError) {
        res.status(error.statusCode).json({
          success: false,
          message: error.message,
        });
        return;
      }
      console.error('[noticeController.createNotice] Internal error:', error);
      res.status(500).json({
        success: false,
        message: error.message || 'Failed to create notice.',
      });
    }
  },

  /**
   * PUT /api/notices/:id (Principal or HOD)
   * Allows editing notice details as well as adding, replacing, or removing BasePic attachment links.
   */
  async updateNotice(req: Request, res: Response): Promise<void> {
    try {
      const user = req.user!;
      const id = parseInt(req.params.id, 10);
      if (isNaN(id) || id <= 0) {
        res.status(400).json({ success: false, message: 'Invalid notice ID.' });
        return;
      }

      const existing = db.getNoticeById(id);
      if (!existing) {
        res.status(404).json({ success: false, message: 'Notice not found.' });
        return;
      }

      // Authorization Check
      if (user.role === 'HOD' && existing.branch_id !== user.branch_id) {
        res.status(403).json({
          success: false,
          message: 'Forbidden: HOD can only edit notices belonging to their assigned branch.',
        });
        return;
      }

      const updates: Partial<NoticeRecord> = {};
      if (req.body.title !== undefined) updates.title = sanitizeText(req.body.title);
      if (req.body.description !== undefined) updates.description = sanitizeText(req.body.description);
      if (req.body.category !== undefined && OFFICIAL_CATEGORIES.includes(req.body.category)) {
        updates.category = req.body.category;
      }
      if (req.body.notice_date !== undefined && /^\d{4}-\d{2}-\d{2}$/.test(req.body.notice_date)) {
        updates.notice_date = req.body.notice_date;
      }
      if (req.body.is_important !== undefined) {
        updates.is_important =
          req.body.is_important === '1' || req.body.is_important === 1 || req.body.is_important === true ? 1 : 0;
      }

      // Scope updates
      if (user.role === 'PRINCIPAL' && req.body.visibility_scope !== undefined) {
        updates.visibility_scope =
          req.body.visibility_scope === 'BRANCH_SPECIFIC' ? 'BRANCH_SPECIFIC' : 'COLLEGE_WIDE';
        if (updates.visibility_scope === 'BRANCH_SPECIFIC') {
          const bId = req.body.branch_id ? Number(req.body.branch_id) : existing.branch_id;
          if (!bId || !db.getBranchById(bId)) {
            res.status(400).json({
              success: false,
              message: 'Valid branch must be selected for branch-specific notices.',
            });
            return;
          }
          updates.branch_id = bId;
        } else {
          updates.branch_id = null;
        }
      }

      // Handle BasePic attachment add / replace / remove when attachment fields are supplied
      const hasAttachmentUpdate =
        req.body.attachmentType !== undefined ||
        req.body.attachmentUrl !== undefined ||
        req.body.attachmentName !== undefined ||
        req.body.removeAttachment === true ||
        req.body.removeAttachment === 'true';

      if (hasAttachmentUpdate) {
        if (req.body.removeAttachment === true || req.body.removeAttachment === 'true') {
          updates.attachmentType = 'none';
          updates.attachmentUrl = null;
          updates.attachmentName = null;
          updates.attachmentProvider = null;
          updates.document_name = null;
          updates.document_path = null;
          updates.document_key = null;
        } else {
          const validatedAttachment = validateAttachmentPayload({
            attachmentType: req.body.attachmentType ?? existing.attachmentType ?? 'none',
            attachmentUrl: req.body.attachmentUrl,
            attachmentName: req.body.attachmentName,
          });
          updates.attachmentType = validatedAttachment.attachmentType;
          updates.attachmentUrl = validatedAttachment.attachmentUrl;
          updates.attachmentName = validatedAttachment.attachmentName;
          updates.attachmentProvider = validatedAttachment.attachmentProvider;

          // If explicitly switched to none or replaced with a BasePic link, clear legacy document reference only in DB
          if (
            validatedAttachment.attachmentType === 'none' ||
            validatedAttachment.attachmentUrl
          ) {
            updates.document_name = null;
            updates.document_path = null;
            updates.document_key = null;
          }
        }
      }

      // Re-trigger approval if HOD updates a rejected notice or submits draft
      if (user.role === 'HOD') {
        const settings = db.getSettings();
        if (req.body.requested_action === 'SUBMIT') {
          if (settings.approval_workflow_enabled) {
            updates.status = 'PENDING';
            updates.rejection_reason = null;
          } else {
            updates.status = 'PUBLISHED';
          }
        } else if (req.body.requested_action === 'DRAFT') {
          updates.status = 'DRAFT';
        }
      } else if (user.role === 'PRINCIPAL') {
        if (req.body.status) {
          updates.status = req.body.status;
        }
      }

      updates.updated_by = user.id;

      const updated = db.updateNotice(id, updates);

      db.logAudit({
        user_id: user.id,
        user_name: user.name,
        user_role: user.role,
        action: 'EDIT_NOTICE',
        details: `${user.role} updated notice #${id} ("${updated?.title}")`,
        ip_address: req.ip,
      });

      res.status(200).json({
        success: true,
        message: 'Notice updated successfully.',
        data: updated ? toNoticeDTO(updated) : null,
      });
    } catch (error: any) {
      if (error instanceof AttachmentValidationError) {
        res.status(error.statusCode).json({
          success: false,
          message: error.message,
        });
        return;
      }
      console.error('[noticeController.updateNotice] Error:', error);
      res.status(500).json({ success: false, message: error.message || 'Failed to update notice.' });
    }
  },

  /**
   * DELETE /api/notices/:id (Principal or HOD)
   * Deletes the notice document from MongoDB only (external BasePic files are not modified).
   */
  async deleteNotice(req: Request, res: Response): Promise<void> {
    try {
      const user = req.user!;
      const id = parseInt(req.params.id, 10);
      if (isNaN(id) || id <= 0) {
        res.status(400).json({ success: false, message: 'Invalid notice ID.' });
        return;
      }

      const existing = db.getNoticeById(id);
      if (!existing) {
        res.status(404).json({ success: false, message: 'Notice not found.' });
        return;
      }

      if (user.role === 'HOD' && existing.branch_id !== user.branch_id) {
        res.status(403).json({
          success: false,
          message: 'Forbidden: HOD can only delete notices belonging to their assigned branch.',
        });
        return;
      }

      db.deleteNotice(id);

      db.logAudit({
        user_id: user.id,
        user_name: user.name,
        user_role: user.role,
        action: 'DELETE_NOTICE',
        details: `${user.role} deleted notice #${id} ("${existing.title}")`,
        ip_address: req.ip,
      });

      res.status(200).json({
        success: true,
        message: 'Notice deleted successfully.',
      });
    } catch (error: any) {
      console.error('[noticeController.deleteNotice] Error:', error);
      res.status(500).json({ success: false, message: 'Failed to delete notice.' });
    }
  },

  /**
   * PATCH /api/notices/:id/publish
   */
  async publishNotice(req: Request, res: Response): Promise<void> {
    try {
      const user = req.user!;
      const id = parseInt(req.params.id, 10);
      const existing = db.getNoticeById(id);
      if (!existing) {
        res.status(404).json({ success: false, message: 'Notice not found.' });
        return;
      }

      if (user.role === 'HOD' && existing.branch_id !== user.branch_id) {
        res.status(403).json({ success: false, message: 'Forbidden: Branch access denied.' });
        return;
      }

      const settings = db.getSettings();
      let targetStatus: NoticeStatus = 'PUBLISHED';
      let message = 'Notice is now published on the public Notice Board.';

      if (user.role === 'HOD' && settings.approval_workflow_enabled) {
        targetStatus = 'PENDING';
        message = 'Notice submitted for Principal approval.';
      }

      const updated = db.updateNotice(id, {
        status: targetStatus,
        updated_by: user.id,
        approved_by: targetStatus === 'PUBLISHED' ? user.id : null,
      });

      db.logAudit({
        user_id: user.id,
        user_name: user.name,
        user_role: user.role,
        action: targetStatus === 'PUBLISHED' ? 'PUBLISH_NOTICE' : 'SUBMIT_NOTICE_APPROVAL',
        details: `${user.role} set notice #${id} status to ${targetStatus}`,
        ip_address: req.ip,
      });

      res.status(200).json({
        success: true,
        message,
        data: updated ? toNoticeDTO(updated) : null,
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: 'Failed to update publication status.' });
    }
  },

  /**
   * PATCH /api/notices/:id/unpublish
   */
  async unpublishNotice(req: Request, res: Response): Promise<void> {
    try {
      const user = req.user!;
      const id = parseInt(req.params.id, 10);
      const existing = db.getNoticeById(id);
      if (!existing) {
        res.status(404).json({ success: false, message: 'Notice not found.' });
        return;
      }

      if (user.role === 'HOD' && existing.branch_id !== user.branch_id) {
        res.status(403).json({ success: false, message: 'Forbidden: Branch access denied.' });
        return;
      }

      const updated = db.updateNotice(id, {
        status: 'UNPUBLISHED',
        updated_by: user.id,
      });

      db.logAudit({
        user_id: user.id,
        user_name: user.name,
        user_role: user.role,
        action: 'UNPUBLISH_NOTICE',
        details: `${user.role} unpublished notice #${id}`,
        ip_address: req.ip,
      });

      res.status(200).json({
        success: true,
        message: 'Notice has been unpublished from the public Notice Board.',
        data: updated ? toNoticeDTO(updated) : null,
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: 'Failed to unpublish notice.' });
    }
  },

  /**
   * POST /api/notices/:id/approve (Principal Only)
   */
  async approveNotice(req: Request, res: Response): Promise<void> {
    try {
      const user = req.user!;
      const id = parseInt(req.params.id, 10);
      const existing = db.getNoticeById(id);
      if (!existing) {
        res.status(404).json({ success: false, message: 'Notice not found.' });
        return;
      }

      const updated = db.updateNotice(id, {
        status: 'PUBLISHED',
        approved_by: user.id,
        updated_by: user.id,
        rejection_reason: null,
      });

      db.logAudit({
        user_id: user.id,
        user_name: user.name,
        user_role: user.role,
        action: 'APPROVE_NOTICE',
        details: `Principal approved notice #${id} ("${existing.title}")`,
        ip_address: req.ip,
      });

      res.status(200).json({
        success: true,
        message: 'Notice approved and published to the public Notice Board.',
        data: updated ? toNoticeDTO(updated) : null,
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: 'Failed to approve notice.' });
    }
  },

  /**
   * POST /api/notices/:id/reject (Principal Only)
   */
  async rejectNotice(req: Request, res: Response): Promise<void> {
    try {
      const user = req.user!;
      const id = parseInt(req.params.id, 10);
      const { reason } = req.body;
      const existing = db.getNoticeById(id);
      if (!existing) {
        res.status(404).json({ success: false, message: 'Notice not found.' });
        return;
      }

      const updated = db.updateNotice(id, {
        status: 'REJECTED',
        rejection_reason: reason ? sanitizeText(reason) : 'Rejected by Principal.',
        updated_by: user.id,
      });

      db.logAudit({
        user_id: user.id,
        user_name: user.name,
        user_role: user.role,
        action: 'REJECT_NOTICE',
        details: `Principal rejected notice #${id} ("${existing.title}"): ${reason || 'No reason provided'}`,
        ip_address: req.ip,
      });

      res.status(200).json({
        success: true,
        message: 'Notice has been rejected.',
        data: updated ? toNoticeDTO(updated) : null,
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: 'Failed to reject notice.' });
    }
  },

  /**
   * PUT /api/notices/:id/attachment (Add or replace BasePic attachment reference)
   */
  async updateAttachment(req: Request, res: Response): Promise<void> {
    try {
      const user = req.user!;
      const id = parseInt(req.params.id, 10);
      if (isNaN(id) || id <= 0) {
        res.status(400).json({ success: false, message: 'Invalid notice ID.' });
        return;
      }

      const existing = db.getNoticeById(id);
      if (!existing) {
        res.status(404).json({ success: false, message: 'Notice not found.' });
        return;
      }

      if (user.role === 'HOD' && existing.branch_id !== user.branch_id) {
        res.status(403).json({ success: false, message: 'Forbidden: Branch access denied.' });
        return;
      }

      const validated = validateAttachmentPayload({
        attachmentType: req.body.attachmentType,
        attachmentUrl: req.body.attachmentUrl,
        attachmentName: req.body.attachmentName,
      });

      const updated = db.updateNotice(id, {
        attachmentType: validated.attachmentType,
        attachmentUrl: validated.attachmentUrl,
        attachmentName: validated.attachmentName,
        attachmentProvider: validated.attachmentProvider,
        document_name: null,
        document_path: null,
        document_key: null,
        updated_by: user.id,
      });

      db.logAudit({
        user_id: user.id,
        user_name: user.name,
        user_role: user.role,
        action: 'UPDATE_ATTACHMENT',
        details: `${user.role} updated attachment on notice #${id} [Type: ${validated.attachmentType}, Provider: ${validated.attachmentProvider || 'none'}]`,
        ip_address: req.ip,
      });

      res.status(200).json({
        success: true,
        message:
          validated.attachmentType === 'none'
            ? 'Attachment reference removed from notice. Note: The external file on BasePic is not deleted.'
            : 'BasePic attachment link saved to notice.',
        data: updated ? toNoticeDTO(updated) : null,
      });
    } catch (error: any) {
      if (error instanceof AttachmentValidationError) {
        res.status(error.statusCode).json({
          success: false,
          message: error.message,
        });
        return;
      }
      res.status(500).json({
        success: false,
        message: error.message || 'Error updating attachment.',
      });
    }
  },

  /**
   * DELETE /api/notices/:id/attachment (and legacy alias DELETE /api/notices/:id/document)
   * Removes only the database reference without claiming that the external BasePic file has been deleted.
   */
  async removeAttachment(req: Request, res: Response): Promise<void> {
    try {
      const user = req.user!;
      const id = parseInt(req.params.id, 10);
      if (isNaN(id) || id <= 0) {
        res.status(400).json({ success: false, message: 'Invalid notice ID.' });
        return;
      }

      const existing = db.getNoticeById(id);
      if (!existing) {
        res.status(404).json({ success: false, message: 'Notice not found.' });
        return;
      }

      if (user.role === 'HOD' && existing.branch_id !== user.branch_id) {
        res.status(403).json({ success: false, message: 'Forbidden: Branch access denied.' });
        return;
      }

      const updated = db.updateNotice(id, {
        attachmentType: 'none',
        attachmentUrl: null,
        attachmentName: null,
        attachmentProvider: null,
        document_name: null,
        document_path: null,
        document_key: null,
        updated_by: user.id,
      });

      db.logAudit({
        user_id: user.id,
        user_name: user.name,
        user_role: user.role,
        action: 'REMOVE_ATTACHMENT',
        details: `${user.role} removed attachment database reference from notice #${id}`,
        ip_address: req.ip,
      });

      res.status(200).json({
        success: true,
        message:
          'Attachment reference removed from this notice. Note: The externally hosted file on BasePic was not deleted.',
        data: updated ? toNoticeDTO(updated) : null,
      });
    } catch (error: any) {
      res.status(500).json({ success: false, message: 'Failed to remove attachment reference.' });
    }
  },
};
