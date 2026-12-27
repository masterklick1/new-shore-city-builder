import type { Vehicle } from "./vehicles";
import { getTile, grip, isBlocking } from "./world";

export interface Body {
  x: number;
  y: number;
  /** Radians, 0 pointing up the map, growing clockwise. */
  heading: number;
  /** Tiles per second; negative in reverse. */
  speed: number;
  /** Current wheel angle in radians. */
  steer: number;
}

export interface Controls {
  /** 1 gas, -1 brake then reverse, 0 coasting. */
  throttle: number;
  /** -1 left, 1 right. */
  steer: number;
}

const MAX_STEER = 0.6;
const HALF_LENGTH = 0.36;

export const forward = (heading: number) => ({ x: Math.sin(heading), y: -Math.cos(heading) });

/** The tile the machine's tool reaches: the one right in front of it. */
export function targetTile(body: Body) {
  const f = forward(body.heading);
  return { x: Math.floor(body.x + f.x * 0.95), y: Math.floor(body.y + f.y * 0.95) };
}

function blocked(grid: string, x: number, y: number, heading: number): boolean {
  const f = forward(heading);
  for (const k of [HALF_LENGTH, 0, -HALF_LENGTH]) {
    if (isBlocking(getTile(grid, Math.floor(x + f.x * k), Math.floor(y + f.y * k)))) return true;
  }
  return false;
}

/** Advances one machine by `dt` seconds. Returns the new body and whether it ran into something. */
export function step(body: Body, input: Controls, spec: Vehicle, boost: number, grid: string, dt: number) {
  const here = getTile(grid, Math.floor(body.x), Math.floor(body.y));
  const top = spec.maxSpeed * boost * grip(here);
  let { speed, steer, heading } = body;

  steer += (input.steer * MAX_STEER - steer) * Math.min(1, dt * 6);

  if (input.throttle > 0) {
    speed += (speed < 0 ? spec.accel * 2.5 : spec.accel) * dt;
  } else if (input.throttle < 0) {
    speed -= (speed > 0 ? spec.accel * 2.5 : spec.accel * 0.8) * dt;
  } else {
    // Rolling resistance: the machine coasts to a stop instead of halting dead.
    const drag = (0.9 + Math.abs(speed) * 0.6) * dt;
    speed = Math.abs(speed) <= drag ? 0 : speed - Math.sign(speed) * drag;
  }
  if (speed > top) speed = Math.max(top, speed - spec.accel * 3 * dt);
  if (speed < -top * 0.45) speed = -top * 0.45;

  if (spec.pivot && Math.abs(speed) < 0.3) heading += input.steer * 1.6 * dt;
  else heading += (speed / spec.wheelbase) * Math.tan(steer) * dt;

  const f = forward(heading);
  const nx = body.x + f.x * speed * dt;
  const ny = body.y + f.y * speed * dt;

  if (blocked(grid, nx, ny, heading)) {
    // Keep the turn only when the machine still fits where it stands.
    const keptHeading = blocked(grid, body.x, body.y, heading) ? body.heading : heading;
    return { body: { x: body.x, y: body.y, heading: keptHeading, speed: -speed * 0.2, steer }, bumped: Math.abs(speed) > 0.6 };
  }
  return { body: { x: nx, y: ny, heading, speed, steer }, bumped: false };
}
