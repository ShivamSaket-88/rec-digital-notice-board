import { logger } from '../utils/logger.js';

/**
 * Legacy local upload cleanup is no longer required because notice attachments
 * are hosted externally via BasePic links rather than written to server disk.
 */
export async function runOrphanedFilesCleanup(): Promise<{ scanned: number; removed: number }> {
  logger.info('Attachment storage is handled externally via BasePic; no server-side uploads to prune.');
  return { scanned: 0, removed: 0 };
}
