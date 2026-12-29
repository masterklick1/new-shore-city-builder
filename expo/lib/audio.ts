import { Asset } from "expo-asset";
import { Platform } from "react-native";
import type { ActionKind } from "@/lib/game/engine";
import type { VehicleId } from "@/lib/game/vehicles";

type SoundSet = { engine: number; actions: Partial<Record<ActionKind, number>> };

const SOUNDS: Record<VehicleId, SoundSet> = {
  tractor: {
    engine: require("@/assets/audio/tractor/engine_idle.wav"),
    actions: { fell: require("@/assets/audio/tractor/drive_accel.wav") },
  },
  excavator: {
    engine: require("@/assets/audio/excavator/engine_idle.wav"),
    actions: {
      dig: require("@/assets/audio/excavator/bucket_digging.wav"),
      quarry: require("@/assets/audio/excavator/bucket_digging.wav"),
      tunnel: require("@/assets/audio/excavator/boom_hydraulics.wav"),
    },
  },
  bulldozer: {
    engine: require("@/assets/audio/bulldozer/engine_idle.wav"),
    actions: { level: require("@/assets/audio/bulldozer/pushing_soil.wav") },
  },
  dump: {
    engine: require("@/assets/audio/dump_truck/engine_idle.wav"),
    actions: {
      load: require("@/assets/audio/dump_truck/dump_gravel.wav"),
      haul: require("@/assets/audio/dump_truck/bed_lift.wav"),
    },
  },
  roller: {
    engine: require("@/assets/audio/road_roller/engine_idle.wav"),
    actions: { pave: require("@/assets/audio/road_roller/vibration_compact.wav") },
  },
  crane: {
    engine: require("@/assets/audio/crane/engine_idle.wav"),
    actions: {
      build: require("@/assets/audio/crane/winch.wav"),
      bridge: require("@/assets/audio/crane/load_lift_lower.wav"),
    },
  },
};

async function assetUri(source: number): Promise<string> {
  const asset = Asset.fromModule(source);
  await asset.downloadAsync();
  return asset.localUri ?? asset.uri;
}

/** Browser preview audio. Native playback will use the same sound map when the native audio adapter is added. */
export class MachineAudio {
  private engine: HTMLAudioElement | null = null;
  private action: HTMLAudioElement | null = null;
  private unlocked = false;
  private disposed = false;
  private readonly sounds: SoundSet;

  constructor(machine: VehicleId) {
    this.sounds = SOUNDS[machine];
  }

  async unlock() {
    if (Platform.OS !== "web" || this.disposed || this.unlocked) return;
    this.unlocked = true;
    try {
      const uri = await assetUri(this.sounds.engine);
      if (this.disposed) return;
      const player = new Audio(uri);
      player.loop = true;
      player.volume = 0.22;
      player.preload = "auto";
      this.engine = player;
      await player.play();
    } catch {
      this.unlocked = false;
      this.engine = null;
    }
  }

  setSpeed(speed: number) {
    if (!this.engine || this.engine.paused) return;
    this.engine.playbackRate = Math.max(0.88, Math.min(1.28, 0.88 + Math.max(0, speed) / 100 * 0.4));
    this.engine.volume = Math.min(0.32, 0.18 + Math.min(1, speed / 40) * 0.14);
  }

  async playAction(kind: ActionKind) {
    if (Platform.OS !== "web" || this.disposed) return;
    const source = this.sounds.actions[kind];
    if (!source) return;
    try {
      const uri = await assetUri(source);
      if (this.disposed) return;
      this.action?.pause();
      const player = new Audio(uri);
      player.volume = 0.65;
      this.action = player;
      await player.play();
    } catch {
      // A blocked or unavailable one-shot must never interrupt the game.
    }
  }

  stop() {
    this.disposed = true;
    this.engine?.pause();
    this.engine?.removeAttribute("src");
    this.action?.pause();
    this.action?.removeAttribute("src");
    this.engine = null;
    this.action = null;
  }
}
