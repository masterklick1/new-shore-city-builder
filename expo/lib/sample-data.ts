// A made-up game in progress, for store screenshots. A link with `lovable-sample-data=1` in its query turns it on
// and `lovable-sample-data=0` turns it off; it lives in memory only, so a restart turns it off, and nothing played
// while it is on touches the player's own saved game.
import { newGame, type GameState } from "./game/engine";
import type { VehicleId } from "./game/vehicles";
import { setTile, type Tile } from "./game/world";

export const SAMPLE_PARAM = "lovable-sample-data";

let on = false;

/** Reads the link's query value; anything but "1" or "0" leaves the mode as it is. */
export function readSampleParam(value: unknown): boolean {
  const flag = Array.isArray(value) ? value[0] : value;
  if (flag === "1") on = true;
  if (flag === "0") on = false;
  return on;
}

/** Chapter 6, "Draining the Swamp": a clearing, a camp with its first houses and a sawmill, two channels already dug. */
export function sampleGame(): GameState & { machine: VehicleId; pose: { x: number; y: number; heading: number } } {
  let grid = newGame().grid;
  const put = (tile: Tile, cells: [number, number][]) => {
    for (const [x, y] of cells) grid = setTile(grid, x, y, tile);
  };
  // The clearing west of the camp: stumps where the tractor felled, levelled plots where the bulldozer followed.
  for (let y = 11; y <= 16; y++) for (let x = 7; x <= 10; x++) grid = setTile(grid, x, y, (x + y) % 3 === 0 ? "s" : "d");
  put("d", [[11, 12], [11, 13], [11, 14], [11, 15], [12, 12], [12, 15], [13, 15], [14, 15], [15, 15], [16, 15]]);
  put("b", [[8, 12], [10, 12], [8, 15], [12, 11], [16, 12]]);
  put("o", [[12, 16], [12, 17], [12, 18], [12, 19], [12, 20]]);
  // The swamp's northern edge, with the first two channels dug and their spoil heaped beside the excavator.
  put("w", [[11, 22], [12, 22], [13, 22], [12, 23], [11, 23], [13, 23]]);
  put("h", [[10, 22], [14, 22]]);
  put("d", [[12, 21], [11, 21], [13, 21]]);
  return {
    ...newGame(),
    grid,
    chapter: 5,
    counts: { dig: 2 },
    coins: 640,
    owned: ["tractor", "excavator", "bulldozer", "crane"],
    upgrades: { tractor: 1 },
    machine: "excavator",
    pose: { x: 12.5, y: 21.4, heading: Math.PI },
  };
}
