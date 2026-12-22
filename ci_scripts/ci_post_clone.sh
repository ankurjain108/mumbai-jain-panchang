#!/bin/sh
set -e

echo "Installing JavaScript dependencies for Xcode Cloud"
cd "$CI_PRIMARY_REPOSITORY_PATH"
npm ci

echo "Installing CocoaPods dependencies for Xcode Cloud"
cd "$CI_PRIMARY_REPOSITORY_PATH/ios/App"
pod install
