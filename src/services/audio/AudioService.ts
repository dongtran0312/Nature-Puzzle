/** Âm thanh + rung (SPEC §9.1). Bản thật dùng expo-audio / expo-haptics ở giai đoạn 5. */
export type MusicTrack =
  | 'menu'
  | 'forest'
  | 'river'
  | 'mountain'
  | 'sea'
  | 'waterfall'
  | 'flowers'
  | 'desert'
  | 'snow'
  | 'cave'
  | 'aurora';

export type SfxName =
  'pickup' | 'snap' | 'drop' | 'rotate' | 'preview' | 'tick' | 'win' | 'lose' | 'unlock' | 'button';

export type HapticKind = 'light' | 'success' | 'warning';

export interface AudioService {
  /** Chuyển bài có fade 800ms. Gọi lại cùng bài thì không làm gì. */
  playMusic(track: MusicTrack): void;
  stopMusic(): void;
  playSfx(name: SfxName): void;
  haptic(kind: HapticKind): void;
  /** 0..1 */
  setMusicVolume(volume: number): void;
  /** 0..1 */
  setSfxVolume(volume: number): void;
  setHapticsEnabled(enabled: boolean): void;
  /** App vào nền → tắt nhạc; quay lại → tiếp tục. */
  onAppBackground(): void;
  onAppForeground(): void;
  /** Mô tả tình trạng nhạc, để chẩn đoán trên máy thật. */
  debugInfo(): string;
}

/** Áp dụng cài đặt âm thanh đã lưu lên một AudioService. */
export function applyAudioSettings(
  audio: AudioService,
  s: { musicVolume: number; sfxVolume: number; haptics: boolean },
): void {
  audio.setMusicVolume(s.musicVolume);
  audio.setSfxVolume(s.sfxVolume);
  audio.setHapticsEnabled(s.haptics);
}
