import { expect, test } from "bun:test";

import { actionFor, applyWork, buyVehicle, JOB_PAY, newGame, upgradeVehicle } from "./engine";
import { step } from "./physics";
import { CHAPTERS, MACHINE_FOR } from "./story";
import { vehicle, VEHICLES } from "./vehicles";
import { countTiles, createWorld, getTile, N, setTile, SPAWN } from "./world";

test("the story has 20 chapters in 4 acts of 5", () => {
  expect(CHAPTERS.length).toBe(20);
  for (const act of [1, 2, 3, 4]) expect(CHAPTERS.filter((c) => c.act === act).length).toBe(5);
});

test("the old garage holds the tractor and the excavator", () => {
  expect(newGame().owned).toEqual(["tractor", "excavator"]);
});

test("the valley has enough forest, swamp and rock for the whole story", () => {
  const grid = createWorld();
  const need = (kind: string) =>
    CHAPTERS.reduce((sum, c) => sum + (c.objectives.find((o) => o.kind === kind)?.count ?? 0), 0);
  expect(countTiles(grid, "f")).toBeGreaterThanOrEqual(need("fell") * 2);
  expect(countTiles(grid, "w")).toBeGreaterThanOrEqual(need("dig") * 2);
  expect(countTiles(grid, "r")).toBeGreaterThanOrEqual(need("quarry") * 2);
  expect(getTile(grid, Math.floor(SPAWN.x), Math.floor(SPAWN.y))).toBe("g");
});

test("each machine does its own job", () => {
  expect(actionFor("tractor", "f", false)?.kind).toBe("fell");
  expect(actionFor("tractor", "r", false)).toBeNull();
  expect(actionFor("excavator", "w", false)?.kind).toBe("dig");
  expect(actionFor("bulldozer", "s", false)?.result).toBe("d");
  expect(actionFor("roller", "d", false)?.result).toBe("o");
  expect(actionFor("crane", "a", false)?.result).toBe("B");
  expect(actionFor("dump", "h", true)).toBeNull();
  expect(actionFor("dump", "c", false)).toBeNull();
  expect(actionFor("dump", "c", true)?.kind).toBe("haul");
});

test("felling three trees finishes chapter 1 and pays its reward", () => {
  let state = newGame();
  let felled = 0;
  for (let i = 0; i < N * N && felled < 3; i++) {
    const r = applyWork(state, "tractor", i % N, Math.floor(i / N));
    if (!r) continue;
    state = r.state;
    felled++;
    expect(r.completed).toBe(felled === 3);
  }
  expect(state.chapter).toBe(1);
  expect(state.coins).toBe(3 * JOB_PAY + CHAPTERS[0].reward);
  expect(state.counts).toEqual({});
});

test("a machine you do not own cannot work, and you cannot buy what you cannot afford", () => {
  const state = { ...newGame(), grid: setTile(createWorld(), 5, 5, "s") };
  expect(applyWork(state, "bulldozer", 5, 5)).toBeNull();
  expect(buyVehicle(state, "bulldozer")).toBeNull();
  const rich = buyVehicle({ ...state, coins: 300 }, "bulldozer");
  expect(rich?.coins).toBe(50);
  expect(rich?.owned).toContain("bulldozer");
  expect(upgradeVehicle({ ...state, coins: 199 }, "tractor")).toBeNull();
  expect(upgradeVehicle({ ...state, coins: 200 }, "tractor")?.upgrades.tractor).toBe(1);
});

test("story rewards always cover the next machine the story asks for", () => {
  let coins = 0;
  const owned = new Set(["tractor", "excavator"]);
  for (const chapter of CHAPTERS) {
    for (const o of chapter.objectives) {
      const id = MACHINE_FOR[o.kind];
      if (!owned.has(id)) {
        expect(coins).toBeGreaterThanOrEqual(vehicle(id).price);
        coins -= vehicle(id).price;
        owned.add(id);
      }
      coins += o.count * JOB_PAY;
    }
    coins += chapter.reward;
  }
  expect(owned.size).toBe(VEHICLES.length);
});

test("a machine speeds up under gas, stops at a tree and crawls in the swamp", () => {
  const open = "g".repeat(N * N);
  const tractor = vehicle("tractor");
  let body = { x: 15.5, y: 15.5, heading: 0, speed: 0, steer: 0 };
  for (let i = 0; i < 120; i++) body = step(body, { throttle: 1, steer: 0 }, tractor, 1, open, 1 / 60).body;
  expect(body.y).toBeLessThan(15.5);
  expect(body.speed).toBeGreaterThan(1);
  expect(body.speed).toBeLessThanOrEqual(tractor.maxSpeed);

  const wall = setTile(open, 15, 13, "f");
  let stuck = { x: 15.5, y: 15.5, heading: 0, speed: 0, steer: 0 };
  for (let i = 0; i < 300; i++) stuck = step(stuck, { throttle: 1, steer: 0 }, tractor, 1, wall, 1 / 60).body;
  expect(stuck.y).toBeGreaterThan(14);

  const bog = "w".repeat(N * N);
  let slow = { x: 15.5, y: 15.5, heading: 0, speed: 0, steer: 0 };
  for (let i = 0; i < 300; i++) slow = step(slow, { throttle: 1, steer: 0 }, tractor, 1, bog, 1 / 60).body;
  expect(slow.speed).toBeLessThan(tractor.maxSpeed * 0.4);
});
