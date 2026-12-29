import { requireOptionalNativeModule } from "expo";
import type * as ExpoAudioModule from "expo-audio";
import { AppState, type NativeEventSubscription } from "react-native";

import type { ActionKind } from "../game/engine";
import type { VehicleId } from "../game/vehicles";
import { MACHINE_SOUNDS, machineClips, mix, workSounds, type ClipId, type Mix, type WorkSounds } from "./plan";
import { getAudioSettings, subscribeAudioSettings } from "./settings";
import { CLIP_SOURCE } from "./sounds";

// A build made before expo-audio was added has no native module: the game then plays in silence instead of crashing.
const ExpoAudio: typeof ExpoAudioModule | null =
  requireOptionalNativeModule("ExpoAudio") ? require("expo-audio") : null;

type Player = ExpoAudioModule.AudioPlayer;

interface Loaded {
  machine: VehicleId;
  players: Map<ClipId, Player>;
}

let loaded: Loaded | null = null;
let work: WorkSounds | null = null;
let level: Mix = mix(0, 0, false);
let suspended = false;
let appState: NativeEventSubscription | null = null;
let unsubscribeSettings: (() => void) | null = null;
let modeSet = false;
let pushedAt = 0;
let nativeModuleWarningShown = false;
const pushed = new Map<Player, { volume: number; rate: number }>();

function warnAudio(message: string, error?: unknown) {
  if (__DEV__) console.warn(`[machine-audio] ${message}`, error ?? "");
}

const safe = (run: () => void, context = "Native audio operation") => {
  try { run(); } catch (error) { warnAudio(`${context} failed.`, error); }
};

const audible = () => loaded !== null && !suspended && getAudioSettings().enabled;

function setLevel(player: Player | undefined, volume: number, rate: number) {
  if (!player) return;
  const before = pushed.get(player);
  const v = Math.min(1, Math.max(0, volume));
  if (!before || Math.abs(before.volume - v) > 0.01) safe(() => { player.volume = v; }, "set volume");
  // The pitch follows the revs, as an engine's does.
  if (!before || Math.abs(before.rate - rate) > 0.01) safe(() => { if (player.isLoaded !== false) { player.shouldCorrectPitch = false; player.setPlaybackRate(rate); } }, "setPlaybackRate");
  pushed.set(player, { volume: v, rate });
}

const run = (player: Player | undefined) => {
  if (player && !player.playing) safe(() => { void Promise.resolve(player.play()).catch((error) => warnAudio("Native player.play() failed.", error)); }, "player.play");
};
const halt = (player: Player | undefined) => {
  if (player && player.playing) safe(() => player.pause());
};
const once = (player: Player | undefined) => {
  if (!player) return;
  safe(() => {
    player.seekTo(0).catch((error) => warnAudio("seekTo failed.", error));
    player.play();
  });
};

/** Makes every layer match the game: what plays, how loud, how fast. */
function apply() {
  if (!loaded) return;
  const { players, machine } = loaded;
  if (!audible()) {
    players.forEach((player) => halt(player));
    return;
  }
  const master = getAudioSettings().volume;
  const sounds = MACHINE_SOUNDS[machine];
  const engine = players.get(sounds.engine);
  setLevel(engine, level.engineVolume * master, level.engineRate);
  // Also restarts the engine a browser refused to play before the first tap.
  run(engine);

  const drive = sounds.drive ? players.get(sounds.drive) : undefined;
  if (drive) {
    setLevel(drive, level.driveVolume * master, level.driveRate);
    if (level.driveVolume > 0 && !work) run(drive);
    else halt(drive);
  }
  if (work) {
    for (const clip of [work.start, work.loop, work.end]) if (clip) setLevel(players.get(clip), level.workVolume * master, 1);
  }
}

function unload() {
  if (!loaded) return;
  loaded.players.forEach((player) => {
    safe(() => player.pause());
    safe(() => player.remove());
  });
  loaded = null;
  work = null;
  pushed.clear();
}

/**
 * The sound of the machine the player is driving. One machine is loaded at a time; `release` on the way out of the
 * cab frees every player, and the app going to the background pauses them.
 */
export const machineAudio = {
  /** Loads this machine's clips and starts its engine; the machine before it is stopped and freed. */
  select(machine: VehicleId) {
    if (!ExpoAudio) {
      if (!nativeModuleWarningShown) { nativeModuleWarningShown = true; warnAudio("ExpoAudio native module is unavailable. Rebuild the native app after installing expo-audio."); }
      return;
    }
    if (loaded?.machine === machine) return;
    unload();
    if (!modeSet) {
      modeSet = true;
      ExpoAudio.setAudioModeAsync({ playsInSilentMode: true, interruptionMode: "mixWithOthers", shouldPlayInBackground: false }).catch((error) => warnAudio("setAudioModeAsync failed.", error));
    }
    const players = new Map<ClipId, Player>();
    const sounds = MACHINE_SOUNDS[machine];
    for (const clip of machineClips(machine)) {
      try {
        const player = ExpoAudio.createAudioPlayer(CLIP_SOURCE[clip]);
        player.volume = 0;
        players.set(clip, player);
      } catch {}
    }
    for (const clip of [sounds.engine, sounds.drive]) {
      const player = clip ? players.get(clip) : undefined;
      if (player) safe(() => { player.loop = true; });
    }
    loaded = { machine, players };
    level = mix(0, 0, false);
    if (!appState) {
      suspended = AppState.currentState === "background" || AppState.currentState === "inactive";
      appState = AppState.addEventListener("change", (state) => {
        suspended = state !== "active";
        apply();
        if (!suspended && work) run(loaded?.players.get(work.loop));
      });
    }
    if (!unsubscribeSettings) {
      unsubscribeSettings = subscribeAudioSettings(() => {
        apply();
        if (audible() && work) run(loaded?.players.get(work.loop));
      });
    }
    apply();
  },

  /** Starts the engine directly inside a user gesture so browsers allow subsequent gameplay audio. */
  unlock() {
    if (!loaded || !getAudioSettings().enabled) return;
    const engine = loaded.players.get(MACHINE_SOUNDS[loaded.machine].engine);
    if (!engine) return;
    setLevel(engine, Math.max(level.engineVolume, 0.45) * getAudioSettings().volume, level.engineRate);
    run(engine);
    apply();
  },

  /** Called every frame with speed over top speed and the pedal; reaches the players about twelve times a second. */
  drive(speedRatio: number, throttle: number) {
    if (!loaded) return;
    const now = Date.now();
    if (now - pushedAt < 80) return;
    pushedAt = now;
    level = mix(speedRatio, throttle, work !== null);
    apply();
  },

  /** The tool starts on a job. */
  workStart(kind: ActionKind) {
    if (!loaded) return;
    const { players, machine } = loaded;
    work = workSounds(machine, kind);
    level = mix(0, 0, true);
    apply();
    if (!audible()) return;
    const loop = players.get(work.loop);
    if (loop) safe(() => { loop.loop = true; });
    once(loop);
    if (work.start) once(players.get(work.start));
  },

  /** The job is done: the working loop stops, and the closing clip plays out once. */
  workEnd() {
    if (!loaded || !work) return;
    const { players } = loaded;
    const finished = work;
    work = null;
    // Stop repeating the work loop, but let its current pass and the one-shot
    // start clip finish naturally instead of truncating both at job completion.
    const loopPlayer = players.get(finished.loop);
    if (loopPlayer) safe(() => { loopPlayer.loop = false; });
    level = mix(0, 0, false);
    apply();
    if (audible() && finished.end) once(players.get(finished.end));
  },

  /** Leaving the cab: stops and frees everything. */
  release() {
    unload();
    appState?.remove();
    appState = null;
    unsubscribeSettings?.();
    unsubscribeSettings = null;
  },
};
