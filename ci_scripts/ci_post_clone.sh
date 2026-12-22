#!/bin/sh
set -e

echo "Installing CocoaPods dependencies for Xcode Cloud"
cd "$CI_PRIMARY_REPOSITORY_PATH/ios/App"
pod install
