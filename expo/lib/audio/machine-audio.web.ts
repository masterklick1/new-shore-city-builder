import { Asset } from "expo-asset";
import type { ActionKind } from "../game/engine";
import type { VehicleId } from "../game/vehicles";
import { MACHINE_SOUNDS, machineClips, mix, workSounds, type ClipId, type Mix, type WorkSounds } from "./plan";
import { getAudioSettings, subscribeAudioSettings } from "./settings";
import { CLIP_SOURCE } from "./sounds";

let pushedAt = 0;
let level: Mix = mix(0, 0, false);
let webPlayers = new Map<ClipId, HTMLAudioElement>();
let webMachine: VehicleId | null = null;
let webWork: WorkSounds | null = null;
let webUnlocked = false;
let webLastUnlockAt = 0;
let autoplayBlocked = false;
let unsubscribeSettings: (() => void) | null = null;
let webVisibilityListener: (() => void) | null = null;
let webGestureListener: (() => void) | null = null;

// A player can already be gone (released, or its page element removed): sound never breaks the game.
// Web Preview uses native HTMLAudioElement playback. This keeps play() directly inside
// the pointer gesture; Expo Audio's web bridge can lose browser user activation.
function warnAudio(message: string, error?: unknown) {
  if (__DEV__) console.warn(`[machine-audio] ${message}`, error ?? "");
}
function webSelect(machine: VehicleId) {
  if (webMachine === machine && webPlayers.size) return;
  webPlayers.forEach((player) => { player.pause(); player.removeAttribute("src"); player.load(); });
  webPlayers.clear(); webWork = null; webMachine = machine; webUnlocked = false; autoplayBlocked = false; webLastUnlockAt = 0;
  if (!unsubscribeSettings) unsubscribeSettings = subscribeAudioSettings(() => {
    if (!getAudioSettings().enabled) webPlayers.forEach((player) => player.pause());
    else if (webUnlocked && !document.hidden) { webApply(); if (webWork) webRun(webPlayers.get(webWork.loop)); }
  });
  if (!webGestureListener) {
    const unlockFromGesture = () => webUnlock();
    document.addEventListener("pointerdown", unlockFromGesture, true);
    document.addEventListener("keydown", unlockFromGesture, true);
    webGestureListener = () => { document.removeEventListener("pointerdown", unlockFromGesture, true); document.removeEventListener("keydown", unlockFromGesture, true); };
  }
  if (!webVisibilityListener) {
    const onVisibility = () => { if (document.hidden) webPlayers.forEach((player) => player.pause()); else if (webUnlocked && getAudioSettings().enabled) webApply(); };
    document.addEventListener("visibilitychange", onVisibility);
    webVisibilityListener = () => document.removeEventListener("visibilitychange", onVisibility);
  }
  const sounds = MACHINE_SOUNDS[machine];
  for (const clip of machineClips(machine)) {
    try {
      const asset = Asset.fromModule(CLIP_SOURCE[clip]);
      const player = new Audio(asset.localUri ?? asset.uri);
      player.preload = "auto"; player.volume = 0;
      player.addEventListener("error", () => warnAudio(`WAV load failed: ${clip}`, player.error));
      if (clip === sounds.engine || clip === sounds.drive) player.loop = true;
      webPlayers.set(clip, player);
    } catch (error) { warnAudio(`Could not create audio player: ${clip}`, error); }
  }
}
function webRun(player: HTMLAudioElement | undefined) {
  if (!player || !webUnlocked || document.hidden || !getAudioSettings().enabled) return;
  try {
    void player.play().catch((error) => { autoplayBlocked = true; webUnlocked = false; warnAudio("Playback blocked; waiting for the next user gesture.", error); });
  } catch (error) { autoplayBlocked = true; webUnlocked = false; warnAudio("Playback failed.", error); }
}
function webApply() {
  if (!webMachine || !webUnlocked || document.hidden) return;
  const settings = getAudioSettings();
  if (!settings.enabled) { webPlayers.forEach((player) => player.pause()); return; }
  const sounds = MACHINE_SOUNDS[webMachine], engine = webPlayers.get(sounds.engine);
  if (engine) { engine.volume = Math.min(1, Math.max(0, level.engineVolume * settings.volume)); engine.playbackRate = level.engineRate; if (engine.paused) webRun(engine); }
  const drive = sounds.drive ? webPlayers.get(sounds.drive) : undefined;
  if (drive) {
    drive.volume = Math.min(1, Math.max(0, level.driveVolume * settings.volume)); drive.playbackRate = level.driveRate;
    if (level.driveVolume > 0 && !webWork) { if (drive.paused) webRun(drive); } else drive.pause();
  }
  if (webWork) for (const clip of [webWork.start, webWork.loop, webWork.end]) if (clip) {
    const player = webPlayers.get(clip); if (player) player.volume = Math.min(1, level.workVolume * settings.volume);
  }
}
function webUnlock() {
  if (!webMachine || !getAudioSettings().enabled || document.hidden) return;
  const now = Date.now();
  if (now - webLastUnlockAt < 120) return;
  webLastUnlockAt = now;
  const engine = webPlayers.get(MACHINE_SOUNDS[webMachine].engine);
  if (!engine) { warnAudio("Engine clip is missing; check bundled WAV assets."); return; }
  try {
    engine.volume = Math.min(1, Math.max(0.45, level.engineVolume) * getAudioSettings().volume);
    const enginePlay = engine.play();
    webUnlocked = true;
    autoplayBlocked = false;
    // Warm every other clip synchronously in this same user gesture.
    for (const [clip, player] of webPlayers) {
      if (player === engine) continue;
      const wasMuted = player.muted;
      player.muted = true;
      try {
        const warm = player.play();
        void warm.then(() => {
          player.pause();
          try { player.currentTime = 0; } catch {}
          player.muted = wasMuted;
        }).catch((error) => {
          player.muted = wasMuted;
          warnAudio(`Could not unlock clip: ${clip}`, error);
        });
      } catch (error) {
        player.muted = wasMuted;
        warnAudio(`Could not unlock clip: ${clip}`, error);
      }
    }
    void enginePlay.catch((error) => {
      webUnlocked = false;
      autoplayBlocked = true;
      warnAudio("Engine playback was blocked; tap again to enable sound.", error);
    });
    webApply();
  } catch (error) {
    webUnlocked = false;
    autoplayBlocked = true;
    warnAudio("Engine playback failed.", error);
  }
}
function webDrive(speedRatio: number, throttle: number) {
  const now = Date.now(); if (now - pushedAt < 80) return; pushedAt = now;
  level = mix(speedRatio, throttle, webWork !== null);
  if (webUnlocked && !autoplayBlocked) webApply();
}
function webWorkStart(kind: ActionKind) {
  if (!webMachine) return;
  const sounds = workSounds(webMachine, kind); webWork = sounds; level = mix(0, 0, true);
  if (!webUnlocked || !getAudioSettings().enabled) return;
  const loop = webPlayers.get(sounds.loop);
  if (loop) { loop.loop = true; try { if (loop.readyState >= HTMLMediaElement.HAVE_METADATA) loop.currentTime = 0; } catch {} loop.volume = level.workVolume * getAudioSettings().volume; webRun(loop); }
  if (sounds.start) { const player = webPlayers.get(sounds.start); if (player) { try { if (player.readyState >= HTMLMediaElement.HAVE_METADATA) player.currentTime = 0; } catch {} player.volume = level.workVolume * getAudioSettings().volume; webRun(player); } }
  webApply();
}
function webWorkEnd() {
  if (!webWork) return;
  const finished = webWork; webWork = null;
  // Stop repeating, but let the current work-sound pass finish instead of cutting it off
  // when the short gameplay timer completes. One-shot start clips also finish naturally.
  const loopPlayer = webPlayers.get(finished.loop);
  if (loopPlayer) loopPlayer.loop = false;
  level = mix(0, 0, false); webApply();
  if (webUnlocked && finished.end) { const player = webPlayers.get(finished.end); if (player) { try { if (player.readyState >= HTMLMediaElement.HAVE_METADATA) player.currentTime = 0; } catch {} player.volume = level.workVolume * getAudioSettings().volume; webRun(player); } }
}
function webRelease() {
  webPlayers.forEach((player) => { player.pause(); player.removeAttribute("src"); player.load(); });
  webPlayers.clear(); webMachine = null; webWork = null; webUnlocked = false; autoplayBlocked = false;
  webVisibilityListener?.(); webVisibilityListener = null; webGestureListener?.(); webGestureListener = null;
  unsubscribeSettings?.(); unsubscribeSettings = null;
}

export const machineAudio = {
  select: webSelect,
  unlock: webUnlock,
  drive: webDrive,
  workStart: webWorkStart,
  workEnd: webWorkEnd,
  release: webRelease,
};
