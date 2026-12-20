export function hhmmToMinutes(timeStr) {
  const s = String(timeStr || '').trim();
  const match12 = s.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (match12) {
    let h = parseInt(match12[1], 10);
    const m = parseInt(match12[2], 10);
    const period = match12[3].toUpperCase();
    if (period === 'PM' && h !== 12) h += 12;
    if (period === 'AM' && h === 12) h = 0;
    if (h < 1 || h > 12 || m > 59) throw new Error('Invalid time: ' + timeStr);
    return h * 60 + m;
  }
  const [h, m] = s.split(':').map(Number);
  return (Number.isFinite(h) ? h : 6) * 60 + (Number.isFinite(m) ? m : 0);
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
export function computeChoghadiya(dayOfWeek, sunriseHHMM, sunsetHHMM, nextSunriseHHMM = null) {
  const sunriseMin = hhmmToMinutes(sunriseHHMM);
  let sunsetMin = hhmmToMinutes(sunsetHHMM);
  if (sunsetMin <= sunriseMin) sunsetMin += 1440;

  const nextSunriseMin = nextSunriseHHMM ? hhmmToMinutes(nextSunriseHHMM) + 1440 : sunriseMin + 1440;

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