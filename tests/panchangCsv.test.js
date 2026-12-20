import test from 'node:test';import assert from 'node:assert/strict';import {parseCsvRows,csvDateToKey} from '../src/domain/panchangCsv.js';
test('quoted commas and escaped quotes',()=>assert.deepEqual(parseCsvRows('a,"b,c","say ""hello"""'),[['a','b,c','say "hello"']]));
test('quoted newlines and CRLF',()=>assert.deepEqual(parseCsvRows('a,"two\nlines"\r\nc,d\r\n'),[['a','two\nlines'],['c','d']]));
test('unterminated quoted field rejected',()=>assert.throws(()=>parseCsvRows('a,"unfinished'),/unterminated/));
test('strict CSV date conversion',()=>{assert.equal(csvDateToKey('10-Nov-2026'),'2026-11-10');assert.throws(()=>csvDateToKey('10-XYZ-2026'),/Invalid Panchang date/);});
