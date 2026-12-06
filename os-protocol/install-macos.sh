#!/usr/bin/env bash
set -euo pipefail

# Registers the drivecentric:// URL scheme on macOS for native desktop apps.
# If your appointment app runs inside Chrome, you do NOT need this script—
# the extension's content script intercepts drivecentric:// clicks automatically.
#
# Usage:
#   chmod +x os-protocol/install-macos.sh
#   ./os-protocol/install-macos.sh <YOUR_CHROME_EXTENSION_ID>

EXT_ID="${1:-}"
if [[ -z "$EXT_ID" ]]; then
  echo "Usage: $0 <CHROME_EXTENSION_ID>"
  echo "Find your extension ID in chrome://extensions."
  exit 1
fi

APP_DIR="$HOME/Applications/DriveCentricLauncher.app"
mkdir -p "$HOME/Applications"
rm -rf "$APP_DIR"

TMP_SCRIPT="$(mktemp /tmp/dc-launcher.XXXXXX.applescript)"
trap 'rm -f "$TMP_SCRIPT"' EXIT

cat > "$TMP_SCRIPT" <<EOF
on open location this_URL
  set encodedUrl to do shell script "python3 -c 'import sys, urllib.parse; print(urllib.parse.quote(sys.argv[1], safe=\"\"))' " & quoted form of this_URL
  set targetUrl to "chrome-extension://${EXT_ID}/launcher.html?url=" & encodedUrl
  do shell script "open -a 'Google Chrome' " & quoted form of targetUrl
end open location
EOF

osacompile -o "$APP_DIR" "$TMP_SCRIPT"

PLIST="$APP_DIR/Contents/Info.plist"
/usr/libexec/PlistBuddy -c "Add :CFBundleIdentifier string com.drivecentric.deeplink.launcher" "$PLIST" 2>/dev/null || \
  /usr/libexec/PlistBuddy -c "Set :CFBundleIdentifier com.drivecentric.deeplink.launcher" "$PLIST"
/usr/libexec/PlistBuddy -c "Add :LSUIElement bool true" "$PLIST" 2>/dev/null || true
/usr/libexec/PlistBuddy -c "Add :CFBundleURLTypes array" "$PLIST" 2>/dev/null || true
/usr/libexec/PlistBuddy -c "Add :CFBundleURLTypes:0 dict" "$PLIST"
/usr/libexec/PlistBuddy -c "Add :CFBundleURLTypes:0:CFBundleURLName string DriveCentric Lead Protocol" "$PLIST"
/usr/libexec/PlistBuddy -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes array" "$PLIST"
/usr/libexec/PlistBuddy -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes:0 string drivecentric" "$PLIST"

LSREGISTER="/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister"
if [[ -x "$LSREGISTER" ]]; then
  "$LSREGISTER" -f "$APP_DIR"
fi

echo "Installed $APP_DIR and registered drivecentric:// for extension $EXT_ID."
echo "Test it with: open 'drivecentric://lead/11111111-1111-4111-8111-111111111111'"
