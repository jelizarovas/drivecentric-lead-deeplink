#!/usr/bin/env bash
set -euo pipefail

# Registers the drivecentric:// URL scheme on macOS for native desktop apps.
# If your external app runs inside Chrome, you do NOT need this script—
# the extension's content script intercepts drivecentric:// clicks automatically.
#
# Usage:
#   chmod +x os-protocol/install-macos.sh
#   ./os-protocol/install-macos.sh <CHROME_EXTENSION_ID> [CHROME_PROFILE_DIR]
#
# Example:
#   ./os-protocol/install-macos.sh abcdefghijklmnopqrstuvwxyzabcdef
#   ./os-protocol/install-macos.sh abcdefghijklmnopqrstuvwxyzabcdef "Profile 1"

EXT_ID="${1:-}"
PROFILE_DIR="${2:-}"

if [[ ! "$EXT_ID" =~ ^[a-p]{32}$ ]]; then
  echo "Usage: $0 <CHROME_EXTENSION_ID> [CHROME_PROFILE_DIR]"
  echo "CHROME_EXTENSION_ID must be the 32-character lowercase ID (a-p) shown in chrome://extensions."
  exit 1
fi

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

TMP_SCRIPT="$TMP_DIR/launcher.applescript"
STAGED_APP="$TMP_DIR/DriveCentricLauncher.app"
APP_DIR="$HOME/Applications/DriveCentricLauncher.app"

if [[ -n "$PROFILE_DIR" ]]; then
  if [[ ! "$PROFILE_DIR" =~ ^[A-Za-z0-9\ ._()-]{1,64}$ ]]; then
    echo "Error: CHROME_PROFILE_DIR contains unsupported characters."
    exit 1
  fi
  PROFILE_LINE="  set chromeArgs to \" --args \" & quoted form of \"--profile-directory=${PROFILE_DIR}\""
else
  PROFILE_LINE="  set chromeArgs to \"\""
fi

cat > "$TMP_SCRIPT" <<EOF
on open location this_URL
  if this_URL does not start with "drivecentric:" then return
  set encodedUrl to do shell script "/usr/bin/osascript -l JavaScript -e 'function run(argv) { return encodeURIComponent(argv[0]); }' -- " & quoted form of this_URL
  set targetUrl to "chrome-extension://${EXT_ID}/launcher.html?url=" & encodedUrl
${PROFILE_LINE}
  do shell script "open -a 'Google Chrome' " & quoted form of targetUrl & chromeArgs
end open location
EOF

osacompile -o "$STAGED_APP" "$TMP_SCRIPT"

PLIST="$STAGED_APP/Contents/Info.plist"
/usr/libexec/PlistBuddy -c "Add :CFBundleIdentifier string io.github.jelizarovas.drivecentric-lead-deeplink.launcher" "$PLIST" 2>/dev/null || \
  /usr/libexec/PlistBuddy -c "Set :CFBundleIdentifier io.github.jelizarovas.drivecentric-lead-deeplink.launcher" "$PLIST"
/usr/libexec/PlistBuddy -c "Add :LSUIElement bool true" "$PLIST" 2>/dev/null || true
/usr/libexec/PlistBuddy -c "Add :CFBundleURLTypes array" "$PLIST" 2>/dev/null || true
/usr/libexec/PlistBuddy -c "Add :CFBundleURLTypes:0 dict" "$PLIST"
/usr/libexec/PlistBuddy -c "Add :CFBundleURLTypes:0:CFBundleURLName string DriveCentric Lead Protocol" "$PLIST"
/usr/libexec/PlistBuddy -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes array" "$PLIST"
/usr/libexec/PlistBuddy -c "Add :CFBundleURLTypes:0:CFBundleURLSchemes:0 string drivecentric" "$PLIST"

# Re-sign ad-hoc after editing Info.plist so Apple Silicon Macs accept the bundle signature.
if command -v codesign >/dev/null 2>&1; then
  codesign --force --sign - "$STAGED_APP" >/dev/null 2>&1 || true
fi

mkdir -p "$HOME/Applications"
rm -rf "$APP_DIR"
mv "$STAGED_APP" "$APP_DIR"

LSREGISTER="/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister"
if [[ -x "$LSREGISTER" ]]; then
  "$LSREGISTER" -f "$APP_DIR"
fi

echo "Installed $APP_DIR and registered drivecentric:// for extension $EXT_ID."
echo "Test it with: open 'drivecentric://lead/11111111-1111-4111-8111-111111111111'"
