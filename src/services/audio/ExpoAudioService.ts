import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { Platform, Vibration } from 'react-native';

import type { AudioService, HapticKind, MusicTrack, SfxName } from './AudioService';

export const FADE_MS = 800;
const FADE_STEPS = 16;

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

  constructor(private readonly sources: Sources) {
    setAudioModeAsync({
      playsInSilentMode: false,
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
      p.loop = true;
      p.volume = 0;
      this.music = p;
      if (!this.background && this.musicVolume > 0) p.play();
      // Một số máy bỏ qua play() khi file chưa nạp xong: phát lại lúc nạp xong (D-027).
      if (!p.isLoaded) {
        const sub = p.addListener('playbackStatusUpdate', (st) => {
          if (!st.isLoaded) return;
          sub.remove();
          if (this.music === p && !p.playing && !this.background && this.musicVolume > 0) p.play();
        });
      }
      this.fade(p, 0, this.musicVolume);
    } catch (e) {
      console.warn('[audio] music', e);
    }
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
