import api from './api';
import { Branch, BranchHODInfo, AuditLog } from '../types';

export const userService = {
  // Principal: List HODs across all 5 branches
  async listHODs() {
    const res = await api.get<{ success: boolean; data: BranchHODInfo[]; branches?: Branch[] }>('/principal/hods');
    return res.data.data;
  },

  // Principal: Create HOD for a branch
  async createHOD(data: { name: string; email: string; password: string; branch_id: number }) {
    const res = await api.post<{ success: boolean; message: string; data: any }>('/principal/hods', data);
    return res.data;
  },

  // Principal: Update HOD (name, email, branch_id, is_active)
  async updateHOD(id: number, data: { name?: string; email?: string; branch_id?: number; is_active?: boolean }) {
    const res = await api.put<{ success: boolean; message: string; data: any }>(`/principal/hods/${id}`, data);
    return res.data;
  },

  // Principal: Toggle HOD Active status
  async toggleHODStatus(id: number, is_active: boolean) {
    const res = await api.put<{ success: boolean; message: string; is_active: boolean }>(
      `/principal/hods/${id}/status`,
      { is_active }
    );
    return res.data;
  },

  // Principal: Reset HOD password
  async resetHODPassword(id: number, newPassword?: string, requireChangeNextLogin?: boolean) {
    const res = await api.post<{ success: boolean; message: string; temporaryPassword: string; mustChangePassword: boolean }>(
      `/principal/hods/${id}/reset-password`,
      {
        newPassword,
        requireChangeNextLogin,
      }
    );
    return res.data;
  },

  // Principal: System audit logs
  async getAuditLogs() {
    const res = await api.get<{ success: boolean; data: AuditLog[] }>('/auth/audit-logs');
    return res.data.data;
  },

  // Get college branches
  async getBranches() {
    const res = await api.get<{ success: boolean; data: Branch[] }>('/branches');
    return res.data.data;
  },

  // Get notice categories
  async getCategories() {
    const res = await api.get<{ success: boolean; data: string[] }>('/categories');
    return res.data.data;
  },
};
