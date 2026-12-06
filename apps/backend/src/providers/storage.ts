import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { env } from '../config/env';

export interface StoredObject {
  storageKey: string;
  sizeBytes: number;
}

export interface IStorageProvider {
  saveBase64(clinicId: string, fileName: string, base64Data?: string): Promise<StoredObject>;
  getPublicUrl(storageKey: string): string;
}

class LocalStorageProvider implements IStorageProvider {
  private baseDir = path.resolve(process.cwd(), env.LOCAL_UPLOAD_DIR);

  async saveBase64(clinicId: string, fileName: string, base64Data?: string): Promise<StoredObject> {
    const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storageKey = `${clinicId}/${crypto.randomUUID()}-${safeName}`;
    const fullPath = path.join(this.baseDir, storageKey);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });

    const buffer = base64Data
      ? Buffer.from(base64Data.replace(/^data:[^;]+;base64,/, ''), 'base64')
      : Buffer.from('Simulated Dental Media Placeholder', 'utf-8');

    await fs.writeFile(fullPath, buffer);
    return { storageKey, sizeBytes: buffer.byteLength };
  }

  getPublicUrl(storageKey: string): string {
    return `/uploads/${storageKey}`;
  }
}

export const storageProvider: IStorageProvider = new LocalStorageProvider();
