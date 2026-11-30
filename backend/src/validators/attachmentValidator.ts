import dns from 'dns/promises';
import net from 'net';
import path from 'path';
import { AttachmentProvider, AttachmentType } from '../models/types.js';

export const ALLOWED_ATTACHMENT_TYPES = new Set<AttachmentType>(['none', 'image', 'pdf']);

const SUPPORTED_IMAGE_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.gif',
  '.webp',
  '.avif',
  '.bmp',
]);

const SUPPORTED_PDF_EXTENSIONS = new Set(['.pdf']);

const FORBIDDEN_EXTENSIONS = new Set([
  '.svg',
  '.svgz',
  '.html',
  '.htm',
  '.xhtml',
  '.js',
  '.mjs',
  '.cjs',
  '.ts',
  '.jsx',
  '.tsx',
  '.php',
  '.phtml',
  '.asp',
  '.aspx',
  '.jsp',
  '.exe',
  '.msi',
  '.bat',
  '.cmd',
  '.sh',
  '.bash',
  '.ps1',
  '.vbs',
  '.scr',
  '.apk',
  '.jar',
  '.zip',
  '.rar',
  '.7z',
  '.tar',
  '.gz',
]);

export type BasePicUrlKind = 'direct_image' | 'direct_pdf' | 'share_page' | 'unknown';

export interface ValidatedAttachmentInput {
  attachmentType: AttachmentType;
  attachmentUrl: string | null;
  attachmentName: string | null;
  attachmentProvider: AttachmentProvider;
  urlKind: BasePicUrlKind;
  isDirectFile: boolean;
  isHtmlSharePage: boolean;
}

export interface AttachmentInspectionResult {
  valid: boolean;
  reachable: boolean;
  statusCode?: number;
  attachmentType: 'image' | 'pdf';
  attachmentUrl: string;
  attachmentName: string;
  attachmentProvider: 'basepic';
  isDirectFile: boolean;
  isHtmlSharePage: boolean;
  embeddable: boolean;
  contentType: string | null;
  warning?: string;
  message: string;
}

export class AttachmentValidationError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'AttachmentValidationError';
    this.statusCode = statusCode;
  }
}

export function isAllowedBasePicHostname(hostname: string): boolean {
  const normalized = hostname.trim().toLowerCase().replace(/\.$/, '');
  if (!normalized) return false;
  if (normalized === 'basepic.com') return true;
  if (!normalized.endsWith('.basepic.com')) return false;

  const subdomain = normalized.slice(0, -'.basepic.com'.length);
  if (!subdomain) return false;

  const labels = subdomain.split('.');
  return labels.every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label));
}

function getPathnameExtension(pathname: string): string {
  const cleanPath = pathname.split('?')[0].split('#')[0];
  const base = path.posix.basename(cleanPath);
  if (!base || !base.includes('.')) return '';
  return path.posix.extname(base).toLowerCase();
}

export function sanitizeAttachmentName(
  rawName: unknown,
  attachmentType: 'image' | 'pdf',
  parsedUrl: URL
): string {
  if (typeof rawName === 'string' && rawName.trim().length > 0) {
    const cleaned = rawName
      .replace(/[\u0000-\u001F\u007F<>:"\\|?*]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 160);
    if (cleaned.length > 0) {
      return cleaned;
    }
  }

  try {
    const decodedSegment = decodeURIComponent(path.posix.basename(parsedUrl.pathname));
    const cleanedSegment = decodedSegment
      .replace(/[\u0000-\u001F\u007F<>:"\\|?*]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 160);

    if (cleanedSegment && cleanedSegment !== '/' && cleanedSegment.includes('.')) {
      return cleanedSegment;
    }
  } catch {
    // Fallback to generic attachment name
  }

  return attachmentType === 'image' ? 'BasePic Image Attachment' : 'BasePic PDF Document';
}

export function validateBasePicUrl(
  rawUrl: unknown,
  attachmentType: 'image' | 'pdf'
): {
  parsedUrl: URL;
  normalizedUrl: string;
  extension: string;
  urlKind: BasePicUrlKind;
  isDirectFile: boolean;
  isHtmlSharePage: boolean;
} {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    throw new AttachmentValidationError('Please provide a valid BasePic HTTPS attachment URL.');
  }

  const trimmed = rawUrl.trim();
  if (trimmed.length > 2048) {
    throw new AttachmentValidationError('Attachment URL is too long (maximum 2048 characters).');
  }

  // Reject dangerous URI schemes, embedded whitespace, or HTML/script characters
  if (/[\s\u0000-\u001F\u007F<>"'`]/.test(trimmed)) {
    throw new AttachmentValidationError('Attachment URL contains invalid or unsafe characters.');
  }

  if (/^(javascript|data|vbscript|file|blob):/i.test(trimmed)) {
    throw new AttachmentValidationError('Unsupported or unsafe URL scheme. Only HTTPS BasePic links are allowed.');
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(trimmed);
  } catch {
    throw new AttachmentValidationError('Invalid URL format. Please paste a complete HTTPS BasePic link.');
  }

  if (parsedUrl.protocol !== 'https:') {
    throw new AttachmentValidationError('Only secure HTTPS attachment URLs are accepted.');
  }

  if (parsedUrl.username || parsedUrl.password) {
    throw new AttachmentValidationError('Attachment URLs must not contain embedded credentials.');
  }

  if (parsedUrl.port && parsedUrl.port !== '443') {
    throw new AttachmentValidationError('Attachment URLs must use standard HTTPS port 443.');
  }

  if (!isAllowedBasePicHostname(parsedUrl.hostname)) {
    throw new AttachmentValidationError(
      'Only valid BasePic links (https://basepic.com/ or its official subdomains) are supported.'
    );
  }

  const pathname = parsedUrl.pathname || '/';
  if (pathname === '/' || pathname.trim().length < 2) {
    throw new AttachmentValidationError(
      'Please paste the generated BasePic file link, not the BasePic homepage URL.'
    );
  }

  if (pathname.includes('..') || pathname.includes('\\')) {
    throw new AttachmentValidationError('Attachment URL path is invalid.');
  }

  const extension = getPathnameExtension(pathname);
  if (extension && FORBIDDEN_EXTENSIONS.has(extension)) {
    throw new AttachmentValidationError(
      `Unsupported or unsafe file format (${extension}). Only standard images and PDF files are permitted.`
    );
  }

  let urlKind: BasePicUrlKind = 'unknown';
  let isDirectFile = false;
  let isHtmlSharePage = false;

  if (attachmentType === 'image') {
    if (extension) {
      if (!SUPPORTED_IMAGE_EXTENSIONS.has(extension)) {
        throw new AttachmentValidationError(
          `Image Attachment requires an image file link (JPG, PNG, GIF, WebP, AVIF, BMP). Detected "${extension}".`
        );
      }
      urlKind = 'direct_image';
      isDirectFile = true;
    } else {
      // BasePic sharing page URL without a file extension (e.g. https://basepic.com/abc123)
      urlKind = 'share_page';
      isHtmlSharePage = true;
    }
  } else if (attachmentType === 'pdf') {
    if (extension) {
      if (!SUPPORTED_PDF_EXTENSIONS.has(extension)) {
        throw new AttachmentValidationError(
          `PDF Attachment requires a PDF file link (.pdf) or supported BasePic PDF link. Detected "${extension}".`
        );
      }
      urlKind = 'direct_pdf';
      isDirectFile = true;
    } else {
      // BasePic HTML sharing page URL (e.g. https://basepic.com/abc123)
      urlKind = 'share_page';
      isHtmlSharePage = true;
    }
  }

  return {
    parsedUrl,
    normalizedUrl: parsedUrl.toString(),
    extension,
    urlKind,
    isDirectFile,
    isHtmlSharePage,
  };
}

export function validateAttachmentPayload(input: {
  attachmentType?: unknown;
  attachmentUrl?: unknown;
  attachmentName?: unknown;
}): ValidatedAttachmentInput {
  const rawType = typeof input.attachmentType === 'string' ? input.attachmentType.trim().toLowerCase() : 'none';
  const attachmentType = (rawType || 'none') as AttachmentType;

  if (!ALLOWED_ATTACHMENT_TYPES.has(attachmentType)) {
    throw new AttachmentValidationError('Invalid attachmentType. Must be "none", "image", or "pdf".');
  }

  if (attachmentType === 'none') {
    return {
      attachmentType: 'none',
      attachmentUrl: null,
      attachmentName: null,
      attachmentProvider: null,
      urlKind: 'unknown',
      isDirectFile: false,
      isHtmlSharePage: false,
    };
  }

  const validated = validateBasePicUrl(input.attachmentUrl, attachmentType);
  const attachmentName = sanitizeAttachmentName(input.attachmentName, attachmentType, validated.parsedUrl);

  return {
    attachmentType,
    attachmentUrl: validated.normalizedUrl,
    attachmentName,
    attachmentProvider: 'basepic',
    urlKind: validated.urlKind,
    isDirectFile: validated.isDirectFile,
    isHtmlSharePage: validated.isHtmlSharePage,
  };
}

function isPrivateOrReservedIp(ip: string): boolean {
  const version = net.isIP(ip);
  if (version === 4) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((p) => Number.isNaN(p))) return true;
    const [a, b] = parts;
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // Loopback
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 169 && b === 254) return true; // Link-local / AWS metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // Multicast / reserved
    return false;
  }

  if (version === 6) {
    const lower = ip.toLowerCase();
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd')) return true; // Unique local
    if (lower.startsWith('fe80:')) return true; // Link-local
    if (lower.startsWith('::ffff:')) {
      const mapped = lower.slice('::ffff:'.length);
      if (net.isIP(mapped) === 4) return isPrivateOrReservedIp(mapped);
    }
    return false;
  }

  return true;
}

async function assertPublicBasePicHost(hostname: string): Promise<void> {
  if (!isAllowedBasePicHostname(hostname)) {
    throw new AttachmentValidationError('Redirect target is outside allowed BasePic domains.');
  }
  const records = await dns.lookup(hostname, { all: true });
  if (!records || records.length === 0) {
    throw new AttachmentValidationError('Unable to resolve BasePic host.');
  }
  for (const record of records) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new AttachmentValidationError('Blocked unsafe network target.');
    }
  }
}

function isFrameEmbeddingAllowed(headers: Headers): boolean {
  const xfo = (headers.get('x-frame-options') || '').toLowerCase().trim();
  if (xfo.includes('deny') || xfo.includes('sameorigin')) {
    return false;
  }

  const csp = (headers.get('content-security-policy') || '').toLowerCase();
  const frameAncestorsMatch = csp.match(/frame-ancestors\s+([^;]+)/i);
  if (frameAncestorsMatch) {
    const directive = frameAncestorsMatch[1].trim();
    if (
      directive.includes("'none'") ||
      (directive.includes("'self'") && !directive.includes('*') && !directive.includes('https:'))
    ) {
      return false;
    }
  }

  return true;
}

/**
 * SSRF-safe inspection of a validated BasePic HTTPS URL.
 * Checks reachability, actual Content-Type (direct image/PDF vs HTML sharing page),
 * and iframe embedding headers (X-Frame-Options / CSP frame-ancestors).
 */
export async function inspectBasePicAttachment(
  attachmentType: 'image' | 'pdf',
  rawUrl: string,
  rawName?: string
): Promise<AttachmentInspectionResult> {
  const validated = validateBasePicUrl(rawUrl, attachmentType);
  const attachmentName = sanitizeAttachmentName(rawName, attachmentType, validated.parsedUrl);

  let currentUrl = validated.normalizedUrl;
  let response: Response | null = null;

  try {
    const maxRedirects = 2;
    for (let hop = 0; hop <= maxRedirects; hop++) {
      const targetUrl = new URL(currentUrl);
      await assertPublicBasePicHost(targetUrl.hostname);

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 5500);

      try {
        response = await fetch(currentUrl, {
          method: 'HEAD',
          redirect: 'manual',
          signal: controller.signal,
          headers: {
            Accept: attachmentType === 'pdf' ? 'application/pdf,text/html;q=0.8,*/*;q=0.5' : 'image/*,text/html;q=0.8,*/*;q=0.5',
            'User-Agent': 'REC-Rewa-Notice-Board/1.0',
          },
        });

        // Some CDNs reject HEAD with 405 Method Not Allowed; fallback to minimal byte-range GET
        if (response.status === 405) {
          response = await fetch(currentUrl, {
            method: 'GET',
            redirect: 'manual',
            signal: controller.signal,
            headers: {
              Range: 'bytes=0-1023',
              Accept: attachmentType === 'pdf' ? 'application/pdf,text/html;q=0.8,*/*;q=0.5' : 'image/*,text/html;q=0.8,*/*;q=0.5',
              'User-Agent': 'REC-Rewa-Notice-Board/1.0',
            },
          });
        }
      } finally {
        clearTimeout(timeoutId);
      }

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location) break;
        const resolvedRedirect = new URL(location, currentUrl);
        if (resolvedRedirect.protocol !== 'https:' || !isAllowedBasePicHostname(resolvedRedirect.hostname)) {
          return {
            valid: false,
            reachable: false,
            statusCode: response.status,
            attachmentType,
            attachmentUrl: validated.normalizedUrl,
            attachmentName,
            attachmentProvider: 'basepic',
            isDirectFile: false,
            isHtmlSharePage: false,
            embeddable: false,
            contentType: null,
            message: 'BasePic link redirects outside permitted BasePic HTTPS domains.',
          };
        }
        currentUrl = resolvedRedirect.toString();
        continue;
      }

      break;
    }
  } catch {
    // Graceful fallback when server-side probe times out or BasePic blocks automated HEAD requests
    const fallbackEmbeddable = attachmentType === 'pdf' ? validated.isDirectFile : true;
    return {
      valid: true,
      reachable: false,
      attachmentType,
      attachmentUrl: validated.normalizedUrl,
      attachmentName,
      attachmentProvider: 'basepic',
      isDirectFile: validated.isDirectFile,
      isHtmlSharePage: validated.isHtmlSharePage,
      embeddable: fallbackEmbeddable,
      contentType: null,
      warning: validated.isHtmlSharePage
        ? 'This appears to be a BasePic sharing page URL rather than a direct file link. Copy the direct file URL from BasePic for inline preview.'
        : 'URL format is valid, but live server verification could not reach BasePic right now. Confirm the attachment renders in the preview below before publishing.',
      message: 'BasePic URL format validated.',
    };
  }

  if (!response) {
    return {
      valid: true,
      reachable: false,
      attachmentType,
      attachmentUrl: validated.normalizedUrl,
      attachmentName,
      attachmentProvider: 'basepic',
      isDirectFile: validated.isDirectFile,
      isHtmlSharePage: validated.isHtmlSharePage,
      embeddable: attachmentType === 'pdf' ? validated.isDirectFile : true,
      contentType: null,
      warning: 'Could not verify file headers from server. Check the live preview before publishing.',
      message: 'BasePic URL format validated.',
    };
  }

  const statusCode = response.status;
  const rawContentType = (response.headers.get('content-type') || '').toLowerCase();
  const contentType = rawContentType ? rawContentType.split(';')[0].trim() : null;

  if (statusCode === 404 || statusCode === 410) {
    return {
      valid: false,
      reachable: false,
      statusCode,
      attachmentType,
      attachmentUrl: validated.normalizedUrl,
      attachmentName,
      attachmentProvider: 'basepic',
      isDirectFile: false,
      isHtmlSharePage: false,
      embeddable: false,
      contentType,
      message: 'This BasePic link appears expired, deleted, or not found (HTTP 404/410). Please upload the file again and paste a valid link.',
    };
  }

  if (statusCode >= 400) {
    // Some CDNs return 403 to headless/server probes while allowing browser requests
    return {
      valid: true,
      reachable: false,
      statusCode,
      attachmentType,
      attachmentUrl: validated.normalizedUrl,
      attachmentName,
      attachmentProvider: 'basepic',
      isDirectFile: validated.isDirectFile,
      isHtmlSharePage: validated.isHtmlSharePage,
      embeddable: attachmentType === 'pdf' ? validated.isDirectFile : true,
      contentType,
      warning: `BasePic returned HTTP ${statusCode} to automated header checks. Verify the live preview below works in your browser before publishing.`,
      message: 'BasePic URL format validated.',
    };
  }

  if (contentType === 'image/svg+xml') {
    return {
      valid: false,
      reachable: true,
      statusCode,
      attachmentType,
      attachmentUrl: validated.normalizedUrl,
      attachmentName,
      attachmentProvider: 'basepic',
      isDirectFile: false,
      isHtmlSharePage: false,
      embeddable: false,
      contentType,
      message: 'SVG image files are not permitted for security reasons. Please upload JPG, PNG, WebP, or GIF.',
    };
  }

  const isHtml = Boolean(contentType && (contentType.includes('text/html') || contentType.includes('application/xhtml')));
  const isImageMime = Boolean(contentType && contentType.startsWith('image/'));
  const isPdfMime = Boolean(contentType && contentType === 'application/pdf');
  const frameAllowed = isFrameEmbeddingAllowed(response.headers);

  if (attachmentType === 'image') {
    if (isPdfMime) {
      return {
        valid: false,
        reachable: true,
        statusCode,
        attachmentType,
        attachmentUrl: validated.normalizedUrl,
        attachmentName,
        attachmentProvider: 'basepic',
        isDirectFile: true,
        isHtmlSharePage: false,
        embeddable: false,
        contentType,
        message: 'This URL points to a PDF document, not an image. Switch Attachment Type to "PDF Attachment".',
      };
    }

    if (isHtml) {
      return {
        valid: true,
        reachable: true,
        statusCode,
        attachmentType,
        attachmentUrl: validated.normalizedUrl,
        attachmentName,
        attachmentProvider: 'basepic',
        isDirectFile: false,
        isHtmlSharePage: true,
        embeddable: false,
        contentType,
        warning:
          'This link opens a BasePic HTML sharing page instead of the direct image file. Copy the direct image link (ending in .jpg, .png, .webp) so the image displays directly inside the notice.',
        message: 'BasePic sharing page detected; direct image URL recommended.',
      };
    }

    return {
      valid: true,
      reachable: true,
      statusCode,
      attachmentType,
      attachmentUrl: validated.normalizedUrl,
      attachmentName,
      attachmentProvider: 'basepic',
      isDirectFile: isImageMime || validated.isDirectFile,
      isHtmlSharePage: false,
      embeddable: true,
      contentType,
      message: 'Valid direct BasePic image link verified.',
    };
  }

  // PDF attachment checks
  if (isImageMime) {
    return {
      valid: false,
      reachable: true,
      statusCode,
      attachmentType,
      attachmentUrl: validated.normalizedUrl,
      attachmentName,
      attachmentProvider: 'basepic',
      isDirectFile: true,
      isHtmlSharePage: false,
      embeddable: false,
      contentType,
      message: 'This URL points to an image file, not a PDF. Switch Attachment Type to "Image Attachment".',
    };
  }

  if (isHtml) {
    return {
      valid: true,
      reachable: true,
      statusCode,
      attachmentType,
      attachmentUrl: validated.normalizedUrl,
      attachmentName,
      attachmentProvider: 'basepic',
      isDirectFile: false,
      isHtmlSharePage: true,
      embeddable: false,
      contentType,
      warning:
        'This is a BasePic HTML sharing-page URL, not a direct PDF file URL. Inline PDF embedding is unavailable for sharing pages—paste the direct .pdf link for embedded preview, or viewers will use the "Open PDF" fallback.',
      message: 'BasePic HTML sharing-page URL detected.',
    };
  }

  const isDirectPdf = isPdfMime || validated.isDirectFile;
  return {
    valid: true,
    reachable: true,
    statusCode,
    attachmentType,
    attachmentUrl: validated.normalizedUrl,
    attachmentName,
    attachmentProvider: 'basepic',
    isDirectFile: isDirectPdf,
    isHtmlSharePage: false,
    embeddable: isDirectPdf && frameAllowed,
    contentType,
    warning:
      isDirectPdf && !frameAllowed
        ? 'BasePic response headers restrict inline iframe embedding for this PDF. Viewers will automatically be shown an "Open PDF" fallback button.'
        : undefined,
    message: isDirectPdf
      ? 'Valid direct BasePic PDF link verified.'
      : 'BasePic PDF link validated.',
  };
}

const MAX_PDF_STREAM_BYTES = 25 * 1024 * 1024; // 25 MB safety cap (in-memory stream only; never stored on disk)

export interface FetchedBasePicPdfResult {
  buffer: Buffer;
  filename: string;
  contentType: string;
}

export class PdfStreamError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly isHtmlSharePage: boolean;

  constructor(message: string, statusCode = 502, code = 'PDF_UNAVAILABLE', isHtmlSharePage = false) {
    super(message);
    this.name = 'PdfStreamError';
    this.statusCode = statusCode;
    this.code = code;
    this.isHtmlSharePage = isHtmlSharePage;
  }
}

function ensureSafePdfFilename(rawName: string): string {
  const cleaned = rawName
    .replace(/[\u0000-\u001F\u007F<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 140);
  const base = cleaned || 'Notice_Document.pdf';
  return base.toLowerCase().endsWith('.pdf') ? base : `${base}.pdf`;
}

/**
 * Fetches a validated BasePic PDF strictly on explicit user request (Preview PDF / Download PDF).
 * Enforces HTTPS BasePic domain allowlist, public-IP DNS verification on every redirect hop,
 * PDF magic-byte verification (%PDF-), and a 25 MB in-memory cap without persisting any file.
 */
export async function fetchBasePicPdfBuffer(
  rawUrl: string,
  rawName?: string | null
): Promise<FetchedBasePicPdfResult> {
  const validated = validateBasePicUrl(rawUrl, 'pdf');
  const displayName = sanitizeAttachmentName(rawName, 'pdf', validated.parsedUrl);
  const filename = ensureSafePdfFilename(displayName);

  let currentUrl = validated.normalizedUrl;
  let response: Response | null = null;

  try {
    const maxRedirects = 2;
    for (let hop = 0; hop <= maxRedirects; hop++) {
      const targetUrl = new URL(currentUrl);
      await assertPublicBasePicHost(targetUrl.hostname);

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);

      try {
        response = await fetch(currentUrl, {
          method: 'GET',
          redirect: 'manual',
          signal: controller.signal,
          headers: {
            Accept: 'application/pdf,application/octet-stream;q=0.8,*/*;q=0.5',
            'User-Agent': 'REC-Rewa-Notice-Board/1.0',
          },
        });
      } finally {
        clearTimeout(timeoutId);
      }

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location) break;
        const resolvedRedirect = new URL(location, currentUrl);
        if (resolvedRedirect.protocol !== 'https:' || !isAllowedBasePicHostname(resolvedRedirect.hostname)) {
          throw new PdfStreamError(
            'External PDF link redirects outside permitted BasePic HTTPS domains.',
            422,
            'UNSUPPORTED_REDIRECT',
            false
          );
        }
        currentUrl = resolvedRedirect.toString();
        continue;
      }

      break;
    }
  } catch (err: any) {
    if (err instanceof PdfStreamError || err instanceof AttachmentValidationError) {
      throw err;
    }
    if (err?.name === 'AbortError') {
      throw new PdfStreamError(
        'Timed out while retrieving the PDF from BasePic. Please try again or open the original link.',
        504,
        'UPSTREAM_TIMEOUT',
        false
      );
    }
    throw new PdfStreamError(
      'Unable to reach BasePic to retrieve this PDF right now. Use "Open Original Link" to view it directly.',
      502,
      'UPSTREAM_UNREACHABLE',
      false
    );
  }

  if (!response) {
    throw new PdfStreamError('No response received from BasePic.', 502, 'UPSTREAM_EMPTY', false);
  }

  if (response.status === 404 || response.status === 410) {
    throw new PdfStreamError(
      'This PDF is no longer available on BasePic (expired or deleted).',
      404,
      'PDF_NOT_FOUND',
      false
    );
  }

  if (!response.ok) {
    throw new PdfStreamError(
      `BasePic returned HTTP ${response.status} for this PDF. Use "Open Original Link" to open it directly.`,
      502,
      'UPSTREAM_HTTP_ERROR',
      false
    );
  }

  const rawContentType = (response.headers.get('content-type') || '').toLowerCase();
  const contentType = rawContentType.split(';')[0].trim();

  if (contentType.includes('text/html') || contentType.includes('application/xhtml')) {
    throw new PdfStreamError(
      'This link points to a BasePic web sharing page rather than a direct PDF file. Click "Open Original Link" to view or download it on BasePic.',
      422,
      'HTML_SHARE_PAGE',
      true
    );
  }

  const declaredLength = Number(response.headers.get('content-length') || '0');
  if (declaredLength > MAX_PDF_STREAM_BYTES) {
    throw new PdfStreamError(
      'This PDF exceeds the 25 MB inline preview limit. Use "Open Original Link" to view or download it directly from BasePic.',
      413,
      'PDF_TOO_LARGE',
      false
    );
  }

  if (!response.body) {
    throw new PdfStreamError('Empty PDF response received from BasePic.', 502, 'EMPTY_BODY', false);
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    totalBytes += value.byteLength;
    if (totalBytes > MAX_PDF_STREAM_BYTES) {
      await reader.cancel();
      throw new PdfStreamError(
        'This PDF exceeds the 25 MB inline preview limit. Use "Open Original Link" to view it directly from BasePic.',
        413,
        'PDF_TOO_LARGE',
        false
      );
    }
    chunks.push(value);
  }

  const buffer = Buffer.concat(chunks);
  // Check for standard %PDF- magic header within the first 1024 bytes (per PDF spec)
  const headerProbe = buffer.subarray(0, Math.min(1024, buffer.length)).toString('latin1');
  const hasPdfSignature = headerProbe.includes('%PDF-');

  if (!hasPdfSignature) {
    const looksLikeHtml = /<!doctype\s+html|<html[\s>]/i.test(headerProbe);
    throw new PdfStreamError(
      looksLikeHtml
        ? 'BasePic returned an HTML sharing page instead of raw PDF data. Use "Open Original Link" to view it on BasePic.'
        : 'The external link did not return a valid PDF document. Use "Open Original Link" to inspect it directly.',
      422,
      looksLikeHtml ? 'HTML_SHARE_PAGE' : 'INVALID_PDF_CONTENT',
      looksLikeHtml
    );
  }

  return {
    buffer,
    filename,
    contentType: 'application/pdf',
  };
}
