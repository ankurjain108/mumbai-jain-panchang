# iOS cloud build and TestFlight

This repository can build the Capacitor iOS app on a GitHub-hosted macOS runner. A local Mac is not required. The workflow is `.github/workflows/ios-testflight.yml`.

## Simulator verification

Every relevant pull request to `main`, and pushes to `main` or `mobile/capacitor-app`, run the app checks, generate the native iOS project, and build an unsigned iOS Simulator app. This verifies the iOS project can be generated and compiled; it is not installable on a physical iPhone.

## TestFlight upload prerequisites

A signed App Store archive uses Xcode automatic signing on GitHub's macOS runner. You do **not** need to export a `.p12` certificate or create/upload a provisioning profile: Xcode manages those signing assets for your team. You do need an App Store Connect Team API key with permission to manage signing, plus your Apple Developer Team ID. Create a **Team API key** in App Store Connect:

1. Open App Store Connect → Users and Access → Integrations → App Store Connect API.
2. Create a new Team Key. Give it a role with permission to upload builds and manage signing (Admin is the least ambiguous choice for the first setup).
3. Give the key the **Admin** role for the initial automated signing setup. Download the `.p8` private key immediately; Apple only allows the private key download once.
4. Record the **Key ID** and **Issuer ID** shown on that page.
5. Find the **Team ID** in Apple Developer → Account → Membership details.

Add these four repository Actions secrets under GitHub → repository → Settings → Secrets and variables → Actions:

| Secret | Value |
|---|---|
| `ASC_KEY_ID` | Key ID from the App Store Connect API key |
| `ASC_ISSUER_ID` | Issuer ID from the same page |
| `ASC_API_KEY_P8` | Base64-encoded contents of the downloaded `.p8` file |
| `APPLE_TEAM_ID` | Team ID from Apple Developer Membership details |

On Windows PowerShell, with the downloaded key file in the current folder, encode it without adding line breaks:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes(".\AuthKey_XXXXXXXXXX.p8")) | Set-Clipboard
```

Paste the clipboard contents as the value of `ASC_API_KEY_P8`. Never commit the private key to GitHub or paste it into a chat.

## Start the TestFlight upload

1. Open GitHub → Actions → **iOS Cloud Build and TestFlight**.
2. Click **Run workflow**.
3. Select branch `main`.
4. Set **Upload the signed archive to TestFlight** to true.
5. Start the workflow.

The workflow builds the app, asks Xcode to automatically create/use the App Store distribution signing assets for your Team, exports an IPA, and uploads it using Fastlane. App Store Connect then processes the build before it appears in TestFlight.

## App identity

- Display name: Jain Panchang
- App Store Connect record: Jain Panchang IN
- Bundle ID: `in.jainseed.jainpanchang`
- SKU: `JAINPANCHANG001`

The Bundle ID must remain identical in the Apple app record and the generated Capacitor iOS target.

## Important

The first successful simulator build does not prove device signing, notification permission behavior, or TestFlight processing. After the first upload, test on a physical iPhone: notification permission, 8 PM local notification schedule, city changes, sunrise/sunset formatting, sharing, calendar subscription links, safe areas, and app relaunch/resume behavior.
