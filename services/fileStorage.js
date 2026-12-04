import crypto from 'node:crypto';
import path from 'node:path';
import { putObject, deleteObject } from './storage.js';

export async function storeFile(file, type, subdir) {
  const storageKey = `${subdir}/${crypto.randomUUID()}.${type.ext}`;
  await putObject(storageKey, file.buffer, type.mime);
  return {
    storage_key: storageKey,
    original_name: path.basename(file.originalname || 'file').slice(0, 255),
    mime_type: type.mime,
    size_bytes: file.size,
    sha256: crypto.createHash('sha256').update(file.buffer).digest('hex'),
  };
}

export async function removeStored(records) {
  await Promise.all(records.map((r) => deleteObject(r.storage_key).catch(() => {})));
}