import React, { useState, useMemo } from 'react';
import { Search, Filter, Building2, Globe2, AlertTriangle, FileText } from 'lucide-react';
import { Notice, Branch } from '../../types';
import { formatNoticeDate } from '../../utils/date';
import { NoticeAttachmentViewer } from '../../components/notices/NoticeAttachmentViewer';

interface PublicNoticeBoardProps {
  notices: Notice[];
  loading: boolean;
  onRefresh: () => void;
  categories: string[];
  branches: Branch[];
}

export const PublicNoticeBoardPage: React.FC<PublicNoticeBoardProps> = ({
  notices,
  loading,
  categories,
  branches,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedBranch, setSelectedBranch] = useState<'ALL' | 'COLLEGE_WIDE' | number>('ALL');

  // Filter notices strictly according to search, category, and branch filters
  const filteredNotices = useMemo(() => {
    let result = [...notices];

    // Branch / Scope filter
    if (selectedBranch !== 'ALL') {
      if (selectedBranch === 'COLLEGE_WIDE') {
        result = result.filter(n => n.visibility_scope === 'COLLEGE_WIDE');
      } else {
        result = result.filter(n => n.branch_id === selectedBranch);
      }
    }

    // Category filter
    if (selectedCategory && selectedCategory !== 'All') {
      result = result.filter(n => n.category.toLowerCase() === selectedCategory.toLowerCase());
    }

    // Search query on title and description
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        n => n.title.toLowerCase().includes(q) || (n.description || n.content || '').toLowerCase().includes(q)
      );
    }

    return result;
  }, [notices, searchQuery, selectedCategory, selectedBranch]);

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      {/* Branch & Scope Filter Tabs */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs mb-6 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center space-x-2">
            <Building2 className="w-4 h-4 text-blue-900" />
            <span className="text-xs font-bold text-slate-800 uppercase tracking-wider font-serif">
              Notice Board Filter:
            </span>
          </div>
          <span className="text-xs text-slate-500 font-medium">
            Showing <strong className="text-slate-800">{filteredNotices.length}</strong> published {filteredNotices.length === 1 ? 'notice' : 'notices'}
          </span>
        </div>

        {/* 5 Engineering Branches + College-Wide Buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar text-xs">
          <button
            onClick={() => setSelectedBranch('ALL')}
            className={`px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer shrink-0 ${
              selectedBranch === 'ALL'
                ? 'bg-blue-950 text-white shadow-xs'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            All Notices
          </button>

          <button
            onClick={() => setSelectedBranch('COLLEGE_WIDE')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer shrink-0 ${
              selectedBranch === 'COLLEGE_WIDE'
                ? 'bg-amber-800 text-white shadow-xs'
                : 'bg-amber-50 text-amber-900 hover:bg-amber-100 border border-amber-200'
            }`}
          >
            <Globe2 className="w-3.5 h-3.5 text-amber-300" />
            <span>College-Wide Only</span>
          </button>

          {branches.map(branch => {
            const isSelected = selectedBranch === branch.id;
            return (
              <button
                key={branch.id}
                onClick={() => setSelectedBranch(branch.id)}
                className={`px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer shrink-0 border ${
                  isSelected
                    ? 'bg-indigo-900 text-white border-indigo-950 shadow-xs'
                    : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border-slate-200'
                }`}
                title={branch.name}
              >
                {branch.code}
              </button>
            );
          })}
        </div>

        {/* Search Input & Category Filters */}
        <div className="pt-2 flex flex-col md:flex-row gap-3 items-stretch md:items-center">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search notices by keywords, title, or circular details..."
              className="w-full pl-10 pr-4 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-900 focus:bg-white transition"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-2 text-xs text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          {/* Category Filter Pills */}
          <div className="flex items-center space-x-1.5 overflow-x-auto no-scrollbar text-xs">
            <span className="text-slate-500 font-semibold flex items-center gap-1 shrink-0 text-[11px]">
              <Filter className="w-3 h-3" />
              <span>Category:</span>
            </span>
            {['All', ...categories].map(cat => {
              const isSelected = selectedCategory.toLowerCase() === cat.toLowerCase();
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition cursor-pointer shrink-0 ${
                    isSelected
                      ? 'bg-blue-900 text-white font-bold'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Notice List or Clean Empty State */}
      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-500 text-sm">
          Loading notices from database...
        </div>
      ) : filteredNotices.length === 0 ? (
        /* Clean Initial Empty State */
        <div className="bg-white rounded-xl border border-slate-200 py-16 px-6 text-center shadow-xs">
          <div className="max-w-md mx-auto space-y-3">
            <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
              <FileText className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-900 uppercase tracking-wider font-serif">
              Digital Notice Board is Clear
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              There are currently no published notices matching your selection. New official notices published by the Principal or authorized branch HODs will appear here immediately.
            </p>
            {(searchQuery || selectedCategory !== 'All' || selectedBranch !== 'ALL') && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedCategory('All');
                  setSelectedBranch('ALL');
                }}
                className="mt-2 inline-flex items-center text-xs font-semibold text-blue-900 hover:underline cursor-pointer"
              >
                Reset All Filters
              </button>
            )}
          </div>
        </div>
      ) : (
        /* Notices List */
        <div className="space-y-4">
          {filteredNotices.map(notice => {
            const isImportant = notice.is_important === 1;
            const isCollegeWide = notice.visibility_scope === 'COLLEGE_WIDE';

            return (
              <article
                key={notice.id}
                className={`bg-white rounded-xl p-5 transition border shadow-xs hover:shadow-md ${
                  isImportant
                    ? 'border-amber-300 ring-1 ring-amber-200 bg-linear-to-r from-amber-50/40 to-white'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                {/* Notice Top Meta Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <div className="flex items-center flex-wrap gap-2 text-xs">
                    {/* Important Flag */}
                    {isImportant && (
                      <span className="inline-flex items-center gap-1 bg-amber-600 text-white font-bold px-2 py-0.5 rounded text-[11px] shadow-xs">
                        <AlertTriangle className="w-3 h-3" />
                        <span>URGENT / IMPORTANT</span>
                      </span>
                    )}

                    {/* Visibility Scope & Branch Label (Strictly Distinguishable) */}
                    {isCollegeWide ? (
                      <span className="inline-flex items-center gap-1 bg-blue-950 text-amber-300 font-bold px-2.5 py-0.5 rounded text-[11px] border border-blue-900">
                        <Globe2 className="w-3 h-3 text-amber-300" />
                        <span>COLLEGE-WIDE</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 bg-indigo-50 text-indigo-900 font-bold px-2.5 py-0.5 rounded text-[11px] border border-indigo-200">
                        <Building2 className="w-3 h-3 text-indigo-700" />
                        <span>BRANCH: {notice.branch ? `${notice.branch.code} — ${notice.branch.name}` : 'Branch Specific'}</span>
                      </span>
                    )}

                    {/* Category */}
                    <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[11px] font-semibold border border-slate-200">
                      {notice.category}
                    </span>
                  </div>

                  {/* Notice Date */}
                  <span className="text-[11px] font-mono text-slate-500 font-medium">
                    {formatNoticeDate(notice.notice_date)}
                  </span>
                </div>

                {/* Notice Title */}
                <h3 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight mb-2">
                  {notice.title}
                </h3>

                {/* Notice Description */}
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed whitespace-pre-wrap mb-4">
                  {notice.description}
                </p>

                {/* BasePic Image / PDF Attachment Viewer (with Legacy Document Fallback) */}
                {(notice.attachmentUrl || notice.document_path) && (
                  <NoticeAttachmentViewer
                    noticeId={notice.id}
                    attachmentType={notice.attachmentType || 'none'}
                    attachmentUrl={notice.attachmentUrl}
                    attachmentName={notice.attachmentName}
                    attachmentProvider={notice.attachmentProvider}
                    legacyDocumentPath={notice.document_path}
                    legacyDocumentName={notice.document_name}
                  />
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
