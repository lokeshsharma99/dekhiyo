'use strict';
const { test } = require('node:test'); const assert = require('node:assert/strict');
const { shapeMeta } = require('../src/shape');
test('shapes to tt id from external_ids, w500 poster, w1280 backdrop',()=>{
  const m=shapeMeta({id:101,title:'Film',poster_path:'/a.jpg',backdrop_path:'/ab.jpg',release_date:'2024-05-01',vote_average:8.12,genre_ids:[28],overview:'Hi'},'movie',{external_ids:{imdb_id:'tt1010101'}});
  assert.equal(m.id,'tt1010101');assert.equal(m.poster,'https://image.tmdb.org/t/p/w500/a.jpg');assert.equal(m.background,'https://image.tmdb.org/t/p/w1280/ab.jpg');assert.equal(m.releaseInfo,'2024');assert.equal(m.imdbRating,'8.1');assert.deepEqual(m.genres,['Action']);assert.equal(m.type,'movie');
});
test('tv becomes series, falls back to tmdb: id without imdb',()=>{
  const m=shapeMeta({id:55,name:'Show',first_air_date:'2020-01-01',genre_ids:[]},'tv',null);
  assert.equal(m.id,'tmdb:55');assert.equal(m.type,'series');assert.equal(m.name,'Show');
});
test('dubbed tag prefixes description',()=>{
  const m=shapeMeta({id:1,title:'X',overview:'Story'},'movie',null,{isDubbed:true});assert.match(m.description,/^\[Hindi Dubbed\]/);
});
