import { z } from 'zod';
import { loadEnv } from '../src/config/env.js';
import { createFirebase } from '../src/config/firebase.js';
import { ID_PATTERNS } from '../src/utils/ids.js';

const args = z.tuple([
  z.string().regex(ID_PATTERNS.docId),
  z.string().regex(ID_PATTERNS.potter),
  z.enum(['--emulator', '--production']),
]).safeParse(process.argv.slice(2));
if (!args.success) throw new Error('Expected UID POT-#### --emulator or --production');
const [uid, potterId, mode] = args.data;
const firebase = createFirebase(loadEnv(), { appName: 'link-potter' });
try {
  if (firebase.config.useEmulators !== (mode === '--emulator')) throw new Error('Environment mismatch');
  const account = await firebase.auth.getUser(uid);
  if (account.disabled || account.customClaims?.demo || account.customClaims?.role) throw new Error('Ineligible account');
  await firebase.db.runTransaction(async (tx) => {
    const potter = await tx.get(firebase.db.collection('potters').doc(potterId));
    if (potter.get('status') !== 'active') throw new Error('Active potter required');
    const link = firebase.db.collection('potter_access').doc(uid);
    const existing = await tx.get(link);
    if (existing.exists) {
      if (existing.get('potterId') !== potterId) throw new Error('Already linked elsewhere');
      return;
    }
    const others = await tx.get(firebase.db.collection('potter_access').where('potterId', '==', potterId).limit(1));
    if (!others.empty) throw new Error('Potter already linked');
    tx.create(link, { potterId });
  });
  console.log('Potter access linked.');
} catch (err) {
  console.error('Link failed. Check environment, account, active potter and existing links.', err.code ?? '');
  process.exitCode = 1;
} finally {
  await firebase.close();
}
