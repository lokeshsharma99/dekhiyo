'use strict';
const { test } = require('node:test'); const assert = require('node:assert/strict');
const { rankSearchResults } = require('../src/shape');
test('search ranking: Hindi original first, dubbed second, others last, stable in group',()=>{
  const input=[{id:1,original_language:'en'},{id:2,original_language:'en',isDubbed:true},{id:3,original_language:'hi'},{id:4,original_language:'hi'},{id:5,original_language:'ta'}];
  assert.deepEqual(rankSearchResults(input).map(x=>x.id),[3,4,2,1,5]);
});
test('rank does not mutate input order',()=>{const i=[{original_language:'en'},{original_language:'hi'}];rankSearchResults(i);assert.equal(i[0].original_language,'en');});
