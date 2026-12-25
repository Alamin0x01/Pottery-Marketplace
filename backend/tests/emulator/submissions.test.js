import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createLogger } from '../../src/config/logger.js';
import { createApp } from '../../src/app.js';
import { connect } from './helpers.js';

test('private potter uploads survive reload, retry safely and respect deactivation', async (t) => {
  const { env, db, repos, firebase } = connect('photos');
  t.after(() => firebase.close());
  const uid = randomUUID();
  const auth = { verifyIdToken: async (value) => ({ uid: value, role: ['admin', 'demo'].includes(value) ? 'admin' : undefined, demo: value === 'demo' }) };
  const listing = { name: 'Clay jar', description: 'A small clay jar.', category: 'Storage', tags: ['jar'], material: 'Clay' };
  let calls = 0;
  const gemini = async () => { calls++; return listing; };
  const app = createApp({ env, logger: createLogger(env), repos, auth, adminConfig: { gemini } });
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => server.close());
  const url = 'http://127.0.0.1:' + server.address().port + '/api/potter/photos';
  const request = (user, body) => fetch(url, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', ...(user && { Authorization: 'Bearer ' + user }) },
    body: JSON.stringify(body),
  });
  const potterId = 'POT-' + Date.now();
  const potter = db.collection('potters').doc(potterId);
  await potter.set({ name: 'Test', village: 'Savar', district: 'Dhaka', status: 'active' });
  await db.collection('potter_access').doc(uid).set({ potterId });
  const photo = readFileSync(new URL('../../../web/public/images/products/water-storage-jar.jpg', import.meta.url)).toString('base64');
  const body = { id: 'a'.repeat(32), photo };
  assert.equal((await request(null)).status, 401);
  assert.equal((await request(uid, { ...body, potterId })).status, 400);
  assert.equal((await request(uid, { ...body, photo: 'bad' })).status, 400);
  assert.equal((await request(uid, body)).status, 201);
  assert.equal((await request(uid, body)).status, 201);
  const result = await (await request(uid)).json();
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].photo === photo, true);
  assert.equal(result.items[0].status, 'pending');
  assert.equal((await request(randomUUID())).status, 403);
  const other = randomUUID();
  await db.collection('potter_access').doc(other).set({ potterId: potterId + '1' });
  await db.collection('potters').doc(potterId + '1').set({ name: 'Other', status: 'active' });
  assert.deepEqual((await (await request(other)).json()).items, []);
  const adminUrl = 'http://127.0.0.1:' + server.address().port + '/api/admin/potters/' + potterId + '/photos';
  const review = (user, status, id = body.id) => fetch(adminUrl + (status ? '/' + id : ''), {
    method: status ? 'PATCH' : 'GET',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + user },
    body: status ? JSON.stringify({ status }) : undefined,
  });
  assert.equal((await review(uid)).status, 403);
  assert.equal((await review(uid, 'approved')).status, 403);
  assert.equal((await review('demo', 'approved')).status, 403);
  assert.equal((await review('admin', 'published')).status, 400);
  const reviewList = await (await review('admin')).json();
  assert.equal(reviewList.items[0].photo === photo, true);
  assert.equal(reviewList.items[0].submittedBy, undefined);
  assert.equal((await review('admin', 'approved')).status, 200);
  assert.equal((await review('admin', 'rejected')).status, 409);
  assert.equal((await (await request(uid)).json()).items[0].status, 'approved');
  const audit = await db.collection('audit_logs').where('target.id', '==', potterId).get();
  assert.equal(audit.size, 1);
  assert.equal(audit.docs[0].get('action'), 'photo.approved');
  const draft = (user, payload) => fetch(adminUrl + '/' + body.id + (payload ? '/draft' : '/generate'), {
    method: payload ? 'PUT' : 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + user },
    body: JSON.stringify(payload ?? {}),
  });
  assert.equal((await draft(uid)).status, 403);
  assert.equal((await draft('demo')).status, 403);
  assert.equal((await draft('admin')).status, 200);
  assert.deepEqual((await (await draft('admin')).json()).listing, listing);
  assert.equal(calls, 1);
  assert.equal((await draft('admin', { version: 1, listing: { ...listing, price: 100 } })).status, 400);
  assert.equal((await draft('admin', { version: 1, listing: { ...listing, name: 'Small jar' } })).status, 200);
  assert.equal((await draft('admin', { version: 1, listing })).status, 409);
  assert.equal((await (await review('admin')).json()).items[0].listing.name, 'Small jar');
  const publish = (user, price = 450, version = 2) => fetch(adminUrl + '/' + body.id + '/publish', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + user },
    body: JSON.stringify({ price, stock: 5, version }),
  });
  assert.equal((await publish(uid)).status, 403);
  assert.equal((await publish('demo')).status, 403);
  assert.equal((await publish('admin', 0)).status, 400);
  assert.equal((await publish('admin', 450, 1)).status, 409);
  const attempts = await Promise.all([publish('admin'), publish('admin')]);
  assert.deepEqual(attempts.map((r) => r.status).sort(), [201, 409]);
  const { productId } = await attempts.find((r) => r.status === 201).json();
  const base = 'http://127.0.0.1:' + server.address().port + '/api';
  const read = async () => (await (await fetch(base + '/products/' + productId)).json()).product;
  const product = await read();
  assert.equal(product.price, 450);
  assert.equal(product.stock, 5);
  assert.equal(product.name, 'Small jar');
  const image = await fetch(base + product.imageUrl);
  assert.equal(image.headers.get('content-type'), 'image/jpeg');
  assert.equal(Buffer.from(await image.arrayBuffer()).toString('base64') === photo, true);
  const order = (quantity) => fetch(base + '/orders', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': randomUUID() },
    body: JSON.stringify({ quantity, productId, buyerName: 'Test Buyer', buyerPhone: '017' + '0'.repeat(8),
      deliveryDistrict: 'Dhaka', deliveryAddress: 'Test delivery location' }),
  });
  assert.equal((await order(6)).status, 409);
  assert.equal((await order(1)).status, 201);
  assert.equal((await read()).stock, 4);
  const chat = (question) => fetch(base + '/chat', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ question, productId }),
  });
  const english = await (await chat('What is its price?')).json();
  assert.equal(english.products[0].price, 450);
  assert.equal(english.products[0].stock, 4);
  assert.equal(english.products[0].potterId, undefined);
  assert.equal(english.generated, false);
  const bangla = await (await chat('এটার দাম কত?')).json();
  assert.match(bangla.answer, /৪৫০/);
  assert.equal((await chat('')).status, 400);
  const second = { ...body, id: 'b'.repeat(32) };
  assert.equal((await request(uid, second)).status, 201);
  await assert.rejects(repos.drafts.generate({ id: potterId, photoId: second.id }, 'admin', gemini), { status: 409 });
  assert.equal(calls, 1);
  await potter.update({ status: 'inactive' });
  assert.equal((await fetch(base + product.imageUrl)).status, 404);
  assert.equal((await review('admin', 'approved', second.id)).status, 409);
  assert.equal((await review('admin', 'rejected', second.id)).status, 200);
  assert.equal((await request(uid, body)).status, 403);
});
