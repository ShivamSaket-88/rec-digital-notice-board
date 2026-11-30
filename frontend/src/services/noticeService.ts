import api from './api';
import { AttachmentType, AttachmentValidationResult, Notice, NoticeWritePayload } from '../types';

export const noticeService = {
  async getNotices(params?: {
    search?: string;
    category?: string;
    branch?: string | number;
    status?: string;
  }) {
    const res = await api.get<{ success: boolean; count: number; data: Notice[] }>('/notices', {
      params,
    });
    return res.data.data;
  },

  async getNoticeById(id: number) {
    const res = await api.get<{ success: boolean; data: Notice }>(`/notices/${id}`);
    return res.data.data;
  },

  async validateAttachment(
    attachmentType: Exclude<AttachmentType, 'none'>,
    attachmentUrl: string,
    attachmentName?: string
  ) {
    const res = await api.post<{
      success: boolean;
      message: string;
      data: AttachmentValidationResult;
    }>('/notices/validate-attachment', {
      attachmentType,
      attachmentUrl,
      attachmentName,
    });
    return res.data;
  },

  async createNotice(payload: NoticeWritePayload) {
    const res = await api.post<{ success: boolean; message: string; data: Notice }>('/notices', payload);
    return res.data;
  },

  async updateNotice(id: number, payload: Partial<NoticeWritePayload>) {
    const res = await api.put<{ success: boolean; message: string; data: Notice }>(`/notices/${id}`, payload);
    return res.data;
  },

  async deleteNotice(id: number) {
    const res = await api.delete<{ success: boolean; message: string }>(`/notices/${id}`);
    return res.data;
  },

  async publishNotice(id: number) {
    const res = await api.patch<{ success: boolean; message: string; data: Notice }>(`/notices/${id}/publish`);
    return res.data;
  },

  async unpublishNotice(id: number) {
    const res = await api.patch<{ success: boolean; message: string; data: Notice }>(`/notices/${id}/unpublish`);
    return res.data;
  },

  async approveNotice(id: number) {
    const res = await api.post<{ success: boolean; message: string; data: Notice }>(`/notices/${id}/approve`);
    return res.data;
  },

  async rejectNotice(id: number, reason: string) {
    const res = await api.post<{ success: boolean; message: string; data: Notice }>(`/notices/${id}/reject`, {
      reason,
    });
    return res.data;
  },

  async updateAttachment(
    id: number,
    attachment: {
      attachmentType: AttachmentType;
      attachmentUrl?: string | null;
      attachmentName?: string | null;
    }
  ) {
    const res = await api.put<{ success: boolean; message: string; data: Notice }>(
      `/notices/${id}/attachment`,
      attachment
    );
    return res.data;
  },

  async removeAttachment(id: number) {
    const res = await api.delete<{ success: boolean; message: string; data: Notice }>(
      `/notices/${id}/attachment`
    );
    return res.data;
  },

  // Alias preserved for backwards compatibility
  async deleteDocument(id: number) {
    return this.removeAttachment(id);
  },

  /**
   * Fetches a PDF as a Blob strictly on explicit user click (Preview PDF or Download PDF).
   * Uses same-origin /api streaming endpoints so Content-Disposition: attachment headers
   * and external CORS rules never trigger silent browser downloads.
   */
  async fetchPdfBlob(options: {
    noticeId?: number;
    attachmentUrl?: string | null;
    attachmentName?: string | null;
    legacyDocumentPath?: string | null;
    mode: 'preview' | 'download';
    signal?: AbortSignal;
  }): Promise<{ blob: Blob; filename: string }> {
    const baseURL = (api.defaults.baseURL || '/api').replace(/\/+$/, '');
    const token = localStorage.getItem('rec_admin_token');
    const headers: Record<string, string> = {};
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    let response: Response;

    if (options.legacyDocumentPath && !options.attachmentUrl) {
      response = await fetch(options.legacyDocumentPath, {
        method: 'GET',
        headers,
        signal: options.signal,
      });
    } else if (options.noticeId && !options.attachmentUrl?.startsWith('__unsaved__')) {
      const url = `${baseURL}/notices/${options.noticeId}/attachment/stream?mode=${options.mode}`;
      response = await fetch(url, {
        method: 'GET',
        headers,
        signal: options.signal,
      });
    } else if (options.attachmentUrl) {
      headers['Content-Type'] = 'application/json';
      response = await fetch(`${baseURL}/notices/preview-pdf`, {
        method: 'POST',
        headers,
        signal: options.signal,
        body: JSON.stringify({
          attachmentUrl: options.attachmentUrl,
          attachmentName: options.attachmentName || undefined,
          mode: options.mode,
        }),
      });
    } else {
      throw new PdfFetchError('No PDF link is available for this notice.', false);
    }

    if (!response.ok) {
      let message = 'Unable to load this PDF from BasePic right now. Use "Open Original Link" to access it directly.';
      let isHtmlSharePage = false;
      try {
        const contentType = response.headers.get('content-type') || '';
        if (contentType.includes('application/json')) {
          const errJson = await response.json();
          if (errJson?.message) message = errJson.message;
          if (errJson?.isHtmlSharePage) isHtmlSharePage = true;
        }
      } catch {
        // Use fallback message
      }
      throw new PdfFetchError(message, isHtmlSharePage, response.status);
    }

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    const rawBlob = await response.blob();

    // Verify actual PDF magic signature (%PDF-) so HTML responses are never rendered as PDF
    const probeText = await rawBlob.slice(0, 1024).text();
    const hasPdfHeader = probeText.includes('%PDF-');
    if (!hasPdfHeader && !contentType.includes('application/pdf')) {
      const looksHtml = /<!doctype\s+html|<html[\s>]/i.test(probeText) || contentType.includes('text/html');
      throw new PdfFetchError(
        looksHtml
          ? 'This BasePic URL opens a web sharing page rather than a direct PDF file. Click "Open Original Link" to view or download it on BasePic.'
          : 'The external file could not be verified as a valid PDF document. Use "Open Original Link" to open it directly.',
        looksHtml
      );
    }

    // Extract filename from Content-Disposition or fallback to attachmentName
    let filename = options.attachmentName?.trim() || 'Notice_Document.pdf';
    const disposition = response.headers.get('content-disposition') || '';
    const match = disposition.match(/filename="?([^";\n]+)"?/i);
    if (match?.[1]) {
      filename = match[1].trim();
    }
    if (!filename.toLowerCase().endsWith('.pdf')) {
      filename = `${filename}.pdf`;
    }

    const pdfBlob = new Blob([rawBlob], { type: 'application/pdf' });
    return { blob: pdfBlob, filename };
  },
};

export class PdfFetchError extends Error {
  public readonly isHtmlSharePage: boolean;
  public readonly statusCode?: number;

  constructor(message: string, isHtmlSharePage = false, statusCode?: number) {
    super(message);
    this.name = 'PdfFetchError';
    this.isHtmlSharePage = isHtmlSharePage;
    this.statusCode = statusCode;
  }
}
