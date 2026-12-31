import { AudioPlayer, createAudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';

import BLIP_ASSET from '../../assets/sounds/blip.wav';

let blipPlayer: AudioPlayer | null = null;

function getBlipPlayer(): AudioPlayer | null {
  if (!blipPlayer) {
    try {
      blipPlayer = createAudioPlayer(BLIP_ASSET);
    } catch {
      return null;
    }
  }
  return blipPlayer;
}

export function releaseSaveSound(): void {
  if (!blipPlayer) return;
  try {
    blipPlayer.release();
  } catch {
    // Ignore audio release errors
  } finally {
    blipPlayer = null;
  }
}

export function triggerKeyTap(hapticsEnabled: boolean): void {
  if (!hapticsEnabled) return;
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

export function triggerSaveFeedback(options: {
  sfxEnabled: boolean;
  hapticsEnabled: boolean;
}): void {
  if (options.hapticsEnabled) {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  }
  if (options.sfxEnabled) {
    try {
      const player = getBlipPlayer();
      if (player) {
        player
          .seekTo(0)
          .then(() => player.play())
          .catch(() => {});
      }
    } catch {
      // Ignore audio errors on devices/emulators without audio output
    }
  }
}
