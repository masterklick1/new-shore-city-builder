import type { ClipId } from "./plan";

/** The WAV files in `assets/audio/`, bundled by Metro. */
export const CLIP_SOURCE: Record<ClipId, number> = {
  "tractor/engine_idle": require("../../assets/audio/tractor/engine_idle.wav"),
  "tractor/drive_accel": require("../../assets/audio/tractor/drive_accel.wav"),
  "tractor/rear_hydraulic": require("../../assets/audio/tractor/rear_hydraulic.wav"),
  "tractor/plowing": require("../../assets/audio/tractor/plowing.wav"),
  "excavator/engine_idle": require("../../assets/audio/excavator/engine_idle.wav"),
  "excavator/boom_hydraulics": require("../../assets/audio/excavator/boom_hydraulics.wav"),
  "excavator/bucket_digging": require("../../assets/audio/excavator/bucket_digging.wav"),
  "excavator/cab_rotate": require("../../assets/audio/excavator/cab_rotate.wav"),
  "bulldozer/engine_idle": require("../../assets/audio/bulldozer/engine_idle.wav"),
  "bulldozer/steel_tracks": require("../../assets/audio/bulldozer/steel_tracks.wav"),
  "bulldozer/blade_lift_lower": require("../../assets/audio/bulldozer/blade_lift_lower.wav"),
  "bulldozer/pushing_soil": require("../../assets/audio/bulldozer/pushing_soil.wav"),
  "crane/engine_idle": require("../../assets/audio/crane/engine_idle.wav"),
  "crane/hydraulics": require("../../assets/audio/crane/hydraulics.wav"),
  "crane/winch": require("../../assets/audio/crane/winch.wav"),
  "crane/load_lift_lower": require("../../assets/audio/crane/load_lift_lower.wav"),
  "dump_truck/engine_idle": require("../../assets/audio/dump_truck/engine_idle.wav"),
  "dump_truck/drive_brake": require("../../assets/audio/dump_truck/drive_brake.wav"),
  "dump_truck/bed_lift": require("../../assets/audio/dump_truck/bed_lift.wav"),
  "dump_truck/dump_gravel": require("../../assets/audio/dump_truck/dump_gravel.wav"),
  "road_roller/engine_idle": require("../../assets/audio/road_roller/engine_idle.wav"),
  "road_roller/drum_rolling": require("../../assets/audio/road_roller/drum_rolling.wav"),
  "road_roller/vibration_compact": require("../../assets/audio/road_roller/vibration_compact.wav"),
};
