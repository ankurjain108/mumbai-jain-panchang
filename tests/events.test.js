import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyKalyanakCategories, isBasicKalyanak } from '../src/domain/events.js';

test('classifies mixed event categories found in the master Panchang', () => {
  assert.deepEqual(classifyKalyanakCategories('श्री पुष्पदंत जन्म एवं तप कल्याणक'), ['janma', 'tap']);
  assert.deepEqual(classifyKalyanakCategories('श्री अनंतनाथ ज्ञान एवं मोक्ष कल्याणक'), ['gyan', 'moksha']);
  assert.deepEqual(classifyKalyanakCategories('श्री सुमतिनाथ जन्म, ज्ञान एवं मोक्ष कल्याणक'), ['janma', 'gyan', 'moksha']);
  assert.deepEqual(classifyKalyanakCategories('श्री कुंथुनाथ जन्म, तप एवं मोक्ष कल्याणक'), ['janma', 'tap', 'moksha']);
  assert.deepEqual(classifyKalyanakCategories('श्री शांतिनाथ जन्म, तप एवं मोक्ष कल्याणक'), ['janma', 'tap', 'moksha']);
});

test('Basic calendar includes single-category Janma and Moksha events only', () => {
  assert.equal(isBasicKalyanak('श्री आदिनाथ जन्म कल्याणक'), true);
  assert.equal(isBasicKalyanak('श्री आदिनाथ मोक्ष कल्याणक'), true);
  assert.equal(isBasicKalyanak('श्री पुष्पदंत जन्म एवं तप कल्याणक'), false);
  assert.equal(isBasicKalyanak('श्री अनंतनाथ ज्ञान एवं मोक्ष कल्याणक'), false);
  assert.equal(isBasicKalyanak('श्री सुमतिनाथ जन्म, ज्ञान एवं मोक्ष कल्याणक'), false);
  assert.equal(isBasicKalyanak('श्री कुंथुनाथ जन्म, तप एवं मोक्ष कल्याणक'), false);
});
