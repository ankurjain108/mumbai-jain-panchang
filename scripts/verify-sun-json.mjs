import fs from 'node:fs/promises';

const CITY_IDS = [
  'mumbai', 'ahmedabad', 'ajmer', 'bangalore', 'belagavi',
  'bhopal', 'chennai', 'delhi', 'guwahati', 'hyderabad',
  'indore', 'jabalpur', 'jaipur', 'kolhapur', 'kolkata',
  'nagpur', 'pune', 'rajkot', 'ranchi', 'udaipur',
];
const START = new Date(Date.UTC(2026, 10, 10));
const END = new Date(Date.UTC(2028, 0, 1));
const TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

const expectedDates = [];
for (const date = new Date(START); date <= END; date.setUTCDate(date.getUTCDate() + 1)) {
  expectedDates.push(date.toISOString().slice(0, 10));
}

const data = JSON.parse(await fs.readFile(new URL('../src/data/sunTimes20City.json', import.meta.url), 'utf8'));
const errors = [];

for (const cityId of CITY_IDS) {
  const city = data[cityId];
  if (!city || typeof city !== 'object') {
    errors.push(`Missing city: ${cityId}`);
    continue;
  }
  const missing = expectedDates.filter((date) => !Object.hasOwn(city, date));
  const extra = Object.keys(city).filter((date) => !expectedDates.includes(date));
  const invalid = expectedDates.filter((date) => {
    const entry = city[date];
    return !entry || !TIME.test(entry.sunrise || '') || !TIME.test(entry.sunset || '') ||
      entry.sunrise >= entry.sunset;
  });
  const dec31 = city['2027-12-31'];
  const jan01 = city['2028-01-01'];
  if (dec31 && jan01 && (dec31.sunrise !== jan01.sunrise || dec31.sunset !== jan01.sunset)) {
    errors.push(`${cityId}: 1 January 2028 placeholder must match 31 December 2027`);
  }
  if (missing.length) errors.push(`${cityId}: ${missing.length} missing dates (e.g. ${missing.slice(0, 3).join(', ')})`);
  if (extra.length) errors.push(`${cityId}: unexpected dates ${extra.join(', ')}`);
  if (invalid.length) errors.push(`${cityId}: ${invalid.length} invalid sunrise/sunset entries (e.g. ${invalid.slice(0, 3).join(', ')})`);
  console.log(`${cityId.padEnd(12)} ${expectedDates.length - missing.length}/${expectedDates.length} dates`);
}

const extraCities = Object.keys(data).filter((cityId) => !CITY_IDS.includes(cityId));
if (extraCities.length) errors.push(`Unexpected cities: ${extraCities.join(', ')}`);

if (errors.length) {
  console.error('Sun-times dataset validation failed:');
  for (const error of errors) console.error(`- ${error}`);
  process.exitCode = 1;
} else {
  console.log(`OK: ${CITY_IDS.length} cities × ${expectedDates.length} dates = ${CITY_IDS.length * expectedDates.length} valid records.`);
}
