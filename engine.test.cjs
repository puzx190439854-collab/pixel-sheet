'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const { convert } = require('./engine.js');

const red = [255, 0, 0, 255];
const blue = [0, 0, 255, 255];
const clear = [0, 0, 0, 0];
function make(rows) {
  return { width: rows[0].length, height: rows.length, data: new Uint8ClampedArray(rows.flat(2)) };
}

test('works as a classic browser script without a module loader', () => {
  const browser = {};
  vm.runInNewContext(readFileSync(require.resolve('./engine.js'), 'utf8'), browser);
  assert.equal(typeof browser.PixelEngine.convert, 'function');
});

test('preserves a small palette and round-trips an integer enlargement', () => {
  const original = make([[blue, red, clear], [red, clear, blue]]);
  const enlarged = convert(original, { width: 24, height: 16, colors: 2 });
  const result = convert(enlarged, { width: 3, height: 2, colors: 2 });
  assert.deepEqual(result, original);
  assert.notEqual(result.data, original.data);
});

test('uses intersection areas for non-integer resizing', () => {
  const image = make([[red, blue, clear], [clear, blue, red]]);
  assert.deepEqual(convert(image, { width: 2, colors: 2 }), make([[red, clear], [clear, red]]));
});

test('empty cells stay transparent, even with a zero threshold', () => {
  const image = make([[[121, 234, 2, 0], clear]]);
  assert.deepEqual(convert(image, { width: 1, threshold: 0 }), make([[clear]]));
});

test('uses the alpha threshold inclusively and ignores hidden RGB', () => {
  const image = make([[[1, 2, 3, 127], [4, 5, 6, 128]]]);
  assert.deepEqual(convert(image), make([[clear, [4, 5, 6, 255]]]));
  const line = make([[red, [0, 255, 255, 0]]]);
  assert.deepEqual(convert(line, { width: 1, threshold: 127 }), make([[red]]));
  assert.deepEqual(convert(line, { width: 1, threshold: 128 }), make([[clear]]));
});

test('limits colors deterministically and never introduces a new opaque RGB sample', () => {
  const source = make([Array.from({ length: 256 }, (_, i) => [i, (19 * i) % 256, 255 - i, 255])]);
  const bytes = new Uint8Array(source.data);
  const result = convert({ ...source, data: bytes }, { colors: 9 });
  assert.deepEqual(result, convert(source, { colors: 9 }));
  assert.deepEqual(bytes, new Uint8Array(source.data));
  const palette = new Set();
  for (let i = 0; i < result.data.length; i += 4) {
    const [r, g, b, a] = result.data.slice(i, i + 4);
    assert.equal(g, (19 * r) % 256);
    assert.equal(b, 255 - r);
    assert.equal(a, 255);
    palette.add(r);
  }
  assert.ok(palette.size > 1 && palette.size <= 9);
});

test('strictly limits dense photographic inputs after histogram compression', () => {
  const data = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < 65536; ++i) {
    data.set([i >> 8, i & 255, 0, 255], 4 * i);
  }
  const result = convert({ data, width: 256, height: 256 }, { colors: 12 });
  assert.ok(new Set(new Uint32Array(result.data.buffer)).size <= 12);
});

test('rejects malformed buffers and invalid settings', () => {
  const src = make([[red]]);
  assert.throws(() => convert({ ...src, data: [1, 2, 3, 4] }), TypeError);
  assert.throws(() => convert({ ...src, data: new Uint8Array(3) }), TypeError);
  for (const options of [{ colors: 1 }, { colors: 129 }, { width: 0 }, { height: 1.5 }, { threshold: -1 }]) {
    assert.throws(() => convert(src, options), RangeError);
  }
});
