import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chatBody, createChat, interpret, retrieve } from '../../src/services/chat.service.js';
import { createChatWriter } from '../../src/services/chatWriter.js';

const pot = { id: 'pot', name: 'Terracotta Clay Pot', price: 450, stock: 4, available: true,
  tags: ['clay'], category: 'Home Decoration', material: 'Terracotta', seller: { district: 'Dhaka' }, privateNote: 'hidden' };
const cup = { ...pot, id: 'cup', name: 'Tea Cups', price: 300, seller: { district: 'Munshiganj' } };
const kolshi = { ...pot, id: 'water', name: 'Clay Water Pot (Kolshi)', price: 500 };
const items = [pot, cup, kolshi, { ...cup, stock: 0, price: 1 }];
const catalog = { list: async () => ({ items }), get: async () => pot };
const ask = createChat({ catalog });

test('Bangla numbers, exclusive and inclusive budgets, district and product type', () => {
  const ids = (q) => retrieve(items, interpret(q)).map((p) => p.id);
  assert.deepEqual(ids('৫০০ টাকার মধ্যে কী আছে?'), ['cup', 'pot', 'water']);
  assert.deepEqual(ids('under 500 taka'), ['cup', 'pot']);
  assert.deepEqual(ids('ঢাকায় ৪০০ থেকে ৫০০ টাকার মধ্যে কলস'), ['water']);
  assert.deepEqual(ids('Tea cups under 300'), []);
  assert.deepEqual(ids('cheapest pottery'), ['cup']);
});

test('public data only, single product follow-up and current stock', async () => {
  const result = await ask({ question: 'Terracotta Clay Pot price?' });
  assert.match(result.answer, /450.*4 in stock/);
  assert.equal(result.products.length, 1);
  assert.equal(result.products[0].privateNote, undefined);
  assert.match((await ask({ question: 'এটার দাম কত?', productId: 'pot' })).answer, /৪৫০/);
});

test('care and ordering use guides without hitting Firestore', async () => {
  const guide = createChat({});
  assert.match((await guide({ question: 'মাটির পাত্র কীভাবে পরিষ্কার করব?' })).answer, /স্পঞ্জ/);
  assert.match((await guide({ question: 'How do I order?' })).answer, /Order now/);
  assert.match((await guide({ question: 'Can I microwave pottery?' })).answer, /maker/);
});

test('strict input and no model call for sensitive, unrelated and unmatched queries', async () => {
  assert.equal(chatBody.safeParse({ question: 'hello', role: 'admin' }).success, false);
  assert.equal(chatBody.safeParse({ question: ' '.repeat(10) }).success, false);
  assert.equal(chatBody.safeParse({ question: 'Q'.repeat(401) }).success, false);
  const safe = createChat({ catalog, describe: () => assert.fail() });
  for (const question of ['weather forecast', 'order for me@example.test', 'কাপ ১০ টাকার মধ্যে']) {
    assert.deepEqual((await safe({ question })).products, []);
  }
});

test('Gemini gets retrieved fields only, never raw input, and cannot change stock', async () => {
  const writer = createChatWriter({ GEMINI_API_KEY: 'stub' }, { reserve: async () => true }, async (_, options) => {
    const sent = JSON.parse(options.body).contents[0].parts[0].text;
    if (sent.includes('secret') || sent.includes('hidden') || !sent.includes(pot.name)) return Response.error();
    return Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'Here is a terracotta pot.' }] } }] });
  });
  const result = await createChat({ catalog, describe: writer })({ question: 'Terracotta Clay Pot price secret' });
  assert.equal(result.generated, true);
  assert.match(result.answer, /450.*4 in stock/);
});

test('quota exhaustion, invalid numeric output and network errors fall back to local facts', async () => {
  const env = { GEMINI_API_KEY: 'stub' };
  const quota = { reserve: async () => true };
  for (const describe of [
    createChatWriter(env, { reserve: async () => false }, () => assert.fail()),
    createChatWriter(env, quota, async () => { throw Error(); }),
    createChatWriter(env, quota, async () => Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'Price 999' }] } }] })),
  ]) {
    const result = await createChat({ catalog, describe })({ question: 'Terracotta Clay Pot price?' });
    assert.equal(result.generated, false);
    assert.match(result.answer, /450/);
  }
});
