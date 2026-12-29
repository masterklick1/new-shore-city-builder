import * as THREE from "three/webgpu";

import type { Body } from "@/lib/game/physics";
import type { BuildingType } from "@/lib/game/building-catalog";
import { loadGLB } from "@/components/three";
import { forward, targetTile } from "@/lib/game/physics";
import { VEHICLES, type VehicleId } from "@/lib/game/vehicles";
import { boreFloor, CAMP, getTile, groundHeight, heightAt, N, type Tile } from "@/lib/game/world";
import { GRASS_ALT, GROUND, SWAMP_ALT } from "@/lib/terrain";

import { makeDust } from "./dust";
import { makeVehicleTracks } from "./tracks";
import { buildMachines, TOOL_REST, TOOL_SWING } from "./machines";

/** What the scene draws each frame; the game owns it and the scene only reads it. */
export type ValleyView = {
  body: Body;
  grid: string;
  buildingTypes: Partial<Record<string, BuildingType>>;
  machine: VehicleId;
  loaded: boolean;
  /** Whether the tile in front of the machine has a job for it. */
  canWork: boolean;
  /** 0 at rest, 0..1 through a job. */
  work: number;
};

const WATER_LEVEL = -0.14;
const BUILDING_ASSETS: Record<BuildingType, number> = {
  "economic-house": require("@/assets/3d/city/residential/casa_economica.glb"),
  apartment: require("@/assets/3d/city/residential/predio_apartamentos.glb"),
  tower: require("@/assets/3d/city/residential/predio_alto.glb"),
  shop: require("@/assets/3d/city/commercial/loja_simples.glb"),
  school: require("@/assets/3d/city/public/escola.glb"),
  hospital: require("@/assets/3d/city/public/hospital.glb"),
  police: require("@/assets/3d/city/public/policia.glb"),
  factory: require("@/assets/3d/city/industrial/fabrica.glb"),
};
const odd = (x: number, y: number) => (((x * 73856093) ^ (y * 19349663)) >>> 0) % 3 === 0;
const jitter = (x: number, y: number, salt: number) => ((((x * 374761393) ^ (y * 668265263) ^ (salt * 2147483647)) >>> 0) % 1000) / 1000;

function tileColor(tile: Tile, x: number, y: number): string {
  if (tile === "g" && odd(x, y)) return GRASS_ALT;
  if (tile === "w" && odd(x, y)) return SWAMP_ALT;
  // A house, a heap and the camp stand on levelled ground; the river bed is sand under the water.
  if (tile === "a" || tile === "B") return "#8f8a6a";
  // The floor of a bore is broken rock.
  if (tile === "t") return "#6b665e";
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
  const positionAttribute = new THREE.BufferAttribute(positions, 3);
  land.setAttribute("position", positionAttribute);
  const colorAttribute = new THREE.BufferAttribute(colors, 3);
  land.setAttribute("color", colorAttribute);
  land.setIndex(index);
  land.computeVertexNormals();
  const landMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  const landMesh = new THREE.Mesh(land, landMaterial);
  landMesh.frustumCulled = false;
  scene.add(landMesh);

  if (water) scene.add(water);

  // --- Rock faces of the cuts a tunnel leaves in the ridge: up to MAX_FACES upright quads, rewritten when the map changes.
  const MAX_FACES = 96;
  const facePositions = new Float32Array(MAX_FACES * 4 * 3);
  const faceIndex: number[] = [];
  for (let i = 0; i < MAX_FACES; i++) faceIndex.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  const faces = new THREE.BufferGeometry();
  const facePositionAttribute = new THREE.BufferAttribute(facePositions, 3);
  faces.setAttribute("position", facePositionAttribute);
  faces.setIndex(faceIndex);
  faces.setDrawRange(0, 0);
  const faceMaterial = new THREE.MeshStandardMaterial({ color: "#4a4f58", roughness: 1, side: THREE.DoubleSide, flatShading: true });
  const faceMesh = new THREE.Mesh(faces, faceMaterial);
  faceMesh.frustumCulled = false;
  scene.add(faceMesh);
  let faceCount = 0;
  /** A rock face along one edge of a bore tile, from the bore's floor up to the ridge. */
  const face = (x0: number, y0: number, x1: number, y1: number) => {
    if (faceCount >= MAX_FACES) return;
    const o = faceCount * 12;
    facePositions.set([x0, boreFloor(x0, y0) - 0.02, y0, x1, boreFloor(x1, y1) - 0.02, y1, x1, heightAt(x1, y1) + 0.01, y1, x0, heightAt(x0, y0) + 0.01, y0], o);
    faceCount++;
  };

  // --- Props: one instanced mesh per kind of thing.
  const geometries = {
    tree: new THREE.ConeGeometry(0.3, 1.1, 7).translate(0, 0.62, 0),
    trunk: new THREE.CylinderGeometry(0.05, 0.07, 0.3, 6).translate(0, 0.12, 0),
    stump: new THREE.CylinderGeometry(0.09, 0.11, 0.12, 8).translate(0, 0.06, 0),
    rock: new THREE.IcosahedronGeometry(0.34, 0).translate(0, 0.16, 0),
    heap: new THREE.ConeGeometry(0.42, 0.34, 8).translate(0, 0.17, 0),
    wall: new THREE.BoxGeometry(0.72, 0.46, 0.72).translate(0, 0.23, 0),
    wallTall: new THREE.BoxGeometry(0.72, 0.64, 0.72).translate(0, 0.32, 0),
    roofFlat: new THREE.BoxGeometry(0.82, 0.12, 0.82).translate(0, 0.72, 0),
    roof: new THREE.ConeGeometry(0.62, 0.36, 4).rotateY(Math.PI / 4).translate(0, 0.64, 0),
    window: new THREE.BoxGeometry(0.14, 0.14, 0.025),
    door: new THREE.BoxGeometry(0.15, 0.25, 0.035),
    deck: new THREE.BoxGeometry(1, 0.08, 1),
    flag: new THREE.BoxGeometry(0.5, 0.5, 0.5).translate(0, 0.25, 0),
    campTrailer: new THREE.BoxGeometry(0.46, 0.26, 0.32).translate(0, 0.2, 0),
    campTrailerRoof: new THREE.BoxGeometry(0.5, 0.06, 0.36).translate(0, 0.36, 0),
    campWheel: new THREE.CylinderGeometry(0.065, 0.065, 0.04, 8).rotateZ(Math.PI / 2).translate(0, 0.07, 0),
    campAwning: new THREE.BoxGeometry(0.34, 0.045, 0.4).translate(0, 0.43, 0),
    campPost: new THREE.BoxGeometry(0.045, 0.42, 0.045).translate(0, 0.21, 0),
    post: new THREE.BoxGeometry(0.09, 1.1, 0.09).translate(0, 0.55, 0),
    lintel: new THREE.BoxGeometry(1.02, 0.1, 0.12).translate(0, 1.12, 0),
    contact: new THREE.CircleGeometry(1, 12).rotateX(-Math.PI / 2),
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
    wallTall: flat("#d8d0bf", 0.82),
    roofFlat: flat("#59666a", 0.72),
    roof: flat("#b5532f", 0.7),
    window: flat("#8bb9c4", 0.35),
    door: flat("#765036", 0.85),
    deck: flat("#9a7448", 0.8),
    flag: flat("#f5b800", 0.6),
    campTrailer: flat("#d9d2bd", 0.82),
    campTrailerRoof: flat("#586b70", 0.72),
    campWheel: flat("#252a2c", 0.95),
    campAwning: flat("#b66b35", 0.8),
    campPost: flat("#6f573e", 0.9),
    timber: flat("#8a6a44", 0.9),
    contact: new THREE.MeshBasicMaterial({ color: "#1c2416", transparent: true, opacity: 0.3, depthWrite: false }),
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
    wallTall: makeProps(scene, geometries.wallTall, materials.wallTall, all),
    roofFlat: makeProps(scene, geometries.roofFlat, materials.roofFlat, all),
    roof: makeProps(scene, geometries.roof, materials.roof, all),
    window: makeProps(scene, geometries.window, materials.window, all * 2),
    door: makeProps(scene, geometries.door, materials.door, all),
    deck: makeProps(scene, geometries.deck, materials.deck, all),
    flag: makeProps(scene, geometries.flag, materials.flag, 1),
    campTrailer: makeProps(scene, geometries.campTrailer, materials.campTrailer, 1),
    campTrailerRoof: makeProps(scene, geometries.campTrailerRoof, materials.campTrailerRoof, 1),
    campWheel: makeProps(scene, geometries.campWheel, materials.campWheel, 2),
    campAwning: makeProps(scene, geometries.campAwning, materials.campAwning, 1),
    campPost: makeProps(scene, geometries.campPost, materials.campPost, 2),
    post: makeProps(scene, geometries.post, materials.timber, 128),
    lintel: makeProps(scene, geometries.lintel, materials.timber, 64),
    // The dark patch where a tree, a rock or a house meets the ground.
    contact: makeProps(scene, geometries.contact, materials.contact, all * 2),
  };
  props.contact.mesh.renderOrder = 1;
  const greens = ["#3f6f3a", "#4c8242", "#2f5a34", "#5a8f4a"].map((c) => new THREE.Color(c));
  const tint = new THREE.Color();

  const buildingModels: Partial<Record<BuildingType, THREE.Group>> = {};
  const buildingInstances: THREE.Group[] = [];
  let buildingModelsDisposed = false;
  let paintedTypes: Partial<Record<string, BuildingType>> = {};
  const clearBuildingInstances = () => {
    for (const instance of buildingInstances) scene.remove(instance);
    buildingInstances.length = 0;
  };
  function paint(grid: string, buildingTypes: Partial<Record<string, BuildingType>> = {}) {
    clearBuildingInstances();
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const tile = getTile(grid, x, y);
        tint.set(tileColor(tile, x, y));
        // Neighbouring tiles of one kind differ a touch, and the ridges pale toward their tops.
        const shade = 0.95 + 0.1 * jitter(x, y, 11);
        const pale = tile === "m" ? Math.min(0.35, heightAt(x + 0.5, y + 0.5) * 0.12) : 0;
        const t = (y * N + x) * 4;
        for (let k = 0; k < 4; k++) {
          colorAttribute.setXYZ(t + k, tint.r * shade + (1 - tint.r) * pale, tint.g * shade + (1 - tint.g) * pale, tint.b * shade + (1 - tint.b) * pale);
          // A bore is cut down to the plain; everything else lies on the land.
          const vx = x + (k % 2);
          const vy = y + (k > 1 ? 1 : 0);
          positionAttribute.setY(t + k, tile === "t" ? boreFloor(vx, vy) : heightAt(vx, vy));
        }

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
            props.contact.place(px, heightAt(px, pz) + 0.03, pz, 0, 0.34 * size, 1);
          }
        } else if (tile === "s") props.stump.place(cx, h, cz, yaw, 1, 1);
        else if (tile === "r") {
          props.rock.place(cx, h, cz, yaw, 0.9 + 0.5 * jitter(x, y, 2), 0.8 + 0.6 * jitter(x, y, 3));
          props.contact.place(cx, h + 0.03, cz, 0, 0.42, 1);
        }
        else if (tile === "m" && odd(x, y)) props.rock.place(cx, h, cz, yaw, 1.5 + jitter(x, y, 2), 1.8 + 1.4 * jitter(x, y, 3));
        else if (tile === "h") {
          props.heap.place(cx, h, cz, yaw, 1, 0.8 + 0.4 * jitter(x, y, 2));
          props.contact.place(cx, h + 0.03, cz, 0, 0.5, 1);
        } else if (tile === "b") {
          // New residential builds use the selected catalog type; legacy buildings keep their old deterministic style.
          const chosen = buildingTypes[String(y * N + x)];
          const template = chosen ? buildingModels[chosen] : undefined;
          if (template) {
            const instance = template.clone(true);
            instance.position.set(cx, h, cz);
            scene.add(instance);
            buildingInstances.push(instance);
          } else {
            const buildingStyle = chosen === "economic-house" ? 0 : chosen === "apartment" ? 1 : chosen === "tower" ? 2 : Math.floor(jitter(x, y, 23) * 3);
            const tall = buildingStyle === 2;
            if (tall) props.wallTall.place(cx, h, cz, 0, 1, 1);
            else props.wall.place(cx, h, cz, 0, 1, 1);
            if (buildingStyle === 1 || tall) props.roofFlat.place(cx, h, cz, 0, 1, 1);
            else props.roof.place(cx, h, cz, 0, 1, 1);
            const windowY = h + (tall ? 0.4 : 0.29);
            props.window.place(cx - 0.2, windowY, cz - 0.373, 0, 1, 1);
            props.window.place(cx + 0.2, windowY, cz - 0.373, 0, 1, 1);
            props.door.place(cx, h + 0.13, cz - 0.38, 0, 1, 1);
            props.contact.place(cx, h + 0.03, cz, 0, 0.62, 1);
          }
        } else if (tile === "B") props.deck.place(cx, 0.02, cz, 0, 1, 1);
        else if (tile === "c") {
          // A compact builders' base: trailer, covered unloading bay and a visible site flag.
          props.deck.place(cx + 0.16, h + 0.015, cz, 0, 0.58, 0.48);
          props.campTrailer.place(cx - 0.2, h, cz - 0.12, 0, 1, 1);
          props.campTrailerRoof.place(cx - 0.2, h, cz - 0.12, 0, 1, 1);
          props.campWheel.place(cx - 0.2, h, cz - 0.28, 0, 1, 1);
          props.campWheel.place(cx - 0.2, h, cz + 0.04, 0, 1, 1);
          props.campAwning.place(cx + 0.22, h, cz - 0.04, 0, 1, 1);
          props.campPost.place(cx + 0.08, h, cz - 0.2, 0, 1, 1);
          props.campPost.place(cx + 0.36, h, cz + 0.12, 0, 1, 1);
          props.flag.place(cx + 0.34, h + 0.02, cz - 0.34, 0, 0.55, 0.55);
        }
        else if (tile === "t") {
          const open = (dx: number, dy: number) => getTile(grid, x + dx, y + dy) !== "m";
          // Rock faces wherever the ridge still stands beside the bore.
          if (!open(-1, 0)) face(x, y, x, y + 1);
          if (!open(1, 0)) face(x + 1, y + 1, x + 1, y);
          if (!open(0, -1)) face(x + 1, y, x, y);
          if (!open(0, 1)) face(x, y + 1, x + 1, y + 1);
          // A timber frame across the way through; the bore stays open above it, so the machine is still in view.
          const alongX = (open(-1, 0) || open(1, 0)) && !open(0, -1) && !open(0, 1);
          const floor = boreFloor(cx, cz);
          const side = 0.46;
          if (alongX) {
            props.post.place(cx, floor, cz - side, 0, 1, 1);
            props.post.place(cx, floor, cz + side, 0, 1, 1);
            props.lintel.place(cx, floor, cz, Math.PI / 2, 1, 1);
          } else {
            props.post.place(cx - side, floor, cz, 0, 1, 1);
            props.post.place(cx + side, floor, cz, 0, 1, 1);
            props.lintel.place(cx, floor, cz, 0, 1, 1);
          }
        }
      }
    }
    colorAttribute.needsUpdate = true;
    positionAttribute.needsUpdate = true;
    land.computeVertexNormals();
    facePositionAttribute.needsUpdate = true;
    faces.setDrawRange(0, faceCount * 6);
    if (faceCount) faces.computeVertexNormals();
    faceCount = 0;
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

  // --- Dust from under the machine and from the job in front of it.
  const dust = makeDust(scene);
  const tracks = makeVehicleTracks(scene);
  const dustColor = {
    earth: new THREE.Color("#cdb48a"),
    grass: new THREE.Color("#a9a273"),
    mud: new THREE.Color("#4d5c48"),
    rock: new THREE.Color("#a3a7ab"),
    chips: new THREE.Color("#d2ae76"),
  };
  // Reused world-space position for dust emitted by the active machine tool.
  const toolDustOrigin = new THREE.Vector3();
  const dustOf = (tile: Tile) => {
    if (tile === "w" || tile === "a") return dustColor.mud;
    if (tile === "g" || tile === "s") return dustColor.grass;
    if (tile === "f") return dustColor.chips;
    if (tile === "r" || tile === "m" || tile === "t" || tile === "o" || tile === "B") return dustColor.rock;
    return dustColor.earth;
  };
  let trail = 0;
  let spray = 0;

  let painted = "";
  let shown: VehicleId | null = null;
  let first = true;
  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  const wantEye = new THREE.Vector3();
  const wantLook = new THREE.Vector3();
  let cameraOrbit = 0;
  let cameraPitch = 0;
  let cameraDistance = 4.4;
  let cabinView = false;

  // Driver eye heights follow the actual cab geometry in scene/machines.ts.
  // The tractor has a tall enclosed cab; the other five machines have lower cabs.
  void Promise.all((Object.entries(BUILDING_ASSETS) as [BuildingType, number][]).map(async ([type, asset]) => {
    const gltf = await loadGLB(asset);
    const model = gltf.scene;
    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    const horizontal = Math.max(size.x, size.z, 0.001);
    model.scale.multiplyScalar(0.86 / horizontal);
    const scaledBounds = new THREE.Box3().setFromObject(model);
    const center = scaledBounds.getCenter(new THREE.Vector3());
    model.position.x -= center.x;
    model.position.z -= center.z;
    model.position.y -= scaledBounds.min.y;
    const template = new THREE.Group();
    template.add(model);
    buildingModels[type] = template;
  })).then(() => {
    if (!buildingModelsDisposed && painted) paint(painted, paintedTypes);
  }).catch((error: unknown) => console.warn("[City buildings] GLB load failed; procedural fallback stays active.", error));

  const cabinEyeHeight: Record<VehicleId, number> = {
    tractor: 0.82,
    excavator: 0.55,
    bulldozer: 0.53,
    dump: 0.50,
    roller: 0.53,
    crane: 0.50,
  };

  return {
    update(view: ValleyView, dt: number, elapsed: number) {
      if (view.grid !== painted || view.buildingTypes !== paintedTypes) {
        painted = view.grid;
        paintedTypes = view.buildingTypes;
        paint(view.grid, view.buildingTypes);
      }
      if (view.machine !== shown) {
        if (shown) machines.models[shown].root.visible = false;
        machines.models[view.machine].root.visible = true;
        shown = view.machine;
      }
      const { body } = view;
      tracks.update(body, view.machine, view.grid, dt);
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
      for (const w of model.steered) w.rotation.y = -body.steer;
      if (dt > 0 && model.wheels.length) {
        const wheelTravel = (body.speed * dt) / 0.24;
        for (const wheel of model.wheels) wheel.rotation.x += wheelTravel;
      }

      const ahead = targetTile(body);
      ring.visible = view.canWork;
      if (view.canWork) {
        ring.position.set(ahead.x + 0.5, groundHeight(view.grid, ahead.x + 0.5, ahead.y + 0.5) + 0.06 + Math.sin(elapsed * 4) * 0.02, ahead.y + 0.5);
      }

      // Dust: a trail behind a moving machine, thicker in a slide and thin on a road; a spray off the job in hand.
      if (dt > 0) {
        // Resolve the current tool pose after the vehicle and tool transforms have been applied.
        // Work dust now starts at the actual implement (bucket, blade, bed, drum or boom),
        // rather than appearing at random points across the target tile.
        carrier.updateMatrixWorld(true);
        model.workPoint.getWorldPosition(toolDustOrigin);
        const under = getTile(view.grid, Math.floor(body.x), Math.floor(body.y));
        const paved = under === "o" || under === "B";
        const pace = Math.abs(body.speed);
        trail += (Math.min(1, pace / 2) * (paved ? 5 : 16) + Math.abs(body.slip ?? 0) * 30) * dt;
        const fx = Math.sin(body.heading);
        const fz = -Math.cos(body.heading);
        const back = body.speed >= 0 ? -1 : 1;
        while (trail >= 1) {
          trail -= 1;
          const across = (Math.random() - 0.5) * 0.5;
          dust.puff(
            body.x + fx * 0.34 * back - fz * across,
            z + 0.05,
            body.y + fz * 0.34 * back + fx * across,
            fx * back * 0.35 * pace + (Math.random() - 0.5) * 0.4,
            0.35 + Math.random() * 0.35,
            fz * back * 0.35 * pace + (Math.random() - 0.5) * 0.4,
            0.06 + Math.random() * 0.07,
            dustOf(under),
          );
        }
        if (view.work > 0 && view.work < 1) {
          // Keep one shared particle pool, but give each machine a restrained effect profile.
          // These are visual-only differences; job timing and machine motion remain game-owned.
          const workDust: Record<VehicleId, { rate: number; size: number; lift: number; color: THREE.Color }> = {
            tractor: { rate: 10, size: 0.065, lift: 0.55, color: dustColor.chips },
            excavator: { rate: 16, size: 0.11, lift: 0.9, color: dustColor.earth },
            bulldozer: { rate: 13, size: 0.095, lift: 0.72, color: dustColor.earth },
            dump: { rate: 17, size: 0.12, lift: 0.82, color: dustColor.mud },
            roller: { rate: 8, size: 0.055, lift: 0.42, color: dustColor.rock },
            crane: { rate: 6, size: 0.05, lift: 0.38, color: dustColor.rock },
          };
          const profile = workDust[view.machine];
          spray += profile.rate * dt;
          const color = profile.color;
          while (spray >= 1) {
            spray -= 1;
            const px = toolDustOrigin.x + (Math.random() - 0.5) * 0.24;
            const pz = toolDustOrigin.z + (Math.random() - 0.5) * 0.24;
            dust.puff(
              px,
              groundHeight(view.grid, px, pz) + 0.08,
              pz,
              (Math.random() - 0.5) * 0.9,
              profile.lift + Math.random() * profile.lift * 0.65,
              (Math.random() - 0.5) * 0.9,
              profile.size + Math.random() * profile.size * 0.55,
              color,
            );
          }
        }
        dust.update(dt);
      }

      // Exterior chase view or a driver-height cab view; both track the same live vehicle pose.
      const f = forward(body.heading + (cabinView ? 0 : cameraOrbit));
      if (cabinView) {
        const eyeHeight = cabinEyeHeight[view.machine];
        wantEye.set(body.x + f.x * 0.02, z + eyeHeight, body.y + f.y * 0.02);
        wantLook.set(body.x + f.x * 6.5, z + eyeHeight - 0.06, body.y + f.y * 6.5);
      } else {
        const eyeX = body.x - f.x * cameraDistance;
        const eyeZ = body.y - f.y * cameraDistance;
        wantEye.set(eyeX, Math.max(z, heightAt(eyeX, eyeZ)) + 1.9 + cameraPitch * 2.2, eyeZ);
        wantLook.set(body.x + f.x * 1.2, z + 0.35 + cameraPitch * 0.45, body.y + f.y * 1.2);

        // Keep the exterior camera on the visible side of terrain and tunnel walls.
        // Sample the segment from the look target to the desired eye; use groundHeight
        // so tunnel tiles are tested against the bore floor rather than the ridge above.
        const dx = wantEye.x - wantLook.x;
        const dy = wantEye.y - wantLook.y;
        const dz = wantEye.z - wantLook.z;
        const distance = Math.hypot(dx, dy, dz);
        const steps = Math.min(48, Math.max(8, Math.ceil(distance * 4)));
        let safeT = 1;
        for (let i = 1; i < steps; i++) {
          const t = i / steps;
          const sampleX = wantLook.x + dx * t;
          const sampleY = wantLook.y + dy * t;
          const sampleZ = wantLook.z + dz * t;
          const floor = groundHeight(view.grid, sampleX, sampleZ);
          if (sampleY < floor + 0.16) {
            safeT = Math.max(0.18, (i - 1) / steps);
            break;
          }
        }
        if (safeT < 1) {
          wantEye.lerp(wantLook, 1 - safeT);
          const floor = groundHeight(view.grid, wantEye.x, wantEye.z);
          wantEye.y = Math.max(wantEye.y, floor + 0.18);
        }
      }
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
    orbit(dx: number, dy: number) {
      cameraOrbit -= dx * 0.008;
      cameraPitch = THREE.MathUtils.clamp(cameraPitch + dy * 0.004, -0.35, 0.7);
    },
    zoom(delta: number) {
      if (cabinView) return;
      cameraDistance = THREE.MathUtils.clamp(cameraDistance - delta * 0.018, 2.2, 10.5);
    },
    setCabin(enabled: boolean) {
      cabinView = enabled;
      first = true;
    },
    resetCamera() {
      cameraOrbit = 0;
      cameraPitch = 0;
      cameraDistance = 4.4;
      first = true;
    },
    dispose() {
      buildingModelsDisposed = true;
      clearBuildingInstances();
      for (const template of Object.values(buildingModels)) {
        template.traverse((object) => {
          if (object instanceof THREE.Mesh) {
            object.geometry.dispose();
            const materials = Array.isArray(object.material) ? object.material : [object.material];
            for (const material of materials) material.dispose();
          }
        });
      }
      for (const p of Object.values(props)) scene.remove(p.mesh);
      scene.remove(landMesh, carrier, ring, faceMesh);
      faces.dispose();
      faceMaterial.dispose();
      dust.dispose();
      tracks.dispose();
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
