import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { AttachmentType, AttachmentValidationResult } from '../../types';
import { noticeService } from '../../services/noticeService';
import {
  isLikelyDirectImageUrl,
  isLikelyDirectPdfUrl,
  isSafeExternalHttpsUrl,
} from '../../utils/basepic';

interface NoticeAttachmentViewerProps {
  noticeId?: number;
  attachmentType?: AttachmentType;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  attachmentProvider?: 'basepic' | null;
  // Legacy local attachment fallback (read-only for pre-existing records)
  legacyDocumentPath?: string | null;
  legacyDocumentName?: string | null;
  // Optional server inspection metadata (used during pre-publish validation)
  validationInfo?: AttachmentValidationResult | null;
  compact?: boolean;
}

export const NoticeAttachmentViewer: React.FC<NoticeAttachmentViewerProps> = ({
  noticeId,
  attachmentType = 'none',
  attachmentUrl,
  attachmentName,
  attachmentProvider,
  legacyDocumentPath,
  legacyDocumentName,
  validationInfo,
  compact = false,
}) => {
  // Image viewer state (images continue to display directly inside notice cards)
  const [imageLoading, setImageLoading] = useState(true);
  const [imageError, setImageError] = useState(false);
  const [imageZoom, setImageZoom] = useState(100);
  const [isImageFullscreen, setIsImageFullscreen] = useState(false);

  // Manual click-to-load PDF viewer & download state (ZERO auto-fetching on mount/re-render)
  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pdfObjectUrl, setPdfObjectUrl] = useState<string | null>(null);
  const [pdfPage, setPdfPage] = useState(1);
  const [pdfZoom, setPdfZoom] = useState(100);

  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [pdfDownloadError, setPdfDownloadError] = useState<string | null>(null);

  const pdfAbortControllerRef = useRef<AbortController | null>(null);
  const activeObjectUrlRef = useRef<string | null>(null);

  const releasePdfObjectUrl = () => {
    if (activeObjectUrlRef.current) {
      URL.revokeObjectURL(activeObjectUrlRef.current);
      activeObjectUrlRef.current = null;
    }
    setPdfObjectUrl(null);
  };

  const closePdfModal = () => {
    if (pdfAbortControllerRef.current) {
      pdfAbortControllerRef.current.abort();
      pdfAbortControllerRef.current = null;
    }
    releasePdfObjectUrl();
    setIsPdfModalOpen(false);
    setPdfLoading(false);
    setPdfError(null);
    setPdfPage(1);
    setPdfZoom(100);
  };

  // Reset image state and release any active PDF blob URL if attachment props change
  useEffect(() => {
    setImageLoading(true);
    setImageError(false);
    setImageZoom(100);
    setIsImageFullscreen(false);
    setPdfDownloadError(null);
    closePdfModal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attachmentUrl, attachmentType, legacyDocumentPath]);

  // Cleanup on unmount: abort pending manual requests and revoke temporary object URLs
  useEffect(() => {
    return () => {
      if (pdfAbortControllerRef.current) {
        pdfAbortControllerRef.current.abort();
        pdfAbortControllerRef.current = null;
      }
      if (activeObjectUrlRef.current) {
        URL.revokeObjectURL(activeObjectUrlRef.current);
        activeObjectUrlRef.current = null;
      }
    };
  }, []);

  // Close open modals on Escape key
  useEffect(() => {
    if (!isImageFullscreen && !isPdfModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isPdfModalOpen) closePdfModal();
        if (isImageFullscreen) setIsImageFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isImageFullscreen, isPdfModalOpen]);

  // Determine whether we have a BasePic attachment or a legacy local PDF attachment
  const isBasePicAttachment = attachmentType !== 'none' && Boolean(attachmentUrl);
  const isLegacyPdfAttachment = !isBasePicAttachment && Boolean(legacyDocumentPath);

  if (!isBasePicAttachment && !isLegacyPdfAttachment) {
    return null;
  }

  // Defensive URL check for external BasePic attachments
  const safeUrl = isBasePicAttachment
    ? isSafeExternalHttpsUrl(attachmentUrl)
      ? attachmentUrl!.trim()
      : null
    : legacyDocumentPath || null;

  if (!safeUrl) {
    return (
      <div className="mt-3 p-3.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-900 text-xs flex items-start gap-2.5">
        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold">Attachment link unavailable</p>
          <p className="text-amber-800 mt-0.5">
            This attachment URL is invalid or uses an unsupported format and cannot be displayed.
          </p>
        </div>
      </div>
    );
  }

  const displayName = isBasePicAttachment
    ? attachmentName?.trim() ||
      (attachmentType === 'image' ? 'BasePic Image Attachment' : 'BasePic PDF Document')
    : legacyDocumentName?.trim() || 'Official Notice Document.pdf';

  // ==========================================
  // IMAGE ATTACHMENT VIEWER (Direct Inline Display Preserved)
  // ==========================================
  if (isBasePicAttachment && attachmentType === 'image') {
    const isHtmlSharePage =
      validationInfo?.isHtmlSharePage ?? !isLikelyDirectImageUrl(safeUrl);

    return (
      <>
        <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50/70 overflow-hidden">
          {/* Viewer Toolbar */}
          <div className="px-3.5 py-2.5 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200 text-[11px] font-semibold shrink-0">
                <ImageIcon className="w-3 h-3" />
                Image
              </span>
              <span className="text-xs font-semibold text-slate-800 truncate" title={displayName}>
                {displayName}
              </span>
              {attachmentProvider === 'basepic' && (
                <span className="hidden sm:inline-flex text-[10px] font-medium text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 shrink-0">
                  BasePic
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {!imageError && (
                <>
                  <button
                    type="button"
                    onClick={() => setImageZoom((z) => Math.max(50, z - 25))}
                    disabled={imageZoom <= 50}
                    className="p-1.5 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 transition-colors cursor-pointer"
                    title="Zoom Out"
                    aria-label="Zoom Out"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setImageZoom(100)}
                    className="px-2 py-1 rounded border border-slate-200 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                    title="Reset Zoom"
                  >
                    {imageZoom}%
                  </button>
                  <button
                    type="button"
                    onClick={() => setImageZoom((z) => Math.min(250, z + 25))}
                    disabled={imageZoom >= 250}
                    className="p-1.5 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 transition-colors cursor-pointer"
                    title="Zoom In"
                    aria-label="Zoom In"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsImageFullscreen(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-900 hover:border-blue-200 transition-colors cursor-pointer"
                    title="View Full-Screen"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Full Screen</span>
                  </button>
                </>
              )}

              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                download={displayName}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-900 hover:bg-blue-800 text-white text-xs font-semibold transition-colors"
                title="Download or Open Original Image"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </a>
            </div>
          </div>

          {/* Image Display Canvas */}
          <div className={`relative bg-slate-100/80 overflow-auto ${compact ? 'max-h-[340px]' : 'max-h-[520px]'}`}>
            {imageLoading && !imageError && (
              <div className="flex flex-col items-center justify-center py-12 px-4 text-slate-500 gap-2">
                <Loader2 className="w-6 h-6 animate-spin text-blue-700" />
                <span className="text-xs font-medium">Loading notice image from BasePic...</span>
              </div>
            )}

            {imageError ? (
              <div className="p-5 sm:p-6 bg-amber-50/70 text-center space-y-2.5">
                <AlertTriangle className="w-8 h-8 text-amber-600 mx-auto" />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-800">
                    {isHtmlSharePage
                      ? 'BasePic Sharing Page Link Detected'
                      : 'Unable to Load Image Preview'}
                  </p>
                  <p className="text-xs text-slate-600 max-w-md mx-auto">
                    {isHtmlSharePage
                      ? 'This link appears to be a BasePic web page rather than a direct image file URL (.jpg, .png, .webp). Open it directly on BasePic or update the notice with the direct file link.'
                      : 'The externally hosted image may be expired, deleted, or temporarily inaccessible from BasePic.'}
                  </p>
                </div>
                <div className="pt-1 flex items-center justify-center gap-2 flex-wrap">
                  <a
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-blue-900 hover:bg-blue-800 text-white text-xs font-semibold transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open Original Link
                  </a>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center p-3 sm:p-4 min-h-[160px]">
                <img
                  src={safeUrl}
                  alt={displayName}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onLoad={() => {
                    setImageLoading(false);
                    setImageError(false);
                  }}
                  onError={() => {
                    setImageLoading(false);
                    setImageError(true);
                  }}
                  style={{
                    width: imageZoom === 100 ? 'auto' : `${imageZoom}%`,
                    maxWidth: imageZoom === 100 ? '100%' : 'none',
                  }}
                  className={`rounded border border-slate-200 bg-white shadow-xs object-contain transition-all cursor-zoom-in ${
                    imageLoading ? 'hidden' : 'block'
                  } ${compact ? 'max-h-[300px]' : 'max-h-[460px]'}`}
                  onClick={() => setIsImageFullscreen(true)}
                />
              </div>
            )}
          </div>
        </div>

        {/* Full-Screen Image Lightbox */}
        {isImageFullscreen && !imageError && (
          <div
            className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-xs flex flex-col"
            role="dialog"
            aria-modal="true"
            aria-label={`Full-screen image preview: ${displayName}`}
          >
            <div className="px-4 sm:px-6 py-3 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 text-white">
              <div className="flex items-center gap-2 min-w-0">
                <ImageIcon className="w-4 h-4 text-blue-400 shrink-0" />
                <span className="text-sm font-semibold truncate">{displayName}</span>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setImageZoom((z) => Math.max(50, z - 25))}
                  disabled={imageZoom <= 50}
                  className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white cursor-pointer"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="text-xs font-semibold min-w-[44px] text-center">{imageZoom}%</span>
                <button
                  type="button"
                  onClick={() => setImageZoom((z) => Math.min(300, z + 25))}
                  disabled={imageZoom >= 300}
                  className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white cursor-pointer"
                  title="Zoom In"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setImageZoom(100)}
                  className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-white cursor-pointer"
                  title="Reset Zoom"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <a
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  download={displayName}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-blue-700 hover:bg-blue-600 text-white text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download
                </a>
                <button
                  type="button"
                  onClick={() => setIsImageFullscreen(false)}
                  className="p-1.5 rounded bg-slate-800 hover:bg-red-700 text-white ml-1 cursor-pointer"
                  title="Close Full Screen"
                  aria-label="Close Full Screen"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div
              className="flex-1 overflow-auto flex items-center justify-center p-4 sm:p-8"
              onClick={(e) => {
                if (e.target === e.currentTarget) setIsImageFullscreen(false);
              }}
            >
              <img
                src={safeUrl}
                alt={displayName}
                referrerPolicy="no-referrer"
                style={{
                  width: imageZoom === 100 ? 'auto' : `${imageZoom}%`,
                  maxWidth: imageZoom === 100 ? '100%' : 'none',
                  maxHeight: imageZoom === 100 ? '100%' : 'none',
                }}
                className="object-contain rounded shadow-2xl bg-white"
              />
            </div>
          </div>
        )}
      </>
    );
  }

  // ==========================================
  // PDF ATTACHMENT CARD (Click-to-Load ONLY — Zero Auto-Downloads)
  // ==========================================
  const isDirectPdfUrl = isLegacyPdfAttachment
    ? true
    : validationInfo !== undefined && validationInfo !== null
    ? validationInfo.isDirectFile && !validationInfo.isHtmlSharePage
    : isLikelyDirectPdfUrl(safeUrl);

  const handleOpenPdfPreview = async () => {
    setPdfDownloadError(null);
    setIsPdfModalOpen(true);
    setPdfPage(1);
    setPdfZoom(100);
    setPdfError(null);
    releasePdfObjectUrl();

    if (pdfAbortControllerRef.current) {
      pdfAbortControllerRef.current.abort();
    }

    // If we already know it's an HTML sharing page rather than a direct PDF, inform cleanly without silent download
    if (!isLegacyPdfAttachment && validationInfo?.isHtmlSharePage) {
      setPdfLoading(false);
      setPdfError(
        'This link points to a BasePic web sharing page rather than a direct PDF file. Inline preview is unavailable—use "Open Original Link" below to view it on BasePic.'
      );
      return;
    }

    const controller = new AbortController();
    pdfAbortControllerRef.current = controller;
    setPdfLoading(true);

    try {
      const { blob } = await noticeService.fetchPdfBlob({
        noticeId,
        attachmentUrl: isBasePicAttachment ? safeUrl : null,
        attachmentName: displayName,
        legacyDocumentPath: isLegacyPdfAttachment ? safeUrl : null,
        mode: 'preview',
        signal: controller.signal,
      });

      if (controller.signal.aborted) return;

      const objectUrl = URL.createObjectURL(blob);
      activeObjectUrlRef.current = objectUrl;
      setPdfObjectUrl(objectUrl);
    } catch (err: any) {
      if (err?.name === 'AbortError' || controller.signal.aborted) {
        return;
      }
      setPdfError(
        err?.message ||
          'Inline PDF preview is unavailable for this external file. Use "Open Original Link" to view it directly.'
      );
    } finally {
      if (!controller.signal.aborted) {
        setPdfLoading(false);
      }
    }
  };

  const handleManualDownloadPdf = async () => {
    if (isDownloadingPdf) return;
    setPdfDownloadError(null);
    setIsDownloadingPdf(true);

    try {
      const { blob, filename } = await noticeService.fetchPdfBlob({
        noticeId,
        attachmentUrl: isBasePicAttachment ? safeUrl : null,
        attachmentName: displayName,
        legacyDocumentPath: isLegacyPdfAttachment ? safeUrl : null,
        mode: 'download',
      });

      const downloadUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = downloadUrl;
      anchor.download = filename;
      anchor.rel = 'noopener noreferrer';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);

      // Release temporary download blob URL once browser initiates the download
      window.setTimeout(() => {
        URL.revokeObjectURL(downloadUrl);
      }, 1500);
    } catch (err: any) {
      setPdfDownloadError(
        err?.message ||
          'Could not download this PDF automatically due to external hosting restrictions. Use "Open Original Link" instead.'
      );
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const modalIframeSrc = pdfObjectUrl
    ? `${pdfObjectUrl}#toolbar=1&navpanes=0&page=${pdfPage}&zoom=${pdfZoom}`
    : null;

  return (
    <>
      {/* Lightweight PDF Attachment Card — NEVER fetches or embeds PDF on render */}
      <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50/80 p-3.5 sm:p-4 space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-red-50 border border-red-200 text-red-700 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p
                  className="text-xs sm:text-sm font-bold text-slate-900 truncate max-w-[260px] sm:max-w-md"
                  title={displayName}
                >
                  {displayName}
                </p>
                <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-red-50 text-red-800 border border-red-200 text-[10px] font-bold uppercase tracking-wide shrink-0">
                  PDF
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {isBasePicAttachment
                  ? isDirectPdfUrl
                    ? 'External PDF Document • Hosted on BasePic'
                    : 'External BasePic Link • Click Preview PDF or Open Original Link'
                  : 'Official PDF Document Attachment'}
              </p>
            </div>
          </div>

          {/* Explicit Click-Only Actions */}
          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              type="button"
              onClick={handleOpenPdfPreview}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Preview PDF</span>
            </button>

            <button
              type="button"
              onClick={handleManualDownloadPdf}
              disabled={isDownloadingPdf}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-semibold disabled:opacity-60 transition-colors cursor-pointer"
            >
              {isDownloadingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-800" />
              ) : (
                <Download className="w-3.5 h-3.5 text-slate-700" />
              )}
              <span>{isDownloadingPdf ? 'Downloading...' : 'Download PDF'}</span>
            </button>
          </div>
        </div>

        {/* Inline Error Message if manual download fails */}
        {pdfDownloadError && (
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-950 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{pdfDownloadError}</span>
            </div>
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-blue-900 hover:bg-blue-800 text-white text-xs font-semibold shrink-0 self-start sm:self-center"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open Original Link</span>
            </a>
          </div>
        )}
      </div>

      {/* Responsive On-Demand PDF Preview Modal (Rendered ONLY after explicit click) */}
      {isPdfModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`PDF preview: ${displayName}`}
          onClick={(e) => {
            if (e.target === e.currentTarget) closePdfModal();
          }}
        >
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-5xl h-[90vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-4 sm:px-5 py-3 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2.5 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="w-4 h-4 text-red-400 shrink-0" />
                <span className="text-xs sm:text-sm font-semibold truncate" title={displayName}>
                  {displayName}
                </span>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                {modalIframeSrc && !pdfLoading && !pdfError && (
                  <>
                    <div className="inline-flex items-center rounded bg-slate-800 overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setPdfPage((p) => Math.max(1, p - 1))}
                        disabled={pdfPage <= 1}
                        className="p-1.5 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
                        title="Previous Page"
                        aria-label="Previous Page"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-2 text-[11px] font-semibold">Page {pdfPage}</span>
                      <button
                        type="button"
                        onClick={() => setPdfPage((p) => p + 1)}
                        className="p-1.5 hover:bg-slate-700 cursor-pointer"
                        title="Next Page"
                        aria-label="Next Page"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="inline-flex items-center rounded bg-slate-800 overflow-hidden">
                      <button
                        type="button"
                        onClick={() => setPdfZoom((z) => Math.max(50, z - 25))}
                        disabled={pdfZoom <= 50}
                        className="p-1.5 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
                        title="Zoom Out"
                        aria-label="Zoom Out"
                      >
                        <ZoomOut className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPdfZoom(100)}
                        className="px-2 text-[11px] font-semibold hover:bg-slate-700 cursor-pointer"
                        title="Reset Zoom"
                      >
                        {pdfZoom}%
                      </button>
                      <button
                        type="button"
                        onClick={() => setPdfZoom((z) => Math.min(200, z + 25))}
                        disabled={pdfZoom >= 200}
                        className="p-1.5 hover:bg-slate-700 disabled:opacity-40 cursor-pointer"
                        title="Zoom In"
                        aria-label="Zoom In"
                      >
                        <ZoomIn className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </>
                )}

                <button
                  type="button"
                  onClick={handleManualDownloadPdf}
                  disabled={isDownloadingPdf}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-blue-700 hover:bg-blue-600 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                >
                  {isDownloadingPdf ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>Download PDF</span>
                </button>

                <a
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Open Original Link</span>
                </a>

                <button
                  type="button"
                  onClick={closePdfModal}
                  className="p-1.5 rounded bg-slate-800 hover:bg-red-700 text-white cursor-pointer"
                  title="Close Preview"
                  aria-label="Close Preview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="flex-1 bg-slate-100 relative overflow-hidden">
              {pdfLoading ? (
                <div className="h-full flex flex-col items-center justify-center p-6 text-slate-600 gap-3">
                  <Loader2 className="w-8 h-8 animate-spin text-blue-800" />
                  <div className="text-center space-y-1">
                    <p className="text-sm font-semibold text-slate-800">Loading PDF Preview...</p>
                    <p className="text-xs text-slate-500">
                      Retrieving document securely from BasePic for inline viewing.
                    </p>
                  </div>
                </div>
              ) : pdfError ? (
                <div className="h-full flex items-center justify-center p-6">
                  <div className="max-w-md w-full bg-white rounded-xl border border-amber-200 p-6 text-center shadow-xs space-y-4">
                    <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
                      <AlertTriangle className="w-6 h-6" />
                    </div>
                    <div className="space-y-1.5">
                      <h4 className="text-sm font-bold text-slate-900">
                        Inline PDF Preview Unavailable
                      </h4>
                      <p className="text-xs text-slate-600 leading-relaxed">{pdfError}</p>
                    </div>
                    <div className="flex items-center justify-center gap-2.5 flex-wrap pt-1">
                      <a
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-900 hover:bg-blue-800 text-white text-xs font-semibold transition-colors"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Open Original Link</span>
                      </a>
                      <button
                        type="button"
                        onClick={closePdfModal}
                        className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
                      >
                        Close
                      </button>
                    </div>
                  </div>
                </div>
              ) : modalIframeSrc ? (
                <iframe
                  key={modalIframeSrc}
                  src={modalIframeSrc}
                  title={`PDF preview: ${displayName}`}
                  className="w-full h-full border-0 bg-white"
                />
              ) : null}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
