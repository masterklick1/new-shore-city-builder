import type { ActionKind } from "../game/engine";
import type { VehicleId } from "../game/vehicles";

/** The saved sound preferences, kept apart from the game save. */
export const AUDIO_KEY = "newshore.audio.v1";

export interface AudioSettings {
  enabled: boolean;
  /** 0..1 */
  volume: number;
}

export const DEFAULT_AUDIO: AudioSettings = { enabled: true, volume: 0.8 };
export const VOLUME_STEP = 0.2;

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** Reads what was stored under `AUDIO_KEY`; anything missing or broken falls back to the defaults. */
export function parseAudioSettings(raw: string | null | undefined): AudioSettings {
  if (!raw) return { ...DEFAULT_AUDIO };
  try {
    const stored = JSON.parse(raw) as Partial<AudioSettings> | null;
    return {
      enabled: typeof stored?.enabled === "boolean" ? stored.enabled : DEFAULT_AUDIO.enabled,
      volume: typeof stored?.volume === "number" && Number.isFinite(stored.volume) ? clamp01(stored.volume) : DEFAULT_AUDIO.volume,
    };
  } catch {
    return { ...DEFAULT_AUDIO };
  }
}

/** One step louder or quieter, kept inside 0..1. */
export const stepVolume = (volume: number, direction: 1 | -1) =>
  Math.round(clamp01(volume + direction * VOLUME_STEP) * 100) / 100;

export const CLIPS = [
  "tractor/engine_idle", "tractor/drive_accel", "tractor/rear_hydraulic", "tractor/plowing",
  "excavator/engine_idle", "excavator/boom_hydraulics", "excavator/bucket_digging", "excavator/cab_rotate",
  "bulldozer/engine_idle", "bulldozer/steel_tracks", "bulldozer/blade_lift_lower", "bulldozer/pushing_soil",
  "crane/engine_idle", "crane/hydraulics", "crane/winch", "crane/load_lift_lower",
  "dump_truck/engine_idle", "dump_truck/drive_brake", "dump_truck/bed_lift", "dump_truck/dump_gravel",
  "road_roller/engine_idle", "road_roller/drum_rolling", "road_roller/vibration_compact",
] as const;
export type ClipId = (typeof CLIPS)[number];

export interface WorkSounds {
  /** Played once as the tool starts to move. */
  start: ClipId | null;
  /** Repeats for as long as the job lasts. */
  loop: ClipId;
  /** Played once when the job is done. */
  end: ClipId | null;
}

export interface MachineSounds {
  engine: ClipId;
  /** Wheels, tracks or drum on the ground; machines without their own clip only rev the engine. */
  drive: ClipId | null;
}

export const MACHINE_SOUNDS: Record<VehicleId, MachineSounds> = {
  tractor: { engine: "tractor/engine_idle", drive: "tractor/drive_accel" },
  excavator: { engine: "excavator/engine_idle", drive: null },
  bulldozer: { engine: "bulldozer/engine_idle", drive: "bulldozer/steel_tracks" },
  crane: { engine: "crane/engine_idle", drive: null },
  dump: { engine: "dump_truck/engine_idle", drive: "dump_truck/drive_brake" },
  roller: { engine: "road_roller/engine_idle", drive: "road_roller/drum_rolling" },
};

/** What a machine's tool sounds like for the job in hand. */
export function workSounds(machine: VehicleId, kind: ActionKind): WorkSounds {
  switch (machine) {
    case "tractor":
      return { start: "tractor/rear_hydraulic", loop: "tractor/plowing", end: null };
    case "excavator":
      return { start: "excavator/boom_hydraulics", loop: "excavator/bucket_digging", end: "excavator/cab_rotate" };
    case "bulldozer":
      return { start: "bulldozer/blade_lift_lower", loop: "bulldozer/pushing_soil", end: null };
    case "crane":
      return { start: "crane/hydraulics", loop: "crane/winch", end: "crane/load_lift_lower" };
    case "dump":
      // Loading only pours soil in; unloading tips the bed first.
      return { start: kind === "load" ? null : "dump_truck/bed_lift", loop: "dump_truck/dump_gravel", end: null };
    case "roller":
      return { start: null, loop: "road_roller/vibration_compact", end: null };
  }
}

/** Every clip one machine can play: the files in its own folder. */
export function machineClips(machine: VehicleId): ClipId[] {
  const folder = MACHINE_SOUNDS[machine].engine.split("/")[0];
  return CLIPS.filter((clip) => clip.startsWith(`${folder}/`));
}

export interface Mix {
  engineVolume: number;
  engineRate: number;
  /** 0 means the ground clip is silent and can be paused. */
  driveVolume: number;
  driveRate: number;
  workVolume: number;
}

/**
 * How loud and how fast each layer plays, before the player's own volume.
 * `speedRatio` is speed over top speed, `throttle` is the pedal (-1..1).
 */
export function mix(speedRatio: number, throttle: number, working: boolean): Mix {
  const ratio = clamp01(Math.abs(speedRatio));
  const load = Math.max(ratio, Math.abs(throttle) * 0.6, working ? 0.7 : 0);
  return {
    engineVolume: 0.45 + 0.4 * load,
    engineRate: 1 + 0.35 * load,
    driveVolume: ratio < 0.04 ? 0 : 0.25 + 0.6 * ratio,
    driveRate: 0.85 + 0.3 * ratio,
    workVolume: 0.9,
  };
}
