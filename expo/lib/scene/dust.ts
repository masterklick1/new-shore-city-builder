import * as THREE from "three/webgpu";

const POOL = 72;

/**
 * Puffs of dust, mud and chips: one instanced mesh of small faceted lumps that fly up, swell and shrink away.
 * Nothing is allocated after it is built.
 */
export function makeDust(scene: THREE.Scene) {
  const geometry = new THREE.IcosahedronGeometry(1, 0);
  const material = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1, flatShading: true });
  const mesh = new THREE.InstancedMesh(geometry, material, POOL);
  mesh.frustumCulled = false;
  scene.add(mesh);

  const pos = new Float32Array(POOL * 3);
  const vel = new Float32Array(POOL * 3);
  const age = new Float32Array(POOL).fill(1);
  const life = new Float32Array(POOL).fill(1);
  const size = new Float32Array(POOL);
  const spin = new Float32Array(POOL);
  const matrix = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const axis = new THREE.Vector3(0.3, 1, 0.2).normalize();
  const white = new THREE.Color("#ffffff");
  let next = 0;
  let alive = 0;

  // Every slot starts hidden, with a colour, so the colour buffer exists before the first frame is drawn.
  matrix.makeScale(0, 0, 0);
  for (let i = 0; i < POOL; i++) {
    mesh.setMatrixAt(i, matrix);
    mesh.setColorAt(i, white);
  }

  return {
    /** One lump at a place, with a starting velocity (tiles per second) and its widest size (tiles). */
    puff(x: number, y: number, z: number, vx: number, vy: number, vz: number, widest: number, color: THREE.Color) {
      const i = next;
      next = (next + 1) % POOL;
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
      vel[i * 3] = vx;
      vel[i * 3 + 1] = vy;
      vel[i * 3 + 2] = vz;
      age[i] = 0;
      life[i] = 0.55 + Math.random() * 0.5;
      size[i] = widest;
      spin[i] = Math.random() * 6.28;
      mesh.setColorAt(i, color);
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      alive = POOL;
    },
    update(dt: number) {
      if (alive === 0) return;
      alive = 0;
      for (let i = 0; i < POOL; i++) {
        if (age[i] >= life[i]) {
          mesh.setMatrixAt(i, matrix.makeScale(0, 0, 0));
          continue;
        }
        alive++;
        age[i] += dt;
        const t = Math.min(1, age[i] / life[i]);
        // Air drags the lump to a drift; it keeps rising a little as it thins out.
        const drag = Math.exp(-2.4 * dt);
        vel[i * 3] *= drag;
        vel[i * 3 + 2] *= drag;
        vel[i * 3 + 1] = vel[i * 3 + 1] * drag + 0.25 * dt;
        pos[i * 3] += vel[i * 3] * dt;
        pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
        pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        // Swells fast, then shrinks to nothing.
        const k = size[i] * Math.sin(Math.PI * Math.pow(t, 0.55));
        mesh.setMatrixAt(
          i,
          matrix.compose(p.set(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]), q.setFromAxisAngle(axis, spin[i] + t * 2), s.set(k, k * 0.8, k)),
        );
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      scene.remove(mesh);
      geometry.dispose();
      material.dispose();
    },
  };
}
