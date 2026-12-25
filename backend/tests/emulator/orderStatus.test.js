import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { connect, potterWithDevice, approvedProduct, uniquePhone } from './helpers.js';
import { createApp } from '../../src/app.js';
import { createLogger } from '../../src/config/logger.js';

test('admin workflow, customer tracking, privacy, cancellation races and stock', async (t) => {
  const { env, repos, firebase } = connect('status');
  t.after(() => firebase.close());
  const fixture = await potterWithDevice(repos);
  const product = await approvedProduct(repos, fixture, { stock: 6, price: 450 });
  const auth = { verifyIdToken: async (uid) => ({ uid, role: uid === 'customer' ? undefined : 'admin', demo: uid === 'demo' }) };
  const app = createApp({ env, logger: createLogger(env), repos, auth });
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  t.after(() => server.close());
  const base = 'http://127.0.0.1:' + server.address().port + '/api';
  async function place() {
    const res = await fetch(base + '/orders', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': randomUUID() },
      body: JSON.stringify({ productId: product.id, quantity: 2, buyerName: 'Test Buyer', buyerPhone: uniquePhone(),
        deliveryAddress: 'Test delivery location', deliveryDistrict: 'Dhaka' }),
    });
    assert.equal(res.status, 201);
    const { orderId, trackingToken } = await res.json();
    const admin = base + '/admin/orders/' + orderId;
    const url = base + '/orders/' + orderId;
    const track = async () => (await (await fetch(url, { headers: { 'X-Tracking-Token': trackingToken } })).json()).order;
    const patch = (expectedStatus, status, extra = {}, user = 'admin') => fetch(admin + '/status', {
      method: 'PATCH', headers: { Authorization: 'Bearer ' + user, 'Content-Type': 'application/json' },
      body: JSON.stringify({ expectedStatus, status, ...extra }),
    });
    return { admin, url, track, patch };
  }
  const stock = async () => (await repos.products.get(product.id)).stock;
  const { admin, url, track, patch } = await place();
  assert.equal(await stock(), 4);
  assert.equal((await fetch(url)).status, 404);
  assert.equal((await fetch(admin)).status, 401);
  assert.equal((await patch('pending', 'contacted', {}, 'customer')).status, 403);
  assert.equal((await patch('pending', 'contacted', {}, 'demo')).status, 403);
  assert.equal((await patch('pending', 'confirmed', { negotiatedPrice: 430 })).status, 409);
  assert.equal((await patch('pending', 'contacted')).status, 200);
  assert.equal((await patch('contacted', 'price_negotiation')).status, 200);
  assert.equal((await patch('price_negotiation', 'confirmed', { negotiatedPrice: 0 })).status, 400);
  assert.equal((await patch('price_negotiation', 'confirmed', { negotiatedPrice: 430 })).status, 200);
  assert.equal((await track()).negotiatedPrice, 430);
  assert.equal((await track()).status, 'confirmed');
  assert.equal(await stock(), 4);
  assert.equal((await patch('confirmed', 'processing')).status, 200);
  assert.equal((await patch('processing', 'shipped')).status, 400);
  assert.equal((await patch('processing', 'shipped', { courierName: 'Test Courier', trackingNumber: 'TEST-100' })).status, 200);
  assert.equal((await track()).trackingNumber, 'TEST-100');
  assert.equal((await patch('shipped', 'cancelled', { note: 'Late request' })).status, 409);
  assert.equal((await patch('shipped', 'delivered')).status, 200);
  assert.equal((await track()).status, 'delivered');
  assert.equal((await patch('delivered', 'cancelled', { note: 'Too late' })).status, 409);
  const details = await (await fetch(admin, { headers: { Authorization: 'Bearer admin' } })).json();
  assert.equal(details.history[0].newStatus, 'delivered');
  assert.equal(details.order.trackingTokenHash, undefined);
  assert.deepEqual(details.actions, []);
  const second = await place();
  assert.equal(await stock(), 2);
  const cancel = () => second.patch('pending', 'cancelled', { note: 'Internal test reason' });
  const results = await Promise.all([cancel(), cancel()]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  assert.equal(await stock(), 4);
  const cancelled = await second.track();
  assert.equal(cancelled.status, 'cancelled');
  assert.equal(cancelled.timeline.length, 2);
  assert.equal(JSON.stringify(cancelled).includes('Internal test reason'), false);
});
