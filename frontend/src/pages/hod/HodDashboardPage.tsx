import React, { useState, useMemo } from 'react';
import { 
  PlusCircle, 
  Trash2, 
  Edit3, 
  Search, 
  Download, 
  FileText, 
  Building2, 
  Clock, 
  User as UserIcon, 
  KeyRound, 
  CheckCircle, 
  AlertCircle,
  Eye,
  Lock,
  Globe,
  Image as ImageIcon
} from 'lucide-react';
import { Notice, User, Branch, SystemSettings, VisibilityScope, AttachmentType } from '../../types';
import { formatNoticeDate } from '../../utils/date';
import { noticeService } from '../../services/noticeService';
import { NoticeFormModal } from '../../components/forms/NoticeFormModal';

interface HodDashboardPageProps {
  user: User;
  notices: Notice[];
  branches: Branch[];
  categories: string[];
  settings: SystemSettings;
  onRefresh: () => void;
  onNavigateToProfile: () => void;
}

export const HodDashboardPage: React.FC<HodDashboardPageProps> = ({
  user,
  notices,
  branches,
  categories,
  settings,
  onRefresh,
  onNavigateToProfile,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [isNoticeModalOpen, setIsNoticeModalOpen] = useState(false);
  const [editingNotice, setEditingNotice] = useState<Notice | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const assignedBranch = branches.find((b) => b.id === user.branch_id);

  // Filter notices for this HOD: only their branch
  const departmentNotices = useMemo(() => {
    return notices.filter((n) => {
      const matchesBranch = n.branch_id === user.branch_id;
      const desc = n.description || n.content || '';
      const matchesSearch =
        n.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        desc.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesCat = selectedCategory === 'all' || n.category === selectedCategory;
      return matchesBranch && matchesSearch && matchesCat;
    });
  }, [notices, user.branch_id, searchTerm, selectedCategory]);

  const handleCreateOrEditNotice = async (formData: {
    title: string;
    content: string;
    branch_id: number | null;
    category: string;
    scope: VisibilityScope;
    attachmentType: AttachmentType;
    attachmentUrl: string | null;
    attachmentName: string | null;
    removeAttachment?: boolean;
  }) => {
    setActionError(null);
    setActionSuccess(null);
    try {
      const payload = {
        title: formData.title,
        description: formData.content,
        branch_id: user.branch_id ?? null,
        category: formData.category,
        visibility_scope: 'BRANCH_SPECIFIC' as const,
        notice_date: new Date().toISOString().split('T')[0],
        attachmentType: formData.attachmentType,
        attachmentUrl: formData.attachmentUrl,
        attachmentName: formData.attachmentName,
        removeAttachment: formData.removeAttachment,
      };

      if (editingNotice) {
        await noticeService.updateNotice(editingNotice.id, payload);
        setActionSuccess('Department notice updated successfully');
      } else {
        await noticeService.createNotice(payload);
        setActionSuccess('New department notice published successfully');
      }
      onRefresh();
    } catch (err: any) {
      setActionError(err?.response?.data?.message || err?.message || 'Failed to save department notice');
      throw err;
    }
  };

  const handleDeleteNotice = async (id: number) => {
    if (!confirm('Are you sure you want to remove this department notice?')) return;
    try {
      setActionError(null);
      await noticeService.deleteNotice(id);
      setActionSuccess('Notice deleted successfully');
      onRefresh();
    } catch (err: any) {
      setActionError(err?.message || 'Failed to delete notice');
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      {/* HOD Header Banner */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 mb-8 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-blue-900 text-white flex items-center justify-center font-bold text-xl shadow-xs">
              {assignedBranch?.code || 'HOD'}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900">{user.name}</h1>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800">
                  Head of Department
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5" />
                Department of {assignedBranch?.name || 'Assigned Branch'} • {user.email}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onNavigateToProfile}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg flex items-center gap-1.5 transition-colors"
            >
              <UserIcon className="w-4 h-4" />
              <span>My Profile</span>
            </button>
            <button
              onClick={() => {
                setEditingNotice(null);
                setIsNoticeModalOpen(true);
              }}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-900 hover:bg-blue-800 rounded-lg flex items-center gap-1.5 shadow-xs transition-colors"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Publish Branch Notice</span>
            </button>
          </div>
        </div>
      </div>

      {actionSuccess && (
        <div className="mb-6 p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm rounded-lg flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-emerald-600" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {actionError && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-800 text-sm rounded-lg flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-600" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Notice Management Section */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="p-5 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Department Notices & Circulars
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Showing official notices released for {assignedBranch?.name} ({departmentNotices.length} total)
            </p>
          </div>

          {/* Search & Filters */}
          <div className="flex items-center gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search notices..."
                className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-hidden focus:ring-1 focus:ring-blue-500 w-48"
              />
            </div>

            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="py-1.5 px-3 text-xs border border-slate-300 rounded-lg bg-white focus:outline-hidden focus:ring-1 focus:ring-blue-500"
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Notices Table */}
        <div className="overflow-x-auto">
          {departmentNotices.length === 0 ? (
            <div className="p-12 text-center text-slate-500">
              <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-sm font-medium">No department notices found</p>
              <p className="text-xs text-slate-400 mt-1">
                Click &ldquo;Publish Branch Notice&rdquo; to create your first departmental circular.
              </p>
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Subject & Details</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Scope</th>
                  <th className="py-3 px-4">Published Date</th>
                  <th className="py-3 px-4">Attachment</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {departmentNotices.map((notice) => (
                  <tr key={notice.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4 max-w-sm">
                      <div className="font-semibold text-slate-900 line-clamp-1">{notice.title}</div>
                      <div className="text-slate-500 text-[11px] line-clamp-1 mt-0.5">
                        {notice.description || notice.content}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                        {notice.category}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-medium ${
                        notice.scope === 'PUBLIC' || notice.visibility_scope === 'COLLEGE_WIDE'
                          ? 'bg-blue-50 text-blue-700'
                          : 'bg-amber-50 text-amber-800'
                      }`}>
                        {notice.scope === 'PUBLIC' || notice.visibility_scope === 'COLLEGE_WIDE' ? (
                          <Globe className="w-3 h-3" />
                        ) : (
                          <Lock className="w-3 h-3" />
                        )}
                        {notice.scope || notice.visibility_scope}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                      {formatNoticeDate(notice.created_at || notice.notice_date)}
                    </td>
                    <td className="py-3.5 px-4">
                      {notice.attachmentUrl ? (
                        <a
                          href={notice.attachmentUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-blue-700 hover:text-blue-900 font-medium"
                        >
                          {notice.attachmentType === 'image' ? (
                            <ImageIcon className="w-3.5 h-3.5" />
                          ) : (
                            <FileText className="w-3.5 h-3.5 text-red-600" />
                          )}
                          <span>{notice.attachmentType === 'image' ? 'Image' : 'PDF'}</span>
                        </a>
                      ) : (notice.attachment_path || notice.document_path) ? (
                        <a
                          href={notice.attachment_path || notice.document_path || '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-red-600 hover:text-red-800 font-medium"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>PDF</span>
                        </a>
                      ) : (
                        <span className="text-slate-400">None</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => {
                            setEditingNotice(notice);
                            setIsNoticeModalOpen(true);
                          }}
                          className="p-1.5 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                          title="Edit Notice"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteNotice(notice.id)}
                          className="p-1.5 text-red-600 hover:bg-red-50 rounded transition-colors"
                          title="Delete Notice"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Notice Form Modal */}
      <NoticeFormModal
        isOpen={isNoticeModalOpen}
        onClose={() => {
          setIsNoticeModalOpen(false);
          setEditingNotice(null);
        }}
        onSubmit={handleCreateOrEditNotice}
        initialData={editingNotice}
        branches={branches}
        categories={categories}
        userRole="HOD"
        userBranchId={user.branch_id}
      />
    </div>
  );
};
