import type { VehicleId } from "./game/vehicles";

export const MACHINE_SPRITE: Record<VehicleId, number> = {
  tractor: require("../assets/game/tractor.png"),
  excavator: require("../assets/game/excavator.png"),
  bulldozer: require("../assets/game/bulldozer.png"),
  crane: require("../assets/game/crane.png"),
  dump: require("../assets/game/dump.png"),
  roller: require("../assets/game/roller.png"),
};

export const SPRITE = {
  tree: require("../assets/game/tree.png") as number,
  rock: require("../assets/game/rock.png") as number,
  house: require("../assets/game/house.png") as number,
  heap: require("../assets/game/heap.png") as number,
  valley: require("../assets/game/valley.jpg") as number,
};

/** The display face: condensed lettering as on a machine's nameplate. */
export const DISPLAY = "Oswald_600SemiBold";
export const DISPLAY_MEDIUM = "Oswald_500Medium";
