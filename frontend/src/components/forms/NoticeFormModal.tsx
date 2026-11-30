import React, { useEffect, useState } from 'react';
import { FileText, X, AlertCircle, Globe, Lock } from 'lucide-react';
import { Notice, Branch, VisibilityScope, AttachmentType } from '../../types';
import { AttachmentInputSection, AttachmentFormValue } from '../notices/AttachmentInputSection';
import { validateBasePicUrlClient } from '../../utils/basepic';

interface NoticeFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (formData: {
    title: string;
    content: string;
    branch_id: number | null;
    category: string;
    scope: VisibilityScope;
    attachmentType: AttachmentType;
    attachmentUrl: string | null;
    attachmentName: string | null;
    removeAttachment?: boolean;
  }) => Promise<void>;
  initialData?: Notice | null;
  branches: Branch[];
  categories: string[];
  userRole: 'PRINCIPAL' | 'HOD';
  userBranchId?: number | null;
}

export const NoticeFormModal: React.FC<NoticeFormModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  initialData,
  branches,
  categories,
  userRole,
  userBranchId,
}) => {
  const isEditing = !!initialData;
  const isHod = userRole === 'HOD';

  const [title, setTitle] = useState(initialData?.title || '');
  const [content, setContent] = useState(initialData?.description || initialData?.content || '');
  const [branchId, setBranchId] = useState<number | null>(
    isHod ? (userBranchId ?? null) : (initialData?.branch_id ?? null)
  );
  const [category, setCategory] = useState(initialData?.category || categories[0] || 'General');
  const [scope, setScope] = useState<VisibilityScope>(initialData?.scope || 'PUBLIC');
  const [attachment, setAttachment] = useState<AttachmentFormValue>({
    attachmentType:
      initialData?.attachmentType && initialData?.attachmentUrl ? initialData.attachmentType : 'none',
    attachmentUrl: initialData?.attachmentUrl || '',
    attachmentName: initialData?.attachmentName || '',
  });
  const [removeAttachment, setRemoveAttachment] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setTitle(initialData?.title || '');
    setContent(initialData?.description || initialData?.content || '');
    setBranchId(isHod ? (userBranchId ?? null) : (initialData?.branch_id ?? null));
    setCategory(initialData?.category || categories[0] || 'General');
    setScope(initialData?.scope || 'PUBLIC');
    setAttachment({
      attachmentType:
        initialData?.attachmentType && initialData?.attachmentUrl ? initialData.attachmentType : 'none',
      attachmentUrl: initialData?.attachmentUrl || '',
      attachmentName: initialData?.attachmentName || '',
    });
    setRemoveAttachment(false);
    setError(null);
  }, [initialData, isOpen, isHod, userBranchId, categories]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      setError('Please provide both notice title and content description');
      return;
    }

    if (attachment.attachmentType !== 'none') {
      const check = validateBasePicUrlClient(attachment.attachmentUrl, attachment.attachmentType);
      if (!check.valid) {
        setError(check.error || 'Please provide a valid HTTPS BasePic attachment URL.');
        return;
      }
    }

    try {
      setLoading(true);
      setError(null);
      await onSubmit({
        title: title.trim(),
        content: content.trim(),
        branch_id: isHod ? (userBranchId ?? null) : branchId,
        category,
        scope,
        attachmentType: attachment.attachmentType,
        attachmentUrl: attachment.attachmentType !== 'none' ? attachment.attachmentUrl.trim() : null,
        attachmentName:
          attachment.attachmentType !== 'none' ? attachment.attachmentName.trim() || null : null,
        removeAttachment: removeAttachment && attachment.attachmentType === 'none',
      });
      onClose();
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Failed to save notice');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full overflow-hidden border border-slate-200 my-8">
        <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-blue-400" />
            <h3 className="font-semibold text-lg">
              {isEditing ? 'Edit Official Circular / Notice' : 'Draft New Official Notice'}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white rounded-lg p-1 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Title */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Notice Subject / Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., End Semester Examination Schedule - Nov 2026"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-hidden focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          {/* Branch & Category Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Department / Branch Assignment
              </label>
              {isHod ? (
                <div className="px-3 py-2 border border-slate-200 bg-slate-100 rounded-lg text-sm text-slate-600 font-medium">
                  {branches.find((b) => b.id === userBranchId)?.name || 'Assigned Branch Only'}
                </div>
              ) : (
                <select
                  value={branchId === null ? 'all' : branchId.toString()}
                  onChange={(e) => setBranchId(e.target.value === 'all' ? null : Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">Institution-Wide (All Branches / General)</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id.toString()}>
                      {b.name} ({b.code})
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Scope (Public vs Internal) */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Publication Scope
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setScope('PUBLIC')}
                className={`flex items-center gap-2 p-3 border rounded-lg text-left transition-colors ${
                  scope === 'PUBLIC'
                    ? 'border-blue-600 bg-blue-50/50 text-blue-900 font-semibold'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                }`}
              >
                <Globe className="w-4 h-4 text-blue-600" />
                <div>
                  <p className="text-xs font-medium">Public Notice</p>
                  <p className="text-[10px] text-slate-500">Visible on public college website</p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setScope('INTERNAL')}
                className={`flex items-center gap-2 p-3 border rounded-lg text-left transition-colors ${
                  scope === 'INTERNAL'
                    ? 'border-amber-600 bg-amber-50/50 text-amber-900 font-semibold'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-600'
                }`}
              >
                <Lock className="w-4 h-4 text-amber-600" />
                <div>
                  <p className="text-xs font-medium">Internal Notice</p>
                  <p className="text-[10px] text-slate-500">Department / faculty internal circulation</p>
                </div>
              </button>
            </div>
          </div>

          {/* Content */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">
              Full Notice Content *
            </label>
            <textarea
              required
              rows={5}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Provide complete circular details, dates, instructions, and venue..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-hidden focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* BasePic Attachment Section */}
          <AttachmentInputSection
            noticeId={
              initialData &&
              attachment.attachmentUrl.trim() === (initialData.attachmentUrl || '').trim()
                ? initialData.id
                : undefined
            }
            value={attachment}
            onChange={(next) => {
              setAttachment(next);
              if (next.attachmentType !== 'none') {
                setRemoveAttachment(false);
              } else if (initialData?.attachmentUrl || initialData?.document_path) {
                setRemoveAttachment(true);
              }
            }}
            isEditing={isEditing}
            hadExistingAttachment={Boolean(initialData?.attachmentUrl || initialData?.document_path)}
            legacyDocumentName={initialData?.document_name}
            legacyDocumentPath={initialData?.document_path}
            onRemoveExistingAttachment={() => setRemoveAttachment(true)}
          />

          {/* Footer Actions */}
          <div className="pt-4 border-t border-slate-200 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-300 rounded-lg text-sm text-slate-700 hover:bg-slate-50 font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 bg-blue-900 text-white rounded-lg text-sm font-semibold hover:bg-blue-800 disabled:opacity-50"
            >
              {loading ? 'Saving Notice...' : isEditing ? 'Update Notice' : 'Publish Notice'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
