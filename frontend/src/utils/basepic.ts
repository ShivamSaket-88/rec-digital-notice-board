import { AttachmentType } from '../types';

export const BASEPIC_UPLOAD_URL = 'https://basepic.com/';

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
  '.php',
  '.asp',
  '.aspx',
  '.jsp',
  '.exe',
  '.msi',
  '.bat',
  '.cmd',
  '.sh',
  '.ps1',
  '.vbs',
  '.scr',
  '.apk',
  '.zip',
  '.rar',
  '.7z',
]);

export interface ClientUrlValidationResult {
  valid: boolean;
  error?: string;
  normalizedUrl?: string;
  suggestedName?: string;
  isDirectFile: boolean;
  isHtmlSharePage: boolean;
  extension: string;
}

export function isAllowedBasePicHostname(hostname: string): boolean {
  const normalized = hostname.trim().toLowerCase().replace(/\.$/, '');
  if (!normalized) return false;
  if (normalized === 'basepic.com') return true;
  if (!normalized.endsWith('.basepic.com')) return false;
  const sub = normalized.slice(0, -'.basepic.com'.length);
  if (!sub) return false;
  return sub.split('.').every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label));
}

function getPathnameExtension(pathname: string): string {
  const clean = pathname.split('?')[0].split('#')[0];
  const segments = clean.split('/').filter(Boolean);
  const last = segments[segments.length - 1] || '';
  const dotIdx = last.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx === last.length - 1) return '';
  return last.slice(dotIdx).toLowerCase();
}

export function extractAttachmentNameFromUrl(rawUrl: string, type: 'image' | 'pdf'): string {
  try {
    const parsed = new URL(rawUrl.trim());
    const segments = parsed.pathname.split('/').filter(Boolean);
    const last = segments[segments.length - 1];
    if (last) {
      const decoded = decodeURIComponent(last).replace(/[<>:"\\|?*]/g, ' ').trim();
      if (decoded && decoded.includes('.')) {
        return decoded.slice(0, 160);
      }
    }
  } catch {
    // Fallback below
  }
  return type === 'image' ? 'BasePic Image Attachment' : 'BasePic PDF Document';
}

export function validateBasePicUrlClient(
  rawUrl: string,
  attachmentType: Exclude<AttachmentType, 'none'>
): ClientUrlValidationResult {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return {
      valid: false,
      error: 'Please paste a generated BasePic HTTPS URL.',
      isDirectFile: false,
      isHtmlSharePage: false,
      extension: '',
    };
  }

  if (trimmed.length > 2048) {
    return {
      valid: false,
      error: 'URL is too long (maximum 2048 characters).',
      isDirectFile: false,
      isHtmlSharePage: false,
      extension: '',
    };
  }

  if (/[\s<>"'`]/.test(trimmed) || /^(javascript|data|vbscript|file|blob):/i.test(trimmed)) {
    return {
      valid: false,
      error: 'Unsupported or unsafe URL format. Only secure HTTPS BasePic links are accepted.',
      isDirectFile: false,
      isHtmlSharePage: false,
      extension: '',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      error: 'Invalid URL format. Make sure the link starts with https://basepic.com/...',
      isDirectFile: false,
      isHtmlSharePage: false,
      extension: '',
    };
  }

  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      error: 'Only HTTPS URLs are allowed (must start with https://).',
      isDirectFile: false,
      isHtmlSharePage: false,
      extension: '',
    };
  }

  if (parsed.username || parsed.password) {
    return {
      valid: false,
      error: 'Attachment URL must not contain embedded credentials.',
      isDirectFile: false,
      isHtmlSharePage: false,
      extension: '',
    };
  }

  if (!isAllowedBasePicHostname(parsed.hostname)) {
    return {
      valid: false,
      error: 'Only official BasePic URLs (https://basepic.com/ or BasePic subdomains) are supported.',
      isDirectFile: false,
      isHtmlSharePage: false,
      extension: '',
    };
  }

  if (!parsed.pathname || parsed.pathname === '/' || parsed.pathname.includes('..')) {
    return {
      valid: false,
      error: 'Please paste the generated file link from BasePic, not the BasePic homepage.',
      isDirectFile: false,
      isHtmlSharePage: false,
      extension: '',
    };
  }

  const ext = getPathnameExtension(parsed.pathname);
  if (ext && FORBIDDEN_EXTENSIONS.has(ext)) {
    return {
      valid: false,
      error: `Unsupported or unsafe file format (${ext}). Only standard images and PDF files are permitted.`,
      isDirectFile: false,
      isHtmlSharePage: false,
      extension: ext,
    };
  }

  if (attachmentType === 'image') {
    if (ext && !SUPPORTED_IMAGE_EXTENSIONS.has(ext)) {
      return {
        valid: false,
        error: `Image Attachment requires a JPG, PNG, GIF, WebP, AVIF, or BMP link. Detected "${ext}".`,
        isDirectFile: false,
        isHtmlSharePage: false,
        extension: ext,
      };
    }

    const isDirectFile = Boolean(ext && SUPPORTED_IMAGE_EXTENSIONS.has(ext));
    return {
      valid: true,
      normalizedUrl: parsed.toString(),
      suggestedName: extractAttachmentNameFromUrl(parsed.toString(), 'image'),
      isDirectFile,
      isHtmlSharePage: !isDirectFile,
      extension: ext,
    };
  }

  // PDF validation
  if (ext && !SUPPORTED_PDF_EXTENSIONS.has(ext)) {
    return {
      valid: false,
      error: `PDF Attachment requires a .pdf link or supported BasePic PDF URL. Detected "${ext}".`,
      isDirectFile: false,
      isHtmlSharePage: false,
      extension: ext,
    };
  }

  const isDirectPdf = ext === '.pdf';
  return {
    valid: true,
    normalizedUrl: parsed.toString(),
    suggestedName: extractAttachmentNameFromUrl(parsed.toString(), 'pdf'),
    isDirectFile: isDirectPdf,
    isHtmlSharePage: !isDirectPdf,
    extension: ext,
  };
}

export function isSafeExternalHttpsUrl(rawUrl?: string | null): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:' && isAllowedBasePicHostname(parsed.hostname);
  } catch {
    return false;
  }
}

export function isLikelyDirectPdfUrl(rawUrl?: string | null): boolean {
  if (!rawUrl || !isSafeExternalHttpsUrl(rawUrl)) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return getPathnameExtension(parsed.pathname) === '.pdf';
  } catch {
    return false;
  }
}

export function isLikelyDirectImageUrl(rawUrl?: string | null): boolean {
  if (!rawUrl || !isSafeExternalHttpsUrl(rawUrl)) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return SUPPORTED_IMAGE_EXTENSIONS.has(getPathnameExtension(parsed.pathname));
  } catch {
    return false;
  }
}
