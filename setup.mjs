import fs from 'node:fs';
import path from 'node:path';

/**
 * Run inside C:\Users\ankur\mumbai-jain-panchang with:
 *   node setup.mjs
 *
 * This creates public/manifest.json, public/sw.js, public/icon.svg,
 * scripts/generate-ics.mjs, vite.config.js, src/index.css, and index.html,
 * and adds the "prebuild" script to package.json.
 */

fs.mkdirSync('public', { recursive: true });
fs.mkdirSync('scripts', { recursive: true });
fs.mkdirSync('src', { recursive: true });

// 1. vite.config.js (Tailwind v4 + React)
fs.writeFileSync(
  'vite.config.js',
  `import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
});
`,
  'utf8'
);

// 2. src/index.css (Tailwind v4)
fs.writeFileSync('src/index.css', `@import "tailwindcss";\n`, 'utf8');

// 3. index.html
fs.writeFileSync(
  'index.html',
  `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Jain Panchang</title>
    <link rel="manifest" href="/manifest.json" />
    <meta name="theme-color" content="#D4A017" />
    <link rel="icon" type="image/svg+xml" href="/icon.svg" />
    <link rel="apple-touch-icon" href="/icon.svg" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
      rel="stylesheet"
    />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>
`,
  'utf8'
);

// 4. public/icon.svg (Digambar Jain Flag)
fs.writeFileSync(
  'public/icon.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60">
  <rect width="60" height="60" rx="12" fill="#FFFFFF"/>
  <rect x="0" y="0" width="60" height="12" fill="#DC2626"/>
  <rect x="0" y="12" width="60" height="12" fill="#FACC15"/>
  <rect x="0" y="24" width="60" height="12" fill="#FFFFFF"/>
  <rect x="0" y="36" width="60" height="12" fill="#16A34A"/>
  <rect x="0" y="48" width="60" height="12" fill="#1D4ED8"/>
  <g stroke="#B45309" stroke-width="2.2" stroke-linecap="round">
    <line x1="30" y1="25.5" x2="30" y2="34.5"/>
    <line x1="25.5" y1="30" x2="34.5" y2="30"/>
    <line x1="30" y1="25.5" x2="34.5" y2="25.5"/>
    <line x1="34.5" y1="30" x2="34.5" y2="34.5"/>
    <line x1="30" y1="34.5" x2="25.5" y2="34.5"/>
    <line x1="25.5" y1="30" x2="25.5" y2="25.5"/>
  </g>
</svg>
`,
  'utf8'
);

// 5. public/manifest.json
fs.writeFileSync(
  path.join('public', 'manifest.json'),
  JSON.stringify(
    {
      name: 'Mumbai Jain Panchang',
      short_name: 'Jain Panchang',
      description: 'Daily Jain Tithi, Choghadiya, Parv, and Kalyanak timings for Mumbai.',
      start_url: '/',
      display: 'standalone',
      background_color: '#FAF8F4',
      theme_color: '#D4A017',
      orientation: 'portrait',
      icons: [
        {
          src: '/icon.svg',
          sizes: 'any',
          type: 'image/svg+xml',
          purpose: 'any maskable',
        },
      ],
    },
    null,
    2
  ) + '\n',
  'utf8'
);

// 6. public/sw.js
fs.writeFileSync(
  path.join('public', 'sw.js'),
  `const CACHE_NAME = 'mumbai-jain-panchang-v1';
const CORE_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon.svg',
  '/simple.ics',
  '/detailed.ics',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  if (
    event.request.mode === 'navigate' ||
    event.request.url.endsWith('.ics')
  ) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          return response;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(
      (cached) =>
        cached ||
        fetch(event.request).then((response) => {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          return response;
        })
    )
  );
});
`,
  'utf8'
);

// 7. scripts/generate-ics.mjs
fs.writeFileSync(
  path.join('scripts', 'generate-ics.mjs'),
  `import fs from 'node:fs';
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
    .replace(/\\\\/g, '\\\\\\\\')
    .replace(/;/g, '\\\\;')
    .replace(/,/g, '\\\\,')
    .replace(/\\r?\\n/g, '\\\\n');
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
  return parts.join('\\r\\n');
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
const match = source.match(/const MASTER_CSV_RAW = \`([\\s\\S]*?)\`;/);
if (!match) {
  throw new Error('Could not locate MASTER_CSV_RAW in src/App.jsx');
}

const records = match[1]
  .trim()
  .split('\\n')
  .map((line) => parseCsvRow(line))
  .filter((cols) => cols.length >= 9)
  .map(([dateStr, , vns, fullMonth, paksha, full, hindiTithi, sunrise, sunset, parvStr = '', kalStr = '']) => {
    const [dd, mmm, yyyy] = dateStr.trim().split('-');
    const stamp = \`\${yyyy}\${CSV_MONTH_MAP[mmm] || '01'}\${dd.padStart(2, '0')}\`;
    const isShukla = paksha === 'शुक्ल';
    const abbrPaksha = isShukla ? 'शु.' : 'कृ.';
    const tithi = \`\${MONTH_ABBR[fullMonth] || fullMonth} \${abbrPaksha} \${hindiTithi}\`;
    const tithiLine = \`\${fullMonth} \${paksha} \${full}\`;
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
    \`X-WR-CALNAME:Mumbai Jain Panchang (\${mode === 'basic' ? 'Simple' : 'Detailed'})\`,
    'X-WR-TIMEZONE:Asia/Kolkata',
  ];

  for (const r of records) {
    if (mode === 'basic') {
      const filtered = r.events.filter((e) => !isKalyanakEvent(e) || isBasicKalyanak(e));
      if (filtered.length === 0) continue;
      lines.push('BEGIN:VEVENT');
      lines.push(\`UID:mjp-basic-\${r.stamp}@jainpanchang.org\`);
      lines.push(\`DTSTAMP:\${dtStamp}\`);
      lines.push(\`DTSTART;VALUE=DATE:\${r.stamp}\`);
      lines.push(foldIcsLine(\`SUMMARY:\${escapeIcsText(filtered.join(' • '))}\`));
      lines.push(foldIcsLine(\`DESCRIPTION:\${escapeIcsText(\`वीर निर्वाण संवत: \${r.vns}\\nतिथि: \${r.tithiLine}\\nपर्व/कल्याणक: \${filtered.join(' • ')}\`)}\`));
      lines.push('STATUS:CONFIRMED');
      lines.push('END:VEVENT');
    } else {
      const summary = r.events.length > 0 ? \`[\${r.tithi}] \${r.events.join(' • ')}\` : r.tithi;
      lines.push('BEGIN:VEVENT');
      lines.push(\`UID:mjp-detailed-\${r.stamp}@jainpanchang.org\`);
      lines.push(\`DTSTAMP:\${dtStamp}\`);
      lines.push(\`DTSTART;VALUE=DATE:\${r.stamp}\`);
      lines.push(foldIcsLine(\`SUMMARY:\${escapeIcsText(summary)}\`));
      lines.push(foldIcsLine(\`DESCRIPTION:\${escapeIcsText(\`वीर निर्वाण संवत: \${r.vns}\\nतिथि: \${r.tithiLine}\\nसूर्योदय: \${r.sunrise} • सूर्यास्त: \${r.sunset}\${r.events.length > 0 ? \`\\nपर्व/कल्याणक: \${r.events.join(' • ')}\` : ''}\`)}\`));
      lines.push('STATUS:CONFIRMED');
      lines.push('END:VEVENT');
    }
  }

  lines.push('END:VCALENDAR');
  return lines.join('\\r\\n');
}

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.writeFileSync(path.join(OUT_DIR, 'simple.ics'), buildIcs('basic'), 'utf8');
fs.writeFileSync(path.join(OUT_DIR, 'detailed.ics'), buildIcs('detailed'), 'utf8');
console.log(\`Generated public/simple.ics and public/detailed.ics (\${records.length} days).\`);
`,
  'utf8'
);

// 8. Add prebuild script to package.json
if (fs.existsSync('package.json')) {
  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  pkg.scripts = pkg.scripts || {};
  pkg.scripts.prebuild = 'node scripts/generate-ics.mjs';
  fs.writeFileSync('package.json', JSON.stringify(pkg, null, 2) + '\n', 'utf8');
}

console.log('Done! All config, PWA, SVG icon, and ICS generator files are ready.');
console.log('Next: paste JainPanchangApp.jsx into src/App.jsx, then run: npm run dev');