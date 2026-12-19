#!/usr/bin/env bash
# Cài APK lên emulator, mở app, vào màn 1, bấm "Tự giải" và in log + chữ trên màn hình
# (dùng trong .github/workflows/emulator-smoke.yml).
set -u
APK=$(ls android/app/build/outputs/apk/release/*.apk | head -1)
PKG=com.anhbanmai.naturepuzzle

screen_text() {
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
  adb shell cat /sdcard/ui.xml > ui.xml
  grep -oE '(text|content-desc)="[^"]+"' ui.xml | sort -u | head -60
}

# Bấm vào phần tử có text/content-desc khớp (regex), dựa trên bounds trong ui.xml.
tap_text() {
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
  adb shell cat /sdcard/ui.xml > ui.xml
  local b
  b=$(python3 - "$1" <<'PY'
import re, sys
xml = open('ui.xml', encoding='utf-8', errors='ignore').read()
for node in re.findall(r'<node [^>]*>', xml):
    if any(re.search(sys.argv[1], v) for v in re.findall(r'(?:text|content-desc)="([^"]*)"', node)):
        x1, y1, x2, y2 = map(int, re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', node).groups())
        print((x1 + x2) // 2, (y1 + y2) // 2)
        break
PY
)
  if [ -n "$b" ]; then echo "tap '$1' at $b"; adb shell input tap $b; else echo "NOT FOUND: $1"; fi
}

check_alive() {
  echo "===== PID ($1) ====="
  adb shell pidof "$PKG" || echo "APP NOT RUNNING (crashed or exited)"
}

adb install -r "$APK"
adb logcat -c
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1
sleep 40
check_alive home
echo "===== SCREEN: HOME ====="
screen_text

tap_text '^(Continue|Chơi tiếp)$'
sleep 25
check_alive level1
echo "===== SCREEN: LEVEL 1 ====="
screen_text

tap_text '^(Auto-solve|Tự giải)$'
sleep 30
check_alive autosolve
echo "===== SCREEN: AFTER AUTO-SOLVE ====="
screen_text

echo "===== CRASH / ERROR LOG ====="
adb logcat -d -v brief | grep -E "AndroidRuntime|FATAL|ReactNativeJS|Expo|PlayGames|libc|DEBUG|Reanimated|Worklets|Skia|System.err" | tail -200
adb exec-out screencap -p > smoke.png || true
exit 0
