import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compressPhoto } from '../src/utils/photo.js';

test('camera frames shrink proportionally and retry when JPEG exceeds 300 KiB', (t) => {
  const attempts = [];
  const canvas = {
    getContext: () => ({ fillRect() {}, drawImage() {} }),
    toDataURL(type, quality) {
      attempts.push([type, this.width, this.height, quality]);
      return 'data:image/jpeg;base64,' + (attempts.length < 3 ? 'a'.repeat(409604) : 'abcd');
    },
  };
  globalThis.document = { createElement: () => canvas };
  t.after(() => { delete globalThis.document; });
  const result = compressPhoto({ videoWidth: 2400, videoHeight: 3200 });
  assert.match(result.id, /^[a-f0-9]{32}$/);
  assert.equal(result.photo, 'abcd');
  assert.deepEqual(attempts, [
    ['image/jpeg', 900, 1200, 0.84],
    ['image/jpeg', 900, 1200, 0.68],
    ['image/jpeg', 720, 960, 0.84],
  ]);
  assert.throws(() => compressPhoto({ naturalWidth: 0, naturalHeight: 0 }));
});
