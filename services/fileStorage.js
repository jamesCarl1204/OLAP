import crypto from 'node:crypto';
import path from 'node:path';
import { PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { s3, BUCKET } from './storage.js';

export async function storeFile(file, type, subdir) {
  const storageKey = `${subdir}/${crypto.randomUUID()}.${type.ext}`;
  await s3.send(new PutObjectCommand({
    Bucket: BUCKET, Key: storageKey, Body: file.buffer, ContentType: type.mime,
  }));
  return {
    storage_key: storageKey,
    original_name: path.basename(file.originalname || 'file').slice(0, 255),
    mime_type: type.mime,
    size_bytes: file.size,
    sha256: crypto.createHash('sha256').update(file.buffer).digest('hex'),
  };
}

export const putBuffer = (key, buffer, mime) =>
  s3.send(new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: buffer, ContentType: mime }));

export const getObject = (key) => s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: key }));

export async function getObjectBuffer(key) {
  const obj = await getObject(key);
  return Buffer.from(await obj.Body.transformToByteArray());
}

export async function removeStored(records) {
  await Promise.all(records.map((r) =>
    s3.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: r.storage_key })).catch(() => {})));
}