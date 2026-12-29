// Browser build: the WebGL preview can load Metro-bundled GLB assets directly.
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { Asset } from "expo-asset";

import type * as World from "./world";

const notHere = (): never => {
  throw new Error("3D builds only where the scene renders");
};

/** Loads a bundled GLB in the browser preview using Metro's resolved asset URL. */
export async function loadGLB(module: number): Promise<GLTF> {
  const asset = Asset.fromModule(module);
  await asset.downloadAsync();
  const uri = asset.localUri ?? asset.uri;
  const response = await fetch(uri);
  if (!response.ok) throw new Error(`loadGLB: failed to fetch bundled asset (${response.status})`);
  const bytes = await response.arrayBuffer();
  const basePath = uri.slice(0, uri.lastIndexOf("/") + 1);
  return new GLTFLoader().parseAsync(bytes, basePath);
}
export const makeWater: typeof World.makeWater = notHere;
export const makeBlades: typeof World.makeBlades = notHere;
export const blockSeams: typeof World.blockSeams = notHere;
