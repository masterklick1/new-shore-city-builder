import { expect, test } from "bun:test";

import { actionFor, applyWork, buyVehicle, JOB_PAY, newGame, upgradeVehicle } from "./engine";
import { step } from "./physics";
import { CHAPTERS, MACHINE_FOR } from "./story";
import { vehicle, VEHICLES } from "./vehicles";
import { countTiles, createWorld, getTile, groundHeight, heightAt, N, setTile, SPAWN } from "./world";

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

test("a machine slides wide in a fast turn, more on grass than on a road, and tracks hold better than tyres", () => {
  const slipAfterTurn = (tile: string, id: "tractor" | "bulldozer") => {
    const grid = tile.repeat(N * N);
    let body: Parameters<typeof step>[0] = { x: 15.5, y: 20.5, heading: 0, speed: 2, steer: 0 };
    let worst = 0;
    for (let i = 0; i < 40; i++) {
      body = step(body, { throttle: 1, steer: 1 }, vehicle(id), 1, grid, 1 / 60).body;
      worst = Math.max(worst, Math.abs(body.slip ?? 0));
    }
    return worst;
  };
  expect(slipAfterTurn("g", "tractor")).toBeGreaterThan(slipAfterTurn("o", "tractor"));
  expect(slipAfterTurn("o", "tractor")).toBeGreaterThan(0);
  expect(slipAfterTurn("g", "bulldozer")).toBeLessThan(slipAfterTurn("g", "tractor"));
});

test("a slope slows the climb and a machine left on it stays put", () => {
  // Open ground with the real relief: east of the river's middle the bank rises, so east is uphill and west is downhill.
  const grid = "d".repeat(N * N);
  const tractor = vehicle("tractor");
  const run = (heading: number) => {
    let body: Parameters<typeof step>[0] = { x: 21.7, y: 12.5, heading, speed: 0, steer: 0 };
    for (let i = 0; i < 12; i++) body = step(body, { throttle: 1, steer: 0 }, tractor, 1, grid, 1 / 60).body;
    return body.speed;
  };
  expect(run(Math.PI / 2)).toBeLessThan(run(-Math.PI / 2));

  let parked: Parameters<typeof step>[0] = { x: 12.5, y: 12.5, heading: 0, speed: 0, steer: 0 };
  for (let i = 0; i < 300; i++) parked = step(parked, { throttle: 0, steer: 0 }, tractor, 1, grid, 1 / 60).body;
  expect(parked.x).toBe(12.5);
  expect(parked.y).toBe(12.5);
});

test("hard braking dives the nose and a full dump truck is slower off the line", () => {
  const grid = "o".repeat(N * N);
  const dump = vehicle("dump");
  let body: Parameters<typeof step>[0] = { x: 12.5, y: 20.5, heading: 0, speed: 3, steer: 0 };
  const level = step(body, { throttle: 0, steer: 0 }, dump, 1, grid, 1 / 60).body.pitch ?? 0;
  let lowest = level;
  for (let i = 0; i < 20; i++) {
    body = step(body, { throttle: -1, steer: 0 }, dump, 1, grid, 1 / 60).body;
    lowest = Math.min(lowest, body.pitch ?? 0);
  }
  expect(lowest).toBeLessThan(level - 0.02);

  const launch = (laden: boolean) => {
    let b: Parameters<typeof step>[0] = { x: 12.5, y: 20.5, heading: 0, speed: 0, steer: 0 };
    for (let i = 0; i < 60; i++) b = step(b, { throttle: 1, steer: 0 }, dump, 1, grid, 1 / 60, laden).body;
    return b.speed;
  };
  expect(launch(true)).toBeLessThan(launch(false));
});

test("a machine in a tunnel bore stands on the bore's floor, not up on the ridge", () => {
  // Bore three tiles north into the ridge from the plain.
  let grid = createWorld();
  for (const y of [2, 1, 0]) grid = setTile(grid, 15, y, "t");
  const mouth = groundHeight(grid, 15.5, 3.5);
  for (const y of [2.5, 1.5, 0.5]) {
    expect(Math.abs(groundHeight(grid, 15.5, y) - mouth)).toBeLessThan(0.3);
    expect(heightAt(15.5, y)).toBeGreaterThan(groundHeight(grid, 15.5, y));
  }
  expect(heightAt(15.5, 0.5)).toBeGreaterThan(groundHeight(grid, 15.5, 0.5) + 1.5);
  // Driving in from the mouth, the machine stays level with the plain all the way.
  let body: Parameters<typeof step>[0] = { x: 15.5, y: 3.5, heading: 0, speed: 0, steer: 0 };
  for (let i = 0; i < 240; i++) body = step(body, { throttle: 1, steer: 0 }, vehicle("excavator"), 1, grid, 1 / 60).body;
  expect(body.y).toBeLessThan(1.5);
  expect(Math.abs((body.z ?? 0) - mouth)).toBeLessThan(0.3);
});


test("all catalog building types are stored with the built tile", () => {
  const types = ["economic-house", "apartment", "tower", "shop", "school", "hospital", "police", "factory"] as const;
  for (const [index, type] of types.entries()) {
    const x = 2 + index;
    const y = 8;
    const grid = setTile("g".repeat(N * N), x, y, "d");
    const result = applyWork({ ...newGame(), grid, owned: [...VEHICLES.map((v) => v.id)] }, "crane", x, y, type);
    expect(result?.state.buildingTypes?.[y * N + x]).toBe(type);
    expect(getTile(result!.state.grid, x, y)).toBe("b");
  }
});

test("finished jobs persist their resulting tile in the authoritative world grid", () => {
  const base = { ...newGame(), owned: [...VEHICLES.map((v) => v.id)] };
  const run = (machine: Parameters<typeof applyWork>[1], x: number, y: number, tile: Parameters<typeof setTile>[3], loaded = false) => {
    const grid = setTile("g".repeat(N * N), x, y, tile);
    const result = applyWork({ ...base, grid, loaded }, machine, x, y);
    expect(result).not.toBeNull();
    return result!;
  };

  expect(getTile(run("tractor", 2, 2, "f").state.grid, 2, 2)).toBe("s");
  expect(getTile(run("excavator", 3, 2, "w").state.grid, 3, 2)).toBe("h");
  expect(getTile(run("excavator", 4, 2, "r").state.grid, 4, 2)).toBe("h");
  expect(getTile(run("excavator", 5, 2, "m").state.grid, 5, 2)).toBe("t");
  expect(getTile(run("bulldozer", 6, 2, "s").state.grid, 6, 2)).toBe("d");
  expect(getTile(run("roller", 7, 2, "d").state.grid, 7, 2)).toBe("o");
  expect(getTile(run("crane", 8, 2, "d").state.grid, 8, 2)).toBe("b");
  expect(getTile(run("crane", 9, 2, "a").state.grid, 9, 2)).toBe("B");

  const loaded = run("dump", 10, 2, "h");
  expect(getTile(loaded.state.grid, 10, 2)).toBe("d");
  expect(loaded.state.loaded).toBe(true);

  const delivered = run("dump", 11, 2, "c", true);
  expect(getTile(delivered.state.grid, 11, 2)).toBe("c");
  expect(delivered.state.loaded).toBe(false);
});
