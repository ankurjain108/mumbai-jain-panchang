# Mumbai Jain Panchang

Mobile-first Jain Panchang with tithi, city-specific sunrise/sunset, Choghadiya, Parv, Kalyanak and calendar subscriptions.

## Development
Requires Node.js 20.19+ or 22.12+.

```sh
npm ci
npm run dev
```

## Checks
```sh
npm test
npm run lint
npm run build
```

The build regenerates the calendar subscriptions from `src/data/panchang.csv`. This file is the authoritative master Panchang dataset; preserve its values exactly unless an explicitly approved replacement is supplied. City sunrise/sunset values use the bundled dataset, the Mumbai master dataset, cache or API. No synthetic sunrise/sunset defaults are displayed; unavailable timings remain unavailable.

## Main modules
- `src/domain/panchangCsv.js`: shared CSV parsing and date conversion.
- `src/domain/events.js`: shared event classification for UI and calendar exports.
- `src/cities.js`: city metadata, sunrise/sunset retrieval/cache and Choghadiya calculations.
- `scripts/generate-ics.mjs`: calendar export generator.
