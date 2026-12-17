#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
app="dist/枝图.app"
version="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' "$app/Contents/Info.plist")"
name="Zhitu-${version}-macOS-arm64.dmg"
stage="$(mktemp -d "$PWD/build/installer.XXXXXX")"
mountpoint="$(mktemp -d "$PWD/build/verify.XXXXXX")"
codesign --verify --strict --verbose=2 "$app"
ditto "$app" "$stage/枝图.app"
cp LICENSE NOTICE "$stage/"
ln -s /Applications "$stage/Applications"
hdiutil create -ov -fs HFS+ -srcfolder "$stage" -volname "枝图 $version" -format UDZO -imagekey zlib-level=9 "dist/$name"
hdiutil verify "dist/$name"
hdiutil attach -readonly -nobrowse -mountpoint "$mountpoint" "dist/$name"
trap 'hdiutil detach "$mountpoint"' EXIT
codesign --verify --strict --verbose=2 "$mountpoint/枝图.app"
test "$(readlink "$mountpoint/Applications")" = "/Applications"
for file in LICENSE NOTICE; do
  cmp "$file" "$mountpoint/$file"
  cmp "$file" "$mountpoint/枝图.app/Contents/Resources/$file"
done
diff -qr "$app" "$mountpoint/枝图.app"
hdiutil detach "$mountpoint"
trap - EXIT
cd dist
shasum -a 256 "$name" > "$name.sha256"
shasum -a 256 -c "$name.sha256"
ls -lh "$name"
cat "$name.sha256"
