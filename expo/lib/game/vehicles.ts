export type VehicleId = "tractor" | "excavator" | "bulldozer" | "crane" | "dump" | "roller";

export interface Vehicle {
  id: VehicleId;
  /** Coins; 0 for the two machines left in the old garage. */
  price: number;
  /** Tiles per second on firm ground. */
  maxSpeed: number;
  /** Tiles per second squared. */
  accel: number;
  /** Distance between axles in tiles: longer machines turn wider. */
  wheelbase: number;
  /** Tracked machines turn on the spot. */
  pivot: boolean;
}

export const VEHICLES: readonly Vehicle[] = [
  { id: "tractor", price: 0, maxSpeed: 3.2, accel: 2.6, wheelbase: 0.75, pivot: false },
  { id: "excavator", price: 0, maxSpeed: 1.8, accel: 2.0, wheelbase: 0.6, pivot: true },
  { id: "bulldozer", price: 250, maxSpeed: 2.0, accel: 2.2, wheelbase: 0.6, pivot: true },
  { id: "crane", price: 350, maxSpeed: 3.0, accel: 1.8, wheelbase: 1.0, pivot: false },
  { id: "dump", price: 500, maxSpeed: 4.2, accel: 2.4, wheelbase: 0.95, pivot: false },
  { id: "roller", price: 600, maxSpeed: 2.2, accel: 1.6, wheelbase: 0.8, pivot: false },
];

export const vehicle = (id: VehicleId): Vehicle => VEHICLES.find((v) => v.id === id) ?? VEHICLES[0];

export const MAX_UPGRADE = 3;
/** Each engine level adds 12% top speed and takes 15% off the time a job takes. */
export const upgradePrice = (level: number) => 200 * (level + 1);
export const speedBoost = (level: number) => 1 + 0.12 * level;
