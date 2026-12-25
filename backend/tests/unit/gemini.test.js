import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGemini, listingSchema } from '../../src/services/gemini.service.js';

const draft = { name: 'Clay jug', category: 'Kitchenware', description: 'A brown jug with a narrow neck.', material: 'Clay', tags: ['jug'] };

test('Gemini only receives the prompt and JPEG and returns validated listing fields', async () => {
  assert.equal(createGemini({}), null);
  const model = createGemini({ GEMINI_API_KEY: 'stub', GEMINI_MODEL: 'gemini-3.1-flash-lite' }, async (url, init) => {
    assert.ok(!url.includes('stub'));
    const parts = JSON.parse(init.body).contents[0].parts;
    assert.equal(parts.length, 2);
    assert.deepEqual(parts[1], { inlineData: { mimeType: 'image/jpeg', data: 'photo' } });
    return Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(draft) }] } }] });
  });
  assert.deepEqual(await model('photo'), draft);
});

test('invalid content, arbitrary categories, pricing and upstream errors stay out of drafts', async () => {
  for (const patch of [{ category: 'Unknown' }, { price: 1 }, { name: '<script>' }, { description: '' }]) {
    assert.equal(listingSchema.safeParse({ ...draft, ...patch }).success, false);
  }
  for (const response of [Response.json({}), new Response('', { status: 429 })]) {
    await assert.rejects(createGemini({ GEMINI_API_KEY: 'stub' }, async () => response)('photo'), { code: 'AI_FAILED' });
  }
});

test('a non-pottery response gives the reviewer a specific message without creating a draft', async () => {
  const text = JSON.stringify({ name: '', description: '', category: 'Other', material: '', tags: [] });
  const model = createGemini({ GEMINI_API_KEY: 'stub' }, async () =>
    Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text }] } }] }));
  await assert.rejects(model('photo'), { status: 422, code: 'NO_POTTERY' });
});
