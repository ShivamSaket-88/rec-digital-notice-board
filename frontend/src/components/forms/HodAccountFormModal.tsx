import React, { useState } from 'react';
import { User, Branch, BranchHODInfo } from '../../types';
import { Users, Mail, Building2, KeyRound, CheckCircle, AlertCircle, X, Shield, Lock, RotateCcw } from 'lucide-react';

interface HodAccountFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  hodInfo: BranchHODInfo | null;
  branches: Branch[];
  onSaveProfile: (hodId: number, data: { name: string; email: string; branch_id: number }) => Promise<void>;
  onResetPassword: (hodId: number, tempPassword?: string) => Promise<string | void>;
  onToggleStatus: (hodId: number, isActive: boolean) => Promise<void>;
}

export const HodAccountFormModal: React.FC<HodAccountFormModalProps> = ({
  isOpen,
  onClose,
  hodInfo,
  branches,
  onSaveProfile,
  onResetPassword,
  onToggleStatus,
}) => {
  if (!isOpen || !hodInfo || !hodInfo.hod) return null;

  const hod = hodInfo.hod;
  const [name, setName] = useState(hod.name);
  const [email, setEmail] = useState(hod.email);
  const [branchId, setBranchId] = useState<number>(hod.branch_id || hodInfo.branch.id);
  const [tempPassword, setTempPassword] = useState('');
  const [activeTab, setActiveTab] = useState<'profile' | 'password' | 'status'>('profile');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [generatedPass, setGeneratedPass] = useState<string | null>(null);

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) {
      setError('Name and email are required');
      return;
    }
    try {
      setLoading(true);
      setError(null);
      setSuccess(null);
      await onSaveProfile(hod.id, {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        branch_id: branchId,
      });
      setSuccess('HOD profile and branch assignment updated successfully');
    } catch (err: any) {
      setError(err?.message || 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError(null);
      setSuccess(null);
      const resPass = await onResetPassword(hod.id, tempPassword || undefined);
      if (resPass) {
        setGeneratedPass(resPass);
      }
      setSuccess('Temporary password issued. HOD will be required to change it at next login.');
      setTempPassword('');
    } catch (err: any) {
      setError(err?.message || 'Failed to reset password');
    } finally {
      setLoading(false);
    }
  };

  const handleStatusToggle = async () => {
    try {
      setLoading(true);
      setError(null);
      setSuccess(null);
      const newStatus = !hod.is_active;
      await onToggleStatus(hod.id, newStatus);
      setSuccess(`Account status changed to ${newStatus ? 'ACTIVE' : 'DEACTIVATED'}`);
    } catch (err: any) {
      setError(err?.message || 'Failed to update account status');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl max-w-xl w-full overflow-hidden border border-slate-200 my-8">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-amber-400" />
            <div>
              <h3 className="font-semibold text-base">Manage HOD Account</h3>
              <p className="text-xs text-slate-400">{hodInfo.branch.name} ({hodInfo.branch.code})</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white rounded-lg p-1 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-6 pt-3">
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`pb-3 px-3 text-xs font-semibold border-b-2 transition-colors ${
              activeTab === 'profile'
                ? 'border-blue-900 text-blue-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Edit Profile & Branch
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('password')}
            className={`pb-3 px-3 text-xs font-semibold border-b-2 transition-colors ${
              activeTab === 'password'
                ? 'border-blue-900 text-blue-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Reset Password
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('status')}
            className={`pb-3 px-3 text-xs font-semibold border-b-2 transition-colors ${
              activeTab === 'status'
                ? 'border-blue-900 text-blue-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Account Access & Status
          </button>
        </div>

        <div className="p-6">
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg flex items-start gap-2">
              <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{success}</span>
            </div>
          )}

          {/* TAB 1: EDIT PROFILE */}
          {activeTab === 'profile' && (
            <form onSubmit={handleProfileSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Full Name & Academic Title *
                </label>
                <div className="relative">
                  <Users className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Dr. P. K. Jain"
                    className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Official Email Address *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. hod.cse@recrewa.ac.in"
                    className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Must be unique. Changing this modifies the HOD's login identity.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  Assigned Engineering Branch *
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <select
                    value={branchId}
                    onChange={(e) => setBranchId(Number(e.target.value))}
                    className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} ({b.code})
                      </option>
                    ))}
                  </select>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  Only the Principal can reassign branches. Branch permissions take effect immediately.
                </p>
              </div>

              <div className="pt-4 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-sm text-slate-700 hover:bg-slate-50 font-medium"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2 bg-blue-900 text-white rounded-lg text-sm font-semibold hover:bg-blue-800 disabled:opacity-50"
                >
                  {loading ? 'Saving...' : 'Save Profile Changes'}
                </button>
              </div>
            </form>
          )}

          {/* TAB 2: RESET PASSWORD */}
          {activeTab === 'password' && (
            <form onSubmit={handlePasswordResetSubmit} className="space-y-4">
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 text-xs">
                <p className="font-semibold mb-1 flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4" />
                  Principal Security Reset
                </p>
                <p>
                  You can specify a temporary password or leave blank to auto-generate a secure random 10-character password.
                  The HOD will be prompted to choose a new password upon their next login.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                  New Temporary Password (Optional)
                </label>
                <input
                  type="text"
                  value={tempPassword}
                  onChange={(e) => setTempPassword(e.target.value)}
                  placeholder="Leave empty to auto-generate secure password"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {generatedPass && (
                <div className="p-3 bg-slate-100 border border-slate-300 rounded-lg">
                  <span className="text-xs text-slate-500 block mb-1">Generated Temporary Password:</span>
                  <div className="flex items-center justify-between">
                    <code className="text-sm font-mono font-bold text-blue-950 bg-white px-2 py-1 rounded border border-slate-200">
                      {generatedPass}
                    </code>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard.writeText(generatedPass)}
                      className="text-xs text-blue-700 hover:underline font-medium"
                    >
                      Copy to Clipboard
                    </button>
                  </div>
                </div>
              )}

              <div className="pt-4 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-sm text-slate-700 hover:bg-slate-50 font-medium"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2 bg-amber-600 text-white rounded-lg text-sm font-semibold hover:bg-amber-700 disabled:opacity-50"
                >
                  {loading ? 'Processing...' : 'Issue Temporary Password'}
                </button>
              </div>
            </form>
          )}

          {/* TAB 3: ACCOUNT STATUS & ACCESS */}
          {activeTab === 'status' && (
            <div className="space-y-4">
              <div className="p-4 border rounded-xl flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-semibold text-slate-800">Account Active State</h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {hod.is_active
                      ? 'Account is active and authorized to publish notices.'
                      : 'Account is deactivated. Login and notices are currently disabled.'}
                  </p>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold ${
                    hod.is_active
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-red-100 text-red-800'
                  }`}
                >
                  {hod.is_active ? 'ACTIVE' : 'DEACTIVATED'}
                </span>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleStatusToggle}
                  className={`w-full py-2.5 px-4 rounded-lg text-sm font-semibold text-white transition-colors ${
                    hod.is_active
                      ? 'bg-red-700 hover:bg-red-800'
                      : 'bg-emerald-700 hover:bg-emerald-800'
                  }`}
                >
                  {hod.is_active ? 'Deactivate HOD Account' : 'Reactivate HOD Account'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
