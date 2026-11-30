import React from 'react';
import { Calendar, Building2, Tag, Globe, Lock } from 'lucide-react';
import { Notice, Branch } from '../../types';
import { formatNoticeDate } from '../../utils/date';
import { NoticeAttachmentViewer } from './NoticeAttachmentViewer';

interface NoticeCardProps {
  notice: Notice;
  branches: Branch[];
  onSelect?: (notice: Notice) => void;
  onOpenPdf?: (url: string, title: string) => void;
}

export const NoticeCard: React.FC<NoticeCardProps> = ({
  notice,
  branches,
  onSelect,
  onOpenPdf,
}) => {
  const branch = branches.find((b) => b.id === notice.branch_id);
  const isPublic = notice.scope === 'PUBLIC' || notice.visibility_scope === 'COLLEGE_WIDE';

  return (
    <div
      onClick={() => onSelect?.(notice)}
      className="bg-white rounded-lg border border-slate-200 p-5 shadow-xs hover:shadow-md transition-shadow duration-200 flex flex-col justify-between group cursor-pointer"
    >
      <div>
        {/* Header Tags */}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                notice.branch_id === null
                  ? 'bg-blue-100 text-blue-800'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              <Building2 className="w-3 h-3" />
              {notice.branch_name || (branch ? branch.name : 'All College')}
            </span>

            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-700">
              <Tag className="w-2.5 h-2.5" />
              {notice.category}
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded ${
                isPublic ? 'bg-sky-50 text-sky-700' : 'bg-amber-50 text-amber-800'
              }`}
            >
              {isPublic ? <Globe className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
              {isPublic ? 'Public' : 'Internal'}
            </span>
            <span className="flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              {formatNoticeDate(notice.created_at || notice.notice_date)}
            </span>
          </div>
        </div>

        {/* Notice Title */}
        <h3 className="text-base font-bold text-slate-900 group-hover:text-blue-900 transition-colors line-clamp-2 mb-2">
          {notice.title}
        </h3>

        {/* Notice Description */}
        <p className="text-sm text-slate-600 line-clamp-3 mb-3 whitespace-pre-line">
          {notice.description || notice.content || ''}
        </p>

        {/* Inline BasePic Attachment Preview */}
        {(notice.attachmentUrl || notice.document_path || notice.attachment_path) && (
          <div onClick={(e) => e.stopPropagation()} className="mb-3">
            <NoticeAttachmentViewer
              noticeId={notice.id}
              attachmentType={notice.attachmentType || 'none'}
              attachmentUrl={notice.attachmentUrl}
              attachmentName={notice.attachmentName}
              attachmentProvider={notice.attachmentProvider}
              legacyDocumentPath={notice.document_path || notice.attachment_path}
              legacyDocumentName={notice.document_name}
              compact
            />
          </div>
        )}
      </div>

      {/* Footer Details */}
      <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-slate-500">
        <div className="flex items-center gap-1.5">
          <span className="text-slate-400">By:</span>
          <span className="font-medium text-slate-700">{notice.author_name || 'Administration'}</span>
        </div>
      </div>
    </div>
  );
};
