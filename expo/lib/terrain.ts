import type { Tile } from "./game/world";

/** Pixels per tile on screen. */
export const TILE = 56;

// The valley's own daylight colors; the scene looks the same in the light and the dark appearance.
export const GROUND: Record<Tile, string> = {
  g: "#7fa05a",
  f: "#4f7a41",
  s: "#86a25e",
  r: "#8a9a6a",
  w: "#4f6f5c",
  a: "#3f86b0",
  m: "#6f7781",
  d: "#c7a877",
  o: "#575c62",
  h: "#c7a877",
  b: "#c7a877",
  B: "#9a7448",
  t: "#23272c",
  c: "#c7a877",
};
export const GRASS_ALT = "#789a55";
export const SWAMP_ALT = "#587a5f";
export const STUMP = "#7a5a38";
export const STUMP_RING = "#c9a36b";
export const ROAD_LINE = "#d9dcdf";

// Cab glass: graphite panels and white lettering over the scene.
export const HUD = {
  panel: "rgba(18,21,24,0.82)",
  panelSoft: "rgba(18,21,24,0.6)",
  ink: "#ffffff",
  inkSoft: "rgba(255,255,255,0.72)",
  track: "rgba(255,255,255,0.18)",
  yellow: "#f5b800",
  onYellow: "#17150c",
  shadow: "rgba(0,0,0,0.28)",
} as const;
