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
const isRoad = (tile: Tile) => tile === "o" || tile === "B";

function TileView({ tile, x, y, row, above, below }: { tile: Tile; x: number; y: number; row: string; above: string; below: string }) {
  const sprite = tile === "m" ? (odd(x, y) ? SPRITE.rock : undefined) : SPRITE_FOR[tile];
  const over = tile === "f" ? 10 : tile === "b" ? -3 : 2;
  const road = tile === "o" ? {
    north: y > 0 && isRoad((above[x] ?? " ") as Tile),
    east: x < N - 1 && isRoad((row[x + 1] ?? " ") as Tile),
    south: y < N - 1 && isRoad((below[x] ?? " ") as Tile),
    west: x > 0 && isRoad((row[x - 1] ?? " ") as Tile),
  } : null;
  const roadArm = { position: "absolute" as const, backgroundColor: ROAD_LINE, opacity: 0.58 };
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
            transform: [{ rotate: tile === "b" ? "0deg" : `${(((x * 31 + y * 17) >>> 0) % 4) * 90}deg` }],
          }}
        />
      ) : null}
      {tile === "s" ? (
        <View style={{ position: "absolute", left: TILE / 2 - 9, top: TILE / 2 - 9, width: 18, height: 18, borderRadius: 9, backgroundColor: STUMP_RING, borderWidth: 3, borderColor: STUMP }} />
      ) : null}
      {road ? (
        <>
          <View style={[roadArm, { left: TILE / 2 - 3, top: road.north ? 0 : TILE / 2 - 3, width: 6, height: road.north ? TILE / 2 + 3 : 6 }]} />
          <View style={[roadArm, { right: road.east ? 0 : TILE / 2 - 3, top: TILE / 2 - 3, width: road.east ? TILE / 2 + 3 : 6, height: 6 }]} />
          <View style={[roadArm, { left: TILE / 2 - 3, bottom: road.south ? 0 : TILE / 2 - 3, width: 6, height: road.south ? TILE / 2 + 3 : 6 }]} />
          <View style={[roadArm, { left: road.west ? 0 : TILE / 2 - 3, top: TILE / 2 - 3, width: road.west ? TILE / 2 + 3 : 6, height: 6 }]} />
          <View style={{ position: "absolute", left: TILE / 2 - 4, top: TILE / 2 - 4, width: 8, height: 8, backgroundColor: ROAD_LINE, opacity: 0.72, borderRadius: 2 }} />
        </>
      ) : null}
      {tile === "t" ? (
        <>
          <View style={{ position: "absolute", left: TILE / 2 - 12, top: TILE / 2 - 10, width: 24, height: 20, borderTopLeftRadius: 12, borderTopRightRadius: 12, borderBottomLeftRadius: 2, borderBottomRightRadius: 2, backgroundColor: "#8b8980", borderWidth: 2, borderColor: "#55585a" }} />
          <View style={{ position: "absolute", left: TILE / 2 - 8, top: TILE / 2 - 5, width: 16, height: 15, borderTopLeftRadius: 8, borderTopRightRadius: 8, backgroundColor: "#25292d" }} />
        </>
      ) : null}
      {tile === "B" ? (
        <>
          <View style={{ position: "absolute", left: 0, right: 0, top: 4, height: 4, backgroundColor: STUMP }} />
          <View style={{ position: "absolute", left: 0, right: 0, bottom: 4, height: 4, backgroundColor: STUMP }} />
        </>
      ) : null}
      {tile === "c" ? (
        <>
          <View style={{ position: "absolute", left: 5, right: 5, bottom: 5, height: 5, borderRadius: 3, backgroundColor: "#8b7957" }} />
          <View style={{ position: "absolute", left: 9, top: 12, width: TILE - 18, height: TILE - 21, borderRadius: 3, borderWidth: 2, borderColor: HUD.yellow, backgroundColor: HUD.panelSoft }} />
          <View style={{ position: "absolute", left: TILE / 2 - 9, top: 5, width: 18, height: 8, borderTopLeftRadius: 8, borderTopRightRadius: 8, backgroundColor: HUD.yellow }} />
          <View style={{ position: "absolute", right: 8, top: 3, width: 2, height: 13, backgroundColor: "#7b6847" }} />
          <View style={{ position: "absolute", right: 4, top: 3, width: 8, height: 6, backgroundColor: HUD.yellow }} />
        </>
      ) : null}
    </View>
  );
}

const Row = memo(function Row({ row, y, above, below }: { row: string; y: number; above: string; below: string }) {
  return (
    <View style={{ flexDirection: "row" }}>
      {row.split("").map((tile, x) => (
        <TileView key={x} tile={tile as Tile} x={x} y={y} row={row} above={above} below={below} />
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
        <Row key={y} row={row} y={y} above={rows[y - 1] ?? ""} below={rows[y + 1] ?? ""} />
      ))}
    </View>
  );
});
