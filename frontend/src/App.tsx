import React, { useState, useEffect, useCallback } from 'react';
import { Header } from './components/layout/Header';
import { Footer } from './components/layout/Footer';
import { PublicNoticeBoardPage } from './pages/public/PublicNoticeBoardPage';
import { PrincipalDashboardPage } from './pages/principal/PrincipalDashboardPage';
import { MyProfilePage } from './pages/profile/MyProfilePage';
import { LoginModal } from './components/forms/LoginModal';
import { PrincipalSetupModal } from './components/forms/PrincipalSetupModal';
import { SetupGuideModal } from './components/common/SetupGuideModal';
import { Notice, User, Branch, SystemSettings } from './types';
import { noticeService } from './services/noticeService';
import { authService } from './services/authService';
import { userService } from './services/userService';

const DEFAULT_BRANCHES: Branch[] = [
  { id: 1, code: 'CSE', name: 'Computer Science and Engineering' },
  { id: 2, code: 'EC', name: 'Electronics and Communication Engineering' },
  { id: 3, code: 'EE', name: 'Electrical Engineering' },
  { id: 4, code: 'CE', name: 'Civil Engineering' },
  { id: 5, code: 'ME', name: 'Mechanical Engineering' },
];

const DEFAULT_CATEGORIES = [
  'General',
  'Examination',
  'Academic',
  'Circular',
  'Event',
  'Other',
];

export default function App() {
  const [currentView, setCurrentView] = useState<'home' | 'admin' | 'profile'>('home');
  const [notices, setNotices] = useState<Notice[]>([]);
  const [branches, setBranches] = useState<Branch[]>(DEFAULT_BRANCHES);
  const [categories, setCategories] = useState<string[]>(DEFAULT_CATEGORIES);
  const [settings, setSettings] = useState<SystemSettings>({ approval_workflow_enabled: true });
  const [isConfigured, setIsConfigured] = useState<boolean>(true);
  const [loading, setLoading] = useState(true);

  // Authentication State
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('rec_admin_token'));
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('rec_admin_data');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return null;
      }
    }
    return null;
  });

  // Modal dialog states
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [isSetupModalOpen, setIsSetupModalOpen] = useState(false);
  const [isGuideModalOpen, setIsGuideModalOpen] = useState(false);

  // Fetch branches and system setup status
  const checkInitialSetup = useCallback(async () => {
    try {
      const statusRes = await authService.getSetupStatus();
      setIsConfigured(statusRes.isConfigured);
    } catch (err) {
      console.warn('[App] Setup status check:', err);
    }

    try {
      const branchData = await userService.getBranches();
      if (branchData && branchData.length > 0) {
        setBranches(branchData);
      }
    } catch (err) {
      console.warn('[App] Branches load error:', err);
    }

    try {
      const catData = await userService.getCategories();
      if (catData && catData.length > 0) {
        setCategories(catData);
      }
    } catch (err) {
      console.warn('[App] Categories load error:', err);
    }
  }, []);

  // Fetch workflow settings
  const fetchSettings = useCallback(async () => {
    if (!token) return;
    try {
      const settingsData = await authService.getSettings();
      if (settingsData) {
        setSettings(settingsData);
      }
    } catch {
      // Ignored for non-admins
    }
  }, [token]);

  // Fetch notices
  const fetchNotices = useCallback(async () => {
    setLoading(true);
    try {
      const data = await noticeService.getNotices();
      setNotices(data || []);
    } catch (err) {
      console.error('[App] Failed to load notices:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    checkInitialSetup();
    fetchNotices();
  }, [checkInitialSetup, fetchNotices]);

  useEffect(() => {
    if (token) {
      fetchSettings();
    }
  }, [token, fetchSettings]);

  // Verify session token on mount & sync live profile
  useEffect(() => {
    if (token) {
      authService.getProfile()
        .then(profile => {
          setUser(profile);
          localStorage.setItem('rec_admin_data', JSON.stringify(profile));
        })
        .catch(() => {
          setToken(null);
          setUser(null);
          localStorage.removeItem('rec_admin_token');
          localStorage.removeItem('rec_admin_data');
        });
    }
  }, [token]);

  const handleLoginSuccess = (newToken: string, userData: User) => {
    setToken(newToken);
    setUser(userData);
    localStorage.setItem('rec_admin_token', newToken);
    localStorage.setItem('rec_admin_data', JSON.stringify(userData));
    if (userData.must_change_password) {
      setCurrentView('profile');
    } else {
      setCurrentView('admin');
    }
    fetchNotices();
  };

  const handleSetupSuccess = (newToken: string, userData: User) => {
    setIsConfigured(true);
    handleLoginSuccess(newToken, userData);
  };

  const handleProfileUpdated = (updatedUser: User) => {
    setUser(updatedUser);
    localStorage.setItem('rec_admin_data', JSON.stringify(updatedUser));
  };

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('rec_admin_token');
    localStorage.removeItem('rec_admin_data');
    setCurrentView('home');
    fetchNotices();
  };

  const handleNavigate = (view: 'home' | 'admin' | 'profile') => {
    if ((view === 'admin' || view === 'profile') && !user) {
      if (!isConfigured) {
        setIsSetupModalOpen(true);
      } else {
        setIsLoginModalOpen(true);
      }
      return;
    }
    setCurrentView(view);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 font-sans selection:bg-blue-900 selection:text-white">
      {/* College Header */}
      <Header
        currentView={currentView}
        setCurrentView={handleNavigate}
        user={user}
        isConfigured={isConfigured}
        onOpenLogin={() => setIsLoginModalOpen(true)}
        onOpenSetup={() => setIsSetupModalOpen(true)}
        onLogout={handleLogout}
      />

      {/* Main Body */}
      <main className="flex-1">
        {currentView === 'profile' && user ? (
          <MyProfilePage
            user={user}
            branches={branches}
            onProfileUpdated={handleProfileUpdated}
            onBackToDashboard={() => setCurrentView('admin')}
          />
        ) : currentView === 'admin' && user ? (
          <PrincipalDashboardPage
            user={user}
            notices={notices}
            branches={branches}
            categories={categories}
            settings={settings}
            onRefresh={fetchNotices}
            onRefreshSettings={fetchSettings}
            onLogout={handleLogout}
            onProfileUpdated={handleProfileUpdated}
          />
        ) : (
          <PublicNoticeBoardPage
            notices={notices}
            loading={loading}
            onRefresh={fetchNotices}
            categories={categories}
            branches={branches}
          />
        )}
      </main>

      {/* College Footer */}
      <Footer onOpenDocs={() => setIsGuideModalOpen(true)} />

      {/* Login Modal */}
      <LoginModal
        isOpen={isLoginModalOpen}
        isConfigured={isConfigured}
        onClose={() => setIsLoginModalOpen(false)}
        onOpenSetup={() => setIsSetupModalOpen(true)}
        onLoginSuccess={handleLoginSuccess}
      />

      {/* Initial Principal Setup Modal */}
      <PrincipalSetupModal
        isOpen={isSetupModalOpen}
        onClose={() => setIsSetupModalOpen(false)}
        onSetupSuccess={handleSetupSuccess}
      />

      {/* VS Code Setup & AWS Architecture Guide Modal */}
      <SetupGuideModal
        isOpen={isGuideModalOpen}
        onClose={() => setIsGuideModalOpen(false)}
      />
    </div>
  );
}
