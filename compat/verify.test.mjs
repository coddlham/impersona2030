import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { Script, runInNewContext } from 'node:vm';

test('the deployed application module is preserved byte-for-byte', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const module = html.match(/<script type="module">([\s\S]*?)<\/script>/)[1];
  assert.equal(createHash('sha256').update(module).digest('hex'),
    'cde98cbd23d40db993aca200fa42a7be7cfa14563c4d4cfe9e821722805dfaf4');
  assert(html.includes('<script src="./compat/hero-fallback.js"></script>'));
  assert(html.includes('<link rel="stylesheet" href="./compat/hero-fallback.css?v=3">'));
});

test('both fallback assets are real, nonempty PNGs with desktop/mobile dimensions', async () => {
  for (const [name, width, height] of [
    ['desktop', 1688, 1184], ['mobile', 780, 517],
  ]) {
    const bytes = await readFile(new URL(`./hero-glass-${name}.png`, import.meta.url));
    assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.equal(bytes.readUInt32BE(16), width);
    assert.equal(bytes.readUInt32BE(20), height);
    assert(bytes.length > 100_000);
  }
});

test('compatibility script has valid standalone syntax', async () => {
  const code = await readFile(new URL('./hero-fallback.js', import.meta.url), 'utf8');
  assert.doesNotThrow(() => new Script(code));
});

test('unrelated canvas calls and their errors remain unchanged', async () => {
  const calls = [], context = {};
  class Canvas {
    classList = { contains: () => false };
    getContext(...args) {
      calls.push(args);
      if (args[0] === 'throw') throw new Error('original failure');
      return context;
    }
  }
  const code = await readFile(new URL('./hero-fallback.js', import.meta.url), 'utf8');
  runInNewContext(code, {
    HTMLCanvasElement: Canvas, URL, WeakMap,
    document: { currentScript: { src: 'https://example.test/compat/hero-fallback.js' } },
  });
  const canvas = new Canvas(), options = { alpha: false };
  assert.equal(canvas.getContext('webgl2', options), context);
  assert.equal(canvas.getContext('2d'), context);
  assert.deepEqual(calls, [['webgl2', options], ['2d']]);
  assert.throws(() => canvas.getContext('throw'), /original failure/);
});
