import { FieldValue } from 'firebase-admin/firestore';
import { COLLECTIONS } from '../db/collections.js';
import { ID_PATTERNS } from '../utils/ids.js';
import { ApiError } from '../utils/ApiError.js';

export function createSubmissionsRepository(db, auditLogs) {
  async function resolve(tx, uid) {
    if (!ID_PATTERNS.docId.test(uid)) throw ApiError.forbidden();
    const link = await tx.get(db.collection('potter_access').doc(uid));
    const id = link.get('potterId');
    if (!ID_PATTERNS.potter.test(id)) throw ApiError.forbidden();
    const potter = await tx.get(db.collection(COLLECTIONS.potters).doc(id));
    if (potter.get('status') !== 'active') throw ApiError.forbidden();
    return { id, name: potter.get('name'), photos: potter.ref.collection('submissions') };
  }

  return {
    async listForAdmin(potterId, { cursor }) {
      const potter = db.collection(COLLECTIONS.potters).doc(potterId);
      if (!(await potter.get()).exists) throw ApiError.notFound('Potter not found');
      const photos = potter.collection('submissions');
      let query = photos.orderBy('createdAt', 'desc');
      if (cursor) {
        const last = await photos.doc(cursor).get();
        if (!last.exists) throw ApiError.badRequest('Unknown photo cursor');
        query = query.startAfter(last);
      }
      // Six full-size previews keep the response below the serverless response limit.
      const rows = await query.limit(7).get();
      const items = rows.docs.slice(0, 6).map((row) => ({
        id: row.id, photo: row.get('photo'), status: row.get('status'),
        createdAt: row.get('createdAt').toDate().toISOString(),
        listing: row.get('listing') ?? null, draftVersion: row.get('draftVersion') ?? 0,
        productId: row.get('productId') ?? null,
        draftSource: row.get('draftSource') ?? null,
        reviewedAt: row.get('reviewedAt')?.toDate().toISOString() ?? null,
      }));
      return { items, nextCursor: rows.size > 6 ? items.at(-1).id : null };
    },
    review(potterId, photoId, status, adminUid) {
      return db.runTransaction(async (tx) => {
        const potter = await tx.get(db.collection(COLLECTIONS.potters).doc(potterId));
        if (!potter.exists) throw ApiError.notFound('Potter not found');
        if (status === 'approved' && potter.get('status') !== 'active') {
          throw ApiError.conflict('Activate the potter before approving photos.');
        }
        const photo = await tx.get(potter.ref.collection('submissions').doc(photoId));
        if (!photo.exists || photo.get('potterId') !== potterId) throw ApiError.notFound('Photo not found');
        if (photo.get('status') !== 'pending') throw ApiError.conflict('Already reviewed. Refresh to see the decision.');
        tx.update(photo.ref, { status, reviewedAt: FieldValue.serverTimestamp(), reviewedBy: adminUid });
        auditLogs.write(tx, {
          actor: { type: 'admin', id: adminUid },
          action: 'photo.' + status,
          target: { collection: COLLECTIONS.potters, id: potterId },
          before: { photoId, status: 'pending' },
          after: { photoId, status },
        });
        return { id: photoId, status };
      });
    },
    recent(uid) {
      return db.runTransaction(async (tx) => {
        const { name, photos } = await resolve(tx, uid);
        const rows = await tx.get(photos.orderBy('createdAt', 'desc').limit(4));
        return { name, items: rows.docs.map((row) => ({
          id: row.id, photo: row.get('photo'), status: row.get('status'),
        })) };
      });
    },
    save(uid, { id, photo }) {
      return db.runTransaction(async (tx) => {
        const potter = await resolve(tx, uid);
        const ref = potter.photos.doc(id);
        const old = await tx.get(ref);
        if (old.exists) {
          if (old.get('photo') !== photo) throw ApiError.conflict('Photo already submitted');
          return { id, status: old.get('status') };
        }
        tx.create(ref, { photo, potterId: potter.id, submittedBy: uid, status: 'pending', createdAt: FieldValue.serverTimestamp() });
        return { id, status: 'pending' };
      });
    },
  };
}
