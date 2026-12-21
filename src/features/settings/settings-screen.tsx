import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MenuButton } from '@/components/menu-button';
import { ScreenHeader } from '@/components/screen-header';
import { useRunningUpdateLabel } from '@/components/update-banner';
import { DEBUG_UNLOCK_ALL, IS_DEV_FLAVOR, PRIVACY_POLICY_URL } from '@/core/env';
import { changeLanguage, deviceLanguage } from '@/core/i18n';
import type { Language } from '@/core/i18n/language';
import { colors, MIN_TOUCH, radius, spacing, typography } from '@/core/theme';
import { useAppStore } from '@/data/appStore';
import { getServices } from '@/services';
import { applyAudioSettings } from '@/services/audio/AudioService';
import { syncNow } from '@/services/sync/cloudSync';

const STEP = 0.1;
const clamp01 = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 10) / 10;

/** Cài đặt (SPEC §6). Không có slider trong danh sách thư viện → dùng nút −/+ theo bước 10%. */
export function SettingsScreen() {
  const { t } = useTranslation();
  const settings = useAppStore((s) => s.settings);
  const update = useAppStore((s) => s.updateSettings);
  const { games, ads, audio } = getServices();
  const [signedIn, setSignedIn] = useState<boolean | null>(null);

  useEffect(() => {
    let alive = true;
    if (games.available) {
      games
        .isAuthenticated()
        .then((v) => alive && setSignedIn(v))
        .catch(() => alive && setSignedIn(false));
    }
    return () => {
      alive = false;
    };
  }, [games]);

  const set = (patch: Partial<typeof settings>) => {
    update(patch);
    applyAudioSettings(audio, { ...settings, ...patch });
  };

  const setLanguage = (lang: Language | null) => {
    update({ language: lang });
    void changeLanguage(lang ?? deviceLanguage());
  };

  const signIn = async () => {
    const ok = await games.signIn().catch(() => false);
    setSignedIn(ok);
    if (ok) void syncNow();
  };

  const version = Constants.expoConfig?.version ?? '1.0.0';
  const updateLabel = useRunningUpdateLabel();

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
      <ScreenHeader title={t('settings.title')} />
      <ScrollView contentContainerStyle={styles.content}>
        <Section title={t('settings.sound')}>
          <Stepper
            label={t('settings.music')}
            value={settings.musicVolume}
            onChange={(v) => set({ musicVolume: v })}
          />
          <Stepper
            label={t('settings.sfx')}
            value={settings.sfxVolume}
            onChange={(v) => {
              set({ sfxVolume: v });
              audio.playSfx('snap');
            }}
          />
          <View style={styles.line}>
            <Text style={styles.label}>{t('settings.haptics')}</Text>
            <Switch
              accessibilityLabel={t('settings.haptics')}
              value={settings.haptics}
              onValueChange={(v) => {
                set({ haptics: v });
                if (v) audio.haptic('light');
              }}
              trackColor={{ true: colors.primary, false: colors.border }}
            />
          </View>
        </Section>

        <Section title={t('settings.language')}>
          <View style={styles.chips}>
            <Chip
              label={t('settings.languageAuto')}
              active={settings.language === null}
              onPress={() => setLanguage(null)}
            />
            <Chip
              label={t('settings.languageVi')}
              active={settings.language === 'vi'}
              onPress={() => setLanguage('vi')}
            />
            <Chip
              label={t('settings.languageEn')}
              active={settings.language === 'en'}
              onPress={() => setLanguage('en')}
            />
          </View>
        </Section>

        <Section title={t('settings.playGames')}>
          {!games.available ? (
            <Text style={styles.muted}>{t('settings.unavailable')}</Text>
          ) : signedIn ? (
            <Text style={styles.muted}>✓ {t('settings.signedIn')}</Text>
          ) : (
            <MenuButton label={t('settings.signIn')} onPress={signIn} />
          )}
        </Section>

        <Section title={t('settings.privacyPolicy')}>
          {ads.isPrivacyOptionsRequired() ? (
            <MenuButton
              label={t('settings.adPrivacy')}
              onPress={() => void ads.showPrivacyOptions()}
            />
          ) : null}
          {PRIVACY_POLICY_URL ? (
            <MenuButton
              label={t('settings.privacyPolicy')}
              onPress={() => void WebBrowser.openBrowserAsync(PRIVACY_POLICY_URL)}
            />
          ) : null}
        </Section>

        <Section title={t('settings.credits')}>
          <Text style={styles.muted}>{t('settings.creditsText')}</Text>
          <Text style={styles.muted}>{t('settings.version', { version })}</Text>
          <Text style={styles.muted} testID="update-label">
            {updateLabel}
          </Text>
          {IS_DEV_FLAVOR ? (
            <Text style={styles.muted}>
              {t('settings.debugUnlock')}: {DEBUG_UNLOCK_ALL ? 'ON' : 'OFF'}
            </Text>
          ) : null}
        </Section>

        {IS_DEV_FLAVOR || Updates.channel === 'test' ? <SoundCheck /> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

/** Chỉ ở bản thử: tình trạng nhạc và nút phát thử, để chẩn đoán trên máy thật (D-028). */
function SoundCheck() {
  const { t } = useTranslation();
  const audio = getServices().audio;
  const [info, setInfo] = useState(() => audio.debugInfo());
  useEffect(() => {
    const id = setInterval(() => setInfo(audio.debugInfo()), 1000);
    return () => clearInterval(id);
  }, [audio]);
  return (
    <Section title={t('settings.soundCheck')}>
      <Text style={styles.muted} selectable testID="sound-info">
        {info}
      </Text>
      <MenuButton
        label={t('settings.testMusic')}
        onPress={() => {
          audio.stopMusic();
          audio.playMusic('menu');
        }}
      />
      <MenuButton label={t('settings.testSfx')} onPress={() => audio.playSfx('win')} />
      <MenuButton label={t('settings.testVibrate')} onPress={() => audio.haptic('success')} />
    </Section>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>
        {title}
      </Text>
      {children}
    </View>
  );
}

function Stepper({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  const pct = Math.round(value * 100);
  return (
    <View
      style={styles.line}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: pct }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) =>
        onChange(clamp01(value + (e.nativeEvent.actionName === 'increment' ? STEP : -STEP)))
      }>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.stepper}>
        <StepBtn glyph="−" onPress={() => onChange(clamp01(value - STEP))} disabled={value <= 0} />
        <Text style={styles.value}>{pct}%</Text>
        <StepBtn glyph="+" onPress={() => onChange(clamp01(value + STEP))} disabled={value >= 1} />
      </View>
    </View>
  );
}

function StepBtn({
  glyph,
  onPress,
  disabled,
}: {
  glyph: string;
  onPress: () => void;
  disabled: boolean;
}) {
  return (
    <Pressable
      importantForAccessibility="no"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.stepBtn, pressed && styles.pressed, disabled && styles.dim]}>
      <Text style={styles.stepGlyph}>{glyph}</Text>
    </Pressable>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: active }}
      onPress={onPress}
      style={[styles.chip, active && styles.chipActive]}>
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, gap: spacing.lg },
  section: {
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  sectionTitle: { ...typography.button, color: colors.text },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: MIN_TOUCH,
  },
  label: { ...typography.body, color: colors.text },
  muted: { ...typography.body, color: colors.textMuted },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  stepBtn: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepGlyph: { fontSize: 24, color: colors.text, fontWeight: '700' },
  value: {
    ...typography.button,
    color: colors.text,
    minWidth: 52,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  pressed: { opacity: 0.7 },
  dim: { opacity: 0.35 },
  chips: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  chip: {
    minHeight: MIN_TOUCH,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...typography.body, color: colors.text },
  chipTextActive: { color: colors.onPrimary, fontWeight: '700' },
});
