import React from 'react';
import { Calendar, Lock, LogOut, LayoutDashboard, Shield, Building2, KeyRound, User as UserIcon } from 'lucide-react';
import { RecRewaLogo } from '../common/RecRewaLogo';
import { getCurrentFormattedDate } from '../../utils/date';
import { User } from '../../types';

interface HeaderProps {
  currentView: 'home' | 'admin' | 'profile';
  setCurrentView: (view: 'home' | 'admin' | 'profile') => void;
  user: User | null;
  isConfigured: boolean;
  onOpenLogin: () => void;
  onOpenSetup: () => void;
  onLogout: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentView,
  setCurrentView,
  user,
  isConfigured,
  onOpenLogin,
  onOpenSetup,
  onLogout,
}) => {
  const currentDate = getCurrentFormattedDate();

  return (
    <header className="border-b border-slate-200 bg-white shadow-xs">
      {/* Top Collegiate Strip */}
      <div className="bg-[#0f172a] text-white text-xs py-1.5 px-4 border-b border-blue-950">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] font-medium text-slate-300 flex items-center gap-2">
            <span>Rewa Engineering College, Rewa (M.P.) — Govt Autonomous Institution</span>
          </div>
          <div className="text-[11px] text-amber-300 font-semibold tracking-wider font-mono">
            ESTD. 1964 • AICTE APPROVED
          </div>
        </div>
      </div>

      {/* Main Notice Board Banner */}
      <div className="max-w-6xl mx-auto px-4 py-4 flex flex-col md:flex-row items-center justify-between gap-4">
        <div 
          onClick={() => setCurrentView('home')}
          className="flex items-center space-x-3.5 cursor-pointer text-center md:text-left"
        >
          {/* Official REC Rewa Emblem SVG */}
          <RecRewaLogo size={68} className="drop-shadow-md shrink-0" />
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-blue-950 uppercase font-serif">
              Rewa Engineering College
            </h1>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xs sm:text-sm font-bold text-red-700 tracking-wider uppercase mt-0.5">
                Digital Notice Board Portal
              </h2>
            </div>
          </div>
        </div>

        {/* Navigation & User Status */}
        <div className="flex flex-wrap items-center justify-center md:justify-end gap-2.5">
          {/* Date Indicator */}
          <div className="flex items-center space-x-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 font-medium">
            <Calendar className="w-3.5 h-3.5 text-blue-900" />
            <span className="font-mono text-[11px]">{currentDate}</span>
          </div>

          <nav className="flex items-center space-x-2">
            <button
              onClick={() => setCurrentView('home')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition cursor-pointer ${
                currentView === 'home'
                  ? 'bg-blue-950 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200'
              }`}
            >
              Public Notice Board
            </button>

            {user ? (
              <div className="flex items-center space-x-2">
                {/* User Role Badge */}
                <div className={`hidden sm:flex items-center space-x-1 px-2.5 py-1 rounded-md text-[11px] font-bold border ${
                  user.role === 'PRINCIPAL'
                    ? 'bg-amber-50 text-amber-900 border-amber-300'
                    : 'bg-indigo-50 text-indigo-900 border-indigo-300'
                }`}>
                  {user.role === 'PRINCIPAL' ? (
                    <>
                      <Shield className="w-3 h-3 text-amber-700" />
                      <span>Principal (Super Admin)</span>
                    </>
                  ) : (
                    <>
                      <Building2 className="w-3 h-3 text-indigo-700" />
                      <span>HOD — {user.branch?.code || 'Branch'}</span>
                    </>
                  )}
                </div>

                {/* Dashboard Button */}
                <button
                  onClick={() => setCurrentView('admin')}
                  className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    currentView === 'admin'
                      ? 'bg-blue-900 text-white shadow-xs'
                      : 'bg-blue-50 text-blue-900 hover:bg-blue-100 border border-blue-200'
                  }`}
                >
                  <LayoutDashboard className="w-3.5 h-3.5" />
                  <span>{user.role === 'PRINCIPAL' ? 'Principal Dashboard' : 'HOD Dashboard'}</span>
                </button>

                {/* My Profile Button */}
                <button
                  onClick={() => setCurrentView('profile')}
                  className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    currentView === 'profile'
                      ? 'bg-blue-900 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200'
                  }`}
                  title="View and manage your account profile & credentials"
                >
                  <UserIcon className="w-3.5 h-3.5" />
                  <span>My Profile</span>
                </button>

                {/* Logout Button */}
                <button
                  onClick={onLogout}
                  title="Logout"
                  className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg border border-slate-200 transition cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : isConfigured ? (
              <button
                onClick={onOpenLogin}
                className="flex items-center space-x-1.5 px-3 py-1.5 bg-blue-900 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg shadow-xs transition cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Admin Login</span>
              </button>
            ) : (
              <button
                onClick={onOpenSetup}
                className="flex items-center space-x-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold rounded-lg shadow-xs transition cursor-pointer animate-bounce"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Principal Setup</span>
              </button>
            )}
          </nav>
        </div>
      </div>
    </header>
  );
};
