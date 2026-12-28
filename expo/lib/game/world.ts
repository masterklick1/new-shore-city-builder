// The valley: a square grid of tiles stored as one string, one character per tile.
export const N = 30;

/**
 * g grass · f forest · s stumps · r boulders · w swamp · a river · m mountain · d levelled ground · o road ·
 * h heap of spoil or rubble · b building · B bridge · t tunnel · c the builders' camp (where trucks unload)
 */
export type Tile = "g" | "f" | "s" | "r" | "w" | "a" | "m" | "d" | "o" | "h" | "b" | "B" | "t" | "c";

export const CAMP = { x: 14, y: 13 } as const;
// Facing west, toward the forest edge where the first chapter starts.
export const SPAWN = { x: 15.5, y: 14.5, heading: -Math.PI / 2 } as const;

const noise = (x: number, y: number) => (((x * 73856093) ^ (y * 19349663)) >>> 0) % 100;

function tileAt(x: number, y: number): Tile {
  if (x === 0 || x === N - 1 || y === N - 1 || y < 3) return "m";
  const river = y < 16 ? 20 : 21;
  if (x === river || x === river + 1) return "a";
  if (x === CAMP.x && y === CAMP.y) return "c";
  if (Math.abs(x - CAMP.x) <= 2 && Math.abs(y - CAMP.y) <= 2) return "g";
  const n = noise(x, y);
  if (x <= 10 && y >= 4 && y <= 20) return n < 72 ? "f" : "g";
  if (y <= 7 && x >= 11 && x <= 19) return n < 55 ? "r" : "g";
  if (x >= 23 && y <= 9) return n < 35 ? "r" : "g";
  if (x >= 5 && x <= 16 && y >= 22 && y <= 27) return n < 75 ? "w" : "g";
  if (x < 20 && n < 5) return "f";
  if (n >= 95) return "r";
  return "g";
}

export function createWorld(): string {
  let grid = "";
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) grid += tileAt(x, y);
  return grid;
}

export function getTile(grid: string, x: number, y: number): Tile {
  if (x < 0 || y < 0 || x >= N || y >= N) return "m";
  return grid[y * N + x] as Tile;
}

export function setTile(grid: string, x: number, y: number, tile: Tile): string {
  const i = y * N + x;
  return grid.slice(0, i) + tile + grid.slice(i + 1);
}

const BLOCKING: ReadonlySet<Tile> = new Set<Tile>(["f", "r", "a", "m", "h", "b"]);
export const isBlocking = (tile: Tile) => BLOCKING.has(tile);

/** How fast a machine can go on a tile, as a share of its top speed. */
export function grip(tile: Tile): number {
  if (tile === "w") return 0.35;
  if (tile === "s") return 0.6;
  if (tile === "o" || tile === "B") return 1.25;
  if (tile === "g") return 0.85;
  return 1;
}

export function countTiles(grid: string, tile: Tile): number {
  let n = 0;
  for (const c of grid) if (c === tile) n++;
  return n;
}

const smooth = (t: number) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

/** The land before the ridges rise out of it: rolling ground, a flat low swamp in the south, and the river bed. */
function plainAt(x: number, y: number): number {
  const inSwamp = smooth((x - 4) / 1.5) * smooth((17.5 - x) / 1.5) * smooth((y - 21) / 1.5) * smooth((28.5 - y) / 1.5);
  const hills = 0.16 * (1 + Math.sin(x * 0.45) * Math.cos(y * 0.37)) + 0.07 * (1 + Math.sin(x * 0.9 + y * 0.6));
  const river = y < 16 ? 21 : 22;
  return hills * (1 - 0.85 * inSwamp) - 0.75 * smooth(1 - Math.abs(x - river) / 1.15);
}

/**
 * Height of the bare land at a point, in tiles: the plain with ridges rising at the map's edges. It depends on the
 * place only, never on what has been built there.
 */
export function heightAt(x: number, y: number): number {
  const ridge = Math.max(smooth((3.2 - y) / 3), smooth((1.2 - x) / 1.2), smooth((x - (N - 1.2)) / 1.2), smooth((y - (N - 1.2)) / 1.2));
  return plainAt(x, y) + 2.4 * ridge;
}

/** Floor of a tunnel bore: level with the plain, cut straight through the ridge above it. */
export const boreFloor = (x: number, y: number) => plainAt(x, y);

/** Height a machine stands at: the land, the deck of a bridge, or the floor of a tunnel bore. */
export function groundHeight(grid: string, x: number, y: number): number {
  const tile = getTile(grid, Math.floor(x), Math.floor(y));
  if (tile === "B") return 0.06;
  if (tile === "t") return boreFloor(x, y);
  return heightAt(x, y);
}

/** How firmly a tile holds a machine sideways: low values let it slide in a turn. */
export function sideGrip(tile: Tile): number {
  if (tile === "w") return 2.2;
  if (tile === "g" || tile === "s") return 5;
  if (tile === "o" || tile === "B") return 10;
  return 7;
}
