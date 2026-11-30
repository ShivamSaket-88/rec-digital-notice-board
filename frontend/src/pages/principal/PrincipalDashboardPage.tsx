import React, { useState, useEffect, useMemo } from 'react';
import { 
  Save,
  PlusCircle, 
  Trash2, 
  Edit3, 
  Search, 
  CheckCircle, 
  AlertCircle, 
  Download, 
  Eye, 
  EyeOff, 
  FileText,
  X,
  Upload,
  Shield,
  Building2,
  Users,
  Settings,
  History,
  Check,
  Clock,
  AlertTriangle,
  RotateCcw,
  Lock,
  UserCheck,
  UserX,
  Sparkles,
  Globe2,
  KeyRound,
  Copy,
  User as UserIcon,
  Mail,
  RefreshCw,
  Image as ImageIcon
} from 'lucide-react';
import { Notice, User, Branch, BranchHODInfo, AuditLog, SystemSettings, VisibilityScope } from '../../types';
import { formatNoticeDate } from '../../utils/date';
import { noticeService } from '../../services/noticeService';
import { authService } from '../../services/authService';
import { userService } from '../../services/userService';
import { MyProfilePage } from '../profile/MyProfilePage';
import { AttachmentInputSection, AttachmentFormValue } from '../../components/notices/AttachmentInputSection';
import { NoticeAttachmentViewer } from '../../components/notices/NoticeAttachmentViewer';
import { validateBasePicUrlClient } from '../../utils/basepic';

interface AdminPanelProps {
  user: User;
  notices: Notice[];
  branches: Branch[];
  categories: string[];
  settings: SystemSettings;
  onRefresh: () => void;
  onRefreshSettings: () => void;
  onLogout: () => void;
  onProfileUpdated?: (updatedUser: User) => void;
  initialTab?: 'notices' | 'create' | 'hods' | 'audit' | 'profile';
}

export const PrincipalDashboardPage: React.FC<AdminPanelProps> = ({
  user,
  notices,
  branches,
  categories,
  settings,
  onRefresh,
  onRefreshSettings,
  onLogout,
  onProfileUpdated,
  initialTab = 'notices',
}) => {
  const isPrincipal = user.role === 'PRINCIPAL';
  const myBranch = user.branch;

  // Active Tab:
  // For Principal: 'notices' | 'create' | 'hods' | 'audit' | 'profile'
  // For HOD: 'notices' | 'create' | 'profile'
  const [activeTab, setActiveTab] = useState<'notices' | 'create' | 'hods' | 'audit' | 'profile'>(initialTab);

  // Filter States for Notices Tab
  const [searchFilter, setSearchFilter] = useState('');
  const [branchFilter, setBranchFilter] = useState<'ALL' | 'COLLEGE_WIDE' | number>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');

  // Create Notice Form States
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(categories[0] || 'General');
  const [noticeDate, setNoticeDate] = useState(new Date().toISOString().split('T')[0]);
  const [isImportant, setIsImportant] = useState(false);
  const [createAttachment, setCreateAttachment] = useState<AttachmentFormValue>({
    attachmentType: 'none',
    attachmentUrl: '',
    attachmentName: '',
  });
  const [createScope, setCreateScope] = useState<VisibilityScope>(isPrincipal ? 'COLLEGE_WIDE' : 'BRANCH_SPECIFIC');
  const [createBranchId, setCreateBranchId] = useState<number>(branches[0]?.id || 1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formFeedback, setFormFeedback] = useState<{ text: string; isError: boolean } | null>(null);

  // Edit Notice Modal States
  const [editingNotice, setEditingNotice] = useState<Notice | null>(null);
  const [editAttachment, setEditAttachment] = useState<AttachmentFormValue>({
    attachmentType: 'none',
    attachmentUrl: '',
    attachmentName: '',
  });
  const [editRemoveAttachment, setEditRemoveAttachment] = useState(false);
  const [editFormError, setEditFormError] = useState<string | null>(null);
  const [isEditSubmitting, setIsEditSubmitting] = useState(false);

  // Inline attachment preview toggle in Notice Management list
  const [previewNoticeId, setPreviewNoticeId] = useState<number | null>(null);

  // Reject Notice Modal States (Principal only)
  const [rejectingNotice, setRejectingNotice] = useState<Notice | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [isRejecting, setIsRejecting] = useState(false);

  // HOD Management States (Principal only)
  const [hodList, setHodList] = useState<BranchHODInfo[]>([]);
  const [loadingHods, setLoadingHods] = useState(false);
  const [hodSearchFilter, setHodSearchFilter] = useState('');
  const [hodStatusFilter, setHodStatusFilter] = useState<'ALL' | 'ACTIVE' | 'DEACTIVATED'>('ALL');

  // Create HOD Modal
  const [isCreateHODModalOpen, setIsCreateHODModalOpen] = useState(false);
  const [newHODName, setNewHODName] = useState('');
  const [newHODEmail, setNewHODEmail] = useState('');
  const [newHODPassword, setNewHODPassword] = useState('');
  const [newHODBranchId, setNewHODBranchId] = useState<number>(branches[0]?.id || 1);
  const [hodModalError, setHodModalError] = useState('');
  const [isCreatingHOD, setIsCreatingHOD] = useState(false);

  // Edit HOD Profile Modal
  const [editingHOD, setEditingHOD] = useState<BranchHODInfo | null>(null);
  const [editHODName, setEditHODName] = useState('');
  const [editHODEmail, setEditHODEmail] = useState('');
  const [editHODBranchId, setEditHODBranchId] = useState<number>(1);
  const [editHODIsActive, setEditHODIsActive] = useState(true);
  const [editHODError, setEditHODError] = useState('');
  const [isUpdatingHOD, setIsUpdatingHOD] = useState(false);

  // Reset HOD Password Modal
  const [resetHODTarget, setResetHODTarget] = useState<BranchHODInfo | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [requireChangeNextLogin, setRequireChangeNextLogin] = useState(true);
  const [isResettingPassword, setIsResettingPassword] = useState(false);
  const [resetFeedback, setResetFeedback] = useState<{ text: string; isError: boolean } | null>(null);
  const [generatedTempPassword, setGeneratedTempPassword] = useState<string | null>(null);
  const [copiedTempPassword, setCopiedTempPassword] = useState(false);

  // Audit Logs States (Principal only)
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loadingAudit, setLoadingAudit] = useState(false);

  // Toggle approval workflow
  const [isUpdatingSettings, setIsUpdatingSettings] = useState(false);

  // Fetch HODs when Principal opens HOD tab
  const fetchHODs = async () => {
    if (!isPrincipal) return;
    setLoadingHods(true);
    try {
      const data = await userService.listHODs();
      setHodList(data || []);
    } catch (err) {
      console.error('Failed to load HODs:', err);
    } finally {
      setLoadingHods(false);
    }
  };

  // Fetch Audit Logs when Principal opens Audit tab
  const fetchAuditLogs = async () => {
    if (!isPrincipal) return;
    setLoadingAudit(true);
    try {
      const data = await userService.getAuditLogs();
      setAuditLogs(data || []);
    } catch (err) {
      console.error('Failed to load audit logs:', err);
    } finally {
      setLoadingAudit(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'hods') {
      fetchHODs();
    } else if (activeTab === 'audit') {
      fetchAuditLogs();
    }
  }, [activeTab]);

  // Statistics Computations
  const stats = useMemo(() => {
    const total = notices.length;
    const published = notices.filter(n => n.status === 'PUBLISHED').length;
    const pending = notices.filter(n => n.status === 'PENDING').length;
    const drafts = notices.filter(n => n.status === 'DRAFT').length;
    const rejected = notices.filter(n => n.status === 'REJECTED').length;

    return { total, published, pending, drafts, rejected };
  }, [notices]);

  // Filtered notices for management list
  const displayNotices = useMemo(() => {
    let list = [...notices];

    if (isPrincipal && branchFilter !== 'ALL') {
      if (branchFilter === 'COLLEGE_WIDE') {
        list = list.filter(n => n.visibility_scope === 'COLLEGE_WIDE');
      } else {
        list = list.filter(n => n.branch_id === branchFilter);
      }
    }

    if (statusFilter !== 'ALL') {
      list = list.filter(n => n.status === statusFilter);
    }

    if (categoryFilter !== 'ALL') {
      list = list.filter(n => n.category.toLowerCase() === categoryFilter.toLowerCase());
    }

    if (searchFilter.trim()) {
      const q = searchFilter.toLowerCase().trim();
      list = list.filter(
        n => n.title.toLowerCase().includes(q) || (n.description || n.content || '').toLowerCase().includes(q)
      );
    }

    return list;
  }, [notices, isPrincipal, branchFilter, statusFilter, categoryFilter, searchFilter]);

  // Filtered HOD list for table
  const displayHods = useMemo(() => {
    let list = [...hodList];

    if (hodStatusFilter === 'ACTIVE') {
      list = list.filter(item => item.hod && item.hod.is_active);
    } else if (hodStatusFilter === 'DEACTIVATED') {
      list = list.filter(item => item.hod && !item.hod.is_active);
    }

    if (hodSearchFilter.trim()) {
      const q = hodSearchFilter.toLowerCase().trim();
      list = list.filter(item => {
        const branchMatch = item.branch.code.toLowerCase().includes(q) || item.branch.name.toLowerCase().includes(q);
        const hodMatch = item.hod && (item.hod.name.toLowerCase().includes(q) || item.hod.email.toLowerCase().includes(q));
        return branchMatch || hodMatch;
      });
    }

    return list;
  }, [hodList, hodStatusFilter, hodSearchFilter]);

  // Handle Toggle Approval Workflow (Principal only)
  const handleToggleApprovalWorkflow = async () => {
    setIsUpdatingSettings(true);
    try {
      await authService.updateSettings({
        approval_workflow_enabled: !settings.approval_workflow_enabled,
      });
      onRefreshSettings();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to update approval workflow setting.');
    } finally {
      setIsUpdatingSettings(false);
    }
  };

  // Handle Create Notice Submission
  const handleCreateNotice = async (action: 'PUBLISH' | 'DRAFT' | 'SUBMIT') => {
    setFormFeedback(null);
    if (!title.trim() || !description.trim()) {
      setFormFeedback({ text: 'Please fill in both the Title and Description fields.', isError: true });
      return;
    }

    if (createAttachment.attachmentType !== 'none') {
      const check = validateBasePicUrlClient(createAttachment.attachmentUrl, createAttachment.attachmentType);
      if (!check.valid) {
        setFormFeedback({
          text: check.error || 'Please provide a valid HTTPS BasePic attachment URL.',
          isError: true,
        });
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const targetScope: 'COLLEGE_WIDE' | 'BRANCH_SPECIFIC' = isPrincipal
        ? (createScope === 'BRANCH_SPECIFIC' ? 'BRANCH_SPECIFIC' : 'COLLEGE_WIDE')
        : 'BRANCH_SPECIFIC';

      const targetBranchId =
        targetScope === 'BRANCH_SPECIFIC'
          ? (isPrincipal ? createBranchId : (myBranch?.id ?? user.branch_id ?? null))
          : null;

      await noticeService.createNotice({
        title: title.trim(),
        description: description.trim(),
        category,
        notice_date: noticeDate,
        is_important: isImportant ? 1 : 0,
        requested_action: action,
        visibility_scope: targetScope,
        branch_id: targetBranchId,
        attachmentType: createAttachment.attachmentType,
        attachmentUrl:
          createAttachment.attachmentType !== 'none' ? createAttachment.attachmentUrl.trim() : null,
        attachmentName:
          createAttachment.attachmentType !== 'none'
            ? createAttachment.attachmentName.trim() || null
            : null,
      });

      setFormFeedback({
        text: action === 'PUBLISH'
          ? 'Notice has been published live to the Digital Notice Board!'
          : action === 'SUBMIT'
          ? 'Notice submitted successfully to Principal for review.'
          : 'Notice saved as draft.',
        isError: false,
      });

      // Clear form
      setTitle('');
      setDescription('');
      setCreateAttachment({
        attachmentType: 'none',
        attachmentUrl: '',
        attachmentName: '',
      });
      setIsImportant(false);

      onRefresh();
      setTimeout(() => {
        setActiveTab('notices');
        setFormFeedback(null);
      }, 1200);
    } catch (err: any) {
      setFormFeedback({
        text: err.response?.data?.message || 'Failed to create notice. Please try again.',
        isError: true,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Notice Edit Submission
  const handleEditNoticeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingNotice) return;

    setEditFormError(null);
    if (editAttachment.attachmentType !== 'none') {
      const check = validateBasePicUrlClient(editAttachment.attachmentUrl, editAttachment.attachmentType);
      if (!check.valid) {
        setEditFormError(check.error || 'Please provide a valid HTTPS BasePic attachment URL.');
        return;
      }
    }

    setIsEditSubmitting(true);
    try {
      await noticeService.updateNotice(editingNotice.id, {
        title: editingNotice.title,
        description: editingNotice.description || editingNotice.content || '',
        category: editingNotice.category,
        notice_date: editingNotice.notice_date || new Date().toISOString().split('T')[0],
        is_important: editingNotice.is_important === 1 ? 1 : 0,
        attachmentType: editAttachment.attachmentType,
        attachmentUrl:
          editAttachment.attachmentType !== 'none' ? editAttachment.attachmentUrl.trim() : null,
        attachmentName:
          editAttachment.attachmentType !== 'none' ? editAttachment.attachmentName.trim() || null : null,
        removeAttachment: editRemoveAttachment && editAttachment.attachmentType === 'none',
      });
      setEditingNotice(null);
      setEditAttachment({ attachmentType: 'none', attachmentUrl: '', attachmentName: '' });
      setEditRemoveAttachment(false);
      setEditFormError(null);
      onRefresh();
    } catch (err: any) {
      setEditFormError(err.response?.data?.message || 'Failed to update notice.');
    } finally {
      setIsEditSubmitting(false);
    }
  };

  // Principal Actions: Approve / Reject / Publish / Unpublish / Delete
  const handleApprove = async (id: number) => {
    try {
      await noticeService.approveNotice(id);
      onRefresh();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to approve notice.');
    }
  };

  const handleOpenReject = (notice: Notice) => {
    setRejectingNotice(notice);
    setRejectionReason('');
  };

  const handleConfirmReject = async () => {
    if (!rejectingNotice) return;
    setIsRejecting(true);
    try {
      await noticeService.rejectNotice(rejectingNotice.id, rejectionReason.trim());
      setRejectingNotice(null);
      onRefresh();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to reject notice.');
    } finally {
      setIsRejecting(false);
    }
  };

  const handlePublish = async (id: number) => {
    try {
      await noticeService.publishNotice(id);
      onRefresh();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to publish notice.');
    }
  };

  const handleUnpublish = async (id: number) => {
    if (!window.confirm('Unpublish this notice and move it to unpublished archive?')) return;
    try {
      await noticeService.unpublishNotice(id);
      onRefresh();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to unpublish notice.');
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Are you sure you want to permanently delete this notice?')) return;
    try {
      await noticeService.deleteNotice(id);
      onRefresh();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete notice.');
    }
  };

  // Create HOD Submit
  const handleCreateHODSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setHodModalError('');
    setIsCreatingHOD(true);
    try {
      await userService.createHOD({
        name: newHODName.trim(),
        email: newHODEmail.trim(),
        password: newHODPassword,
        branch_id: newHODBranchId,
      });
      setIsCreateHODModalOpen(false);
      setNewHODName('');
      setNewHODEmail('');
      setNewHODPassword('');
      fetchHODs();
    } catch (err: any) {
      setHodModalError(err.response?.data?.message || 'Failed to create HOD account.');
    } finally {
      setIsCreatingHOD(false);
    }
  };

  // Open Edit HOD Profile Modal
  const handleOpenEditHOD = (item: BranchHODInfo) => {
    if (!item.hod) return;
    setEditingHOD(item);
    setEditHODName(item.hod.name);
    setEditHODEmail(item.hod.email);
    setEditHODBranchId(item.hod.branch_id || item.branch.id);
    setEditHODIsActive(item.hod.is_active);
    setEditHODError('');
  };

  // Save Edit HOD Profile
  const handleSaveEditHOD = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingHOD || !editingHOD.hod) return;

    if (!editHODName.trim()) {
      setEditHODError('HOD Name cannot be blank.');
      return;
    }

    if (!editHODEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(editHODEmail.trim())) {
      setEditHODError('Please provide a valid email address.');
      return;
    }

    setIsUpdatingHOD(true);
    setEditHODError('');
    try {
      await userService.updateHOD(editingHOD.hod.id, {
        name: editHODName.trim(),
        email: editHODEmail.trim().toLowerCase(),
        branch_id: editHODBranchId,
        is_active: editHODIsActive,
      });

      setEditingHOD(null);
      fetchHODs();
    } catch (err: any) {
      setEditHODError(err.response?.data?.message || 'Failed to update HOD profile.');
    } finally {
      setIsUpdatingHOD(false);
    }
  };

  // Toggle HOD Active Status
  const handleToggleHODActive = async (item: BranchHODInfo) => {
    if (!item.hod) return;
    const newStatus = !item.hod.is_active;
    const actionLabel = newStatus ? 'activate' : 'deactivate';
    if (!window.confirm(`Are you sure you want to ${actionLabel} the HOD account for ${item.branch.code} (${item.hod.name})?`)) return;
    try {
      await userService.toggleHODStatus(item.hod.id, newStatus);
      fetchHODs();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to update HOD status.');
    }
  };

  // Open Reset HOD Password Modal
  const handleOpenResetPassword = (item: BranchHODInfo) => {
    if (!item.hod) return;
    setResetHODTarget(item);
    setResetPasswordVal('');
    setRequireChangeNextLogin(true);
    setResetFeedback(null);
    setGeneratedTempPassword(null);
    setCopiedTempPassword(false);
  };

  // Auto-generate Temporary Password
  const handleAutoGeneratePassword = () => {
    const randomNum = Math.floor(100000 + Math.random() * 900000);
    const pwd = `Rewa@HOD${randomNum}`;
    setResetPasswordVal(pwd);
  };

  // Submit Reset HOD Password
  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetHODTarget?.hod) return;

    setIsResettingPassword(true);
    setResetFeedback(null);
    setGeneratedTempPassword(null);
    setCopiedTempPassword(false);

    try {
      const res = await userService.resetHODPassword(
        resetHODTarget.hod.id,
        resetPasswordVal.trim() || undefined,
        requireChangeNextLogin
      );

      setGeneratedTempPassword(res.temporaryPassword);
      setResetFeedback({
        text: 'Temporary password set successfully! The HOD will be required to change it at their next login.',
        isError: false,
      });
      fetchHODs();
    } catch (err: any) {
      setResetFeedback({
        text: err.response?.data?.message || 'Failed to reset password.',
        isError: true,
      });
    } finally {
      setIsResettingPassword(false);
    }
  };

  const handleCopyPassword = () => {
    if (generatedTempPassword) {
      navigator.clipboard.writeText(generatedTempPassword);
      setCopiedTempPassword(true);
      setTimeout(() => setCopiedTempPassword(false), 2000);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      {/* Role Banner */}
      <div className={`p-6 rounded-2xl mb-8 border shadow-xs ${
        isPrincipal
          ? 'bg-linear-to-r from-blue-950 via-slate-900 to-indigo-950 text-white border-blue-900'
          : 'bg-linear-to-r from-indigo-950 via-slate-900 to-blue-950 text-white border-indigo-900'
      }`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold tracking-wide uppercase ${
                isPrincipal ? 'bg-amber-500/20 text-amber-300 border border-amber-400/30' : 'bg-indigo-500/20 text-indigo-300 border border-indigo-400/30'
              }`}>
                {isPrincipal ? <Shield className="w-3 h-3" /> : <Building2 className="w-3 h-3" />}
                <span>{isPrincipal ? 'Super Administrator' : 'Branch Administrator'}</span>
              </span>
              <span className="text-xs text-slate-400 font-mono">Logged in as {user.email}</span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight">
              {isPrincipal ? 'Principal Administration Portal' : `HOD Portal — ${myBranch?.name || 'Department'}`}
            </h2>
            <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
              {isPrincipal
                ? 'Full administrative authority over HOD accounts, 5 engineering branches, approval workflows, and notices.'
                : `Authorized to author and publish notices specifically for the Department of ${myBranch?.name} (${myBranch?.code}).`}
            </p>
          </div>

          {/* Principal Approval Workflow Setting Banner Switch */}
          {isPrincipal && (
            <div className="bg-white/10 backdrop-blur-xs p-3.5 rounded-xl border border-white/15 shrink-0 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-4 mb-1.5">
                <span className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Settings className="w-3.5 h-3.5 text-amber-300" />
                  <span>HOD Approval Workflow</span>
                </span>
                <button
                  onClick={handleToggleApprovalWorkflow}
                  disabled={isUpdatingSettings}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${
                    settings.approval_workflow_enabled ? 'bg-emerald-500' : 'bg-slate-600'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                      settings.approval_workflow_enabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
              <p className="text-[11px] text-slate-300">
                {settings.approval_workflow_enabled
                  ? 'Active: HOD submissions require your review before appearing on the Notice Board.'
                  : 'Disabled: HODs can publish directly to the Notice Board without prior review.'}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Mandatory Password Change Alert for HOD */}
      {user.must_change_password && (
        <div className="mb-6 bg-amber-50 border-2 border-amber-400 rounded-xl p-4 shadow-sm flex items-center justify-between gap-4 text-amber-950">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-amber-900">Security Alert: Temporary Password Active</h4>
              <p className="text-xs text-amber-800 mt-0.5">
                Your password was reset by the Principal administrator. Please change to your confidential personal password.
              </p>
            </div>
          </div>
          <button
            onClick={() => setActiveTab('profile')}
            className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold shrink-0 transition cursor-pointer"
          >
            Update Password Now
          </button>
        </div>
      )}

      {/* Statistics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="text-xs text-slate-500 font-medium">Total Notices</div>
          <div className="text-2xl font-bold text-slate-900 mt-1 font-mono">{stats.total}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">{isPrincipal ? 'College-wide & all branches' : `${myBranch?.code} Department`}</div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="text-xs text-emerald-700 font-medium">Published Live</div>
          <div className="text-2xl font-bold text-emerald-600 mt-1 font-mono">{stats.published}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Visible on public notice board</div>
        </div>

        <div className={`p-4 rounded-xl border shadow-xs ${
          stats.pending > 0 ? 'bg-amber-50/80 border-amber-300 ring-1 ring-amber-300' : 'bg-white border-slate-200'
        }`}>
          <div className="flex items-center justify-between">
            <span className="text-xs text-amber-800 font-medium">Pending Approvals</span>
            {stats.pending > 0 && <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />}
          </div>
          <div className="text-2xl font-bold text-amber-900 mt-1 font-mono">{stats.pending}</div>
          <div className="text-[11px] text-amber-700 mt-0.5">
            {isPrincipal ? 'Awaiting your review' : 'Submitted to Principal'}
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <div className="text-xs text-slate-500 font-medium">Drafts & Archived</div>
          <div className="text-2xl font-bold text-slate-700 mt-1 font-mono">{stats.drafts + stats.rejected}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Unpublished or rejected</div>
        </div>
      </div>

      {/* Main Tabs Navigation */}
      <div className="flex border-b border-slate-200 mb-6 overflow-x-auto no-scrollbar gap-2">
        <button
          onClick={() => setActiveTab('notices')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition cursor-pointer shrink-0 ${
            activeTab === 'notices'
              ? 'border-blue-900 text-blue-950 bg-blue-50/50'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>{isPrincipal ? 'All Notices Management' : 'My Branch Notices'}</span>
          <span className="px-1.5 py-0.2 rounded-full bg-slate-200 text-slate-700 text-[10px] font-mono">
            {notices.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('create')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition cursor-pointer shrink-0 ${
            activeTab === 'create'
              ? 'border-blue-900 text-blue-950 bg-blue-50/50'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <PlusCircle className="w-4 h-4 text-emerald-600" />
          <span>{isPrincipal ? 'Create / Publish Notice' : 'Create Branch Notice'}</span>
        </button>

        {isPrincipal && (
          <>
            <button
              onClick={() => setActiveTab('hods')}
              className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition cursor-pointer shrink-0 ${
                activeTab === 'hods'
                  ? 'border-blue-900 text-blue-950 bg-blue-50/50'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <Users className="w-4 h-4 text-indigo-600" />
              <span>Manage HOD Accounts</span>
              <span className="px-1.5 py-0.2 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-mono">
                5 Branches
              </span>
            </button>

            <button
              onClick={() => setActiveTab('audit')}
              className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition cursor-pointer shrink-0 ${
                activeTab === 'audit'
                  ? 'border-blue-900 text-blue-950 bg-blue-50/50'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <History className="w-4 h-4 text-slate-600" />
              <span>System Audit Logs</span>
            </button>
          </>
        )}

        <button
          onClick={() => setActiveTab('profile')}
          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition cursor-pointer shrink-0 ${
            activeTab === 'profile'
              ? 'border-blue-900 text-blue-950 bg-blue-50/50'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <UserIcon className="w-4 h-4 text-blue-800" />
          <span>My Profile</span>
        </button>
      </div>

      {/* TAB 1: NOTICES MANAGEMENT */}
      {activeTab === 'notices' && (
        <div className="space-y-6">
          {/* Filters Bar */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
                <input
                  type="text"
                  value={searchFilter}
                  onChange={e => setSearchFilter(e.target.value)}
                  placeholder="Filter notices by title or content..."
                  className="w-full pl-10 pr-4 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500 font-semibold shrink-0">Status:</span>
                <select
                  value={statusFilter}
                  onChange={e => setStatusFilter(e.target.value)}
                  className="text-xs bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-900 cursor-pointer"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="PUBLISHED">Published</option>
                  <option value="PENDING">Pending Approval</option>
                  <option value="DRAFT">Draft</option>
                  <option value="REJECTED">Rejected</option>
                  <option value="UNPUBLISHED">Unpublished</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500 font-semibold shrink-0">Category:</span>
                <select
                  value={categoryFilter}
                  onChange={e => setCategoryFilter(e.target.value)}
                  className="text-xs bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-900 cursor-pointer"
                >
                  <option value="ALL">All Categories</option>
                  {categories.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Principal Only: Branch Filter Bar */}
            {isPrincipal && (
              <div className="flex items-center gap-1.5 pt-2 border-t border-slate-100 overflow-x-auto no-scrollbar text-xs">
                <span className="text-slate-500 font-semibold text-[11px] shrink-0">Branch:</span>
                <button
                  onClick={() => setBranchFilter('ALL')}
                  className={`px-2.5 py-1 rounded-md font-medium text-xs transition cursor-pointer ${
                    branchFilter === 'ALL'
                      ? 'bg-blue-950 text-white font-bold'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  All ({notices.length})
                </button>
                <button
                  onClick={() => setBranchFilter('COLLEGE_WIDE')}
                  className={`px-2.5 py-1 rounded-md font-medium text-xs transition cursor-pointer ${
                    branchFilter === 'COLLEGE_WIDE'
                      ? 'bg-blue-950 text-white font-bold'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  College-Wide
                </button>
                {branches.map(b => (
                  <button
                    key={b.id}
                    onClick={() => setBranchFilter(b.id)}
                    className={`px-2.5 py-1 rounded-md font-medium text-xs transition cursor-pointer ${
                      branchFilter === b.id
                        ? 'bg-blue-950 text-white font-bold'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {b.code}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Notices List Table / Cards */}
          {displayNotices.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
              <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h4 className="text-base font-bold text-slate-800">No notices found</h4>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                No notices match your current filters. Try adjusting your query or create a new notice.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {displayNotices.map(notice => {
                const noticeBranch = notice.branch || branches.find(b => b.id === notice.branch_id);
                const isPending = notice.status === 'PENDING';
                const isPublished = notice.status === 'PUBLISHED';
                const isDraft = notice.status === 'DRAFT';
                const isRejected = notice.status === 'REJECTED';

                return (
                  <div
                    key={notice.id}
                    className={`bg-white rounded-xl border p-4 sm:p-5 transition shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                      isPending ? 'border-amber-300 bg-amber-50/20' : 'border-slate-200'
                    }`}
                  >
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        {/* Status Badge */}
                        <span className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                          isPublished
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : isPending
                            ? 'bg-amber-100 text-amber-800 border border-amber-300 animate-pulse'
                            : isDraft
                            ? 'bg-slate-100 text-slate-700 border border-slate-300'
                            : isRejected
                            ? 'bg-red-100 text-red-800 border border-red-300'
                            : 'bg-slate-100 text-slate-600'
                        }`}>
                          {notice.status}
                        </span>

                        {/* Visibility / Branch Badge */}
                        <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-blue-900 border border-blue-200">
                          {notice.visibility_scope === 'COLLEGE_WIDE'
                            ? 'College-Wide Announcement'
                            : `Department: ${noticeBranch?.code || 'Branch'}`}
                        </span>

                        {/* Category */}
                        <span className="text-[11px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                          {notice.category}
                        </span>

                        {notice.is_important === 1 && (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-800 border border-red-200">
                            URGENT
                          </span>
                        )}
                      </div>

                      <h4 className="text-sm sm:text-base font-bold text-slate-900 hover:text-blue-900 transition">
                        {notice.title}
                      </h4>

                      <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                        {notice.description}
                      </p>

                      <div className="text-[11px] text-slate-400 flex flex-wrap items-center gap-3 pt-1">
                        <span>Notice Date: <strong className="text-slate-600 font-mono">{formatNoticeDate(notice.notice_date)}</strong></span>
                        {(notice.attachmentUrl || notice.document_path) && (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewNoticeId((prev) => (prev === notice.id ? null : notice.id))
                            }
                            className="inline-flex items-center gap-1 text-blue-900 hover:text-blue-700 font-semibold cursor-pointer"
                          >
                            {notice.attachmentType === 'image' ? (
                              <ImageIcon className="w-3.5 h-3.5" />
                            ) : (
                              <FileText className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {notice.attachmentType === 'image'
                                ? 'Image Attached (BasePic)'
                                : notice.attachmentType === 'pdf'
                                ? 'PDF Attached (BasePic)'
                                : 'PDF Attached'}
                            </span>
                            <span className="text-[10px] underline ml-1">
                              {previewNoticeId === notice.id ? 'Hide Preview' : 'Preview'}
                            </span>
                          </button>
                        )}
                        {notice.rejection_reason && (
                          <span className="text-red-700 bg-red-50 px-2 py-0.5 rounded text-[11px] font-medium">
                            Rejection Notes: {notice.rejection_reason}
                          </span>
                        )}
                      </div>

                      {previewNoticeId === notice.id && (notice.attachmentUrl || notice.document_path) && (
                        <div className="pt-2">
                          <NoticeAttachmentViewer
                            noticeId={notice.id}
                            attachmentType={notice.attachmentType || 'none'}
                            attachmentUrl={notice.attachmentUrl}
                            attachmentName={notice.attachmentName}
                            attachmentProvider={notice.attachmentProvider}
                            legacyDocumentPath={notice.document_path}
                            legacyDocumentName={notice.document_name}
                            compact
                          />
                        </div>
                      )}
                    </div>

                    {/* Action Buttons */}
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-slate-100">
                      {/* Principal Review Actions for Pending Submissions */}
                      {isPrincipal && isPending && (
                        <>
                          <button
                            onClick={() => handleApprove(notice.id)}
                            className="flex items-center gap-1 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Approve & Publish</span>
                          </button>
                          <button
                            onClick={() => handleOpenReject(notice)}
                            className="flex items-center gap-1 px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        </>
                      )}

                      {/* Publish / Unpublish */}
                      {isPublished ? (
                        <button
                          onClick={() => handleUnpublish(notice.id)}
                          className="flex items-center gap-1 px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition cursor-pointer"
                          title="Unpublish notice from public view"
                        >
                          <EyeOff className="w-3.5 h-3.5 text-slate-500" />
                          <span>Unpublish</span>
                        </button>
                      ) : !isPending && (
                        <button
                          onClick={() => handlePublish(notice.id)}
                          className="flex items-center gap-1 px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-lg text-xs font-bold transition cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Publish Live</span>
                        </button>
                      )}

                      {/* Edit Notice */}
                      <button
                        onClick={() => {
                          setEditingNotice(notice);
                          setEditAttachment({
                            attachmentType:
                              notice.attachmentType && notice.attachmentUrl
                                ? notice.attachmentType
                                : 'none',
                            attachmentUrl: notice.attachmentUrl || '',
                            attachmentName: notice.attachmentName || '',
                          });
                          setEditRemoveAttachment(false);
                          setEditFormError(null);
                        }}
                        className="p-1.5 text-slate-600 hover:text-blue-900 hover:bg-blue-50 rounded-lg border border-slate-200 transition cursor-pointer"
                        title="Edit notice details"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>

                      {/* Delete Notice */}
                      <button
                        onClick={() => handleDelete(notice.id)}
                        className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg border border-slate-200 transition cursor-pointer"
                        title="Delete notice"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CREATE NOTICE */}
      {activeTab === 'create' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs max-w-3xl mx-auto">
          <div className="pb-4 border-b border-slate-100 mb-6">
            <h3 className="text-base font-bold text-slate-900 font-serif">
              {isPrincipal ? 'Publish Official College Notice' : `Publish Departmental Notice (${myBranch?.code})`}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {isPrincipal
                ? 'Create college-wide announcements or targeted departmental circulars with attachments.'
                : 'Notices created here will be published to students or submitted to Principal for review.'}
            </p>
          </div>

          {formFeedback && (
            <div className={`p-4 rounded-xl mb-6 text-xs flex items-start gap-2.5 ${
              formFeedback.isError
                ? 'bg-red-50 text-red-900 border border-red-200'
                : 'bg-emerald-50 text-emerald-900 border border-emerald-200'
            }`}>
              {formFeedback.isError ? (
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              )}
              <span>{formFeedback.text}</span>
            </div>
          )}

          <div className="space-y-5">
            {/* Scope Selection (Principal Only) */}
            {isPrincipal ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Audience Scope & Target <span className="text-red-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-3 mb-3">
                  <button
                    type="button"
                    onClick={() => setCreateScope('COLLEGE_WIDE')}
                    className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                      createScope === 'COLLEGE_WIDE'
                        ? 'border-blue-900 bg-blue-50/60 ring-2 ring-blue-900'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold text-xs text-blue-950">
                      <Globe2 className="w-4 h-4 text-blue-900" />
                      <span>College-Wide Notice</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      Applies to all engineering branches, entire student body, and college staff.
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setCreateScope('BRANCH_SPECIFIC')}
                    className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                      createScope === 'BRANCH_SPECIFIC'
                        ? 'border-indigo-900 bg-indigo-50/60 ring-2 ring-indigo-900'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center gap-2 font-bold text-xs text-indigo-950">
                      <Building2 className="w-4 h-4 text-indigo-900" />
                      <span>Specific Department</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      Targeted announcement for one specific engineering branch.
                    </div>
                  </button>
                </div>

                {createScope === 'BRANCH_SPECIFIC' && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Select Target Branch
                    </label>
                    <select
                      value={createBranchId}
                      onChange={e => setCreateBranchId(Number(e.target.value))}
                      className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-900 cursor-pointer"
                    >
                      {branches.map(b => (
                        <option key={b.id} value={b.id}>
                          {b.code} — {b.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-3 bg-indigo-50/60 border border-indigo-200 rounded-xl text-xs text-indigo-900 flex items-center justify-between">
                <span>Branch Targeted: <strong>{myBranch?.name} ({myBranch?.code})</strong></span>
                <span className="text-[11px] text-indigo-700 font-mono">DEPARTMENT NOTICE</span>
              </div>
            )}

            {/* Title */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Notice Title <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="e.g. Schedule for B.Tech End Semester Examinations May 2026"
                className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-900"
              />
            </div>

            {/* Category & Date */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Category
                </label>
                <select
                  value={category}
                  onChange={e => setCategory(e.target.value)}
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-900 cursor-pointer"
                >
                  {categories.map(c => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Notice Date (YYYY-MM-DD)
                </label>
                <input
                  type="date"
                  value={noticeDate}
                  onChange={e => setNoticeDate(e.target.value)}
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-900"
                />
              </div>
            </div>

            {/* Description */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Notice Description / Content <span className="text-red-500">*</span>
              </label>
              <textarea
                value={description}
                onChange={e => setDescription(e.target.value)}
                rows={5}
                placeholder="Provide complete circular details, timings, venues, instructions for students/faculty..."
                className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-900"
              />
            </div>

            {/* BasePic Image / PDF Attachment Section */}
            <AttachmentInputSection
              value={createAttachment}
              onChange={setCreateAttachment}
            />

            {/* High Priority Toggle */}
            <div className="pt-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isImportant}
                  onChange={e => setIsImportant(e.target.checked)}
                  className="rounded text-blue-900 focus:ring-blue-900"
                />
                <span className="text-xs font-semibold text-slate-800">
                  Mark as High Priority / Urgent Notice (Displays red alert indicator)
                </span>
              </label>
            </div>

            {/* Submission Actions */}
            <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => handleCreateNotice('DRAFT')}
                disabled={isSubmitting}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition cursor-pointer"
              >
                Save as Draft
              </button>

              {!isPrincipal && settings.approval_workflow_enabled ? (
                <button
                  type="button"
                  onClick={() => handleCreateNotice('SUBMIT')}
                  disabled={isSubmitting}
                  className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer"
                >
                  {isSubmitting ? 'Submitting...' : 'Submit to Principal for Review'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleCreateNotice('PUBLISH')}
                  disabled={isSubmitting}
                  className="px-5 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer"
                >
                  {isSubmitting ? 'Publishing...' : 'Publish Notice Live'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: MANAGE HOD ACCOUNTS (PRINCIPAL ONLY) */}
      {isPrincipal && activeTab === 'hods' && (
        <div className="space-y-6">
          {/* Header Card with Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
            <div>
              <h3 className="text-base font-bold text-slate-900 font-serif">
                Manage HOD Accounts (5 Engineering Branches)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Oversee departmental HOD credentials, edit profiles, reassign branches, reset passwords, and toggle active status.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={fetchHODs}
                className="p-2 text-slate-600 hover:text-blue-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition cursor-pointer"
                title="Refresh HOD list"
              >
                <RefreshCw className={`w-4 h-4 ${loadingHods ? 'animate-spin' : ''}`} />
              </button>
              <button
                onClick={() => {
                  setNewHODName('');
                  setNewHODEmail('');
                  setNewHODPassword('');
                  setHodModalError('');
                  setIsCreateHODModalOpen(true);
                }}
                className="flex items-center gap-1.5 px-4 py-2 bg-indigo-900 hover:bg-indigo-800 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer shrink-0"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                <span>Create HOD Account</span>
              </button>
            </div>
          </div>

          {/* Search & Status Filters */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row gap-3 items-center justify-between">
            <div className="relative flex-1 w-full sm:w-auto">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={hodSearchFilter}
                onChange={e => setHodSearchFilter(e.target.value)}
                placeholder="Search HOD by professor name, email, or department code..."
                className="w-full pl-9 pr-4 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-900"
              />
            </div>
            <div className="flex items-center gap-2 self-start sm:self-auto">
              <span className="text-xs text-slate-500 font-semibold">Status:</span>
              <select
                value={hodStatusFilter}
                onChange={e => setHodStatusFilter(e.target.value as any)}
                className="text-xs bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-indigo-900 cursor-pointer"
              >
                <option value="ALL">All Statuses</option>
                <option value="ACTIVE">Active Accounts</option>
                <option value="DEACTIVATED">Deactivated Accounts</option>
              </select>
            </div>
          </div>

          {/* HOD TABLE (EXACTLY AS SPECIFIED IN USER REQUIREMENTS) */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/90 border-b border-slate-200 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    <th className="py-3.5 px-4">HOD Name</th>
                    <th className="py-3.5 px-4">Email Address</th>
                    <th className="py-3.5 px-4">Assigned Branch</th>
                    <th className="py-3.5 px-4">Account Status</th>
                    <th className="py-3.5 px-4 text-center">Edit Profile</th>
                    <th className="py-3.5 px-4 text-center">Change Password</th>
                    <th className="py-3.5 px-4 text-center">Activate / Deactivate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {loadingHods ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400">
                        Loading HOD records from database...
                      </td>
                    </tr>
                  ) : displayHods.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-400">
                        No HOD accounts found matching your query.
                      </td>
                    </tr>
                  ) : (
                    displayHods.map(item => {
                      const branch = item.branch;
                      const hod = item.hod;

                      return (
                        <tr key={branch.id} className="hover:bg-slate-50/70 transition">
                          {/* 1. HOD Name */}
                          <td className="py-3.5 px-4">
                            {hod ? (
                              <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-900 font-bold flex items-center justify-center shrink-0">
                                  {hod.name.split(' ').map(n => n[0]).slice(0, 2).join('')}
                                </div>
                                <div>
                                  <div className="font-bold text-slate-900">{hod.name}</div>
                                  <div className="text-[10px] text-slate-400 font-mono">ID #{hod.id}</div>
                                </div>
                              </div>
                            ) : (
                              <div className="text-slate-400 italic flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full bg-slate-300" />
                                <span>Unassigned Position</span>
                              </div>
                            )}
                          </td>

                          {/* 2. Email Address */}
                          <td className="py-3.5 px-4 font-mono text-slate-700">
                            {hod ? (
                              <span className="select-all">{hod.email}</span>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>

                          {/* 3. Assigned Branch */}
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-1.5">
                              <span className="px-2 py-0.5 rounded font-bold font-mono text-[11px] bg-indigo-50 text-indigo-900 border border-indigo-200">
                                {branch.code}
                              </span>
                              <span className="text-slate-700 hidden sm:inline text-xs">
                                {branch.name}
                              </span>
                            </div>
                          </td>

                          {/* 4. Account Status */}
                          <td className="py-3.5 px-4">
                            {hod ? (
                              <div className="flex flex-col gap-1 items-start">
                                <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                  hod.is_active
                                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-300'
                                    : 'bg-red-50 text-red-800 border border-red-300'
                                }`}>
                                  <span className={`w-1.5 h-1.5 rounded-full ${hod.is_active ? 'bg-emerald-500' : 'bg-red-500'}`} />
                                  <span>{hod.is_active ? 'Active' : 'Deactivated'}</span>
                                </span>
                                {hod.must_change_password && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-900 border border-amber-300">
                                    <Clock className="w-2.5 h-2.5 text-amber-600" />
                                    <span>Temp Password</span>
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-[11px] text-slate-400 italic">
                                Vacant
                              </span>
                            )}
                          </td>

                          {/* 5. Edit Profile */}
                          <td className="py-3.5 px-4 text-center">
                            {hod ? (
                              <button
                                onClick={() => handleOpenEditHOD(item)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-blue-900 hover:bg-blue-50 border border-blue-200 transition cursor-pointer"
                                title="Edit HOD name, email or assigned branch"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>Edit Profile</span>
                              </button>
                            ) : (
                              <button
                                onClick={() => {
                                  setNewHODName('');
                                  setNewHODEmail('');
                                  setNewHODPassword('');
                                  setNewHODBranchId(branch.id);
                                  setHodModalError('');
                                  setIsCreateHODModalOpen(true);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-indigo-700 hover:bg-indigo-50 border border-indigo-200 transition cursor-pointer"
                              >
                                <PlusCircle className="w-3 h-3" />
                                <span>Designate</span>
                              </button>
                            )}
                          </td>

                          {/* 6. Change Password */}
                          <td className="py-3.5 px-4 text-center">
                            {hod ? (
                              <button
                                onClick={() => handleOpenResetPassword(item)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-indigo-900 hover:bg-indigo-50 border border-indigo-200 transition cursor-pointer"
                                title="Set or generate a temporary password"
                              >
                                <KeyRound className="w-3.5 h-3.5" />
                                <span>Change Password</span>
                              </button>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>

                          {/* 7. Activate / Deactivate */}
                          <td className="py-3.5 px-4 text-center">
                            {hod ? (
                              <button
                                onClick={() => handleToggleHODActive(item)}
                                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer border ${
                                  hod.is_active
                                    ? 'text-red-700 hover:bg-red-50 border-red-200 hover:border-red-300'
                                    : 'text-emerald-700 hover:bg-emerald-50 border-emerald-200 hover:border-emerald-300'
                                }`}
                                title={hod.is_active ? 'Deactivate this account' : 'Reactivate this account'}
                              >
                                {hod.is_active ? (
                                  <>
                                    <UserX className="w-3.5 h-3.5 text-red-600" />
                                    <span>Deactivate</span>
                                  </>
                                ) : (
                                  <>
                                    <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                                    <span>Activate</span>
                                  </>
                                )}
                              </button>
                            ) : (
                              <span className="text-slate-300">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SYSTEM AUDIT LOGS (PRINCIPAL ONLY) */}
      {isPrincipal && activeTab === 'audit' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900 font-serif">
                System Security & Activity Audit Trail
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Immutable chronological log of profile updates, password resets, status changes, and publications.
              </p>
            </div>
            <button
              onClick={fetchAuditLogs}
              className="p-1.5 text-slate-600 hover:text-blue-900 rounded-lg hover:bg-slate-100 transition cursor-pointer"
              title="Refresh log"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          {loadingAudit ? (
            <div className="p-8 text-center text-xs text-slate-500">
              Loading audit records...
            </div>
          ) : auditLogs.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              No audit events recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto font-mono text-xs">
              {auditLogs.map(log => (                <div key={log.id} className="p-3.5 hover:bg-slate-50/80 transition flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className={`px-1.5 py-0.2 rounded font-bold text-[10px] ${
                        log.action.includes('CREATE') || log.action.includes('PUBLISH') || log.action.includes('APPROVE')
                          ? 'bg-emerald-100 text-emerald-800'
                          : log.action.includes('REJECT') || log.action.includes('DELETE') || log.action.includes('RESET') || log.action.includes('DEACTIVATED')
                          ? 'bg-red-100 text-red-800'
                          : 'bg-blue-100 text-blue-800'
                      }`}>
                        {log.action}
                      </span>
                      <span className="font-bold text-slate-800 text-[11px]">{log.user_name} ({log.user_role})</span>
                    </div>
                    <div className="text-slate-600 font-sans text-xs">
                      {log.details}
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-400 text-right shrink-0">
                    <div>{log.created_at}</div>
                    {log.ip_address && <div className="text-[10px] text-slate-400">IP: {log.ip_address}</div>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: MY PROFILE */}
      {activeTab === 'profile' && (
        <MyProfilePage
          user={user}
          branches={branches}
          onProfileUpdated={(updated) => {
            if (onProfileUpdated) onProfileUpdated(updated);
          }}
          onBackToDashboard={() => setActiveTab('notices')}
        />
      )}

      {/* MODAL 1: EDIT NOTICE MODAL */}
      {editingNotice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-xl border border-slate-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h4 className="text-base font-bold text-slate-900 font-serif">
                Edit Notice #{editingNotice.id}
              </h4>
              <button
                onClick={() => {
                  setEditingNotice(null);
                  setEditFormError(null);
                }}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {editFormError && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{editFormError}</span>
              </div>
            )}

            <form onSubmit={handleEditNoticeSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Title</label>
                <input
                  type="text"
                  value={editingNotice.title}
                  onChange={e => setEditingNotice({ ...editingNotice, title: e.target.value })}
                  required
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg p-2 focus:ring-2 focus:ring-blue-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={editingNotice.category}
                    onChange={e => setEditingNotice({ ...editingNotice, category: e.target.value })}
                    className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg p-2 focus:ring-2 focus:ring-blue-900"
                  >
                    {categories.map(c => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Notice Date</label>
                  <input
                    type="date"
                    value={editingNotice.notice_date}
                    onChange={e => setEditingNotice({ ...editingNotice, notice_date: e.target.value })}
                    className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg p-2 focus:ring-2 focus:ring-blue-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                <textarea
                  value={editingNotice.description}
                  onChange={e => setEditingNotice({ ...editingNotice, description: e.target.value })}
                  rows={4}
                  required
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg p-2 focus:ring-2 focus:ring-blue-900"
                />
              </div>

              {/* BasePic Attachment Add / Edit / Replace / Remove */}
              <AttachmentInputSection
                noticeId={
                  editAttachment.attachmentUrl.trim() === (editingNotice.attachmentUrl || '').trim()
                    ? editingNotice.id
                    : undefined
                }
                value={editAttachment}
                onChange={(next) => {
                  setEditAttachment(next);
                  if (next.attachmentType !== 'none') {
                    setEditRemoveAttachment(false);
                  } else if (editingNotice.attachmentUrl || editingNotice.document_path) {
                    setEditRemoveAttachment(true);
                  }
                }}
                isEditing
                hadExistingAttachment={Boolean(
                  editingNotice.attachmentUrl || editingNotice.document_path
                )}
                legacyDocumentName={editingNotice.document_name}
                legacyDocumentPath={editingNotice.document_path}
                onRemoveExistingAttachment={() => setEditRemoveAttachment(true)}
              />

              <div className="pt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingNotice.is_important === 1}
                    onChange={e => setEditingNotice({ ...editingNotice, is_important: e.target.checked ? 1 : 0 })}
                    className="rounded text-blue-900"
                  />
                  <span className="text-xs font-semibold text-slate-800">
                    Mark as Urgent / High Priority
                  </span>
                </label>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingNotice(null);
                    setEditFormError(null);
                  }}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isEditSubmitting}
                  className="px-5 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer"
                >
                  {isEditSubmitting ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: PRINCIPAL REJECT NOTICE MODAL */}
      {rejectingNotice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200">
            <h4 className="text-base font-bold text-slate-900 font-serif mb-2">
              Reject Notice Submission
            </h4>
            <p className="text-xs text-slate-500 mb-4">
              Provide feedback explaining why notice "#{rejectingNotice.id} — {rejectingNotice.title}" cannot be published at this time.
            </p>
            <div className="mb-4">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Rejection Reason / Notes
              </label>
              <textarea
                value={rejectionReason}
                onChange={e => setRejectionReason(e.target.value)}
                rows={3}
                placeholder="e.g. Please revise date and verify venue with exam cell."
                className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-red-600"
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                onClick={() => setRejectingNotice(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmReject}
                disabled={isRejecting}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer"
              >
                {isRejecting ? 'Rejecting...' : 'Confirm Rejection'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: CREATE HOD ACCOUNT (PRINCIPAL ONLY) */}
      {isCreateHODModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <h4 className="text-base font-bold text-slate-900 font-serif">
                Create Branch HOD Account
              </h4>
              <button
                onClick={() => setIsCreateHODModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {hodModalError && (
              <div className="mb-4 p-3 bg-red-50 text-red-800 rounded-lg text-xs font-medium border border-red-200">
                {hodModalError}
              </div>
            )}

            <form onSubmit={handleCreateHODSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Assign to Branch <span className="text-red-500">*</span>
                </label>
                <select
                  value={newHODBranchId}
                  onChange={e => setNewHODBranchId(Number(e.target.value))}
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg p-2 focus:ring-2 focus:ring-indigo-900"
                >
                  {branches.map(b => {
                    const hasHod = hodList.some(h => h.branch.id === b.id && h.hod !== null);
                    return (
                      <option key={b.id} value={b.id} disabled={hasHod}>
                        {b.code} — {b.name} {hasHod ? '(Already Assigned)' : ''}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  HOD Full Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={newHODName}
                  onChange={e => setNewHODName(e.target.value)}
                  placeholder="e.g. Dr. A. K. Sharma"
                  required
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg p-2 focus:ring-2 focus:ring-indigo-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Official Email Address <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  value={newHODEmail}
                  onChange={e => setNewHODEmail(e.target.value)}
                  placeholder="e.g. hod.cse@recrewa.ac.in"
                  required
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg p-2 focus:ring-2 focus:ring-indigo-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Initial Password <span className="text-red-500">*</span>
                </label>
                <input
                  type="password"
                  value={newHODPassword}
                  onChange={e => setNewHODPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  required
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg p-2 focus:ring-2 focus:ring-indigo-900"
                />
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCreateHODModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingHOD}
                  className="px-5 py-2 bg-indigo-900 hover:bg-indigo-800 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer"
                >
                  {isCreatingHOD ? 'Creating...' : 'Create HOD Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: EDIT HOD PROFILE MODAL (WHEN PRINCIPAL CLICKS 'EDIT PROFILE') */}
      {editingHOD && editingHOD.hod && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div>
                <h4 className="text-base font-bold text-slate-900 font-serif">
                  Edit HOD Profile
                </h4>
                <p className="text-[11px] text-slate-500">
                  Update name, email, or change assigned branch for {editingHOD.hod.name}.
                </p>
              </div>
              <button
                onClick={() => setEditingHOD(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {editHODError && (
              <div className="mb-4 p-3 bg-red-50 text-red-800 rounded-lg text-xs font-medium border border-red-200">
                {editHODError}
              </div>
            )}

            <form onSubmit={handleSaveEditHOD} className="space-y-4">
              {/* Selected HOD Name */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  HOD Full Name <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={editHODName}
                    onChange={e => setEditHODName(e.target.value)}
                    required
                    placeholder="e.g. Prof. Manoj Chouhan"
                    className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-900"
                  />
                </div>
              </div>

              {/* Selected HOD Email */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Address <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="email"
                    value={editHODEmail}
                    onChange={e => setEditHODEmail(e.target.value)}
                    required
                    placeholder="e.g. manojchouhan2026@gmail.com"
                    className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-900"
                  />
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  Must be unique. Changing this updates their login identity immediately.
                </p>
              </div>

              {/* Assigned Branch (Principal Only can modify) */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Assigned Engineering Branch <span className="text-red-500">*</span>
                </label>
                <select
                  value={editHODBranchId}
                  onChange={e => setEditHODBranchId(Number(e.target.value))}
                  className="w-full text-xs bg-slate-50 border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-indigo-900 cursor-pointer"
                >
                  {branches.map(b => {
                    const occupyingHod = hodList.find(h => h.branch.id === b.id && h.hod !== null);
                    const isOccupiedByOther = occupyingHod && occupyingHod.hod?.id !== editingHOD.hod?.id;

                    return (
                      <option key={b.id} value={b.id} disabled={isOccupiedByOther}>
                        {b.code} — {b.name} {isOccupiedByOther ? `(Assigned to ${occupyingHod.hod?.name})` : b.id === (editingHOD.hod?.branch_id || editingHOD.branch.id) ? '(Current)' : ''}
                      </option>
                    );
                  })}
                </select>
                <p className="text-[10px] text-slate-400 mt-1">
                  Changing branch immediately enforces newly assigned branch permissions for notices.
                </p>
              </div>

              {/* Account Status Toggle */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Account Status
                </label>
                <div className="flex items-center gap-4 p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700">
                    <input
                      type="radio"
                      name="hodStatus"
                      checked={editHODIsActive === true}
                      onChange={() => setEditHODIsActive(true)}
                      className="text-emerald-600 focus:ring-emerald-500"
                    />
                    <span className="text-emerald-700">Active (Permitted to sign in)</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-slate-700">
                    <input
                      type="radio"
                      name="hodStatus"
                      checked={editHODIsActive === false}
                      onChange={() => setEditHODIsActive(false)}
                      className="text-red-600 focus:ring-red-500"
                    />
                    <span className="text-red-700">Deactivated (Access blocked)</span>
                  </label>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingHOD(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isUpdatingHOD}
                  className="px-5 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isUpdatingHOD ? 'Saving...' : 'Save Profile Changes'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 5: RESET / CHANGE HOD PASSWORD MODAL (PRINCIPAL ONLY) */}
      {resetHODTarget && resetHODTarget.hod && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div>
                <h4 className="text-base font-bold text-slate-900 font-serif">
                  Reset HOD Password
                </h4>
                <p className="text-[11px] text-slate-500">
                  {resetHODTarget.hod.name} ({resetHODTarget.branch.code} Department)
                </p>
              </div>
              <button
                onClick={() => setResetHODTarget(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {resetFeedback && (
              <div className={`mb-4 p-3 rounded-lg text-xs font-medium border ${
                resetFeedback.isError
                  ? 'bg-red-50 text-red-900 border-red-200'
                  : 'bg-emerald-50 text-emerald-900 border-emerald-200'
              }`}>
                {resetFeedback.text}
              </div>
            )}

            {/* Generated Temporary Password Display */}
            {generatedTempPassword ? (
              <div className="space-y-4">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center">
                  <div className="text-[11px] font-semibold text-slate-500 mb-1">
                    Temporary Password Issued:
                  </div>
                  <div className="text-lg font-mono font-bold text-blue-900 tracking-wider bg-white py-2 px-3 rounded-lg border border-slate-300 inline-block">
                    {generatedTempPassword}
                  </div>
                  <div className="mt-3">
                    <button
                      type="button"
                      onClick={handleCopyPassword}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-900 hover:bg-blue-800 text-white rounded-lg text-xs font-bold transition cursor-pointer shadow-xs"
                    >
                      {copiedTempPassword ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedTempPassword ? 'Copied to Clipboard!' : 'Copy Temporary Password'}</span>
                    </button>
                  </div>
                </div>

                <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-amber-900 text-xs">
                  <strong>Important:</strong> Please securely share this temporary password with the HOD. Any previous active sessions have been invalidated, and the HOD will be prompted to set a new personal password upon their next login.
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setResetHODTarget(null)}
                    className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold transition cursor-pointer"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700">
                      New Temporary Password
                    </label>
                    <button
                      type="button"
                      onClick={handleAutoGeneratePassword}
                      className="text-[11px] text-indigo-700 hover:text-indigo-900 font-semibold cursor-pointer flex items-center gap-1"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>Auto-Generate</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    value={resetPasswordVal}
                    onChange={e => setResetPasswordVal(e.target.value)}
                    placeholder="e.g. Rewa@HOD2026 or click Auto-Generate"
                    className="w-full text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg p-2.5 focus:ring-2 focus:ring-blue-900"
                  />
                  <div className="text-[10px] text-slate-400 mt-1">
                    Leave blank to auto-generate a random secure password.
                  </div>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={requireChangeNextLogin}
                      onChange={e => setRequireChangeNextLogin(e.target.checked)}
                      className="rounded text-indigo-900 mt-0.5 focus:ring-indigo-900"
                    />
                    <div>
                      <div className="text-xs font-semibold text-slate-800">
                        Require HOD to change password at next login
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Forces the HOD to replace this temporary password with a confidential one immediately after signing in.
                      </div>
                    </div>
                  </label>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setResetHODTarget(null)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isResettingPassword}
                    className="px-5 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-lg text-xs font-bold transition shadow-xs cursor-pointer flex items-center gap-1.5"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>{isResettingPassword ? 'Resetting...' : 'Reset Password'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
