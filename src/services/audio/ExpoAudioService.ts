import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { Platform, Vibration } from 'react-native';

import type { AudioService, HapticKind, MusicTrack, SfxName } from './AudioService';

export const FADE_MS = 800;
const FADE_STEPS = 16;
const WATCHDOG_MS = 2000;

/** Mẫu rung trên Android (ms): số = rung một lần; mảng = [chờ, rung, chờ, rung…]. */
export const VIBRATION: Record<HapticKind, number | number[]> = {
  light: 40,
  success: [0, 70, 80, 140],
  warning: [0, 150, 90, 150],
};

type Sources = { music: Record<MusicTrack, number>; sfx: Record<SfxName, number> };

/** Âm lượng ở bước `step`/`steps` khi fade từ `from` tới `to` (thuần, có test). */
export function fadeAt(from: number, to: number, step: number, steps: number): number {
  const k = Math.min(1, Math.max(0, step / steps));
  return from + (to - from) * k;
}

/**
 * Nhạc nền + hiệu ứng bằng expo-audio, rung bằng expo-haptics (SPEC §9.1).
 * Mọi lỗi native đều bị nuốt: thiếu âm thanh không bao giờ làm hỏng việc chơi.
 */
export class ExpoAudioService implements AudioService {
  private musicVolume = 0.6;
  private sfxVolume = 0.8;
  private hapticsOn = true;
  private track: MusicTrack | null = null;
  private music: AudioPlayer | null = null;
  private fading = new Map<AudioPlayer, ReturnType<typeof setInterval>>();
  private sfx = new Map<SfxName, AudioPlayer>();
  private background = false;
  private watchdog: ReturnType<typeof setInterval> | null = null;
  private musicStartedAt = 0;
  private restarts = 0;
  private lastError: string | null = null;

  constructor(private readonly sources: Sources) {
    setAudioModeAsync({
      // Android: false thì expo-audio chặn phát khi máy để rung/im lặng (D-028). Game phát theo âm lượng media.
      playsInSilentMode: true,
      shouldPlayInBackground: false,
      interruptionMode: 'mixWithOthers',
    }).catch(() => undefined);
  }

  playMusic(track: MusicTrack): void {
    if (track === this.track) return;
    this.track = track;
    const old = this.music;
    this.music = null;
    if (old) this.fade(old, old.volume, 0, () => this.dispose(old));
    try {
      const p = createAudioPlayer(this.sources.music[track]);
      this.music = p;
      this.musicStartedAt = Date.now();
      // Một số máy Android bỏ qua play() / volume / loop đặt trước khi file nạp xong (D-028):
      // đặt lại tất cả khi nạp xong, và có bộ canh định kỳ phát lại nếu nhạc lẽ ra phải chạy.
      const start = () => {
        if (this.music !== p) return;
        try {
          p.loop = true;
          if (!this.background && this.musicVolume > 0) {
            if (!p.playing) p.play();
            if (!this.fading.has(p)) this.fade(p, p.volume, this.musicVolume);
          }
        } catch (e) {
          this.noteError(e);
        }
      };
      p.loop = true;
      p.volume = 0;
      if (p.isLoaded) start();
      else {
        const sub = p.addListener('playbackStatusUpdate', (st) => {
          if (!st.isLoaded) return;
          sub.remove();
          start();
        });
        if (!this.background && this.musicVolume > 0) p.play();
      }
      this.ensureWatchdog();
    } catch (e) {
      this.noteError(e);
    }
  }

  /** Mỗi 2 giây: nhạc lẽ ra phải chạy mà đang dừng thì phát lại, âm lượng lệch thì chỉnh. */
  private ensureWatchdog() {
    if (this.watchdog) return;
    this.watchdog = setInterval(() => {
      const p = this.music;
      if (!p || this.background || this.musicVolume <= 0 || this.fading.has(p)) return;
      try {
        if (!p.isLoaded) return;
        if (!p.loop) p.loop = true;
        if (Math.abs(p.volume - this.musicVolume) > 0.01) p.volume = this.musicVolume;
        if (!p.playing) {
          this.restarts++;
          p.play();
        }
      } catch (e) {
        this.noteError(e);
      }
    }, WATCHDOG_MS);
  }

  private noteError(e: unknown) {
    this.lastError = e instanceof Error ? e.message : String(e);
    console.warn('[audio]', e);
  }

  /** Tình trạng nhạc để hiện trong Cài đặt (chẩn đoán trên máy thật). */
  debugInfo(): string {
    const p = this.music;
    const parts = [
      `track=${this.track ?? '-'}`,
      `vol=${this.musicVolume}`,
      `bg=${this.background ? 1 : 0}`,
    ];
    if (p) {
      try {
        parts.push(
          `loaded=${p.isLoaded ? 1 : 0}`,
          `playing=${p.playing ? 1 : 0}`,
          `pvol=${Math.round(p.volume * 100) / 100}`,
          `t=${Math.round(p.currentTime ?? 0)}/${Math.round(p.duration ?? 0)}s`,
        );
      } catch (e) {
        parts.push(`err=${String(e)}`);
      }
      parts.push(`age=${Math.round((Date.now() - this.musicStartedAt) / 1000)}s`);
    } else parts.push('player=none');
    parts.push(`restarts=${this.restarts}`);
    if (this.lastError) parts.push(`lastError=${this.lastError}`);
    return parts.join(' · ');
  }

  stopMusic(): void {
    const old = this.music;
    this.music = null;
    this.track = null;
    if (old) this.fade(old, old.volume, 0, () => this.dispose(old));
  }

  playSfx(name: SfxName): void {
    if (this.sfxVolume <= 0 || this.background) return;
    try {
      let p = this.sfx.get(name);
      if (!p) {
        p = createAudioPlayer(this.sources.sfx[name]);
        this.sfx.set(name, p);
      }
      p.volume = this.sfxVolume;
      void p.seekTo(0).catch(() => undefined);
      p.play();
    } catch (e) {
      console.warn('[audio] sfx', e);
    }
  }

  haptic(kind: HapticKind): void {
    if (!this.hapticsOn) return;
    // Android: rung bằng motor (rõ hơn "haptic feedback" hệ thống, vốn tắt trên nhiều máy).
    if (Platform.OS === 'android') {
      try {
        Vibration.vibrate(VIBRATION[kind]);
        return;
      } catch {
        // lùi về expo-haptics
      }
    }
    const run =
      kind === 'light'
        ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
        : Haptics.notificationAsync(
            kind === 'success'
              ? Haptics.NotificationFeedbackType.Success
              : Haptics.NotificationFeedbackType.Warning,
          );
    run.catch(() => undefined);
  }

  setMusicVolume(volume: number): void {
    this.musicVolume = volume;
    const p = this.music;
    if (!p || this.fading.has(p)) return;
    p.volume = volume;
    if (volume > 0 && !p.playing && !this.background) p.play();
    if (volume <= 0 && p.playing) p.pause();
  }

  setSfxVolume(volume: number): void {
    this.sfxVolume = volume;
  }

  setHapticsEnabled(enabled: boolean): void {
    this.hapticsOn = enabled;
  }

  onAppBackground(): void {
    this.background = true;
    try {
      this.music?.pause();
    } catch {
      // bỏ qua
    }
  }

  onAppForeground(): void {
    if (!this.background) return;
    this.background = false;
    try {
      if (this.music && this.musicVolume > 0) this.music.play();
    } catch {
      // bỏ qua
    }
  }

  private fade(p: AudioPlayer, from: number, to: number, done?: () => void) {
    const prev = this.fading.get(p);
    if (prev) clearInterval(prev);
    let step = 0;
    const id = setInterval(() => {
      step++;
      try {
        p.volume = fadeAt(from, to, step, FADE_STEPS);
      } catch {
        step = FADE_STEPS;
      }
      if (step >= FADE_STEPS) {
        clearInterval(id);
        this.fading.delete(p);
        done?.();
      }
    }, FADE_MS / FADE_STEPS);
    this.fading.set(p, id);
  }

  private dispose(p: AudioPlayer) {
    try {
      p.pause();
      p.remove();
    } catch {
      // bỏ qua
    }
  }
}
