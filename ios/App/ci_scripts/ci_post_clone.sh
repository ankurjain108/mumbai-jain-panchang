#!/bin/sh
set -e

echo "Installing Node.js for Xcode Cloud"
if ! command -v node >/dev/null 2>&1; then
  HOMEBREW_NO_AUTO_UPDATE=1 brew install node
fi

echo "Node: $(node --version)"
echo "npm: $(npm --version)"

cd "$CI_PRIMARY_REPOSITORY_PATH"

echo "Installing JavaScript dependencies"
npm ci

echo "Building web app"
npm run build

echo "Syncing Capacitor iOS project"
npx cap sync ios

echo "Installing CocoaPods dependencies"
cd "$CI_PRIMARY_REPOSITORY_PATH/ios/App"
pod install

echo "Xcode Cloud post-clone setup complete"
