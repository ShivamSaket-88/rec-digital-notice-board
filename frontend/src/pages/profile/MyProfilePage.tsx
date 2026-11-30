import React, { useState } from 'react';
import { 
  User as UserIcon, 
  Mail, 
  KeyRound, 
  Shield, 
  Building2, 
  CheckCircle, 
  AlertCircle, 
  Save, 
  Lock, 
  Eye, 
  EyeOff, 
  Clock, 
  ShieldCheck,
  AlertTriangle,
  ArrowLeft
} from 'lucide-react';
import { User, Branch } from '../../types';
import { authService } from '../../services/authService';

interface MyProfileProps {
  user: User;
  branches: Branch[];
  onProfileUpdated: (updatedUser: User) => void;
  onBackToDashboard: () => void;
}

export const MyProfilePage: React.FC<MyProfileProps> = ({
  user,
  branches,
  onProfileUpdated,
  onBackToDashboard,
}) => {
  const isPrincipal = user.role === 'PRINCIPAL';
  const myBranch = user.branch || branches.find(b => b.id === user.branch_id);

  // Profile Edit States
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);
  const [profileMessage, setProfileMessage] = useState<{ text: string; isError: boolean } | null>(null);

  // Password Change States
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<{ text: string; isError: boolean } | null>(null);

  // Handle Profile Update
  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMessage(null);

    if (!name.trim()) {
      setProfileMessage({ text: 'Full Name cannot be blank.', isError: true });
      return;
    }

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setProfileMessage({ text: 'Please provide a valid official email address.', isError: true });
      return;
    }

    setIsUpdatingProfile(true);
    try {
      const res = await authService.updateProfile({
        name: name.trim(),
        email: email.trim().toLowerCase(),
      });

      if (res.token) {
        localStorage.setItem('rec_admin_token', res.token);
      }
      if (res.user) {
        localStorage.setItem('rec_admin_data', JSON.stringify(res.user));
        onProfileUpdated(res.user);
      }

      setProfileMessage({
        text: 'Profile details updated successfully! Your login email and display identity have been updated.',
        isError: false,
      });

      setTimeout(() => {
        setProfileMessage(null);
      }, 5000);
    } catch (err: any) {
      setProfileMessage({
        text: err.response?.data?.message || 'Failed to update profile. Please verify your inputs.',
        isError: true,
      });
    } finally {
      setIsUpdatingProfile(false);
    }
  };

  // Handle Password Change
  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordMessage(null);

    if (!currentPassword) {
      setPasswordMessage({ text: 'Please enter your current login password.', isError: true });
      return;
    }

    if (newPassword.length < 8) {
      setPasswordMessage({ text: 'New password must be at least 8 characters long.', isError: true });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordMessage({ text: 'New password and confirmation password do not match.', isError: true });
      return;
    }

    if (currentPassword === newPassword) {
      setPasswordMessage({ text: 'New password must be different from current password.', isError: true });
      return;
    }

    setIsChangingPassword(true);
    try {
      const res = await authService.changePassword({
        currentPassword,
        newPassword,
      });

      if (res.token) {
        localStorage.setItem('rec_admin_token', res.token);
      }

      // Update user state to clear must_change_password
      const updatedUser: User = {
        ...user,
        must_change_password: false,
      };
      localStorage.setItem('rec_admin_data', JSON.stringify(updatedUser));
      onProfileUpdated(updatedUser);

      setPasswordMessage({
        text: 'Your password has been changed successfully! Your account credentials have been secured.',
        isError: false,
      });

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');

      setTimeout(() => {
        setPasswordMessage(null);
      }, 5000);
    } catch (err: any) {
      setPasswordMessage({
        text: err.response?.data?.message || 'Failed to change password. Please verify current password.',
        isError: true,
      });
    } finally {
      setIsChangingPassword(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      {/* Back button & Title */}
      <div className="flex items-center justify-between mb-6">
        <button
          onClick={onBackToDashboard}
          className="flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-blue-900 bg-white border border-slate-200 px-3 py-1.5 rounded-lg transition hover:bg-slate-50 cursor-pointer shadow-xs"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Return to Dashboard</span>
        </button>
        <div className="text-xs text-slate-500 font-mono">
          User ID #{user.id}
        </div>
      </div>

      {/* Mandatory Password Change Banner (If Temporary Password was Issued) */}
      {user.must_change_password && (
        <div className="mb-6 bg-amber-50 border-2 border-amber-400 rounded-xl p-4 shadow-sm flex items-start gap-3 text-amber-950">
          <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <h4 className="text-sm font-bold">Action Required: Update Temporary Password</h4>
            <p className="text-xs text-amber-800 mt-1 leading-relaxed">
              Your password was recently reset by the Principal administrator. For security reasons, please change your temporary password to a confidential personal password using the form below.
            </p>
          </div>
        </div>
      )}

      {/* Profile Header Hero Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs mb-8">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
          <div className="w-20 h-20 rounded-2xl bg-linear-to-tr from-blue-950 to-indigo-800 flex items-center justify-center text-white text-2xl font-bold font-serif shadow-sm shrink-0">
            {user.name.split(' ').map(n => n[0]).slice(0, 2).join('')}
          </div>
          <div className="flex-1 text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mb-2">
              <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold ${
                isPrincipal
                  ? 'bg-amber-100 text-amber-900 border border-amber-300'
                  : 'bg-indigo-100 text-indigo-900 border border-indigo-300'
              }`}>
                {isPrincipal ? <Shield className="w-3.5 h-3.5 text-amber-700" /> : <Building2 className="w-3.5 h-3.5 text-indigo-700" />}
                <span>{isPrincipal ? 'Principal (Super Admin)' : `HOD — ${myBranch?.code || 'Department'}`}</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>Active Account</span>
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900">{user.name}</h2>
            <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center justify-center sm:justify-start gap-3">
              <span className="flex items-center gap-1">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                <span className="font-mono">{user.email}</span>
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-slate-400" />
                <span>{isPrincipal ? 'Rewa Engineering College (All Branches)' : `${myBranch?.name} (${myBranch?.code})`}</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* CARD 1: EDIT PROFILE DETAILS */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100">
              <UserIcon className="w-5 h-5 text-blue-900" />
              <div>
                <h3 className="text-sm font-bold text-slate-900">Personal Profile Details</h3>
                <p className="text-[11px] text-slate-500">Update your official display name and login email.</p>
              </div>
            </div>

            {profileMessage && (
              <div className={`p-3 rounded-xl mb-4 text-xs flex items-start gap-2 ${
                profileMessage.isError
                  ? 'bg-red-50 text-red-900 border border-red-200'
                  : 'bg-emerald-50 text-emerald-900 border border-emerald-200'
              }`}>
                {profileMessage.isError ? (
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                )}
                <span>{profileMessage.text}</span>
              </div>
            )}

            <form onSubmit={handleProfileSubmit} id="profile-form" className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    required
                    placeholder="e.g. Prof. (Dr.) Rajendra Prasad Tiwari"
                    className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Official Email Address <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    required
                    placeholder="e.g. admin@recrewa.ac.in"
                    className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
                  />
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  Updating this email immediately changes the login address required to access this portal.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Assigned Branch / Department
                </label>
                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-700 flex items-center justify-between">
                  <span className="font-semibold">
                    {isPrincipal ? 'All Engineering Branches' : `${myBranch?.name} (${myBranch?.code})`}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">
                    {isPrincipal ? 'SUPER ADMIN' : 'PRINCIPAL ASSIGNED'}
                  </span>
                </div>
                {!isPrincipal && (
                  <p className="text-[10px] text-slate-400 mt-1">
                    Branch assignments are controlled exclusively by the Principal.
                  </p>
                )}
              </div>
            </form>
          </div>

          <div className="pt-4 border-t border-slate-100 mt-6">
            <button
              type="submit"
              form="profile-form"
              disabled={isUpdatingProfile}
              className="w-full flex items-center justify-center gap-1.5 py-2.5 px-4 bg-blue-900 hover:bg-blue-800 disabled:bg-slate-400 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isUpdatingProfile ? 'Saving Changes...' : 'Save Profile Changes'}</span>
            </button>
          </div>
        </div>

        {/* CARD 2: CHANGE PASSWORD */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100">
              <Lock className="w-5 h-5 text-indigo-900" />
              <div>
                <h3 className="text-sm font-bold text-slate-900">Security & Password</h3>
                <p className="text-[11px] text-slate-500">Require current password verification to protect account.</p>
              </div>
            </div>

            {passwordMessage && (
              <div className={`p-3 rounded-xl mb-4 text-xs flex items-start gap-2 ${
                passwordMessage.isError
                  ? 'bg-red-50 text-red-900 border border-red-200'
                  : 'bg-emerald-50 text-emerald-900 border border-emerald-200'
              }`}>
                {passwordMessage.isError ? (
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                )}
                <span>{passwordMessage.text}</span>
              </div>
            )}

            <form onSubmit={handlePasswordSubmit} id="password-form" className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Current Password <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type={showCurrentPassword ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={e => setCurrentPassword(e.target.value)}
                    required
                    placeholder="Enter existing password"
                    className="w-full pl-9 pr-10 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  New Password <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    required
                    placeholder="Minimum 8 characters"
                    className="w-full pl-9 pr-10 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <div className="text-[10px] text-slate-400 mt-1">
                  Must be at least 8 characters. Bcrypt salted encryption (10 rounds) applied.
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Confirm New Password <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    required
                    placeholder="Re-enter new password"
                    className="w-full pl-9 pr-10 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </form>
          </div>

          <div className="pt-4 border-t border-slate-100 mt-6">
            <button
              type="submit"
              form="password-form"
              disabled={isChangingPassword}
              className="w-full flex items-center justify-center gap-1.5 py-2.5 px-4 bg-indigo-900 hover:bg-indigo-800 disabled:bg-slate-400 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{isChangingPassword ? 'Updating Password...' : 'Update Login Password'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Security & Access Rights Card */}
      <div className="mt-8 bg-slate-50 rounded-2xl border border-slate-200 p-6">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3 flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>Security & Authorization Governance</span>
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-slate-600">
          <div className="bg-white p-3.5 rounded-xl border border-slate-200">
            <div className="font-semibold text-slate-800 mb-1">Encrypted Credential Storage</div>
            <p className="text-[11px] text-slate-500">
              Passwords are never stored in plain text and never transmitted in responses. Salting with bcrypt ensures high resistance to credential tampering.
            </p>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200">
            <div className="font-semibold text-slate-800 mb-1">Strict Role Authorization</div>
            <p className="text-[11px] text-slate-500">
              {isPrincipal 
                ? 'Super Admin authority grants full governance over HOD account provisioning, notice publication, and system audit trails.' 
                : 'Departmental authority restricts notices strictly to your assigned academic branch. Department permissions are enforced on every API request.'}
            </p>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200">
            <div className="font-semibold text-slate-800 mb-1">Session Invalidation</div>
            <p className="text-[11px] text-slate-500">
              Password updates and administrative deactivations immediately increment your security token version, automatically revoking stale sessions.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
