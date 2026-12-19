import { create } from 'zustand';
import { Audio, InterruptionModeIOS, InterruptionModeAndroid } from 'expo-av';
import type { AudioLesson } from '../lib/api';
import { audioApi } from '../lib/api';
import { getDownloadedAudio } from '../lib/db';

/**
 * Global audio player built on expo-av with a module-level Sound singleton so
 * playback continues across screens (persistent mini-player -> full player).
 */

export type PlayerTrack = AudioLesson & { resolvedUri?: string };

type SleepTimerState = { minutes: number | null; endsAt: number | null };

type PlayerState = {
  track: PlayerTrack | null;
  playing: boolean;
  positionMillis: number;
  durationMillis: number;
  loading: boolean;
  error: string | null;
  sleepTimer: SleepTimerState;
  playTrack: (lesson: AudioLesson) => Promise<void>;
  toggle: () => Promise<void>;
  seekBy: (deltaSeconds: number) => Promise<void>;
  seekTo: (seconds: number) => Promise<void>;
  startSleepTimer: (minutes: number | null) => void;
  tickSleepTimer: () => void;
  stop: () => Promise<void>;
};

let sound: Audio.Sound | null = null;
let sleepTimeout: ReturnType<typeof setTimeout> | null = null;
let audioModeReady = false;

async function ensureAudioMode() {
  if (audioModeReady) return;
  try {
    await Audio.setAudioModeAsync({
      staysActiveInBackground: true,
      playsInSilentModeIOS: true,
      shouldDuckAndroid: true,
      interruptionModeIOS: InterruptionModeIOS.DoNotMix,
      interruptionModeAndroid: InterruptionModeAndroid.DoNotMix,
    });
    audioModeReady = true;
  } catch {
    // web: Audio mode is unsupported - playback still works.
    audioModeReady = true;
  }
}

async function unloadCurrent() {
  if (sound) {
    try {
      await sound.unloadAsync();
    } catch {
      // already unloaded
    }
    sound.setOnPlaybackStatusUpdate(null);
    sound = null;
  }
}

async function resolveUri(lesson: AudioLesson): Promise<string | null> {
  // 1) downloaded copy (offline playback)
  try {
    const downloaded = await getDownloadedAudio(lesson.id);
    if (downloaded?.local_uri) return downloaded.local_uri;
  } catch {
    // db unavailable (e.g. web) - fall through
  }
  // 2) backend-signed streaming URL
  try {
    const { url } = await audioApi.streamUrl(lesson.id);
    return url;
  } catch {
    return null;
  }
}

export const usePlayer = create<PlayerState>((set, get) => ({
  track: null,
  playing: false,
  positionMillis: 0,
  durationMillis: 0,
  loading: false,
  error: null,
  sleepTimer: { minutes: null, endsAt: null },

  playTrack: async (lesson) => {
    set({ loading: true, error: null, track: { ...lesson } });
    try {
      await ensureAudioMode();
      await unloadCurrent();
      const uri = await resolveUri(lesson);
      if (!uri) {
        set({ loading: false, error: 'Audio not available. Check your tier and connection.' });
        return;
      }
      const { sound: newSound } = await Audio.Sound.createAsync(
        { uri },
        { shouldPlay: true, progressUpdateIntervalMillis: 500 },
        (status) => {
          if (!status.isLoaded) return;
          set({
            playing: Boolean(status.isPlaying),
            positionMillis: status.positionMillis ?? 0,
            durationMillis: status.durationMillis ?? 0,
          });
        }
      );
      sound = newSound;
      set({ loading: false, playing: true });
    } catch (err: any) {
      set({ loading: false, error: err?.message ?? 'Could not play this audio.' });
    }
  },

  toggle: async () => {
    if (!sound) {
      const track = get().track;
      if (track) await get().playTrack(track);
      return;
    }
    const status = await sound.getStatusAsync();
    if (status.isLoaded && status.isPlaying) {
      await sound.pauseAsync();
      set({ playing: false });
    } else if (status.isLoaded) {
      await sound.playAsync();
      set({ playing: true });
    }
  },

  seekBy: async (deltaSeconds) => {
    if (!sound) return;
    const status = await sound.getStatusAsync();
    if (!status.isLoaded) return;
    const target = Math.max(0, Math.min(status.durationMillis ?? 0, (status.positionMillis ?? 0) + deltaSeconds * 1000));
    await sound.setPositionAsync(target);
    set({ positionMillis: target });
  },

  seekTo: async (seconds) => {
    if (!sound) return;
    const target = Math.max(0, seconds * 1000);
    await sound.setPositionAsync(target);
    set({ positionMillis: target });
  },

  startSleepTimer: (minutes) => {
    if (sleepTimeout) {
      clearTimeout(sleepTimeout);
      sleepTimeout = null;
    }
    if (minutes === null) {
      set({ sleepTimer: { minutes: null, endsAt: null } });
      return;
    }
    const endsAt = Date.now() + minutes * 60 * 1000;
    set({ sleepTimer: { minutes, endsAt } });
    sleepTimeout = setTimeout(() => {
      const s = sound;
      if (s) {
        s.pauseAsync().catch(() => {});
      }
      set({ playing: false, sleepTimer: { minutes: null, endsAt: null } });
    }, minutes * 60 * 1000);
  },

  tickSleepTimer: () => {
    const { sleepTimer } = get();
    if (sleepTimer.endsAt && Date.now() >= sleepTimer.endsAt) {
      set({ sleepTimer: { minutes: null, endsAt: null } });
    }
  },

  stop: async () => {
    if (sleepTimeout) {
      clearTimeout(sleepTimeout);
      sleepTimeout = null;
    }
    await unloadCurrent();
    set({ track: null, playing: false, positionMillis: 0, durationMillis: 0, sleepTimer: { minutes: null, endsAt: null } });
  },
}));
