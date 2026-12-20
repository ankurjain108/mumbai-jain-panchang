import test from 'node:test';import assert from 'node:assert/strict';import {parseCsvRows,csvDateToKey} from '../src/domain/panchangCsv.js';
test('quoted commas and escaped quotes',()=>assert.deepEqual(parseCsvRows('a,"b,c","say ""hello"""'),[['a','b,c','say "hello"']]));
test('quoted newlines and CRLF',()=>assert.deepEqual(parseCsvRows('a,"two\nlines"\r\nc,d\r\n'),[['a','two\nlines'],['c','d']]));
test('unterminated quoted field rejected',()=>assert.throws(()=>parseCsvRows('a,"unfinished'),/unterminated/));
test('strict CSV date conversion',()=>{assert.equal(csvDateToKey('10-Nov-2026'),'2026-11-10');assert.throws(()=>csvDateToKey('10-XYZ-2026'),/Invalid Panchang date/);});

import fs from 'node:fs';
test('master Panchang CSV contains 417 consecutive, 11-column records',()=>{
 const source=fs.readFileSync(new URL('../src/data/panchang.csv',import.meta.url),'utf8');
 const rows=parseCsvRows(source);
 assert.equal(rows.length,417);
 assert.ok(rows.every(row=>row.length===11));
 const dates=rows.map(row=>csvDateToKey(row[0]));
 assert.equal(new Set(dates).size,417);
 for(let i=1;i<dates.length;i++){
  const previous=new Date(dates[i-1]+'T00:00:00Z');previous.setUTCDate(previous.getUTCDate()+1);
  assert.equal(dates[i],previous.toISOString().slice(0,10));
 }
});
