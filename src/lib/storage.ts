import fs from 'node:fs';
import path from 'node:path';
import { getLocalUploadDir, getMaxUploadBytes, isSupabaseConfigured } from './env';
import { ALLOWED_UPLOAD_EXTENSIONS, ALLOWED_UPLOAD_MIMES, sanitizeFilename } from './validation';
import { getSupabaseAdminClient } from './supabase';

export type StorageBucket =
  | 'participant-documents'
  | 'project-presentations'
  | 'supporting-documents'
  | 'project-images'
  | 'college-branding-assets';

export interface SavedUploadResult {
  bucket: StorageBucket;
  file_path: string;
  original_name: string;
  mime_type: string;
  file_size_bytes: number;
}

export function validateUploadFile(
  file: File,
  kind: 'presentation' | 'supporting' | 'image' | 'id_document',
): string | null {
  const maxBytes = getMaxUploadBytes();
  if (!file || file.size === 0) return 'File is empty.';
  if (file.size > maxBytes) {
    return `File exceeds maximum size of ${Math.round(maxBytes / (1024 * 1024))} MB.`;
  }
  const ext = path.extname(file.name || '').toLowerCase();
  const allowedExts = ALLOWED_UPLOAD_EXTENSIONS[kind] ?? [];
  const allowedMimes = ALLOWED_UPLOAD_MIMES[kind] ?? [];
  if (!allowedExts.includes(ext)) {
    return `Invalid file type (${ext || 'unknown'}). Allowed: ${allowedExts.join(', ')}`;
  }
  if (file.type && !allowedMimes.includes(file.type)) {
    return `Unsupported MIME type (${file.type}).`;
  }
  return null;
}

export async function saveUploadedFile(
  file: File,
  bucket: StorageBucket,
  ownerPrefix: string,
): Promise<SavedUploadResult> {
  const safeName = sanitizeFilename(file.name);
  const safePrefix = ownerPrefix.replace(/[^\w\-]/g, '_');
  const relativePath = `${safePrefix}/${Date.now()}-${safeName}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  if (isSupabaseConfigured()) {
    const admin = getSupabaseAdminClient();
    if (admin) {
      const { error } = await admin.storage.from(bucket).upload(relativePath, buffer, {
        contentType: file.type || 'application/octet-stream',
        upsert: false,
      });
      if (!error) {
        return {
          bucket,
          file_path: relativePath,
          original_name: safeName,
          mime_type: file.type || 'application/octet-stream',
          file_size_bytes: buffer.byteLength,
        };
      }
    }
  }

  // Safe local file persistence (strictly inside LOCAL_UPLOAD_DIR, prevents path traversal)
  const rootDir = path.resolve(process.cwd(), getLocalUploadDir());
  const fullTarget = path.resolve(rootDir, bucket, relativePath);
  if (!fullTarget.startsWith(rootDir)) {
    throw new Error('Invalid upload path.');
  }
  fs.mkdirSync(path.dirname(fullTarget), { recursive: true });
  fs.writeFileSync(fullTarget, buffer);

  return {
    bucket,
    file_path: relativePath,
    original_name: safeName,
    mime_type: file.type || 'application/octet-stream',
    file_size_bytes: buffer.byteLength,
  };
}

export function resolveLocalFilePath(bucket: StorageBucket, relativePath: string): string | null {
  const rootDir = path.resolve(process.cwd(), getLocalUploadDir());
  const target = path.resolve(rootDir, bucket, relativePath);
  if (!target.startsWith(rootDir) || !fs.existsSync(target)) return null;
  return target;
}
