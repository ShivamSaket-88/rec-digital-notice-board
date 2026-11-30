import React, { useState } from 'react';
import { X, Lock, AlertCircle, Shield, KeyRound } from 'lucide-react';
import { User } from '../../types';
import { RecRewaLogo } from '../common/RecRewaLogo';
import { authService } from '../../services/authService';

interface LoginModalProps {
  isOpen: boolean;
  isConfigured: boolean;
  onClose: () => void;
  onOpenSetup: () => void;
  onLoginSuccess: (token: string, user: User) => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  isConfigured,
  onClose,
  onOpenSetup,
  onLoginSuccess,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const data = await authService.login(email.trim(), password);
      onLoginSuccess(data.token, data.user);
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div 
        className="relative bg-white w-full max-w-sm rounded-2xl shadow-2xl border border-slate-200 overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="bg-blue-950 text-white p-5 text-center relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 text-blue-200 hover:text-white p-1 rounded cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex justify-center mb-2.5">
            <div className="p-1.5 bg-white/10 rounded-full border border-white/20 backdrop-blur-xs shadow-inner">
              <RecRewaLogo size={52} className="drop-shadow-sm" />
            </div>
          </div>
          <h3 className="font-bold text-base font-serif">Administrative Portal Login</h3>
          <p className="text-xs text-blue-200 mt-0.5">Principal & Department HODs</p>
        </div>

        {/* First-time setup banner if not yet configured */}
        {!isConfigured && (
          <div className="bg-amber-50 border-b border-amber-200 p-3 text-xs text-amber-900 flex items-center justify-between">
            <div className="flex items-center gap-1.5 font-medium">
              <KeyRound className="w-4 h-4 text-amber-700 shrink-0" />
              <span>Principal account not setup yet</span>
            </div>
            <button
              onClick={() => {
                onClose();
                onOpenSetup();
              }}
              className="text-xs font-bold text-amber-800 underline hover:text-amber-950 cursor-pointer"
            >
              Run Setup
            </button>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleLogin} className="p-6 space-y-4 text-xs">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 p-2.5 rounded-lg flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block font-bold text-slate-700 uppercase mb-1">
              Official Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="e.g. admin@recrewa.ac.in or hod.cse@recrewa.ac.in"
              autoComplete="username"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900 bg-slate-50"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 uppercase mb-1">
              Account Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="••••••••••••"
              autoComplete="current-password"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900 bg-slate-50"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-blue-950 hover:bg-blue-900 text-white font-bold text-xs uppercase tracking-wider rounded-lg shadow-xs transition flex items-center justify-center space-x-2 cursor-pointer disabled:opacity-50"
          >
            {loading ? (
              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <span>Sign In to Dashboard</span>
            )}
          </button>

          <p className="text-[11px] text-slate-400 text-center pt-2 leading-relaxed">
            Role and branch authorization is securely enforced on the server for all operations.
          </p>
        </form>
      </div>
    </div>
  );
};
