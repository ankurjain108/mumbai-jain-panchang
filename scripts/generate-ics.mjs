import fs from 'node:fs';
import path from 'node:path';
import { parseCsvRows, csvDateToKey } from '../src/domain/panchangCsv.js';
import { isKalyanakEvent, isBasicKalyanak } from '../src/domain/events.js';

const CSV_PATH = path.resolve('src/data/panchang.csv');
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

const rows = parseCsvRows(fs.readFileSync(CSV_PATH, 'utf8'));
if (rows.length === 0) throw new Error('Panchang CSV is empty');

const records = rows
  .map((cols, index) => {
    if (cols.length !== 11) throw new Error(`Panchang CSV row ${index + 1} must have 11 columns`);
    return cols;
  })
  .map(([dateStr, , vns, fullMonth, paksha, full, hindiTithi, sunrise, sunset, parvStr = '', kalStr = '']) => {
    const stamp = csvDateToKey(dateStr).replace(/-/g, '');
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
    'PRODID:-//Jain Panchang//2026-2027//HI',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:Jain Panchang (${mode === 'basic' ? 'Simple' : 'Detailed'})`,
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
      lines.push(foldIcsLine(`DESCRIPTION:${escapeIcsText(`वीर निर्वाण संवत: ${r.vns}\nतिथि: ${r.tithiLine}${r.events.length > 0 ? `\nपर्व/कल्याणक: ${r.events.join(' • ')}` : ''}`)}`));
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
