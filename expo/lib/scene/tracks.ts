import * as THREE from "three/webgpu";

import type { Body } from "@/lib/game/physics";
import type { VehicleId } from "@/lib/game/vehicles";
import { getTile, groundHeight } from "@/lib/game/world";

const CAPACITY = 180;
const SPACING = 0.28;
const LIFE = 32;
const TRACKED = new Set<VehicleId>(["excavator", "bulldozer"]);

const SURFACE_COLORS: Record<string, THREE.Color> = {
  g: new THREE.Color("#526b3d"),
  d: new THREE.Color("#806b50"),
  s: new THREE.Color("#70563d"),
  w: new THREE.Color("#465447"),
};

/** A bounded, cosmetic pool of fading tyre/track impressions. It never changes the world grid or physics. */
export function makeVehicleTracks(scene: THREE.Scene) {
  const geometry = new THREE.PlaneGeometry(1, 1);
  geometry.rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({
    color: "#ffffff",
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.InstancedMesh(geometry, material, CAPACITY);
  mesh.frustumCulled = false;
  mesh.count = CAPACITY;
  mesh.renderOrder = 1;
  scene.add(mesh);

  const positions = new Float32Array(CAPACITY * 3);
  const ages = new Float32Array(CAPACITY).fill(LIFE);
  const yaws = new Float32Array(CAPACITY);
  const widths = new Float32Array(CAPACITY);
  const lengths = new Float32Array(CAPACITY);
  const colors = Array.from({ length: CAPACITY }, () => new THREE.Color("#ffffff"));
  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const scale = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const plane = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  const fadedColor = new THREE.Color();
  let next = 0;
  let previous: { x: number; y: number } | null = null;
  let distance = 0;

  const add = (x: number, z: number, yaw: number, width: number, length: number, surface: string) => {
    const i = next;
    next = (next + 1) % CAPACITY;
    positions[i * 3] = x;
    positions[i * 3 + 1] = groundHeight(currentGrid, x, z) + 0.018;
    positions[i * 3 + 2] = z;
    ages[i] = 0;
    yaws[i] = yaw;
    widths[i] = width;
    lengths[i] = length;
    colors[i].copy(SURFACE_COLORS[surface] ?? SURFACE_COLORS.g);
  };
  let currentGrid = "";

  return {
    update(body: Body, machine: VehicleId, grid: string, dt: number) {
      currentGrid = grid;
      const tile = getTile(grid, Math.floor(body.x), Math.floor(body.y));
      const moving = Math.abs(body.speed) > 0.22;
      if (!moving || !SURFACE_COLORS[tile]) {
        previous = null;
        distance = 0;
      } else {
        if (previous) {
          distance += Math.hypot(body.x - previous.x, body.y - previous.y);
          if (distance >= SPACING) {
            distance %= SPACING;
            const yaw = -body.heading;
            const tracked = TRACKED.has(machine);
            const side = tracked ? 0.23 : 0.21;
            const width = tracked ? 0.15 : 0.075;
            const back = body.speed >= 0 ? 0.12 : -0.12;
            const fx = Math.sin(body.heading);
            const fz = -Math.cos(body.heading);
            const cx = body.x - fx * back;
            const cz = body.y - fz * back;
            const rx = Math.cos(body.heading);
            const rz = Math.sin(body.heading);
            add(cx - rx * side, cz - rz * side, yaw, width, tracked ? 0.48 : 0.34, tile);
            add(cx + rx * side, cz + rz * side, yaw, width, tracked ? 0.48 : 0.34, tile);
          }
        }
        previous = { x: body.x, y: body.y };
      }

      for (let i = 0; i < CAPACITY; i++) {
        if (ages[i] < LIFE) ages[i] = Math.min(LIFE, ages[i] + dt);
        const fade = Math.max(0, 1 - ages[i] / LIFE);
        const width = widths[i] * fade;
        const length = lengths[i] * fade;
        rotation.setFromAxisAngle(up, yaws[i]).multiply(plane);
        matrix.compose(
          position.set(positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]),
          rotation,
          scale.set(width, length, 1),
        );
        mesh.setMatrixAt(i, matrix);
        fadedColor.copy(colors[i]).multiplyScalar(0.55 + fade * 0.45);
        mesh.setColorAt(i, fadedColor);
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    dispose() {
      scene.remove(mesh);
      geometry.dispose();
      material.dispose();
    },
  };
}
