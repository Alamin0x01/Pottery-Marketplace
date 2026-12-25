import { randomUUID } from 'node:crypto';
import { FieldValue } from 'firebase-admin/firestore';
import { ApiError } from '../utils/ApiError.js';
import { COLLECTIONS } from '../db/collections.js';

export function createDraftsRepository(db, auditLogs) {
  async function approved(tx, id, photoId) {
    const potter = await tx.get(db.collection(COLLECTIONS.potters).doc(id));
    if (potter.get('status') !== 'active') throw ApiError.conflict('Active potter required.');
    const row = await tx.get(potter.ref.collection('submissions').doc(photoId));
    if (!row.exists || row.get('potterId') !== id) throw ApiError.notFound('Photo not found.');
    if (row.get('status') !== 'approved') throw ApiError.conflict('Approve this photo first.');
    if (row.get('productId')) throw ApiError.conflict('This draft has been published.');
    return row;
  }

  async function save({ id, photoId }, uid, listing, version, job = null) {
    return db.runTransaction(async (tx) => {
      const row = await approved(tx, id, photoId);
      if ((row.get('draftVersion') ?? 0) !== version || (job && row.get('aiJob') !== job)) {
        throw ApiError.conflict('Draft changed. Refresh before editing.');
      }
      const source = job ? 'gemini' : 'manual';
      tx.update(row.ref, {
        listing, draftVersion: version + 1, draftSource: source,
        aiJob: FieldValue.delete(), aiUntil: FieldValue.delete(),
      });
      auditLogs.write(tx, {
        actor: { type: 'admin', id: uid }, action: 'draft.' + source,
        target: { collection: COLLECTIONS.potters, id },
        before: { photoId, version }, after: { photoId, version: version + 1 },
      });
      return { listing, draftVersion: version + 1 };
    });
  }

  async function generate(params, uid, model) {
    const job = randomUUID();
    // Reserve quota before calling Google. Firestore may replay a transaction.
    const reservation = await db.runTransaction(async (tx) => {
      const row = await approved(tx, params.id, params.photoId);
      if (row.get('listing')) return { cached: { listing: row.get('listing'), draftVersion: row.get('draftVersion') } };
      if (!model) throw new ApiError(503, 'AI_DISABLED', 'Gemini key is missing. Use manual entry or configure the backend.');
      if (row.get('aiUntil') > Date.now()) throw ApiError.conflict('Generation already in progress.');
      const day = db.collection('gemini_usage').doc(new Date().toISOString().slice(0, 10));
      const count = (await tx.get(day)).get('calls') ?? 0;
      if (count >= 20 || row.get('aiAttempts') >= 3) {
        throw new ApiError(429, 'AI_LIMIT', 'Generation limit reached. Enter details manually.');
      }
      tx.set(day, { calls: count + 1 });
      tx.update(row.ref, { aiJob: job, aiUntil: Date.now() + 45000, aiAttempts: FieldValue.increment(1) });
      return { ref: row.ref, photo: row.get('photo') };
    });
    if (reservation.cached) return reservation.cached;
    try {
      const listing = await model(reservation.photo);
      return await save(params, uid, listing, 0, job);
    } catch (err) {
      await db.runTransaction(async (tx) => {
        const row = await tx.get(reservation.ref);
        if (row.get('aiJob') === job) tx.update(row.ref, { aiJob: FieldValue.delete(), aiUntil: FieldValue.delete() });
      });
      throw err;
    }
  }
  return { generate, save };
}
