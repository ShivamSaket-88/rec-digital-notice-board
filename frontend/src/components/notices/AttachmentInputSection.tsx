import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ClipboardPaste,
  ExternalLink,
  Eye,
  FileText,
  Image as ImageIcon,
  Info,
  Loader2,
  Paperclip,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import { AttachmentType, AttachmentValidationResult } from '../../types';
import { noticeService } from '../../services/noticeService';
import {
  BASEPIC_UPLOAD_URL,
  extractAttachmentNameFromUrl,
  validateBasePicUrlClient,
} from '../../utils/basepic';
import { NoticeAttachmentViewer } from './NoticeAttachmentViewer';

export interface AttachmentFormValue {
  attachmentType: AttachmentType;
  attachmentUrl: string;
  attachmentName: string;
}

interface AttachmentInputSectionProps {
  noticeId?: number;
  value: AttachmentFormValue;
  onChange: (next: AttachmentFormValue) => void;
  isEditing?: boolean;
  hadExistingAttachment?: boolean;
  legacyDocumentName?: string | null;
  legacyDocumentPath?: string | null;
  onRemoveExistingAttachment?: () => void;
}

export const AttachmentInputSection: React.FC<AttachmentInputSectionProps> = ({
  noticeId,
  value,
  onChange,
  isEditing = false,
  hadExistingAttachment = false,
  legacyDocumentName,
  legacyDocumentPath,
  onRemoveExistingAttachment,
}) => {
  const [validating, setValidating] = useState(false);
  const [validationResult, setValidationResult] = useState<AttachmentValidationResult | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [pasteHint, setPasteHint] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [removedNotice, setRemovedNotice] = useState(false);

  const lastValidatedKeyRef = useRef<string>('');

  const runValidation = async (
    targetType: Exclude<AttachmentType, 'none'>,
    targetUrl: string,
    targetName: string,
    openPreview = true
  ) => {
    const trimmedUrl = targetUrl.trim();
    if (!trimmedUrl) {
      setValidationError('Please paste a generated BasePic HTTPS link first.');
      setValidationResult(null);
      setShowPreview(false);
      return;
    }

    const clientCheck = validateBasePicUrlClient(trimmedUrl, targetType);
    if (!clientCheck.valid) {
      setValidationError(clientCheck.error || 'Invalid BasePic URL.');
      setValidationResult(null);
      setShowPreview(false);
      return;
    }

    setValidationError(null);
    setValidating(true);

    try {
      const res = await noticeService.validateAttachment(
        targetType,
        clientCheck.normalizedUrl || trimmedUrl,
        targetName || undefined
      );
      setValidationResult(res.data);
      lastValidatedKeyRef.current = `${targetType}::${trimmedUrl}`;
      if (!targetName.trim() && res.data.attachmentName) {
        onChange({
          attachmentType: targetType,
          attachmentUrl: trimmedUrl,
          attachmentName: res.data.attachmentName,
        });
      }
      if (openPreview) {
        setShowPreview(true);
      }
    } catch (err: any) {
      const apiErrMsg =
        err?.response?.data?.message ||
        err?.message ||
        'Could not verify this BasePic URL. Please check that the link is valid and accessible.';
      setValidationError(apiErrMsg);
      setValidationResult(err?.response?.data?.data || null);
      setShowPreview(false);
    } finally {
      setValidating(false);
    }
  };

  // Automatically preview valid IMAGE URLs after pasting/typing;
  // for PDF URLs, validate syntax client-side only and display the click-to-load PDF card (no auto-fetching PDFs)
  useEffect(() => {
    if (value.attachmentType === 'none') {
      setValidationError(null);
      setValidationResult(null);
      setShowPreview(false);
      lastValidatedKeyRef.current = '';
      return;
    }

    const trimmed = value.attachmentUrl.trim();
    if (!trimmed) {
      setValidationError(null);
      setValidationResult(null);
      setShowPreview(false);
      return;
    }

    const check = validateBasePicUrlClient(trimmed, value.attachmentType);
    if (!check.valid) {
      if (trimmed.length > 8) {
        setValidationError(check.error || 'Invalid BasePic URL.');
      }
      setValidationResult(null);
      setShowPreview(false);
      return;
    }

    setValidationError(null);

    // Auto-populate suggested name if empty
    if (!value.attachmentName.trim() && check.suggestedName) {
      onChange({
        ...value,
        attachmentName: check.suggestedName,
      });
    }

    // For PDF attachments, show the lightweight click-to-load PDF card without triggering any automatic PDF fetch
    if (value.attachmentType === 'pdf') {
      setShowPreview(true);
      return;
    }

    const key = `${value.attachmentType}::${trimmed}`;
    if (key === lastValidatedKeyRef.current) {
      setShowPreview(true);
      return;
    }

    // For Image attachments, automatically show preview and validate URL metadata
    setShowPreview(true);
    const timer = window.setTimeout(() => {
      void runValidation('image', trimmed, value.attachmentName, true);
    }, 450);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value.attachmentType, value.attachmentUrl]);

  const handleSelectType = (nextType: AttachmentType) => {
    setPasteHint(null);
    setRemovedNotice(false);
    setValidationError(null);
    setValidationResult(null);
    lastValidatedKeyRef.current = '';

    if (nextType === 'none') {
      onChange({
        attachmentType: 'none',
        attachmentUrl: '',
        attachmentName: '',
      });
      setShowPreview(false);
      return;
    }

    onChange({
      attachmentType: nextType,
      attachmentUrl: value.attachmentUrl,
      attachmentName: value.attachmentName,
    });
  };

  const handlePasteLink = async () => {
    setPasteHint(null);
    if (value.attachmentType === 'none') return;

    try {
      if (!navigator.clipboard || !navigator.clipboard.readText) {
        setPasteHint('Clipboard paste is unavailable in this browser. Use Ctrl+V / Cmd+V in the URL field.');
        return;
      }
      const clipText = (await navigator.clipboard.readText()).trim();
      if (!clipText) {
        setPasteHint('Clipboard is empty. Copy the direct link from BasePic first.');
        return;
      }
      const suggestedName =
        value.attachmentName.trim() ||
        extractAttachmentNameFromUrl(clipText, value.attachmentType);
      onChange({
        attachmentType: value.attachmentType,
        attachmentUrl: clipText,
        attachmentName: suggestedName,
      });
      setRemovedNotice(false);
      if (value.attachmentType === 'image') {
        await runValidation('image', clipText, suggestedName, true);
      } else {
        setShowPreview(true);
      }
    } catch {
      setPasteHint('Browser blocked direct clipboard access. Click the URL box and press Ctrl+V (or Cmd+V).');
    }
  };

  const handleRemoveAttachment = () => {
    setValidationError(null);
    setValidationResult(null);
    setShowPreview(false);
    setPasteHint(null);
    lastValidatedKeyRef.current = '';
    onChange({
      attachmentType: 'none',
      attachmentUrl: '',
      attachmentName: '',
    });
    if (isEditing && hadExistingAttachment) {
      setRemovedNotice(true);
      onRemoveExistingAttachment?.();
    }
  };

  const clientPreviewCheck =
    value.attachmentType !== 'none' && value.attachmentUrl.trim()
      ? validateBasePicUrlClient(value.attachmentUrl, value.attachmentType)
      : null;

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Paperclip className="w-4 h-4 text-blue-800" />
          <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
            Notice Attachment (BasePic External Link)
          </label>
        </div>
        <span className="text-[11px] text-slate-500 font-medium">
          Only attachment links & metadata are stored in MongoDB
        </span>
      </div>

      {/* 3 Attachment Type Options */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => handleSelectType('none')}
          className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border text-left transition-all ${
            value.attachmentType === 'none'
              ? 'border-blue-700 bg-blue-50 text-blue-900 shadow-xs'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <div
            className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 ${
              value.attachmentType === 'none' ? 'bg-blue-900 text-white' : 'bg-slate-100 text-slate-500'
            }`}
          >
            <Paperclip className="w-4 h-4" />
          </div>
          <div>
            <p className="text-xs font-bold">No Attachment</p>
            <p className="text-[11px] text-slate-500">Text-only notice</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleSelectType('image')}
          className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border text-left transition-all ${
            value.attachmentType === 'image'
              ? 'border-blue-700 bg-blue-50 text-blue-900 shadow-xs'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <div
            className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 ${
              value.attachmentType === 'image' ? 'bg-blue-900 text-white' : 'bg-slate-100 text-slate-500'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
          </div>
          <div>
            <p className="text-xs font-bold">Image Attachment</p>
            <p className="text-[11px] text-slate-500">JPG, PNG, WebP, GIF</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => handleSelectType('pdf')}
          className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg border text-left transition-all ${
            value.attachmentType === 'pdf'
              ? 'border-blue-700 bg-blue-50 text-blue-900 shadow-xs'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <div
            className={`w-8 h-8 rounded-md flex items-center justify-center shrink-0 ${
              value.attachmentType === 'pdf' ? 'bg-blue-900 text-white' : 'bg-slate-100 text-slate-500'
            }`}
          >
            <FileText className="w-4 h-4" />
          </div>
          <div>
            <p className="text-xs font-bold">PDF Attachment</p>
            <p className="text-[11px] text-slate-500">Official circular PDF</p>
          </div>
        </button>
      </div>

      {/* Note shown if an existing attachment reference was removed */}
      {removedNotice && value.attachmentType === 'none' && (
        <div className="p-3 rounded-lg border border-blue-200 bg-blue-50 text-blue-900 text-xs flex items-start gap-2">
          <Info className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
          <span>
            Attachment reference cleared for this notice. Saving changes will remove only the link stored in the database; the externally hosted file on BasePic is not deleted.
          </span>
        </div>
      )}

      {/* Existing legacy local attachment indicator when editing */}
      {isEditing && value.attachmentType === 'none' && legacyDocumentPath && !removedNotice && (
        <div className="p-3 rounded-lg border border-slate-200 bg-white flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-slate-700">
            <FileText className="w-4 h-4 text-blue-700 shrink-0" />
            <span>
              Legacy attachment preserved: <strong>{legacyDocumentName || 'Attached Document'}</strong>
            </span>
          </div>
          <a
            href={legacyDocumentPath}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-800 hover:underline font-semibold inline-flex items-center gap-1"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            View Current File
          </a>
        </div>
      )}

      {/* BasePic Workflow Panel (shown when Image or PDF Attachment is chosen) */}
      {value.attachmentType !== 'none' && (
        <div className="space-y-4 pt-1">
          {/* Upload Button + Instructions */}
          <div className="bg-white rounded-lg border border-slate-200 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wide">
                  Step 1: Upload to BasePic & Copy Direct Link
                </h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  Files remain hosted on BasePic. Paste the generated HTTPS link below to embed it directly on the notice board.
                </p>
              </div>
              <a
                href={BASEPIC_UPLOAD_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold shadow-xs transition-colors shrink-0"
              >
                <Upload className="w-4 h-4" />
                <span>Upload File & Generate Link</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-80" />
              </a>
            </div>

            <ol className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-xs text-slate-700 list-decimal list-inside">
              <li>Upload an image or PDF on BasePic.</li>
              <li>Select no expiration if the option is available.</li>
              <li>Copy the generated direct file link.</li>
              <li>Return to the notice creation form.</li>
              <li>Paste the generated URL.</li>
              <li>Preview and publish the notice.</li>
            </ol>

            {/* Privacy / Confidentiality Warning */}
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-950 text-xs flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Public File Hosting Notice</p>
                <p className="text-amber-900 mt-0.5">
                  Publicly hosted files on BasePic may be accessible to anyone with the link. Do not upload confidential documents or personal student information to public file hosting services.
                </p>
              </div>
            </div>
          </div>

          {/* URL & Optional Attachment Name Inputs */}
          <div className="bg-white rounded-lg border border-slate-200 p-4 space-y-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                BasePic {value.attachmentType === 'image' ? 'Image' : 'PDF'} URL (HTTPS) *
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  value={value.attachmentUrl}
                  onChange={(e) => {
                    setPasteHint(null);
                    setRemovedNotice(false);
                    onChange({
                      ...value,
                      attachmentUrl: e.target.value,
                    });
                  }}
                  placeholder={
                    value.attachmentType === 'image'
                      ? 'https://basepic.com/.../notice-poster.jpg'
                      : 'https://basepic.com/.../official-circular.pdf'
                  }
                  className="flex-1 px-3.5 py-2 border border-slate-300 rounded text-sm text-slate-900 focus:outline-hidden focus:ring-1 focus:ring-blue-700"
                />

                <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                  <button
                    type="button"
                    onClick={handlePasteLink}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold transition-colors"
                    title="Paste copied link from clipboard"
                  >
                    <ClipboardPaste className="w-3.5 h-3.5" />
                    <span>Paste Link</span>
                  </button>

                  <button
                    type="button"
                    disabled={validating || !value.attachmentUrl.trim()}
                    onClick={() =>
                      runValidation(
                        value.attachmentType as Exclude<AttachmentType, 'none'>,
                        value.attachmentUrl,
                        value.attachmentName,
                        true
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-blue-50 hover:bg-blue-100 text-blue-900 border border-blue-200 text-xs font-semibold disabled:opacity-50 transition-colors"
                  >
                    {validating ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Eye className="w-3.5 h-3.5" />
                    )}
                    <span>Preview</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleRemoveAttachment}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-semibold transition-colors"
                    title="Remove attachment reference from notice"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove Attachment</span>
                  </button>
                </div>
              </div>

              {pasteHint && (
                <p className="mt-1.5 text-xs text-slate-600 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                  <span>{pasteHint}</span>
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                Attachment Display Name (Optional)
              </label>
              <input
                type="text"
                value={value.attachmentName}
                onChange={(e) =>
                  onChange({
                    ...value,
                    attachmentName: e.target.value,
                  })
                }
                maxLength={160}
                placeholder={
                  value.attachmentType === 'image'
                    ? 'e.g., Examination Schedule Notice Image'
                    : 'e.g., End-Semester Exam Timetable.pdf'
                }
                className="w-full px-3.5 py-2 border border-slate-300 rounded text-sm text-slate-900 focus:outline-hidden focus:ring-1 focus:ring-blue-700"
              />
            </div>

            {/* Validation Status Feedback */}
            {validationError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{validationError}</span>
              </div>
            )}

            {!validationError && validationResult && (
              <div
                className={`p-3 rounded-lg border text-xs flex items-start gap-2 ${
                  validationResult.warning
                    ? 'bg-amber-50 border-amber-200 text-amber-900'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-900'
                }`}
              >
                {validationResult.warning ? (
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                )}
                <div className="space-y-0.5">
                  <p className="font-semibold">{validationResult.message}</p>
                  {validationResult.warning && <p>{validationResult.warning}</p>}
                </div>
              </div>
            )}
          </div>

          {/* Live Pre-Publish Attachment Preview (Image renders inline; PDF shows click-to-load card) */}
          {showPreview && clientPreviewCheck?.valid && !validationError && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  {value.attachmentType === 'pdf'
                    ? 'PDF Attachment Card Preview (Click "Preview PDF" to inspect)'
                    : 'Pre-Publish Attachment Preview'}
                </span>
                <span className="text-[11px] text-slate-500">
                  Displayed inside the published notice card
                </span>
              </div>
              <NoticeAttachmentViewer
                noticeId={isEditing ? noticeId : undefined}
                attachmentType={value.attachmentType}
                attachmentUrl={clientPreviewCheck.normalizedUrl || value.attachmentUrl}
                attachmentName={value.attachmentName || clientPreviewCheck.suggestedName}
                attachmentProvider="basepic"
                validationInfo={validationResult}
                compact
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};
