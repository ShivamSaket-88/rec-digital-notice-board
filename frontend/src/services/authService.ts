import api from './api';
import { User, SystemSettings } from '../types';

export const authService = {
  async getSetupStatus() {
    const res = await api.get<{ success: boolean; isConfigured: boolean }>('/auth/setup-status');
    return res.data;
  },

  async setupInitialPrincipal(data: { name: string; email: string; password: string }) {
    const res = await api.post<{ success: boolean; message: string; token: string; user: User }>(
      '/auth/setup-principal',
      data
    );
    return res.data;
  },

  async login(email: string, password: string) {
    const res = await api.post<{ success: boolean; message: string; token: string; user: User }>(
      '/auth/login',
      { email, password }
    );
    return res.data;
  },

  async getProfile() {
    const res = await api.get<{ success: boolean; user: User }>('/profile');
    return res.data.user;
  },

  async updateProfile(data: { name: string; email: string }) {
    const res = await api.put<{ success: boolean; message: string; token: string; user: User }>(
      '/profile',
      data
    );
    return res.data;
  },

  async changePassword(data: { currentPassword: string; newPassword: string }) {
    const res = await api.put<{ success: boolean; message: string; token: string }>(
      '/profile/password',
      data
    );
    return res.data;
  },

  async getSettings() {
    const res = await api.get<{ success: boolean; data: SystemSettings }>('/auth/settings');
    return res.data.data;
  },

  async updateSettings(data: { approval_workflow_enabled: boolean }) {
    const res = await api.put<{ success: boolean; message: string; data: SystemSettings }>('/auth/settings', data);
    return res.data;
  },
};
