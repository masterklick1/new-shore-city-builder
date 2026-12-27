import { Image } from "expo-image";
import { memo } from "react";
import { View } from "react-native";

import { N, type Tile } from "@/lib/game/world";
import { SPRITE } from "@/lib/sprites";
import { GRASS_ALT, GROUND, HUD, ROAD_LINE, STUMP, STUMP_RING, SWAMP_ALT, TILE } from "@/lib/terrain";

const odd = (x: number, y: number) => (((x * 73856093) ^ (y * 19349663)) >>> 0) % 3 === 0;

function ground(tile: Tile, x: number, y: number): string {
  if (tile === "g" && odd(x, y)) return GRASS_ALT;
  if (tile === "w" && odd(x, y)) return SWAMP_ALT;
  return GROUND[tile];
}

const SPRITE_FOR: Partial<Record<Tile, number>> = { f: SPRITE.tree, r: SPRITE.rock, h: SPRITE.heap, b: SPRITE.house };

function TileView({ tile, x, y }: { tile: Tile; x: number; y: number }) {
  const sprite = tile === "m" ? (odd(x, y) ? SPRITE.rock : undefined) : SPRITE_FOR[tile];
  // Trees and rocks spill over their tile a little, so the forest reads as a mass and not a checkerboard.
  const over = tile === "f" ? 10 : tile === "b" ? -3 : 2;
  return (
    <View style={{ width: TILE, height: TILE, backgroundColor: ground(tile, x, y) }}>
      {sprite ? (
        <Image
          source={sprite}
          contentFit="contain"
          style={{
            position: "absolute",
            left: -over,
            top: -over,
            width: TILE + over * 2,
            height: TILE + over * 2,
            // Quarter turns keep one painted sprite from repeating as a pattern.
            transform: [{ rotate: tile === "b" ? "0deg" : `${(((x * 31 + y * 17) >>> 0) % 4) * 90}deg` }],
          }}
        />
      ) : null}
      {tile === "s" ? (
        <View
          style={{
            position: "absolute",
            left: TILE / 2 - 9,
            top: TILE / 2 - 9,
            width: 18,
            height: 18,
            borderRadius: 9,
            backgroundColor: STUMP_RING,
            borderWidth: 3,
            borderColor: STUMP,
          }}
        />
      ) : null}
      {tile === "o" ? (
        <View style={{ position: "absolute", left: TILE / 2 - 1, top: 14, width: 2, height: TILE - 28, backgroundColor: ROAD_LINE, opacity: 0.5 }} />
      ) : null}
      {tile === "B" ? (
        <>
          <View style={{ position: "absolute", left: 0, right: 0, top: 4, height: 4, backgroundColor: STUMP }} />
          <View style={{ position: "absolute", left: 0, right: 0, bottom: 4, height: 4, backgroundColor: STUMP }} />
        </>
      ) : null}
      {tile === "c" ? (
        <View style={{ position: "absolute", left: 8, top: 8, right: 8, bottom: 8, borderRadius: 6, borderWidth: 3, borderColor: HUD.yellow, backgroundColor: HUD.panelSoft }} />
      ) : null}
    </View>
  );
}

const Row = memo(function Row({ row, y }: { row: string; y: number }) {
  return (
    <View style={{ flexDirection: "row" }}>
      {row.split("").map((tile, x) => (
        <TileView key={x} tile={tile as Tile} x={x} y={y} />
      ))}
    </View>
  );
});

/** The whole valley, one memoized row per line of tiles: a job repaints only the row it changed. */
export const ValleyMap = memo(function ValleyMap({ grid }: { grid: string }) {
  const rows: string[] = [];
  for (let y = 0; y < N; y++) rows.push(grid.slice(y * N, (y + 1) * N));
  return (
    <View style={{ width: N * TILE, height: N * TILE }}>
      {rows.map((row, y) => (
        <Row key={y} row={row} y={y} />
      ))}
    </View>
  );
});
