import React from 'react';
import { Search, Filter, RotateCcw } from 'lucide-react';
import { Branch } from '../../types';

interface NoticeFilterBarProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  selectedBranch: string;
  onBranchChange: (value: string) => void;
  selectedCategory: string;
  onCategoryChange: (value: string) => void;
  branches: Branch[];
  categories: string[];
  onReset?: () => void;
}

export const NoticeFilterBar: React.FC<NoticeFilterBarProps> = ({
  searchTerm,
  onSearchChange,
  selectedBranch,
  onBranchChange,
  selectedCategory,
  onCategoryChange,
  branches,
  categories,
  onReset,
}) => {
  const hasActiveFilters = searchTerm !== '' || selectedBranch !== 'all' || selectedCategory !== 'all';

  return (
    <div className="bg-white rounded-lg border border-slate-200 p-4 mb-6 shadow-xs">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-center">
        {/* Search */}
        <div className="relative md:col-span-2">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search notices by title, content, or author..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-hidden focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          />
        </div>

        {/* Branch Filter */}
        <div>
          <select
            value={selectedBranch}
            onChange={(e) => onBranchChange(e.target.value)}
            className="w-full py-2 px-3 text-sm border border-slate-300 rounded-md bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="all">All Departments / Branches</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id.toString()}>
                {b.name} ({b.code})
              </option>
            ))}
          </select>
        </div>

        {/* Category Filter */}
        <div className="flex gap-2">
          <select
            value={selectedCategory}
            onChange={(e) => onCategoryChange(e.target.value)}
            className="w-full py-2 px-3 text-sm border border-slate-300 rounded-md bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          {hasActiveFilters && onReset && (
            <button
              type="button"
              onClick={onReset}
              title="Reset Filters"
              className="px-2.5 py-2 text-slate-500 hover:text-slate-800 border border-slate-300 rounded-md hover:bg-slate-50 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
