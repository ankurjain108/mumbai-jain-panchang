import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { computeChoghadiya } from '../src/domain/choghadiya.js';

const data = JSON.parse(await readFile(new URL('../src/data/sunTimes20City.json', import.meta.url), 'utf8'));
const cityIds = [
  'mumbai', 'ahmedabad', 'ajmer', 'bangalore', 'belagavi',
  'bhopal', 'chennai', 'delhi', 'guwahati', 'hyderabad',
  'indore', 'jabalpur', 'jaipur', 'kolhapur', 'kolkata',
  'nagpur', 'pune', 'rajkot', 'ranchi', 'udaipur',
];

test('bundled sun-times dataset has 20 cities and 418 dates per city', () => {
  assert.deepEqual(Object.keys(data).sort(), [...cityIds].sort());
  const expectedDates = [];
  for (let d = new Date('2026-11-10T00:00:00Z'); d <= new Date('2028-01-01T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 1)) {
    expectedDates.push(d.toISOString().slice(0, 10));
  }
  assert.equal(expectedDates.length, 418);
  for (const cityId of cityIds) {
    assert.deepEqual(Object.keys(data[cityId]).sort(), expectedDates);
    for (const date of expectedDates) {
      const entry = data[cityId][date];
      assert.match(entry.sunrise, /^(?:[01]\\d|2[0-3]):[0-5]\\d$/, `${cityId} ${date} sunrise`);
      assert.match(entry.sunset, /^(?:[01]\\d|2[0-3]):[0-5]\\d$/, `${cityId} ${date} sunset`);
      assert.ok(entry.sunrise < entry.sunset, `${cityId} ${date} sunrise must precede sunset`);
    }
  }
});

test('1 January 2028 placeholder matches 31 December 2027 for every city', () => {
  for (const cityId of cityIds) {
    assert.deepEqual(data[cityId]['2028-01-01'], data[cityId]['2027-12-31'], cityId);
  }
});

test('31 December 2027 Choghadiya can use the 1 January 2028 sunrise', () => {
  for (const cityId of cityIds) {
    const current = data[cityId]['2027-12-31'];
    const next = data[cityId]['2028-01-01'];
    const slots = computeChoghadiya(5, current.sunrise, current.sunset, next.sunrise);
    assert.equal(slots.day.length, 8, cityId);
    assert.equal(slots.night.length, 8, cityId);
  }
});
