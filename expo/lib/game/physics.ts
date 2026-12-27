import type { Vehicle } from "./vehicles";
import { getTile, grip, groundHeight, isBlocking, sideGrip } from "./world";

export interface Body {
  x: number;
  y: number;
  /** Radians, 0 pointing up the map (north), growing clockwise. */
  heading: number;
  /** Tiles per second along the machine's own nose; negative in reverse. */
  speed: number;
  /** Current wheel angle in radians. */
  steer: number;
  /** Tiles per second sideways (to the machine's right): what is left of a turn the tyres did not hold. */
  slip?: number;
  /** Height of the ground under the machine. */
  z?: number;
  /** Nose up (positive) and right side up (positive), in radians: the slope plus what the suspension adds. */
  pitch?: number;
  roll?: number;
  pitchRate?: number;
  rollRate?: number;
}

export interface Controls {
  /** 1 gas, -1 brake then reverse, 0 coasting. */
  throttle: number;
  /** -1 left, 1 right. */
  steer: number;
}

const MAX_STEER = 0.6;
const HALF_LENGTH = 0.36;
/** Pull of a slope, in tiles per second squared per unit of grade. */
const GRAVITY = 5.5;
/** A parked machine holds on grades up to this. */
const HOLD_GRADE = 0.3;
/** Suspension: stiffness and damping of the body on its springs, and how far it leans per unit of acceleration. */
const SPRING = 70;
const DAMPING = 11;
const DIVE = 0.035;
const LEAN = 0.03;
/** A full bed makes the dump truck this much slower to pick up speed and to stop. */
const LADEN = 0.65;

export const forward = (heading: number) => ({ x: Math.sin(heading), y: -Math.cos(heading) });
const right = (heading: number) => ({ x: Math.cos(heading), y: Math.sin(heading) });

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

/** Rise per tile of travel along a direction, measured across the machine's own length. */
function grade(grid: string, x: number, y: number, dir: { x: number; y: number }, reach: number): number {
  const ahead = groundHeight(grid, x + dir.x * reach, y + dir.y * reach);
  const behind = groundHeight(grid, x - dir.x * reach, y - dir.y * reach);
  return (ahead - behind) / (2 * reach);
}

/**
 * Advances one machine by `dt` seconds: engine, brakes and rolling resistance along its nose, the pull of the slope
 * it stands on, tyres that hold a turn only as well as the ground lets them, and a body that dives, squats and leans
 * on its springs. Returns the new body and whether it ran into something.
 */
export function step(body: Body, input: Controls, spec: Vehicle, boost: number, grid: string, dt: number, laden = false) {
  const here = getTile(grid, Math.floor(body.x), Math.floor(body.y));
  const top = spec.maxSpeed * boost * grip(here);
  const weight = laden ? LADEN : 1;
  const f0 = forward(body.heading);
  const r0 = right(body.heading);
  let speed = body.speed;
  let slip = body.slip ?? 0;
  let steer = body.steer;
  let heading = body.heading;

  steer += (input.steer * MAX_STEER - steer) * Math.min(1, dt * 6);

  // The engine pulls hardest from a standstill and runs out of breath near top speed.
  const pull = spec.accel * weight * Math.max(0.25, 1 - Math.abs(speed) / (top * 1.3));
  const braking = spec.accel * 2.5 * weight;
  if (input.throttle > 0) speed += (speed < 0 ? braking : pull) * dt;
  else if (input.throttle < 0) speed -= (speed > 0 ? braking : pull * 0.8) * dt;

  // The slope: a machine in a tunnel bore stands on the bore's floor, not on the mountain above it.
  const slope = here === "t" ? 0 : grade(grid, body.x, body.y, f0, HALF_LENGTH);
  const cross = here === "t" ? 0 : grade(grid, body.x, body.y, r0, 0.25);
  const parked = input.throttle === 0 && Math.abs(speed) < 0.15 && Math.abs(slope) < HOLD_GRADE;
  if (!parked) speed -= GRAVITY * slope * dt;

  if (input.throttle === 0) {
    // Rolling resistance: the machine coasts to a stop instead of halting dead.
    const drag = (0.9 + Math.abs(speed) * 0.6) * dt;
    speed = Math.abs(speed) <= drag ? 0 : speed - Math.sign(speed) * drag;
  }
  if (speed > top) speed = Math.max(top, speed - spec.accel * 3 * dt);
  if (speed < -top * 0.45) speed = Math.min(-top * 0.45, speed + spec.accel * 3 * dt);

  // Turning: wheels steer through the wheelbase, tracks turn the machine on the spot.
  const turn =
    spec.pivot && Math.abs(speed) < 0.3 ? input.steer * 1.6 : (speed / spec.wheelbase) * Math.tan(steer);
  heading += turn * dt;

  // The machine keeps going the way it was going; the tyres pull that back onto the nose as far as the ground holds.
  const vx = f0.x * speed + r0.x * slip;
  const vy = f0.y * speed + r0.y * slip;
  const f = forward(heading);
  const r = right(heading);
  speed = vx * f.x + vy * f.y;
  slip = (vx * r.x + vy * r.y) * Math.exp(-sideGrip(here) * (spec.pivot ? 1.6 : 1) * dt);

  const nx = body.x + (f.x * speed + r.x * slip) * dt;
  const ny = body.y + (f.y * speed + r.y * slip) * dt;

  // The body on its springs: it settles on the slope, dives under braking, squats under power, leans out of a turn.
  const push = dt > 0 ? (speed - body.speed) / dt : 0;
  const pitchRest = Math.atan(slope) + Math.max(-0.12, Math.min(0.12, push * DIVE));
  const rollRest = Math.atan(cross) + Math.max(-0.1, Math.min(0.1, speed * turn * LEAN));
  let pitch = body.pitch ?? pitchRest;
  let roll = body.roll ?? rollRest;
  let pitchRate = body.pitchRate ?? 0;
  let rollRate = body.rollRate ?? 0;
  pitchRate += ((pitchRest - pitch) * SPRING - pitchRate * DAMPING) * dt;
  rollRate += ((rollRest - roll) * SPRING - rollRate * DAMPING) * dt;
  pitch += pitchRate * dt;
  roll += rollRate * dt;

  if (blocked(grid, nx, ny, heading)) {
    // Keep the turn only when the machine still fits where it stands; the hit throws the nose down.
    const keptHeading = blocked(grid, body.x, body.y, heading) ? body.heading : heading;
    const hit = Math.abs(speed) > 0.6;
    return {
      body: {
        x: body.x,
        y: body.y,
        heading: keptHeading,
        speed: -speed * 0.2,
        steer,
        slip: 0,
        z: groundHeight(grid, body.x, body.y),
        pitch,
        roll,
        pitchRate: pitchRate - (hit ? Math.min(2.5, Math.abs(speed)) : 0),
        rollRate,
      },
      bumped: hit,
    };
  }
  return {
    body: { x: nx, y: ny, heading, speed, steer, slip, z: groundHeight(grid, nx, ny), pitch, roll, pitchRate, rollRate },
    bumped: false,
  };
}
