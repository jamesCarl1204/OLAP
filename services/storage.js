import fs from 'node:fs/promises';
import path from 'node:path';
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { PROOF_DIR } from '../config/uploads.js';

const BUCKET = process.env.S3_BUCKET;
const s3 = BUCKET ? new S3Client({
  region: process.env.S3_REGION || 'auto',
  endpoint: process.env.S3_ENDPOINT,
  credentials: { accessKeyId: process.env.S3_ACCESS_KEY_ID, secretAccessKey: process.env.S3_SECRET_ACCESS_KEY },
}) : null;

export async function putObject(key, buffer, mime) {
  if (s3) return void await s3.send(new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: buffer, ContentType: mime }));
  const p = path.join(PROOF_DIR, key);
  await fs.mkdir(path.dirname(p), { recursive: true });
  await fs.writeFile(p, buffer, { flag: 'wx' });
}

export async function getObject(key) {
  if (s3) {
    const r = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: key }));
    return Buffer.from(await r.Body.transformToByteArray());
  }
  return fs.readFile(path.join(PROOF_DIR, key));
}

export async function deleteObject(key) {
  if (s3) return void await s3.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));
  await fs.unlink(path.join(PROOF_DIR, key));
}