import * as A from '../models/announcementModel.js';
import { HttpError } from './certificateWorkflow.js';
import { storeFile, removeStored } from './fileStorage.js';
import { text, sniff } from '../utils/validate.js';
import { logActivity } from '../utils/activityLog.js';

const bad = (m, s = 400) => new HttpError(s, m);
const DT = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}$/;

function dt(v, label) {
  const s = text(v, 16);
  if (!s) return null;
  if (!DT.test(s) || Number.isNaN(new Date(s).getTime())) throw bad(`Enter a valid ${label}.`);
  return `${s.replace('T', ' ')}:00`;
}

function clean(b = {}) {
  const a = {
    title: text(b.title, 150),
    summary: text(b.summary, 300) || null,
    body: text(b.body, 5000) || null,
    status: b.status === 'published' ? 'published' : 'draft',
    publish_at: dt(b.publishAt, 'publication date'),
    expires_at: dt(b.expiresAt, 'expiration date'),
  };
  if (a.title.length < 3) throw bad('Enter the title.');
  if (a.publish_at && a.expires_at && a.expires_at <= a.publish_at)
    throw bad('The expiration date must be later than the publication date.');
  return a;
}

function inspect(file) {
  const kind = sniff(file.buffer);
  if (!kind || !kind.mime.startsWith('image/')) throw bad('The poster must be a JPG or PNG image.');
  return kind;
}

const toRow = (r, url) => ({ ...r, image_url: r.image_file_id ? url(r.image_file_id) : null });
const staffUrl = (id) => `/api/staff/files/${id}`;
const publicUrl = (id) => `/api/announcements/image/${id}`;

// ---- public ----
export async function listPublic() { return { announcements: (await A.listLive()).map((r) => toRow(r, publicUrl)) }; }
export async function getPublic(id) {
  const r = await A.findLive(id);
  if (!r) throw bad('Announcement not found.', 404);
  return { announcement: toRow(r, publicUrl) };
}

// ---- staff / admin ----
export async function listAll() { return { announcements: (await A.listAll()).map((r) => toRow(r, staffUrl)) }; }

export async function create(b, file, actor, ip) {
  const a = clean(b);
  const kind = file ? inspect(file) : null;
  let image = null;
  try {
    if (kind) image = await storeFile(file, kind, 'announcements');
    const id = await A.insertAnnouncement(a, image, actor);
    await logActivity(actor, 'announcement_created', { type: 'announcement', id, ip, details: `Created announcement "${a.title}" (${a.status}).` });
    return { id };
  } catch (e) {
    if (image) await removeStored([image]);
    throw e;
  }
}

export async function update(id, b, file, actor, ip) {
  const cur = await A.findOne(id);
  if (!cur) throw bad('Announcement not found.', 404);
  const a = clean(b);
  const kind = file ? inspect(file) : null;

  let image; // undefined = keep
  let stored = null;
  if (kind) { stored = await storeFile(file, kind, 'announcements'); image = stored; }
  else if (b.removeImage === 'true') image = null;

  try {
    await A.updateAnnouncement(id, a, image);
  } catch (e) {
    if (stored) await removeStored([stored]);
    throw e;
  }
  if (image !== undefined) {
    const old = await A.takeFile(cur.image_file_id);
    if (old) await removeStored([old]);
  }
  await logActivity(actor, 'announcement_updated', { type: 'announcement', id, ip, details: `Updated announcement "${a.title}".` });
}

export async function setPublished(id, published, actor, ip) {
  const cur = await A.findOne(id);
  if (!cur) throw bad('Announcement not found.', 404);
  await A.setStatus(id, published ? 'published' : 'draft');
  await logActivity(actor, published ? 'announcement_published' : 'announcement_unpublished', { type: 'announcement', id, ip, details: `${published ? 'Published' : 'Unpublished'} "${cur.title}".` });
}

export async function remove(id, actor, ip) {
  const cur = await A.findOne(id);
  if (!cur) throw bad('Announcement not found.', 404);
  await A.removeAnnouncement(id);
  const old = await A.takeFile(cur.image_file_id);
  if (old) await removeStored([old]);
  await logActivity(actor, 'announcement_deleted', { type: 'announcement', id, ip, details: `Deleted "${cur.title}".` });
}