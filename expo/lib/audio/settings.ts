import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

import { AUDIO_KEY, DEFAULT_AUDIO, parseAudioSettings, type AudioSettings } from "./plan";

let current: AudioSettings = { ...DEFAULT_AUDIO };
// A choice made while storage is still being read wins over what was stored.
let touched = false;
const listeners = new Set<() => void>();

AsyncStorage.getItem(AUDIO_KEY)
  .then((raw) => {
    if (touched) return;
    current = parseAudioSettings(raw);
    listeners.forEach((listener) => listener());
  })
  .catch(() => {});

export const getAudioSettings = () => current;

export function subscribeAudioSettings(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setAudioSettings(patch: Partial<AudioSettings>) {
  touched = true;
  current = { ...current, ...patch };
  AsyncStorage.setItem(AUDIO_KEY, JSON.stringify(current)).catch(() => {});
  listeners.forEach((listener) => listener());
}

/** The sound preferences, re-rendering when they change. */
export const useAudioSettings = () => useSyncExternalStore(subscribeAudioSettings, getAudioSettings, getAudioSettings);
