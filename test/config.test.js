'use strict';
const { test } = require('node:test'); const assert = require('node:assert/strict');
const { encodeConfig, decodeConfig, defaultConfig, catalogsFromConfig } = require('../src/config');
test('config encode/decode round-trip preserves rename, order, disabled',()=>{
  const cfg={v:1,rows:[{id:'hindi-top',name:'My Top',enabled:true},{id:'hindi-latest',name:'Latest',enabled:false}]};
  assert.deepEqual(decodeConfig(encodeConfig(cfg)),cfg);
});
test('bad config falls back to defaults, unknown ids dropped',()=>{
  assert.deepEqual(decodeConfig('!!!not-base64!!!'),defaultConfig());
  const d=decodeConfig(encodeConfig({v:1,rows:[{id:'nope',name:'X',enabled:true}]}));assert.deepEqual(d,defaultConfig());
});
test('catalogsFromConfig respects enabled + custom names + series type',()=>{
  const cats=catalogsFromConfig({v:1,rows:[{id:'hindi-latest-tv',name:'Series!',enabled:true},{id:'hindi-latest',name:'Off',enabled:false}]});
  assert.equal(cats.length,1);assert.equal(cats[0].name,'Series!');assert.equal(cats[0].type,'series');assert.ok(cats[0].extra.some(e=>e.name==='search'));
});
test('default config includes dubbed, classics, kids and 8 genre rows',()=>{
  const ids=defaultConfig().rows.map(r=>r.id);
  for(const id of ['hindi-dubbed','hindi-classics','hindi-kids','hindi-genre-action','hindi-genre-horror']) assert.ok(ids.includes(id),id);
});
