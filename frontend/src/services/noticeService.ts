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
};
