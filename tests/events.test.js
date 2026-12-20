import test from 'node:test';import assert from 'node:assert/strict';import {classifyKalyanakCategories,isBasicKalyanak} from '../src/domain/events.js';
test('mixed event categories are classified',()=>assert.deepEqual(classifyKalyanakCategories('जन्म, ज्ञान एवं मोक्ष कल्याणक'),['janma','gyan','moksha']));
test('basic calendar excludes mixed Kalyanaks',()=>{assert.equal(isBasicKalyanak('जन्म कल्याणक'),true);assert.equal(isBasicKalyanak('जन्म एवं तप कल्याणक'),false);assert.equal(isBasicKalyanak('जन्म, ज्ञान एवं मोक्ष कल्याणक'),false);});
