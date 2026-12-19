#!/usr/bin/env bash
# Cài APK lên emulator, mở app và in log khởi động (dùng trong .github/workflows/emulator-smoke.yml).
set -u
APK=$(ls android/app/build/outputs/apk/release/*.apk | head -1)
PKG=com.example.naturepuzzle
adb install -r "$APK"
adb logcat -c
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1
sleep 40
echo "===== PID ====="
adb shell pidof "$PKG" || echo "APP NOT RUNNING (crashed or exited)"
echo "===== CRASH / ERROR LOG ====="
adb logcat -d -v brief | grep -E "AndroidRuntime|FATAL|ReactNativeJS|ReactNative|Expo|PlayGames|Ads|libc|DEBUG|SoLoader|Reanimated|Worklets|Skia|System.err" | tail -300
echo "===== FULL LOG TAIL ====="
adb logcat -d -v brief | tail -150
echo "===== SCREEN TEXT ====="
adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 &&
  adb shell cat /sdcard/ui.xml | grep -oE '(text|content-desc)="[^"]+"' | sort -u | head -60
adb exec-out screencap -p > smoke.png || true
exit 0
