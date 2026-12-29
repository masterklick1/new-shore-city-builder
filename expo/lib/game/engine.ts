import { CHAPTERS, type ObjectiveKind } from "./story";
import type { BuildingType } from "./building-catalog";
import { MAX_UPGRADE, upgradePrice, vehicle, type VehicleId } from "./vehicles";
import { createWorld, getTile, setTile, type Tile } from "./world";

export type ActionKind = ObjectiveKind | "load";

/** Coins earned for every finished job, whatever the chapter. */
export const JOB_PAY = 8;

export interface GameState {
  coins: number;
  /** Index into CHAPTERS; CHAPTERS.length means the story is finished and building is free. */
  chapter: number;
  counts: Partial<Record<ObjectiveKind, number>>;
  owned: VehicleId[];
  upgrades: Partial<Record<VehicleId, number>>;
  grid: string;
  /** The dump truck's bed is full. */
  loaded: boolean;
  buildingTypes: Partial<Record<string, BuildingType>>;
}

export function newGame(): GameState {
  return { coins: 0, chapter: 0, counts: {}, owned: ["tractor", "excavator"], upgrades: {}, grid: createWorld(), loaded: false, buildingTypes: {} };
}

/** What a machine can do to the tile in front of it, or null when there is no job for it there. */
export function actionFor(machine: VehicleId, tile: Tile, loaded: boolean): { kind: ActionKind; result: Tile } | null {
  switch (machine) {
    case "tractor":
      return tile === "f" ? { kind: "fell", result: "s" } : null;
    case "bulldozer":
      return tile === "s" || tile === "g" || tile === "h" ? { kind: "level", result: "d" } : null;
    case "excavator":
      if (tile === "w") return { kind: "dig", result: "h" };
      if (tile === "r") return { kind: "quarry", result: "h" };
      if (tile === "m") return { kind: "tunnel", result: "t" };
      return null;
    case "dump":
      if (tile === "h" && !loaded) return { kind: "load", result: "d" };
      if (tile === "c" && loaded) return { kind: "haul", result: "c" };
      return null;
    case "roller":
      return tile === "d" ? { kind: "pave", result: "o" } : null;
    case "crane":
      if (tile === "d") return { kind: "build", result: "b" };
      if (tile === "a") return { kind: "bridge", result: "B" };
      return null;
  }
}

export const isFreeMode = (state: GameState) => state.chapter >= CHAPTERS.length;

export function chapterDone(state: GameState): boolean {
  const chapter = CHAPTERS[state.chapter];
  if (!chapter) return false;
  return chapter.objectives.every((o) => (state.counts[o.kind] ?? 0) >= o.count);
}

/** Does the job on tile (x, y). Returns the new state, or null when the machine has nothing to do there. */
export function applyWork(state: GameState, machine: VehicleId, x: number, y: number, buildingType?: BuildingType) {
  if (!state.owned.includes(machine)) return null;
  const action = actionFor(machine, getTile(state.grid, x, y), state.loaded);
  if (!action) return null;

  const next: GameState = { ...state, grid: setTile(state.grid, x, y, action.result), coins: state.coins + JOB_PAY };
  if (action.kind === "build" && buildingType) next.buildingTypes = { ...state.buildingTypes, [String(y * 30 + x)]: buildingType };
  if (action.kind === "load") next.loaded = true;
  if (action.kind === "haul") next.loaded = false;

  const chapter = CHAPTERS[state.chapter];
  const objective = chapter?.objectives.find((o) => o.kind === action.kind);
  if (objective && action.kind !== "load") {
    const done = state.counts[action.kind] ?? 0;
    if (done < objective.count) next.counts = { ...state.counts, [action.kind]: done + 1 };
  }

  let completed = false;
  if (chapter && chapterDone(next)) {
    completed = true;
    next.coins += chapter.reward;
    next.chapter = state.chapter + 1;
    next.counts = {};
  }
  return { state: next, kind: action.kind, completed };
}

export function buyVehicle(state: GameState, id: VehicleId): GameState | null {
  const price = vehicle(id).price;
  if (state.owned.includes(id) || state.coins < price) return null;
  return { ...state, coins: state.coins - price, owned: [...state.owned, id] };
}

export function upgradeVehicle(state: GameState, id: VehicleId): GameState | null {
  const level = state.upgrades[id] ?? 0;
  if (!state.owned.includes(id) || level >= MAX_UPGRADE || state.coins < upgradePrice(level)) return null;
  return { ...state, coins: state.coins - upgradePrice(level), upgrades: { ...state.upgrades, [id]: level + 1 } };
}

/** Seconds one job takes with an engine at this level. */
export const workSeconds = (level: number) => 1.4 * (1 - 0.15 * level);
