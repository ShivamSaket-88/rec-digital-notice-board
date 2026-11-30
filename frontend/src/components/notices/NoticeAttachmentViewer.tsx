import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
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
import {
  isLikelyDirectImageUrl,
  isLikelyDirectPdfUrl,
  isSafeExternalHttpsUrl,
} from '../../utils/basepic';

interface NoticeAttachmentViewerProps {
  attachmentType?: AttachmentType;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  attachmentProvider?: 'basepic' | null;
  // Legacy local attachment fallback (read-only for pre-existing records)
  legacyDocumentPath?: string | null;
  legacyDocumentName?: string | null;
  // Optional server inspection metadata (used during pre-publish preview)
  validationInfo?: AttachmentValidationResult | null;
  compact?: boolean;
}

export const NoticeAttachmentViewer: React.FC<NoticeAttachmentViewerProps> = ({
  attachmentType = 'none',
  attachmentUrl,
  attachmentName,
  attachmentProvider,
  legacyDocumentPath,
  legacyDocumentName,
  validationInfo,
  compact = false,
}) => {
  const [imageLoading, setImageLoading] = useState(true);
  const [imageError, setImageError] = useState(false);
  const [imageZoom, setImageZoom] = useState(100);
  const [pdfPage, setPdfPage] = useState(1);
  const [pdfZoom, setPdfZoom] = useState(100);
  const [pdfFallbackMode, setPdfFallbackMode] = useState(false);
  const [pdfFrameLoaded, setPdfFrameLoaded] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Reset viewer state when URL or type changes
  useEffect(() => {
    setImageLoading(true);
    setImageError(false);
    setImageZoom(100);
    setPdfPage(1);
    setPdfZoom(100);
    setPdfFallbackMode(false);
    setPdfFrameLoaded(false);
  }, [attachmentUrl, attachmentType]);

  // Close fullscreen modal on Escape key
  useEffect(() => {
    if (!isFullscreen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen]);

  // Legacy local document fallback if no BasePic attachment exists
  if (attachmentType === 'none' || !attachmentUrl) {
    if (legacyDocumentPath) {
      return (
        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <a
            href={legacyDocumentPath}
            target="_blank"
            rel="noopener noreferrer"
            download={legacyDocumentName || undefined}
            className="inline-flex items-center gap-2 px-3.5 py-2 bg-slate-100 hover:bg-blue-900 text-slate-800 hover:text-white rounded text-xs font-semibold transition-colors border border-slate-200 hover:border-blue-900"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Official Document</span>
            {legacyDocumentName && (
              <span className="text-[11px] opacity-75 font-normal truncate max-w-[180px]">
                ({legacyDocumentName})
              </span>
            )}
          </a>
        </div>
      );
    }
    return null;
  }

  // Defensive URL check before rendering any external attachment
  const safeUrl = isSafeExternalHttpsUrl(attachmentUrl) ? attachmentUrl.trim() : null;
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

  const displayName =
    attachmentName?.trim() ||
    (attachmentType === 'image' ? 'BasePic Image Attachment' : 'BasePic PDF Document');

  // ==========================================
  // IMAGE ATTACHMENT VIEWER
  // ==========================================
  if (attachmentType === 'image') {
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
                    className="p-1.5 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 transition-colors"
                    title="Zoom Out"
                    aria-label="Zoom Out"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setImageZoom(100)}
                    className="px-2 py-1 rounded border border-slate-200 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
                    title="Reset Zoom"
                  >
                    {imageZoom}%
                  </button>
                  <button
                    type="button"
                    onClick={() => setImageZoom((z) => Math.min(250, z + 25))}
                    disabled={imageZoom >= 250}
                    className="p-1.5 rounded border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 transition-colors"
                    title="Zoom In"
                    aria-label="Zoom In"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsFullscreen(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-900 hover:border-blue-200 transition-colors"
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
                    Open Image on BasePic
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
                  onClick={() => setIsFullscreen(true)}
                />
              </div>
            )}
          </div>
        </div>

        {/* Full-Screen Image Lightbox */}
        {isFullscreen && !imageError && (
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
                  className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="text-xs font-semibold min-w-[44px] text-center">{imageZoom}%</span>
                <button
                  type="button"
                  onClick={() => setImageZoom((z) => Math.min(300, z + 25))}
                  disabled={imageZoom >= 300}
                  className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-white"
                  title="Zoom In"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setImageZoom(100)}
                  className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-white"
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
                  onClick={() => setIsFullscreen(false)}
                  className="p-1.5 rounded bg-slate-800 hover:bg-red-700 text-white ml-1"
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
                if (e.target === e.currentTarget) setIsFullscreen(false);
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
  // PDF ATTACHMENT VIEWER
  // ==========================================
  const isDirectPdf =
    validationInfo !== undefined && validationInfo !== null
      ? validationInfo.isDirectFile && !validationInfo.isHtmlSharePage
      : isLikelyDirectPdfUrl(safeUrl);

  const isHtmlSharePage =
    validationInfo !== undefined && validationInfo !== null
      ? validationInfo.isHtmlSharePage
      : !isDirectPdf;

  const canEmbedInline =
    isDirectPdf &&
    !pdfFallbackMode &&
    (validationInfo ? validationInfo.embeddable !== false : true);

  const pdfEmbedUrl = `${safeUrl}#toolbar=1&navpanes=0&page=${pdfPage}&zoom=${pdfZoom}`;

  return (
    <>
      <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50/70 overflow-hidden">
        {/* PDF Viewer Toolbar */}
        <div className="px-3.5 py-2.5 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-50 text-red-800 border border-red-200 text-[11px] font-semibold shrink-0">
              <FileText className="w-3 h-3" />
              PDF
            </span>
            <span className="text-xs font-semibold text-slate-800 truncate" title={displayName}>
              {displayName}
            </span>
            <span className="hidden sm:inline-flex text-[10px] font-medium px-1.5 py-0.5 rounded border shrink-0 bg-slate-100 text-slate-600 border-slate-200">
              {isDirectPdf ? 'Direct PDF • BasePic' : 'BasePic Share Page'}
            </span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {canEmbedInline && (
              <>
                {/* Page navigation */}
                <div className="inline-flex items-center rounded border border-slate-200 bg-white overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setPdfPage((p) => Math.max(1, p - 1))}
                    disabled={pdfPage <= 1}
                    className="p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40 transition-colors"
                    title="Previous Page"
                    aria-label="Previous Page"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-2 text-[11px] font-semibold text-slate-700 border-x border-slate-200">
                    Pg {pdfPage}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPdfPage((p) => p + 1)}
                    className="p-1.5 text-slate-700 hover:bg-slate-100 transition-colors"
                    title="Next Page"
                    aria-label="Next Page"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Zoom controls */}
                <div className="inline-flex items-center rounded border border-slate-200 bg-white overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setPdfZoom((z) => Math.max(50, z - 25))}
                    disabled={pdfZoom <= 50}
                    className="p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40 transition-colors"
                    title="Zoom Out PDF"
                    aria-label="Zoom Out PDF"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPdfZoom(100)}
                    className="px-2 text-[11px] font-semibold text-slate-700 border-x border-slate-200 hover:bg-slate-100"
                    title="Reset PDF Zoom"
                  >
                    {pdfZoom}%
                  </button>
                  <button
                    type="button"
                    onClick={() => setPdfZoom((z) => Math.min(200, z + 25))}
                    disabled={pdfZoom >= 200}
                    className="p-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40 transition-colors"
                    title="Zoom In PDF"
                    aria-label="Zoom In PDF"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setIsFullscreen(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-blue-50 hover:text-blue-900 hover:border-blue-200 transition-colors"
                  title="Full-Screen PDF Viewer"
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
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-semibold transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open PDF</span>
            </a>

            {isDirectPdf && (
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                download={displayName}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-900 hover:bg-blue-800 text-white text-xs font-semibold transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </a>
            )}
          </div>
        </div>

        {/* Embedded PDF Viewer or Fallback */}
        {canEmbedInline ? (
          <div>
            <div className={`relative bg-slate-200/70 ${compact ? 'h-[360px]' : 'h-[480px] sm:h-[540px]'}`}>
              {!pdfFrameLoaded && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-100/90 text-slate-500 gap-2 pointer-events-none z-10">
                  <Loader2 className="w-6 h-6 animate-spin text-blue-700" />
                  <span className="text-xs font-medium">Loading embedded PDF document...</span>
                </div>
              )}
              <iframe
                key={`${pdfEmbedUrl}`}
                src={pdfEmbedUrl}
                title={displayName}
                className="w-full h-full border-0 bg-white"
                onLoad={() => setPdfFrameLoaded(true)}
                onError={() => setPdfFallbackMode(true)}
              />
            </div>

            {/* Always-accessible fallback strip in case BasePic or mobile browser blocks inline PDF framing */}
            <div className="px-3.5 py-2 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
              <span>
                PDF not rendering on your device or blocked by browser settings?
              </span>
              <div className="flex items-center gap-3">
                <a
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-blue-800 hover:text-blue-900 inline-flex items-center gap-1"
                >
                  <ExternalLink className="w-3 h-3" />
                  Open PDF in New Tab
                </a>
                <button
                  type="button"
                  onClick={() => setPdfFallbackMode(true)}
                  className="font-medium text-slate-500 hover:text-slate-800 underline"
                >
                  Hide Inline Viewer
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-5 sm:p-6 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-red-100 text-red-700 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-slate-900">{displayName}</p>
                <p className="text-xs text-slate-600">
                  {isHtmlSharePage
                    ? 'This notice links to a BasePic HTML sharing page rather than a direct .pdf file URL, so inline embedding is not available.'
                    : 'Inline PDF embedding is restricted by the external host or disabled in this view. Open the PDF directly in a new tab to read or download it.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              {isDirectPdf && pdfFallbackMode && (
                <button
                  type="button"
                  onClick={() => {
                    setPdfFrameLoaded(false);
                    setPdfFallbackMode(false);
                  }}
                  className="px-3 py-2 rounded border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700"
                >
                  Try Inline Viewer
                </button>
              )}
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-blue-900 hover:bg-blue-800 text-white text-xs font-semibold transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open PDF
              </a>
            </div>
          </div>
        )}
      </div>

      {/* Full-Screen PDF Modal */}
      {isFullscreen && canEmbedInline && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-xs flex flex-col"
          role="dialog"
          aria-modal="true"
          aria-label={`Full-screen PDF viewer: ${displayName}`}
        >
          <div className="px-4 sm:px-6 py-3 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 text-white">
            <div className="flex items-center gap-2 min-w-0">
              <FileText className="w-4 h-4 text-red-400 shrink-0" />
              <span className="text-sm font-semibold truncate">{displayName}</span>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="inline-flex items-center rounded bg-slate-800 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setPdfPage((p) => Math.max(1, p - 1))}
                  disabled={pdfPage <= 1}
                  className="p-1.5 hover:bg-slate-700 disabled:opacity-40"
                  title="Previous Page"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-2.5 text-xs font-semibold">Page {pdfPage}</span>
                <button
                  type="button"
                  onClick={() => setPdfPage((p) => p + 1)}
                  className="p-1.5 hover:bg-slate-700"
                  title="Next Page"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="inline-flex items-center rounded bg-slate-800 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setPdfZoom((z) => Math.max(50, z - 25))}
                  disabled={pdfZoom <= 50}
                  className="p-1.5 hover:bg-slate-700 disabled:opacity-40"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="px-2 text-xs font-semibold">{pdfZoom}%</span>
                <button
                  type="button"
                  onClick={() => setPdfZoom((z) => Math.min(200, z + 25))}
                  disabled={pdfZoom >= 200}
                  className="p-1.5 hover:bg-slate-700 disabled:opacity-40"
                  title="Zoom In"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
              </div>

              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open PDF
              </a>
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
                onClick={() => setIsFullscreen(false)}
                className="p-1.5 rounded bg-slate-800 hover:bg-red-700 text-white"
                title="Close Full Screen"
                aria-label="Close Full Screen"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 bg-slate-900 p-2 sm:p-4">
            <iframe
              key={`fs-${pdfEmbedUrl}`}
              src={pdfEmbedUrl}
              title={`Full-screen: ${displayName}`}
              className="w-full h-full rounded border-0 bg-white"
            />
          </div>
        </div>
      )}
    </>
  );
};
