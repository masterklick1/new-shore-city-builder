import * as THREE from "three/webgpu";

import type { Body } from "@/lib/game/physics";
import { forward, targetTile } from "@/lib/game/physics";
import { VEHICLES, type VehicleId } from "@/lib/game/vehicles";
import { CAMP, getTile, heightAt, N, type Tile } from "@/lib/game/world";
import { GRASS_ALT, GROUND, SWAMP_ALT } from "@/lib/terrain";

import { buildMachines, TOOL_REST, TOOL_SWING } from "./machines";

/** What the scene draws each frame; the game owns it and the scene only reads it. */
export type ValleyView = {
  body: Body;
  grid: string;
  machine: VehicleId;
  loaded: boolean;
  /** Whether the tile in front of the machine has a job for it. */
  canWork: boolean;
  /** 0 at rest, 0..1 through a job. */
  work: number;
};

const WATER_LEVEL = -0.14;
const odd = (x: number, y: number) => (((x * 73856093) ^ (y * 19349663)) >>> 0) % 3 === 0;
const jitter = (x: number, y: number, salt: number) => ((((x * 374761393) ^ (y * 668265263) ^ (salt * 2147483647)) >>> 0) % 1000) / 1000;

function tileColor(tile: Tile, x: number, y: number): string {
  if (tile === "g" && odd(x, y)) return GRASS_ALT;
  if (tile === "w" && odd(x, y)) return SWAMP_ALT;
  // A house, a heap and the camp stand on levelled ground; the river bed is sand under the water.
  if (tile === "a" || tile === "B") return "#8f8a6a";
  return GROUND[tile];
}

type Props = { mesh: THREE.InstancedMesh; place: (x: number, y: number, z: number, yaw: number, sx: number, sy: number, tint?: THREE.Color) => void; done: () => void };

function makeProps(scene: THREE.Scene, geometry: THREE.BufferGeometry, material: THREE.Material, capacity: number): Props {
  const mesh = new THREE.InstancedMesh(geometry, material, capacity);
  mesh.frustumCulled = false;
  mesh.count = 0;
  scene.add(mesh);
  const matrix = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  let n = 0;
  return {
    mesh,
    place(x, y, z, yaw, sx, sy, tint) {
      if (n >= capacity) return;
      mesh.setMatrixAt(n, matrix.compose(p.set(x, y, z), q.setFromAxisAngle(up, yaw), s.set(sx, sy, sx)));
      if (tint) mesh.setColorAt(n, tint);
      n++;
    },
    done() {
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      n = 0;
    },
  };
}

/**
 * Builds the valley in `scene`: the land as one mesh with a colour per tile, everything that stands on it as
 * instanced props, the river, and the six machines. `update` moves the machine and the chase camera and repaints
 * only when the map changed.
 */
export function buildValley(scene: THREE.Scene, camera: THREE.PerspectiveCamera, water?: THREE.Object3D) {
  // --- Land: four own corners per tile, so a tile keeps one flat colour; heights are shared, so there are no gaps.
  const positions = new Float32Array(N * N * 4 * 3);
  const colors = new Float32Array(N * N * 4 * 3);
  const index: number[] = [];
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const t = (y * N + x) * 4;
      const corners = [
        [x, y],
        [x + 1, y],
        [x, y + 1],
        [x + 1, y + 1],
      ];
      corners.forEach(([cx, cy], k) => {
        positions[(t + k) * 3] = cx;
        positions[(t + k) * 3 + 1] = heightAt(cx, cy);
        positions[(t + k) * 3 + 2] = cy;
      });
      index.push(t, t + 2, t + 1, t + 1, t + 2, t + 3);
    }
  }
  const land = new THREE.BufferGeometry();
  land.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const colorAttribute = new THREE.BufferAttribute(colors, 3);
  land.setAttribute("color", colorAttribute);
  land.setIndex(index);
  land.computeVertexNormals();
  const landMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  const landMesh = new THREE.Mesh(land, landMaterial);
  landMesh.frustumCulled = false;
  scene.add(landMesh);

  if (water) scene.add(water);

  // --- Props: one instanced mesh per kind of thing.
  const geometries = {
    tree: new THREE.ConeGeometry(0.3, 1.1, 7).translate(0, 0.62, 0),
    trunk: new THREE.CylinderGeometry(0.05, 0.07, 0.3, 6).translate(0, 0.12, 0),
    stump: new THREE.CylinderGeometry(0.09, 0.11, 0.12, 8).translate(0, 0.06, 0),
    rock: new THREE.IcosahedronGeometry(0.34, 0).translate(0, 0.16, 0),
    heap: new THREE.ConeGeometry(0.42, 0.34, 8).translate(0, 0.17, 0),
    wall: new THREE.BoxGeometry(0.72, 0.46, 0.72).translate(0, 0.23, 0),
    roof: new THREE.ConeGeometry(0.62, 0.36, 4).rotateY(Math.PI / 4).translate(0, 0.64, 0),
    deck: new THREE.BoxGeometry(1, 0.08, 1),
    flag: new THREE.BoxGeometry(0.5, 0.5, 0.5).translate(0, 0.25, 0),
    portal: new THREE.BoxGeometry(1, 1.1, 1).translate(0, 0.55, 0),
    ring: new THREE.RingGeometry(0.34, 0.44, 4, 1).rotateX(-Math.PI / 2).rotateY(Math.PI / 4),
    shadow: new THREE.CircleGeometry(0.62, 20).rotateX(-Math.PI / 2),
  };
  const flat = (color: string, roughness = 0.9) => new THREE.MeshStandardMaterial({ color, roughness, flatShading: true });
  const materials = {
    tree: flat("#ffffff", 0.85),
    trunk: flat("#6a4a30"),
    stump: flat("#b08a58"),
    rock: flat("#8f949a", 0.8),
    heap: flat("#7a5a3a", 1),
    wall: flat("#e8dcc4", 0.8),
    roof: flat("#b5532f", 0.7),
    deck: flat("#9a7448", 0.8),
    flag: flat("#f5b800", 0.6),
    portal: flat("#1b1e22", 1),
    ring: new THREE.MeshBasicMaterial({ color: "#f5b800", transparent: true, opacity: 0.9, depthWrite: false }),
    shadow: new THREE.MeshBasicMaterial({ color: "#10140c", transparent: true, opacity: 0.32, depthWrite: false }),
  };
  const all = N * N;
  const props = {
    tree: makeProps(scene, geometries.tree, materials.tree, all * 2),
    trunk: makeProps(scene, geometries.trunk, materials.trunk, all * 2),
    stump: makeProps(scene, geometries.stump, materials.stump, all),
    rock: makeProps(scene, geometries.rock, materials.rock, all),
    heap: makeProps(scene, geometries.heap, materials.heap, all),
    wall: makeProps(scene, geometries.wall, materials.wall, all),
    roof: makeProps(scene, geometries.roof, materials.roof, all),
    deck: makeProps(scene, geometries.deck, materials.deck, all),
    flag: makeProps(scene, geometries.flag, materials.flag, 1),
    portal: makeProps(scene, geometries.portal, materials.portal, all),
  };
  const greens = ["#3f6f3a", "#4c8242", "#2f5a34", "#5a8f4a"].map((c) => new THREE.Color(c));
  const tint = new THREE.Color();

  function paint(grid: string) {
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const tile = getTile(grid, x, y);
        tint.set(tileColor(tile, x, y));
        const t = (y * N + x) * 4;
        for (let k = 0; k < 4; k++) colorAttribute.setXYZ(t + k, tint.r, tint.g, tint.b);

        const cx = x + 0.5;
        const cz = y + 0.5;
        const h = heightAt(cx, cz);
        const yaw = jitter(x, y, 1) * Math.PI * 2;
        if (tile === "f") {
          for (let k = 0; k < 2; k++) {
            const px = x + 0.25 + 0.5 * jitter(x, y, 2 + k) + (k ? 0.12 : -0.12);
            const pz = y + 0.25 + 0.5 * jitter(x, y, 4 + k);
            const size = 0.8 + 0.5 * jitter(x, y, 6 + k);
            props.tree.place(px, heightAt(px, pz), pz, yaw + k, size, size, greens[Math.floor(jitter(x, y, 8 + k) * greens.length)]);
            props.trunk.place(px, heightAt(px, pz), pz, 0, size, size);
          }
        } else if (tile === "s") props.stump.place(cx, h, cz, yaw, 1, 1);
        else if (tile === "r") props.rock.place(cx, h, cz, yaw, 0.9 + 0.5 * jitter(x, y, 2), 0.8 + 0.6 * jitter(x, y, 3));
        else if (tile === "m" && odd(x, y)) props.rock.place(cx, h, cz, yaw, 1.5 + jitter(x, y, 2), 1.8 + 1.4 * jitter(x, y, 3));
        else if (tile === "h") props.heap.place(cx, h, cz, yaw, 1, 0.8 + 0.4 * jitter(x, y, 2));
        else if (tile === "b") {
          props.wall.place(cx, h, cz, 0, 1, 1);
          props.roof.place(cx, h, cz, 0, 1, 1);
        } else if (tile === "B") props.deck.place(cx, 0.02, cz, 0, 1, 1);
        else if (tile === "c") props.flag.place(cx, h, cz, 0, 1, 1);
        else if (tile === "t") props.portal.place(cx, h - 0.1, cz, 0, 1, 1);
      }
    }
    colorAttribute.needsUpdate = true;
    for (const p of Object.values(props)) p.done();
  }

  // --- The machine: a carrier that stands on the ground and a body that pitches and rolls on it.
  const machines = buildMachines(VEHICLES.map((v) => v.id));
  const carrier = new THREE.Group();
  const tilt = new THREE.Group();
  tilt.rotation.order = "YXZ";
  carrier.add(tilt);
  for (const m of Object.values(machines.models)) {
    m.root.visible = false;
    tilt.add(m.root);
  }
  const shadow = new THREE.Mesh(geometries.shadow, materials.shadow);
  shadow.position.y = 0.025;
  shadow.renderOrder = 1;
  tilt.add(shadow);
  scene.add(carrier);

  const ring = new THREE.Mesh(geometries.ring, materials.ring);
  ring.renderOrder = 2;
  ring.visible = false;
  scene.add(ring);

  let painted = "";
  let shown: VehicleId | null = null;
  let first = true;
  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  const wantEye = new THREE.Vector3();
  const wantLook = new THREE.Vector3();

  return {
    update(view: ValleyView, dt: number, elapsed: number) {
      if (view.grid !== painted) {
        painted = view.grid;
        paint(view.grid);
      }
      if (view.machine !== shown) {
        if (shown) machines.models[shown].root.visible = false;
        machines.models[view.machine].root.visible = true;
        shown = view.machine;
      }
      const { body } = view;
      const model = machines.models[view.machine];
      const z = body.z ?? heightAt(body.x, body.y);
      carrier.position.set(body.x, z, body.y);
      // The engine idles: a small shake that never stops.
      const idle = Math.sin(elapsed * 31) * 0.0035;
      tilt.rotation.set((body.pitch ?? 0) + idle, -body.heading, body.roll ?? 0);

      const swing = Math.sin(Math.min(1, Math.max(0, view.work)) * Math.PI);
      model.tool.rotation.x = TOOL_REST[view.machine].x + TOOL_SWING[view.machine].x * swing;
      model.tool.position.y = TOOL_REST[view.machine].y + TOOL_SWING[view.machine].y * swing;
      if (view.machine === "roller") model.tool.rotation.x += (body.speed * dt) / 0.19;
      if (model.load) model.load.visible = view.loaded;

      const ahead = targetTile(body);
      ring.visible = view.canWork;
      if (view.canWork) {
        ring.position.set(ahead.x + 0.5, heightAt(ahead.x + 0.5, ahead.y + 0.5) + 0.06 + Math.sin(elapsed * 4) * 0.02, ahead.y + 0.5);
      }

      // Chase camera: behind and above the machine, easing after it so turns and stops are felt.
      const f = forward(body.heading);
      wantEye.set(body.x - f.x * 3.1, Math.max(z, heightAt(body.x - f.x * 3.1, body.y - f.y * 3.1)) + 1.9, body.y - f.y * 3.1);
      wantLook.set(body.x + f.x * 1.2, z + 0.35, body.y + f.y * 1.2);
      if (first) {
        eye.copy(wantEye);
        look.copy(wantLook);
        first = false;
      } else {
        eye.lerp(wantEye, 1 - Math.exp(-3.5 * dt));
        look.lerp(wantLook, 1 - Math.exp(-8 * dt));
      }
      camera.position.copy(eye);
      camera.lookAt(look);
    },
    dispose() {
      for (const p of Object.values(props)) scene.remove(p.mesh);
      scene.remove(landMesh, carrier, ring);
      if (water) scene.remove(water);
      land.dispose();
      landMaterial.dispose();
      for (const g of Object.values(geometries)) g.dispose();
      for (const m of Object.values(materials)) m.dispose();
      machines.dispose();
    },
  };
}

export const VALLEY_WATER_LEVEL = WATER_LEVEL;
export const VALLEY_CENTER = { x: CAMP.x, y: CAMP.y } as const;
