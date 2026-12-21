'use strict';
// Smoke test: boots the real Express app with a MOCKED TMDB client (no real key),
// asserts manifest shape, one catalog in Stremio shape, and /configure HTML.
const assert = require('node:assert/strict');
const { createApp } = require('../src/server');
const { MockTmdb } = require('../src/mockTmdb');
(async () => {
  const app = createApp({ tmdb: new MockTmdb() });
  const server = app.listen(0);
  await new Promise(r => server.on('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const manifest = await (await fetch(`${base}/manifest.json`)).json();
    assert.equal(manifest.id, 'community.dekhiyo'); assert.ok(Array.isArray(manifest.catalogs) && manifest.catalogs.length >= 10, 'catalogs listed');
    assert.ok(manifest.catalogs.some(c => c.id === 'hindi-dubbed'), 'dubbed catalog in manifest');
    const cat = await (await fetch(`${base}/catalog/movie/hindi-latest.json`)).json();
    assert.ok(Array.isArray(cat.metas) && cat.metas.length >= 1, 'metas present');
    assert.match(cat.metas[0].id, /^tt\d+$/); assert.ok(cat.metas[0].poster.includes('image.tmdb.org'), 'poster url');
    const search = await (await fetch(`${base}/catalog/movie/hindi-popular/search=mock.json`)).json();
    assert.ok(Array.isArray(search.metas), 'search catalog responds');
    const meta = await (await fetch(`${base}/meta/movie/tt1010101.json`)).json();
    assert.equal(meta.meta.id, 'tt1010101'); assert.ok(meta.meta.cast.includes('Actor One'), 'meta cast');
    const conf = await (await fetch(`${base}/configure`)).text();
    assert.match(conf, /<html/i); assert.match(conf, /Live preview/i);
    console.log('SMOKE PASS', JSON.stringify({ catalogs: manifest.catalogs.length, firstMeta: cat.metas[0].id, metaId: meta.meta.id }));
  } finally { server.close(); }
})().catch(e => { console.error('SMOKE FAIL', e); process.exit(1); });
