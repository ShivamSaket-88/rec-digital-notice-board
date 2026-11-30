import { appConfig } from '../config/appConfig.js';

/**
 * External Attachment Storage Info.
 * Notice attachments are hosted externally on BasePic (https://basepic.com/).
 * No files, binary data, or Base64 attachments are written to server disk or MongoDB.
 */
export class StorageService {
  public getProvider(): 'basepic' {
    return appConfig.attachments.provider;
  }

  public getProviderUrl(): string {
    return appConfig.attachments.baseUrl;
  }

  public getLegacyUploadsDir(): string {
    return appConfig.paths.legacyUploadsDir;
  }
}

export const storageService = new StorageService();
