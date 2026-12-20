import test from 'node:test';import assert from 'node:assert/strict';import {computeChoghadiya,hhmmToMinutes} from '../src/cities.js';
test('strict time parser',()=>{assert.equal(hhmmToMinutes('06:15'),375);assert.throws(()=>hhmmToMinutes('bad'),/Invalid time/);});
test('eight day and night slots',()=>{const x=computeChoghadiya(1,'06:45','18:10','06:46');assert.equal(x.day.length,8);assert.equal(x.night.length,8);});
test('invalid Choghadiya input rejected',()=>{assert.throws(()=>computeChoghadiya(1,'06:45','18:10'),/required/);assert.throws(()=>computeChoghadiya(9,'06:45','18:10','06:46'),/dayOfWeek/);});
