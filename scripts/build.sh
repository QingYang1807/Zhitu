#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
APP="dist/枝图.app"
MAC="$APP/Contents/MacOS"
RES="$APP/Contents/Resources"
mkdir -p "$MAC" "$RES" build/Zhitu.iconset
if [[ ! -f build/Zhitu.icns || mac/icon.swift -nt build/Zhitu.icns ]]; then
  swift -module-cache-path "$PWD/build/module-cache" mac/icon.swift
  for size in 16 32 128 256 512; do
    sips -s format png -z "$size" "$size" build/base.png --out "build/Zhitu.iconset/icon_${size}x${size}.png" >/dev/null
    sips -s format png -z "$((size*2))" "$((size*2))" build/base.png --out "build/Zhitu.iconset/icon_${size}x${size}@2x.png" >/dev/null
  done
  iconutil -c icns build/Zhitu.iconset -o build/Zhitu.icns
fi
cp mac/Info.plist "$APP/Contents/"
cp build/Zhitu.icns "$RES/"
cp LICENSE NOTICE "$RES/"
ditto web "$RES/web"
swiftc -O -parse-as-library -swift-version 5 -module-cache-path "$PWD/build/module-cache" -target arm64-apple-macos14.0 -framework AppKit -framework WebKit mac/main.swift mac/Provider.swift -o "$MAC/Zhitu"
plutil -lint "$APP/Contents/Info.plist"
codesign --force --sign - --identifier local.qingyang.zhitu "$APP"
codesign --verify --strict --verbose=2 "$APP"
ditto -c -k --keepParent "$APP" dist/Zhitu-mac-arm64.zip
du -sh "$APP" dist/Zhitu-mac-arm64.zip
