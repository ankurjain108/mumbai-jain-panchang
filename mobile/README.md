# Jain Panchang mobile app

The mobile app reuses the existing React/Vite application through Capacitor. The public website and its existing `simple.ics` and `detailed.ics` calendar subscriptions remain online and unchanged.

## Identity

- App name: Jain Panchang
- Application ID: `in.jainseed.jainpanchang`
- Existing icon artwork in `public/` is retained for platform asset generation.

## Notification format and behaviour

Local notifications are scheduled for 8:00 PM device-local time and show the following day's Panchang. The body is a single continuous dot-separated string, with no manually inserted line breaks:

`Mon, Dec 21 · मार्गशीर्ष शुक्ल द्वादशी · Mumbai Sunrise 07:07 · Sunset 18:05 · Parv · Kalyanak`

The selected city is used for sunrise and sunset, and its English name appears immediately before the word Sunrise. Empty Parv and Kalyanak sections are omitted.

A rolling 28-day queue is used to stay below iOS pending-local-notification limits. Refresh it on app launch/resume and whenever the selected city changes. Local notifications do not require a server, but the queue cannot be replenished while the app is never opened for an extended period; mobile OS background execution is not guaranteed.

## Native capabilities

- Local notifications.
- Native share sheet.
- Existing online ICS subscriptions remain the calendar source.
- Existing bundled Panchang and 20-city sunrise/sunset data.

## Development

```sh
npm install
npm run cap:sync
npx cap add ios
npx cap add android
npx cap sync
```

Commit generated `ios/` and `android/` projects after reviewing their identifiers and platform configuration. Configure signing credentials in the platform consoles and protected CI secrets before store distribution.
