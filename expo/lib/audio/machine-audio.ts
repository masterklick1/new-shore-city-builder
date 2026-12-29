import { requireOptionalNativeModule } from "expo";
import { Asset } from "expo-asset";
import type * as ExpoAudioModule from "expo-audio";
import { AppState, Platform, type NativeEventSubscription } from "react-native";

import type { ActionKind } from "../game/engine";
import type { VehicleId } from "../game/vehicles";
import { MACHINE_SOUNDS, machineClips, mix, workSounds, type ClipId, type Mix, type WorkSounds } from "./plan";
import { getAudioSettings, subscribeAudioSettings } from "./settings";
import { CLIP_SOURCE } from "./sounds";

// A build made before expo-audio was added has no native module: the game then plays in silence instead of crashing.
const ExpoAudio: typeof ExpoAudioModule | null =
  Platform.OS === "web" || requireOptionalNativeModule("ExpoAudio") ? require("expo-audio") : null;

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
let webPlayers = new Map<ClipId, HTMLAudioElement>();
let webMachine: VehicleId | null = null;
let webWork: WorkSounds | null = null;
const pushed = new Map<Player, { volume: number; rate: number }>();

// A player can already be gone (released, or its page element removed): sound never breaks the game.

// Web Preview uses native HTMLAudioElement playback. This keeps play() directly inside
// the pointer gesture; Expo Audio's web bridge can lose browser user activation.
function webSelect(machine: VehicleId) {
  if (webMachine === machine && webPlayers.size) return;
  webPlayers.forEach((player) => { player.pause(); player.removeAttribute("src"); });
  webPlayers.clear();
  webWork = null;
  webMachine = machine;
  if (!unsubscribeSettings) {
    unsubscribeSettings = subscribeAudioSettings(() => {
      webApply();
      if (getAudioSettings().enabled && webWork) webRun(webPlayers.get(webWork.loop));
    });
  }
  const sounds = MACHINE_SOUNDS[machine];
  for (const clip of machineClips(machine)) {
    try {
      const asset = Asset.fromModule(CLIP_SOURCE[clip]);
      const player = new Audio(asset.uri);
      player.preload = "auto";
      player.volume = 0;
      if (clip === sounds.engine || clip === sounds.drive) player.loop = true;
      webPlayers.set(clip, player);
    } catch {}
  }
}

function webRun(player: HTMLAudioElement | undefined) {
  if (!player) return;
  // Called synchronously from a user gesture for the engine; never await before play().
  const result = player.play();
  void result.catch(() => {});
}

function webApply() {
  if (!webMachine) return;
  const settings = getAudioSettings();
  if (!settings.enabled) {
    webPlayers.forEach((player) => player.pause());
    return;
  }
  const sounds = MACHINE_SOUNDS[webMachine];
  const engine = webPlayers.get(sounds.engine);
  if (engine) {
    engine.volume = Math.min(1, Math.max(0, level.engineVolume * settings.volume));
    engine.playbackRate = level.engineRate;
    if (engine.paused) webRun(engine);
  }
  const drive = sounds.drive ? webPlayers.get(sounds.drive) : undefined;
  if (drive) {
    drive.volume = Math.min(1, Math.max(0, level.driveVolume * settings.volume));
    drive.playbackRate = level.driveRate;
    if (level.driveVolume > 0 && !webWork) { if (drive.paused) webRun(drive); }
    else drive.pause();
  }
  if (webWork) {
    for (const clip of [webWork.start, webWork.loop, webWork.end]) {
      if (clip) {
        const player = webPlayers.get(clip);
        if (player) player.volume = Math.min(1, webWork ? level.workVolume * settings.volume : 0);
      }
    }
  }
}

function webUnlock() {
  if (!webMachine || !getAudioSettings().enabled) return;
  const engine = webPlayers.get(MACHINE_SOUNDS[webMachine].engine);
  if (engine) {
    engine.volume = Math.min(1, Math.max(0, Math.max(level.engineVolume, 0.45) * getAudioSettings().volume));
    webRun(engine);
  }
  webApply();
}

function webDrive(speedRatio: number, throttle: number) {
  const now = Date.now();
  if (now - pushedAt < 80) return;
  pushedAt = now;
  level = mix(speedRatio, throttle, webWork !== null);
  webApply();
}

function webWorkStart(kind: ActionKind) {
  if (!webMachine) return;
  const sounds = workSounds(webMachine, kind);
  webWork = sounds;
  level = mix(0, 0, true);
  const loop = webPlayers.get(sounds.loop);
  if (loop) { loop.loop = true; loop.currentTime = 0; loop.volume = level.workVolume * getAudioSettings().volume; webRun(loop); }
  if (sounds.start) {
    const start = webPlayers.get(sounds.start);
    if (start) { start.currentTime = 0; start.volume = level.workVolume * getAudioSettings().volume; webRun(start); }
  }
  webApply();
}

function webWorkEnd() {
  if (!webWork) return;
  const finished = webWork;
  webWork = null;
  const loop = webPlayers.get(finished.loop);
  if (loop) loop.pause();
  if (finished.start) webPlayers.get(finished.start)?.pause();
  level = mix(0, 0, false);
  webApply();
  if (finished.end) {
    const end = webPlayers.get(finished.end);
    if (end) { end.currentTime = 0; end.volume = level.workVolume * getAudioSettings().volume; webRun(end); }
  }
}

function webRelease() {
  webPlayers.forEach((player) => { player.pause(); player.removeAttribute("src"); player.load(); });
  webPlayers.clear();
  webMachine = null;
  webWork = null;
  unsubscribeSettings?.();
  unsubscribeSettings = null;
}

const safe = (run: () => void) => {
  try {
    run();
  } catch {}
};

const audible = () => loaded !== null && !suspended && getAudioSettings().enabled;

function setLevel(player: Player | undefined, volume: number, rate: number) {
  if (!player) return;
  const before = pushed.get(player);
  const v = Math.min(1, Math.max(0, volume));
  if (!before || Math.abs(before.volume - v) > 0.01) safe(() => { player.volume = v; });
  // The pitch follows the revs, as an engine's does.
  if (!before || Math.abs(before.rate - rate) > 0.01) safe(() => { player.shouldCorrectPitch = false; player.setPlaybackRate(rate); });
  pushed.set(player, { volume: v, rate });
}

const run = (player: Player | undefined) => {
  if (player && !player.playing) safe(() => { void Promise.resolve(player.play()).catch(() => {}); });
};
const halt = (player: Player | undefined) => {
  if (player && player.playing) safe(() => player.pause());
};
const once = (player: Player | undefined) => {
  if (!player) return;
  safe(() => {
    player.seekTo(0).catch(() => {});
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
    if (Platform.OS === "web") { webSelect(machine); return; }
    if (!ExpoAudio) return;
    if (loaded?.machine === machine) return;
    unload();
    if (!modeSet) {
      modeSet = true;
      ExpoAudio.setAudioModeAsync({ playsInSilentMode: true, interruptionMode: "mixWithOthers", shouldPlayInBackground: false }).catch(() => {});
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
    if (Platform.OS === "web") { webUnlock(); return; }
    if (!loaded || !getAudioSettings().enabled) return;
    const engine = loaded.players.get(MACHINE_SOUNDS[loaded.machine].engine);
    if (!engine) return;
    setLevel(engine, Math.max(level.engineVolume, 0.45) * getAudioSettings().volume, level.engineRate);
    run(engine);
    apply();
  },

  /** Called every frame with speed over top speed and the pedal; reaches the players about twelve times a second. */
  drive(speedRatio: number, throttle: number) {
    if (Platform.OS === "web") { webDrive(speedRatio, throttle); return; }
    if (!loaded) return;
    const now = Date.now();
    if (now - pushedAt < 80) return;
    pushedAt = now;
    level = mix(speedRatio, throttle, work !== null);
    apply();
  },

  /** The tool starts on a job. */
  workStart(kind: ActionKind) {
    if (Platform.OS === "web") { webWorkStart(kind); return; }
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
    if (Platform.OS === "web") { webWorkEnd(); return; }
    if (!loaded || !work) return;
    const { players } = loaded;
    const finished = work;
    work = null;
    halt(players.get(finished.loop));
    if (finished.start) halt(players.get(finished.start));
    level = mix(0, 0, false);
    apply();
    if (audible() && finished.end) once(players.get(finished.end));
  },

  /** Leaving the cab: stops and frees everything. */
  release() {
    if (Platform.OS === "web") { webRelease(); return; }
    unload();
    appState?.remove();
    appState = null;
    unsubscribeSettings?.();
    unsubscribeSettings = null;
  },
};
