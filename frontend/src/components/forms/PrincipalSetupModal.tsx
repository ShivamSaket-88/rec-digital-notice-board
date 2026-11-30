import React, { useState } from 'react';
import { X, ShieldCheck, KeyRound, AlertCircle, CheckCircle, Terminal } from 'lucide-react';
import { User } from '../../types';
import { RecRewaLogo } from '../common/RecRewaLogo';
import { authService } from '../../services/authService';

interface PrincipalSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSetupSuccess: (token: string, user: User) => void;
}

export const PrincipalSetupModal: React.FC<PrincipalSetupModalProps> = ({
  isOpen,
  onClose,
  onSetupSuccess,
}) => {
  const [name, setName] = useState('Prof. (Dr.) Rajendra Prasad Tiwari');
  const [email, setEmail] = useState('admin@recrewa.ac.in');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError('Password must be at least 8 characters for security compliance.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Password and confirm password do not match.');
      return;
    }

    setLoading(true);

    try {
      const data = await authService.setupInitialPrincipal({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
      });

      onSetupSuccess(data.token, data.user);
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to setup Principal account.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div 
        className="relative bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-linear-to-r from-blue-950 to-indigo-950 text-white p-6 text-center relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-blue-200 hover:text-white p-1 rounded cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex justify-center mb-2.5">
            <div className="p-2 bg-white/10 rounded-full border border-white/20 backdrop-blur-xs shadow-inner">
              <RecRewaLogo size={56} className="drop-shadow-sm" />
            </div>
          </div>
          <h3 className="font-bold text-lg font-serif">Initial Principal Account Setup</h3>
          <p className="text-xs text-blue-200 mt-1 max-w-sm mx-auto">
            Rewa Engineering College Digital Notice Board System
          </p>
        </div>

        {/* Form Body */}
        <div className="p-6">
          <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-2">
            <KeyRound className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <strong>Super Administrator Setup:</strong> This will create the initial Principal account. No fake passwords or accounts are pre-seeded. You can also run <code className="bg-amber-100 px-1 py-0.5 rounded font-mono">npm run setup:principal</code> from your terminal.
            </div>
          </div>

          {error && (
            <div className="mb-4 bg-red-50 border border-red-200 text-red-700 p-3 rounded-lg flex items-center space-x-2 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSetup} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-slate-700 uppercase mb-1">
                Principal Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Prof. (Dr.) Rajendra Prasad Tiwari"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900 bg-slate-50"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 uppercase mb-1">
                Official Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="admin@recrewa.ac.in"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900 bg-slate-50"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">
                  Secure Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Min 8 characters"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900 bg-slate-50"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 uppercase mb-1">
                  Confirm Password
                </label>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900 bg-slate-50"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3 bg-blue-950 hover:bg-blue-900 text-white font-bold text-xs uppercase tracking-wider rounded-lg shadow-xs transition flex items-center justify-center space-x-2 cursor-pointer disabled:opacity-50"
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Create Principal Account</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
