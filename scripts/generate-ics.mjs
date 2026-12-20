import fs from 'node:fs';
import path from 'node:path';

const APP_PATH = path.resolve('src/App.jsx');
const OUT_DIR = path.resolve('public');

const MONTH_ABBR = {
  'कार्तिक': 'का.', 'मार्गशीर्ष': 'मार्ग.', 'पौष': 'पौष', 'माघ': 'माघ',
  'फाल्गुन': 'फा.', 'चैत्र': 'चैत्र', 'वैशाख': 'वै.', 'ज्येष्ठ': 'ज्ये.',
  'आषाढ़': 'आषा.', 'श्रावण': 'श्रा.', 'भाद्रपद': 'भा.', 'आश्विन': 'आस.',
};
const CSV_MONTH_MAP = {
  Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06',
  Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12',
};

function parseCsvRow(line) {
  const cols = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') inQuotes = !inQuotes;
    else if (ch === ',' && !inQuotes) {
      cols.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  cols.push(cur.trim());
  return cols;
}

function escapeIcsText(str) {
  return String(str)
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function foldIcsLine(line) {
  const maxBytes = 75;
  if (Buffer.byteLength(line, 'utf8') <= maxBytes) return line;
  const parts = [];
  let current = '';
  for (const ch of line) {
    const candidate = current + ch;
    if (Buffer.byteLength(candidate, 'utf8') > maxBytes) {
      parts.push(current);
      current = ' ' + ch;
    } else current = candidate;
  }
  if (current) parts.push(current);
  return parts.join('\r\n');
}

function isKalyanakEvent(text) {
  return text.includes('कल्याणक');
}

function isBasicKalyanak(text) {
  const cats = new Set();
  if (text.includes('गर्भ')) cats.add('garbha');
  if (text.includes('जन्म')) cats.add('janma');
  if (text.includes('तप')) cats.add('tap');
  if (text.includes('ज्ञान')) cats.add('gyan');
  if (text.includes('मोक्ष')) cats.add('moksha');
  if (cats.size === 0) return false;
  return [...cats].every((c) => c === 'janma' || c === 'moksha');
}

const source = fs.readFileSync(APP_PATH, 'utf8');
const match = source.match(/const MASTER_CSV_RAW = `([\s\S]*?)`;/);
if (!match) {
  throw new Error('Could not locate MASTER_CSV_RAW in src/App.jsx');
}

const records = match[1]
  .trim()
  .split('\n')
  .map((line) => parseCsvRow(line))
  .filter((cols) => cols.length >= 9)
  .map(([dateStr, , vns, fullMonth, paksha, full, hindiTithi, sunrise, sunset, parvStr = '', kalStr = '']) => {
    const [dd, mmm, yyyy] = dateStr.trim().split('-');
    const stamp = `${yyyy}${CSV_MONTH_MAP[mmm] || '01'}${dd.padStart(2, '0')}`;
    const isShukla = paksha === 'शुक्ल';
    const abbrPaksha = isShukla ? 'शु.' : 'कृ.';
    const tithi = `${MONTH_ABBR[fullMonth] || fullMonth} ${abbrPaksha} ${hindiTithi}`;
    const tithiLine = `${fullMonth} ${paksha} ${full}`;
    const events = [
      ...(parvStr ? parvStr.split('|').map((s) => s.trim()).filter(Boolean) : []),
      ...(kalStr ? kalStr.split('|').map((s) => s.trim()).filter(Boolean) : []),
    ];
    return { stamp, vns, tithi, tithiLine, sunrise, sunset, events };
  });

function buildIcs(mode) {
  const dtStamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Mumbai Jain Panchang//2026-2027//HI',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:Mumbai Jain Panchang (${mode === 'basic' ? 'Simple' : 'Detailed'})`,
    'X-WR-TIMEZONE:Asia/Kolkata',
  ];

  for (const r of records) {
    if (mode === 'basic') {
      const filtered = r.events.filter((e) => !isKalyanakEvent(e) || isBasicKalyanak(e));
      if (filtered.length === 0) continue;
      lines.push('BEGIN:VEVENT');
      lines.push(`UID:mjp-basic-${r.stamp}@jainpanchang.org`);
      lines.push(`DTSTAMP:${dtStamp}`);
      lines.push(`DTSTART;VALUE=DATE:${r.stamp}`);
      lines.push(foldIcsLine(`SUMMARY:${escapeIcsText(filtered.join(' • '))}`));
      lines.push(foldIcsLine(`DESCRIPTION:${escapeIcsText(`वीर निर्वाण संवत: ${r.vns}\nतिथि: ${r.tithiLine}\nपर्व/कल्याणक: ${filtered.join(' • ')}`)}`));
      lines.push('STATUS:CONFIRMED');
      lines.push('END:VEVENT');
    } else {
      const summary = r.events.length > 0 ? `[${r.tithi}] ${r.events.join(' • ')}` : r.tithi;
      lines.push('BEGIN:VEVENT');
      lines.push(`UID:mjp-detailed-${r.stamp}@jainpanchang.org`);
      lines.push(`DTSTAMP:${dtStamp}`);
      lines.push(`DTSTART;VALUE=DATE:${r.stamp}`);
      lines.push(foldIcsLine(`SUMMARY:${escapeIcsText(summary)}`));
      lines.push(foldIcsLine(`DESCRIPTION:${escapeIcsText(`वीर निर्वाण संवत: ${r.vns}\nतिथि: ${r.tithiLine}\nसूर्योदय: ${r.sunrise} • सूर्यास्त: ${r.sunset}${r.events.length > 0 ? `\nपर्व/कल्याणक: ${r.events.join(' • ')}` : ''}`)}`));
      lines.push('STATUS:CONFIRMED');
      lines.push('END:VEVENT');
    }
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(path.join(OUT_DIR, 'simple.ics'), buildIcs('basic'), 'utf8');
fs.writeFileSync(path.join(OUT_DIR, 'detailed.ics'), buildIcs('detailed'), 'utf8');
console.log(`Generated public/simple.ics and public/detailed.ics (${records.length} days).`);
