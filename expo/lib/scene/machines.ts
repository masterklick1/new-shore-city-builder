import * as THREE from "three/webgpu";

import type { VehicleId } from "@/lib/game/vehicles";

export type MachineModel = {
  root: THREE.Group;
  /** The working part (boom, blade, bed, drum arm): it moves while the machine does a job. */
  tool: THREE.Object3D;
  /** World-space anchor for dust emitted where this machine meets the work surface. */
  workPoint: THREE.Object3D;
  /** Shown while the dump truck's bed is full. */
  load?: THREE.Object3D;
  /** Front wheels that turn with the steering. */
  steered: THREE.Object3D[];
  /** Wheel assemblies, spun by the scene while the machine moves. */
  wheels: THREE.Object3D[];
};

// Machines are built nose toward -Z, one unit to a map tile, standing on y = 0.
type Kit = { box: THREE.BoxGeometry; wheel: THREE.CylinderGeometry; lug: THREE.BoxGeometry; mats: Record<string, THREE.MeshStandardMaterial> };

function makeKit(): Kit {
  const mat = (color: string, roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const wheel = new THREE.CylinderGeometry(1, 1, 1, 14);
  wheel.rotateZ(Math.PI / 2);
  return {
    box: new THREE.BoxGeometry(1, 1, 1),
    wheel,
    lug: new THREE.BoxGeometry(1, 1, 1),
    mats: {
      yellow: mat("#e9a800", 0.55),
      red: mat("#b8382c", 0.6),
      orange: mat("#d8701f", 0.55),
      blue: mat("#2f5f9a", 0.55),
      dark: mat("#23262a", 0.9),
      steel: mat("#8d949b", 0.4, 0.7),
      glass: new THREE.MeshStandardMaterial({ color: "#9fc4d8", roughness: 0.15, metalness: 0.08, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide }),
      soil: mat("#7a5a3a", 1),
      lamp: new THREE.MeshStandardMaterial({ color: "#fff3c8", roughness: 0.3, emissive: "#ffd98a", emissiveIntensity: 0.9 }),
      beacon: new THREE.MeshStandardMaterial({ color: "#ff9a2e", roughness: 0.3, emissive: "#ff7a00", emissiveIntensity: 0.7 }),
    },
  };
}


/** Small shared details that break up the toy-like silhouettes without changing vehicle dimensions. */
function addFinishDetails(root: THREE.Group, id: VehicleId, kit: Kit) {
  const { mats } = kit;
  const panel = (material: keyof Kit["mats"], w: number, h: number, d: number, x: number, y: number, z: number, rz = 0) => {
    const mesh = new THREE.Mesh(kit.box, mats[material]);
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    mesh.rotation.z = rz;
    root.add(mesh);
    return mesh;
  };
  const bolt = (x: number, y: number, z: number) => panel("steel", 0.025, 0.025, 0.018, x, y, z);
  // Shared service details: access steps, side vents, rear lamps and protective trim.
  panel("dark", 0.035, 0.13, 0.22, -0.235, 0.31, 0.18);
  panel("dark", 0.035, 0.13, 0.22, 0.235, 0.31, 0.18);
  panel("steel", 0.055, 0.035, 0.16, -0.29, 0.22, 0.02);
  panel("steel", 0.055, 0.035, 0.16, 0.29, 0.22, 0.02);
  panel("red", 0.055, 0.06, 0.025, -0.19, 0.28, 0.47);
  panel("red", 0.055, 0.06, 0.025, 0.19, 0.28, 0.47);
  for (let i = 0; i < 4; i++) {
    panel("steel", 0.012, 0.11, 0.012, -0.12 + i * 0.035, 0.31, 0.285);
  }
  switch (id) {
    case "tractor":
      // Side engine cooling vents and reinforced front grille surround.
      for (let i = 0; i < 5; i++) {
        panel("dark", 0.018, 0.12, 0.012, -0.214, 0.43, -0.42 + i * 0.045);
        panel("dark", 0.018, 0.12, 0.012, 0.214, 0.43, -0.42 + i * 0.045);
      }
      panel("steel", 0.46, 0.035, 0.045, 0, 0.245, -0.77);
      bolt(-0.18, 0.245, -0.80); bolt(0.18, 0.245, -0.80);
      break;
    case "excavator":
      // Counterweight trim, access steps and hydraulic service covers.
      panel("dark", 0.46, 0.035, 0.12, 0, 0.36, 0.39);
      panel("steel", 0.045, 0.22, 0.045, 0.27, 0.34, 0.02);
      panel("steel", 0.045, 0.22, 0.045, -0.27, 0.34, 0.02);
      panel("yellow", 0.08, 0.035, 0.18, 0.16, 0.31, -0.12);
      break;
    case "bulldozer":
      // Heavy track guards, engine access panels and blade reinforcement.
      panel("steel", 0.035, 0.22, 0.54, -0.34, 0.22, 0.02);
      panel("steel", 0.035, 0.22, 0.54, 0.34, 0.22, 0.02);
      panel("dark", 0.28, 0.035, 0.04, 0, 0.39, -0.25);
      break;
    case "dump":
      // Cab door seams, mirror arms and rear chassis reinforcement.
      panel("dark", 0.012, 0.22, 0.16, -0.205, 0.45, -0.34);
      panel("dark", 0.012, 0.22, 0.16, 0.205, 0.45, -0.34);
      panel("steel", 0.025, 0.025, 0.22, -0.25, 0.54, -0.27);
      panel("steel", 0.025, 0.025, 0.22, 0.25, 0.54, -0.27);
      break;
    case "roller":
      // Side guards and a textured-looking drum edge made from narrow shared strips.
      panel("steel", 0.045, 0.12, 0.38, -0.28, 0.23, -0.2);
      panel("steel", 0.045, 0.12, 0.38, 0.28, 0.23, -0.2);
      panel("dark", 0.04, 0.035, 0.42, 0, 0.2, -0.3);
      break;
    case "crane":
      // Outrigger pads, cab steps and counterweight safety markings.
      panel("steel", 0.16, 0.045, 0.16, -0.32, 0.12, -0.12);
      panel("steel", 0.16, 0.045, 0.16, 0.32, 0.12, -0.12);
      panel("steel", 0.16, 0.045, 0.16, -0.32, 0.12, 0.42);
      panel("steel", 0.16, 0.045, 0.16, 0.32, 0.12, 0.42);
      panel("dark", 0.32, 0.025, 0.025, 0, 0.43, 0.33);
      break;
  }
  // Visible fasteners on the upper service deck add scale cues at gameplay camera distance.
  for (const x of [-0.16, 0.16]) for (const z of [-0.18, 0.18]) bolt(x, id === "tractor" ? 0.62 : 0.31, z);
}

function build(id: VehicleId, kit: Kit): MachineModel {
  const root = new THREE.Group();
  const { mats } = kit;
  const box = (parent: THREE.Object3D, m: keyof Kit["mats"], w: number, h: number, d: number, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(kit.box, mats[m]);
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const wheel = (radius: number, width: number, x: number, z: number, m: keyof Kit["mats"] = "dark") => {
    const assembly = new THREE.Group();
    assembly.position.set(x, radius, z);
    const mesh = new THREE.Mesh(kit.wheel, mats[m]);
    mesh.scale.set(width, radius, radius);
    assembly.add(mesh);
    const hub = new THREE.Mesh(kit.wheel, mats.steel);
    hub.scale.set(width * 1.025, radius * 0.38, radius * 0.38);
    assembly.add(hub);
    if (id === "tractor") {
      // Chunky agricultural lugs around the tyre circumference.
      const lugGeometry = kit.lug;
      for (let i = 0; i < 14; i++) {
        const angle = (i / 14) * Math.PI * 2;
        const lug = new THREE.Mesh(lugGeometry, mats.dark);
        lug.scale.set(width * 1.08, 0.065, 0.105);
        lug.position.set(0, Math.cos(angle) * radius * 0.97, Math.sin(angle) * radius * 0.97);
        lug.rotation.x = angle;
        assembly.add(lug);
      }
    }
    root.add(assembly);
    wheels.push(assembly);
    return assembly;
  };
  const steered: THREE.Object3D[] = [];
  const wheels: THREE.Object3D[] = [];
  /** A pair of headlights on the nose. */
  const lamps = (halfWidth: number, y: number, z: number) => {
    box(root, "lamp", 0.06, 0.045, 0.02, -halfWidth, y, z);
    box(root, "lamp", 0.06, 0.045, 0.02, halfWidth, y, z);
  };
  const tracks = () => {
    box(root, "dark", 0.13, 0.17, 0.82, -0.25, 0.085, 0);
    box(root, "dark", 0.13, 0.17, 0.82, 0.25, 0.085, 0);
  };
  const tool = new THREE.Group();
  root.add(tool);
  let load: THREE.Object3D | undefined;

  switch (id) {
    case "tractor": {
      // A more recognisable agricultural tractor silhouette: oversized rear tyres,
      // narrow steer axle, long bonnet and a framed glazed cab.
      wheel(0.29, 0.15, -0.29, 0.22);
      wheel(0.29, 0.15, 0.29, 0.22);
      steered.push(wheel(0.17, 0.105, -0.22, -0.34), wheel(0.17, 0.105, 0.22, -0.34));

      // Rear axle, chassis and sculpted bonnet.
      box(root, "dark", 0.48, 0.12, 0.72, 0, 0.25, 0.12);
      box(root, "yellow", 0.42, 0.32, 0.58, 0, 0.43, -0.28);
      box(root, "yellow", 0.38, 0.22, 0.26, 0, 0.39, -0.66);
      box(root, "dark", 0.4, 0.12, 0.035, 0, 0.35, -0.80);
      // Front grille and bumper.
      box(root, "dark", 0.27, 0.16, 0.025, 0, 0.40, -0.815);
      for (let i = 0; i < 5; i++) box(root, "steel", 0.012, 0.13, 0.012, -0.10 + i * 0.05, 0.40, -0.832);
      box(root, "steel", 0.5, 0.07, 0.12, 0, 0.20, -0.72);
      lamps(0.16, 0.53, -0.79);

      // Rear mudguards follow the large tyres.
      box(root, "yellow", 0.19, 0.045, 0.48, -0.29, 0.54, 0.20);
      box(root, "yellow", 0.19, 0.045, 0.48, 0.29, 0.54, 0.20);
      box(root, "yellow", 0.045, 0.18, 0.40, -0.38, 0.46, 0.20);
      box(root, "yellow", 0.045, 0.18, 0.40, 0.38, 0.46, 0.20);

      // Cab glass and visible structural pillars.
      box(root, "glass", 0.48, 0.42, 0.42, 0, 0.79, 0.18);
      box(root, "dark", 0.035, 0.48, 0.035, -0.24, 0.79, -0.02);
      box(root, "dark", 0.035, 0.48, 0.035, 0.24, 0.79, -0.02);
      box(root, "dark", 0.035, 0.48, 0.035, -0.24, 0.79, 0.39);
      box(root, "dark", 0.035, 0.48, 0.035, 0.24, 0.79, 0.39);
      box(root, "yellow", 0.53, 0.045, 0.49, 0, 1.04, 0.18);
      // Exhaust stack, air intake, mirrors and roof beacon.
      box(root, "dark", 0.035, 0.28, 0.035, 0.13, 0.70, -0.48);
      box(root, "steel", 0.055, 0.025, 0.055, 0.13, 0.85, -0.48);
      box(root, "dark", 0.025, 0.20, 0.025, -0.30, 0.77, 0.02);
      box(root, "dark", 0.025, 0.20, 0.025, 0.30, 0.77, 0.02);
      box(root, "steel", 0.10, 0.055, 0.035, -0.34, 0.87, 0.02);
      box(root, "steel", 0.10, 0.055, 0.035, 0.34, 0.87, 0.02);
      box(root, "beacon", 0.07, 0.06, 0.07, 0, 1.10, 0.18);
      // Driver cockpit details, visible through the cab glass and from the first-person camera.
      box(root, "dark", 0.40, 0.10, 0.16, 0, 0.59, -0.015);
      box(root, "steel", 0.16, 0.018, 0.07, 0, 0.65, -0.055);
      const steering = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.012, 6, 18), mats.dark);
      steering.position.set(0, 0.70, 0.06);
      root.add(steering);
      const steeringHub = new THREE.Mesh(kit.box, mats.steel);
      steeringHub.scale.set(0.025, 0.025, 0.025);
      steeringHub.position.set(0, 0.70, 0.06);
      root.add(steeringHub);
      const steeringColumn = new THREE.Mesh(kit.box, mats.dark);
      steeringColumn.scale.set(0.018, 0.13, 0.018);
      steeringColumn.position.set(0, 0.64, 0.06);
      steeringColumn.rotation.x = -0.35;
      root.add(steeringColumn);

      // Three-point hitch and rear implement.
      box(root, "steel", 0.045, 0.20, 0.045, -0.16, 0.20, 0.52);
      box(root, "steel", 0.045, 0.20, 0.045, 0.16, 0.20, 0.52);
      tool.position.set(0, 0.22, 0.52);
      box(tool, "steel", 0.05, 0.05, 0.28, -0.14, 0, 0.08);
      box(tool, "steel", 0.05, 0.05, 0.28, 0.14, 0, 0.08);
      box(tool, "yellow", 0.40, 0.08, 0.07, 0, 0, 0.23);
      break;
    }
    case "excavator": {
      tracks();
      box(root, "yellow", 0.44, 0.2, 0.5, 0, 0.29, 0.06);
      box(root, "dark", 0.44, 0.2, 0.14, 0, 0.29, 0.38);
      box(root, "glass", 0.18, 0.22, 0.24, -0.12, 0.5, -0.04);
      box(root, "yellow", 0.2, 0.03, 0.26, -0.12, 0.625, -0.04);
      box(root, "dark", 0.04, 0.14, 0.04, 0.14, 0.46, 0.3);
      box(root, "beacon", 0.05, 0.04, 0.05, -0.12, 0.66, 0.04);
      lamps(0.16, 0.33, -0.195);
      tool.position.set(0.08, 0.38, -0.14);
      const boom = box(tool, "yellow", 0.08, 0.09, 0.52, 0, 0.16, -0.22);
      boom.rotation.x = 0.62;
      const stick = box(tool, "yellow", 0.06, 0.07, 0.4, 0, 0.18, -0.56);
      stick.rotation.x = -0.9;
      box(tool, "steel", 0.16, 0.12, 0.13, 0, 0.0, -0.7);
      // The hydraulic ram that lifts the boom.
      const ram = box(tool, "steel", 0.03, 0.03, 0.3, 0, 0.06, -0.12);
      ram.rotation.x = 0.95;
      break;
    }
    case "bulldozer": {
      tracks();
      box(root, "yellow", 0.36, 0.2, 0.62, 0, 0.28, 0.02);
      box(root, "glass", 0.3, 0.22, 0.26, 0, 0.49, 0.16);
      box(root, "yellow", 0.34, 0.03, 0.3, 0, 0.615, 0.16);
      box(root, "dark", 0.04, 0.16, 0.04, 0.1, 0.46, -0.14);
      // The ripper at the tail.
      box(root, "steel", 0.3, 0.06, 0.1, 0, 0.2, 0.37);
      box(root, "steel", 0.04, 0.16, 0.04, 0, 0.12, 0.41);
      lamps(0.13, 0.66, 0.0);
      tool.position.set(0, 0.16, -0.5);
      box(tool, "steel", 0.72, 0.26, 0.05, 0, 0, 0);
      box(tool, "yellow", 0.05, 0.06, 0.2, -0.3, -0.02, 0.1);
      box(tool, "yellow", 0.05, 0.06, 0.2, 0.3, -0.02, 0.1);
      break;
    }
    case "dump": {
      steered.push(wheel(0.11, 0.09, -0.21, -0.3), wheel(0.11, 0.09, 0.21, -0.3));
      for (const z of [0.14, 0.34]) {
        wheel(0.11, 0.09, -0.21, z);
        wheel(0.11, 0.09, 0.21, z);
      }
      box(root, "dark", 0.34, 0.07, 0.9, 0, 0.18, 0);
      box(root, "steel", 0.42, 0.05, 0.03, 0, 0.2, -0.455);
      box(root, "steel", 0.03, 0.26, 0.03, 0.17, 0.5, -0.22);
      lamps(0.14, 0.28, -0.445);
      box(root, "orange", 0.4, 0.2, 0.2, 0, 0.32, -0.34);
      box(root, "glass", 0.36, 0.14, 0.14, 0, 0.47, -0.33);
      box(root, "orange", 0.4, 0.03, 0.2, 0, 0.55, -0.34);
      // The bed hinges at the tail and tips its load out behind.
      tool.position.set(0, 0.22, 0.44);
      box(tool, "orange", 0.46, 0.04, 0.62, 0, 0, -0.31);
      box(tool, "orange", 0.03, 0.2, 0.62, -0.215, 0.1, -0.31);
      box(tool, "orange", 0.03, 0.2, 0.62, 0.215, 0.1, -0.31);
      box(tool, "orange", 0.46, 0.24, 0.03, 0, 0.12, -0.62);
      load = box(tool, "soil", 0.38, 0.16, 0.54, 0, 0.12, -0.31);
      break;
    }
    case "roller": {
      wheel(0.17, 0.1, -0.22, 0.24);
      wheel(0.17, 0.1, 0.22, 0.24);
      box(root, "yellow", 0.36, 0.2, 0.44, 0, 0.3, 0.16);
      box(root, "glass", 0.3, 0.2, 0.22, 0, 0.5, 0.18);
      box(root, "yellow", 0.34, 0.03, 0.26, 0, 0.615, 0.18);
      box(root, "yellow", 0.04, 0.08, 0.4, -0.27, 0.22, -0.2);
      box(root, "yellow", 0.04, 0.08, 0.4, 0.27, 0.22, -0.2);
      box(root, "beacon", 0.05, 0.04, 0.05, 0, 0.65, 0.18);
      lamps(0.12, 0.36, -0.065);
      tool.position.set(0, 0.19, -0.3);
      const drum = new THREE.Mesh(kit.wheel, mats.steel);
      drum.scale.set(0.5, 0.19, 0.19);
      tool.add(drum);
      break;
    }
    case "crane": {
      steered.push(wheel(0.1, 0.08, -0.2, -0.32), wheel(0.1, 0.08, 0.2, -0.32));
      for (const z of [0.08, 0.32]) {
        wheel(0.1, 0.08, -0.2, z);
        wheel(0.1, 0.08, 0.2, z);
      }
      box(root, "blue", 0.38, 0.12, 0.94, 0, 0.2, 0);
      // Outrigger beams folded under the deck.
      box(root, "steel", 0.46, 0.04, 0.05, 0, 0.14, -0.12);
      box(root, "steel", 0.46, 0.04, 0.05, 0, 0.14, 0.46);
      box(root, "beacon", 0.05, 0.04, 0.05, 0.1, 0.54, -0.36);
      lamps(0.13, 0.3, -0.455);
      box(root, "blue", 0.36, 0.16, 0.18, 0, 0.34, -0.36);
      box(root, "glass", 0.32, 0.12, 0.12, 0, 0.46, -0.36);
      box(root, "yellow", 0.3, 0.14, 0.3, 0, 0.33, 0.22);
      // The boom hinges on the turntable at the tail and reaches forward over the cab.
      tool.position.set(0, 0.44, 0.24);
      box(tool, "yellow", 0.08, 0.08, 1.0, 0, 0, -0.5);
      box(tool, "dark", 0.012, 0.3, 0.012, 0, -0.15, -0.98);
      box(tool, "steel", 0.06, 0.06, 0.06, 0, -0.32, -0.98);
      tool.rotation.x = 0.32;
      break;
    }
  }
  const workPoint = new THREE.Object3D();
  // Anchors are local to the moving implement and sit at its actual working edge.
  const workPointByMachine: Record<VehicleId, [number, number, number]> = {
    tractor: [0, -0.12, 0.23],
    excavator: [0, 0, -0.76],
    bulldozer: [0, -0.13, 0],
    dump: [0, -0.08, -0.60],
    roller: [0, -0.19, 0],
    crane: [0, -0.32, -0.98],
  };
  workPoint.position.set(...workPointByMachine[id]);
  tool.add(workPoint);
  addFinishDetails(root, id, kit);
  return { root, tool, workPoint, load, steered, wheels };
}

/** All six machines, sharing one set of geometries and materials. */
export function buildMachines(ids: readonly VehicleId[]) {
  const kit = makeKit();
  const models = {} as Record<VehicleId, MachineModel>;
  for (const id of ids) models[id] = build(id, kit);
  return {
    models,
    dispose() {
      kit.box.dispose();
      kit.wheel.dispose();
      kit.lug.dispose();
      for (const m of Object.values(kit.mats)) m.dispose();
    },
  };
}

/** Where a machine's tool rests, and how far it swings at the middle of a job. */
export const TOOL_REST: Record<VehicleId, { x: number; y: number }> = {
  tractor: { x: 0, y: 0.22 },
  excavator: { x: 0, y: 0.38 },
  bulldozer: { x: 0, y: 0.16 },
  dump: { x: 0, y: 0.22 },
  roller: { x: 0, y: 0.19 },
  crane: { x: 0.32, y: 0.44 },
};
export const TOOL_SWING: Record<VehicleId, { x: number; y: number }> = {
  tractor: { x: 0.5, y: 0.1 },
  excavator: { x: -0.55, y: -0.06 },
  bulldozer: { x: 0, y: -0.1 },
  dump: { x: 0.75, y: 0 },
  roller: { x: 0, y: 0 },
  crane: { x: 0.45, y: 0 },
};
