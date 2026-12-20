import bundledSunTimes from './data/sunTimes20City.json';

export const CITY_STORAGE_KEY = 'jp_selected_city_v1';
export const SUN_CACHE_PREFIX = 'jp_sun_v1';

export const CITIES = [
  { id: 'mumbai', nameEn: 'Mumbai', nameHi: 'मुंबई', lat: 19.076, lng: 72.8777, tzOffsetHours: 5.5 },
  { id: 'ahmedabad', nameEn: 'Ahmedabad', nameHi: 'अहमदाबाद', lat: 23.0225, lng: 72.5714, tzOffsetHours: 5.5 },
  { id: 'ajmer', nameEn: 'Ajmer', nameHi: 'अजमेर', lat: 26.4499, lng: 74.6399, tzOffsetHours: 5.5 },
  { id: 'bangalore', nameEn: 'Bangalore', nameHi: 'बेंगलुरु', lat: 12.9716, lng: 77.5946, tzOffsetHours: 5.5 },
  { id: 'belagavi', nameEn: 'Belagavi', nameHi: 'बेलगावी', lat: 15.8497, lng: 74.4977, tzOffsetHours: 5.5 },
  { id: 'bhopal', nameEn: 'Bhopal', nameHi: 'भोपाल', lat: 23.2599, lng: 77.4126, tzOffsetHours: 5.5 },
  { id: 'chennai', nameEn: 'Chennai', nameHi: 'चेन्नई', lat: 13.0827, lng: 80.2707, tzOffsetHours: 5.5 },
  { id: 'delhi', nameEn: 'Delhi', nameHi: 'दिल्ली', lat: 28.6139, lng: 77.209, tzOffsetHours: 5.5 },
  { id: 'guwahati', nameEn: 'Guwahati', nameHi: 'गुवाहाटी', lat: 26.1445, lng: 91.7362, tzOffsetHours: 5.5 },
  { id: 'hyderabad', nameEn: 'Hyderabad', nameHi: 'हैदराबाद', lat: 17.385, lng: 78.4867, tzOffsetHours: 5.5 },
  { id: 'indore', nameEn: 'Indore', nameHi: 'इंदौर', lat: 22.7196, lng: 75.8577, tzOffsetHours: 5.5 },
  { id: 'jabalpur', nameEn: 'Jabalpur', nameHi: 'जबलपुर', lat: 23.1815, lng: 79.9864, tzOffsetHours: 5.5 },
  { id: 'jaipur', nameEn: 'Jaipur', nameHi: 'जयपुर', lat: 26.9124, lng: 75.7873, tzOffsetHours: 5.5 },
  { id: 'kolhapur', nameEn: 'Kolhapur', nameHi: 'कोल्हापुर', lat: 16.705, lng: 74.2433, tzOffsetHours: 5.5 },
  { id: 'kolkata', nameEn: 'Kolkata', nameHi: 'कोलकाता', lat: 22.5726, lng: 88.3639, tzOffsetHours: 5.5 },
  { id: 'nagpur', nameEn: 'Nagpur', nameHi: 'नागपुर', lat: 21.1458, lng: 79.0882, tzOffsetHours: 5.5 },
  { id: 'pune', nameEn: 'Pune', nameHi: 'पुणे', lat: 18.5204, lng: 73.8567, tzOffsetHours: 5.5 },
  { id: 'rajkot', nameEn: 'Rajkot', nameHi: 'राजकोट', lat: 22.3039, lng: 70.8022, tzOffsetHours: 5.5 },
  { id: 'ranchi', nameEn: 'Ranchi', nameHi: 'रांची', lat: 23.3441, lng: 85.3096, tzOffsetHours: 5.5 },
  { id: 'udaipur', nameEn: 'Udaipur', nameHi: 'उदयपुर', lat: 24.5854, lng: 73.7125, tzOffsetHours: 5.5 },
];

export const DEFAULT_CITY = CITIES[0]; // Mumbai

export function loadSavedCityId() {
  try {
    const saved = window.localStorage.getItem(CITY_STORAGE_KEY);
    return CITIES.some((c) => c.id === saved) ? saved : DEFAULT_CITY.id;
  } catch {
    return DEFAULT_CITY.id;
  }
}

export function saveCityId(cityId) {
  try {
    window.localStorage.setItem(CITY_STORAGE_KEY, cityId);
  } catch {
    // Ignore storage quota / private mode errors
  }
}

function sunCacheKey(cityId, dateIso) {
  return `${SUN_CACHE_PREFIX}:${cityId}:${dateIso}`;
}

export function getCachedSunTimes(cityId, dateIso) {
  try {
    const raw = window.localStorage.getItem(sunCacheKey(cityId, dateIso));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setCachedSunTimes(cityId, dateIso, sunTimes) {
  try {
    window.localStorage.setItem(sunCacheKey(cityId, dateIso), JSON.stringify(sunTimes));
  } catch {
    // Ignore storage quota errors
  }
}

export function getBundledSunTimes(cityId, dateIso) {
  return bundledSunTimes?.[cityId]?.[dateIso] || null;
}

export function getBundledNextSunrise(cityId, dateObj, fallbackSunrise = null) {
  const nextDate = new Date(
    dateObj.getFullYear(),
    dateObj.getMonth(),
    dateObj.getDate() + 1
  );
  const nextIso = `${nextDate.getFullYear()}-${String(nextDate.getMonth() + 1).padStart(2, '0')}-${String(nextDate.getDate()).padStart(2, '0')}`;
  const todayIso = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;

  return (
    getBundledSunTimes(cityId, nextIso)?.sunrise ||
    getCachedSunTimes(cityId, nextIso)?.sunrise ||
    null
  );
}

function toHHMM(dateObj, tzOffsetHours = 5.5) {
  if (!(dateObj instanceof Date) || Number.isNaN(dateObj.getTime())) return null;
  const shiftedMs = dateObj.getTime() + tzOffsetHours * 3600 * 1000;
  const d = new Date(shiftedMs);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

/**
 * Fetches sunrise/sunset from sunrise-sunset.org for (city, dateIso = 'YYYY-MM-DD'),
 * caches locally, and falls back to cached, bundled 20-city JSON, or default times.
 */
const inFlightSunRequests = new Map();
export async function fetchAndCacheSunTimes(city, dateIso, fallbackSun = null) {
  const key = city.id + ':' + dateIso;
  if (inFlightSunRequests.has(key)) return inFlightSunRequests.get(key);
  const request = fetchSunTimes(city, dateIso, fallbackSun).finally(() => inFlightSunRequests.delete(key));
  inFlightSunRequests.set(key, request);
  return request;
}
async function fetchSunTimes(city, dateIso, fallbackSun = null) {
  const cached = getCachedSunTimes(city.id, dateIso);
  const bundled = getBundledSunTimes(city.id, dateIso);

  if (cached?.sunrise && cached?.sunset && typeof navigator !== 'undefined' && !navigator.onLine) {
    return cached;
  }
  if (bundled?.sunrise && bundled?.sunset && typeof navigator !== 'undefined' && !navigator.onLine) {
    return { ...bundled, source: 'bundled' };
  }

  try {
    const url = `https://api.sunrise-sunset.org/json?lat=${city.lat}&lng=${city.lng}&date=${dateIso}&formatted=0`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    let res;
    try { res = await fetch(url, { signal: controller.signal }); }
    finally { clearTimeout(timeout); }
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (data?.status !== 'OK' || !data?.results) throw new Error('Invalid API response');

    const sunrise = toHHMM(new Date(data.results.sunrise), city.tzOffsetHours);
    const sunset = toHHMM(new Date(data.results.sunset), city.tzOffsetHours);
    if (!sunrise || !sunset) throw new Error('Unparseable sun times');

    const payload = { sunrise, sunset, source: 'api', updatedAt: Date.now() };
    setCachedSunTimes(city.id, dateIso, payload);
    return payload;
  } catch {
    if (cached?.sunrise && cached?.sunset) return cached;
    if (bundled?.sunrise && bundled?.sunset) {
      return { sunrise: bundled.sunrise, sunset: bundled.sunset, source: 'bundled' };
    }
    if (fallbackSun?.sunrise && fallbackSun?.sunset) {
      return { sunrise: fallbackSun.sunrise, sunset: fallbackSun.sunset, source: fallbackSun.source || 'master' };
    }
    return null;
  }
}

export function hhmmToMinutes(timeStr) {
  const s = String(timeStr || '').trim();
  const match12 = s.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (match12) {
    let h = parseInt(match12[1], 10);
    const m = parseInt(match12[2], 10);
    const period = match12[3].toUpperCase();
    if (period === 'PM' && h !== 12) h += 12;
    if (period === 'AM' && h === 12) h = 0;
    return h * 60 + m;
  }
  const match24 = s.match(/^(\d{1,2}):(\d{2})$/);
  if (!match24) throw new Error('Invalid time: ' + timeStr);
  const h = Number(match24[1]), m = Number(match24[2]);
  if (h > 23 || m > 59) throw new Error('Invalid time: ' + timeStr);
  return h * 60 + m;
}

export function minutesToHHMM(totalMinutes) {
  const wrapped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = String(Math.floor(wrapped / 60)).padStart(2, '0');
  const m = String(wrapped % 60).padStart(2, '0');
  return `${h}:${m}`;
}

// Standard Choghadiya sequences (7 day types: Sun=0 ... Sat=6)
export const DAY_CHOGHADIYA_SEQ = [
  ['Udveg', 'Char', 'Labh', 'Amrit', 'Kaal', 'Shubh', 'Rog', 'Udveg'], // Sun
  ['Amrit', 'Kaal', 'Shubh', 'Rog', 'Udveg', 'Char', 'Labh', 'Amrit'], // Mon
  ['Rog', 'Udveg', 'Char', 'Labh', 'Amrit', 'Kaal', 'Shubh', 'Rog'],   // Tue
  ['Labh', 'Amrit', 'Kaal', 'Shubh', 'Rog', 'Udveg', 'Char', 'Labh'],  // Wed
  ['Shubh', 'Rog', 'Udveg', 'Char', 'Labh', 'Amrit', 'Kaal', 'Shubh'], // Thu
  ['Char', 'Labh', 'Amrit', 'Kaal', 'Shubh', 'Rog', 'Udveg', 'Char'],  // Fri
  ['Kaal', 'Shubh', 'Rog', 'Udveg', 'Char', 'Labh', 'Amrit', 'Kaal'],  // Sat
];

export const NIGHT_CHOGHADIYA_SEQ = [
  ['Shubh', 'Amrit', 'Char', 'Rog', 'Kaal', 'Labh', 'Udveg', 'Shubh'], // Sun
  ['Char', 'Rog', 'Kaal', 'Labh', 'Udveg', 'Shubh', 'Amrit', 'Char'],  // Mon
  ['Kaal', 'Labh', 'Udveg', 'Shubh', 'Amrit', 'Char', 'Rog', 'Kaal'],  // Tue
  ['Udveg', 'Shubh', 'Amrit', 'Char', 'Rog', 'Kaal', 'Labh', 'Udveg'], // Wed
  ['Amrit', 'Char', 'Rog', 'Kaal', 'Labh', 'Udveg', 'Shubh', 'Amrit'], // Thu
  ['Rog', 'Kaal', 'Labh', 'Udveg', 'Shubh', 'Amrit', 'Char', 'Rog'],   // Fri
  ['Labh', 'Udveg', 'Shubh', 'Amrit', 'Char', 'Rog', 'Kaal', 'Labh'],  // Sat
];

/**
 * Computes 8 day and 8 night Choghadiya slots from a city's sunrise & sunset.
 * nextSunriseHHMM defaults to sunrise + 24h if tomorrow's sunrise isn't passed.
 */
export function computeChoghadiya(dayOfWeek, sunriseHHMM, sunsetHHMM, nextSunriseHHMM) {
  if (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) throw new Error('Invalid dayOfWeek');
  if (!sunriseHHMM || !sunsetHHMM || !nextSunriseHHMM) throw new Error('Sunrise, sunset and next sunrise are required');
  const sunriseMin = hhmmToMinutes(sunriseHHMM);
  let sunsetMin = hhmmToMinutes(sunsetHHMM);
  if (sunsetMin <= sunriseMin) sunsetMin += 1440;
  let nextSunriseMin = hhmmToMinutes(nextSunriseHHMM);
  if (nextSunriseMin <= (sunsetMin % 1440)) nextSunriseMin += 1440;
  else if (nextSunriseMin < sunriseMin) nextSunriseMin += 1440;
  if (nextSunriseMin <= sunsetMin) throw new Error('Invalid sunrise/sunset chronology');
  const dayDuration = sunsetMin - sunriseMin, nightDuration = nextSunriseMin - sunsetMin;
  if (dayDuration < 360 || dayDuration > 1080 || nightDuration < 360 || nightDuration > 1080) throw new Error('Sunrise/sunset interval outside expected range');

  const daySlotLen = (sunsetMin - sunriseMin) / 8;
  const nightSlotLen = (nextSunriseMin - sunsetMin) / 8;

  const daySeq = DAY_CHOGHADIYA_SEQ[dayOfWeek] || DAY_CHOGHADIYA_SEQ[0];
  const nightSeq = NIGHT_CHOGHADIYA_SEQ[dayOfWeek] || NIGHT_CHOGHADIYA_SEQ[0];

  const day = daySeq.map((name, i) => ({
    slot: i + 1,
    period: 'day',
    name,
    start: minutesToHHMM(sunriseMin + i * daySlotLen),
    end: minutesToHHMM(sunriseMin + (i + 1) * daySlotLen),
  }));

  const night = nightSeq.map((name, i) => ({
    slot: i + 1,
    period: 'night',
    name,
    start: minutesToHHMM(sunsetMin + i * nightSlotLen),
    end: minutesToHHMM(sunsetMin + (i + 1) * nightSlotLen),
  }));

  return { day, night };
}