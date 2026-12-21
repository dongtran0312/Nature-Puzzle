import type { AudioService } from './AudioService';

export class NoopAudioService implements AudioService {
  playMusic(): void {}
  stopMusic(): void {}
  playSfx(): void {}
  haptic(): void {}
  setMusicVolume(): void {}
  setSfxVolume(): void {}
  setHapticsEnabled(): void {}
  onAppBackground(): void {}
  onAppForeground(): void {}
  debugInfo(): string {
    return 'noop';
  }
}
