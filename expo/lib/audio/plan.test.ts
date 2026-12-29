import { describe, expect, test } from "bun:test";

import { VEHICLES } from "../game/vehicles";
import { AUDIO_KEY, CLIPS, DEFAULT_AUDIO, MACHINE_SOUNDS, machineClips, mix, parseAudioSettings, stepVolume, workSounds } from "./plan";

describe("sound settings", () => {
  test("are stored apart from the game save", () => {
    expect(AUDIO_KEY).toBe("newshore.audio.v1");
  });

  test("fall back to the defaults when nothing or rubbish is stored", () => {
    expect(parseAudioSettings(null)).toEqual(DEFAULT_AUDIO);
    expect(parseAudioSettings("{oops")).toEqual(DEFAULT_AUDIO);
    expect(parseAudioSettings('{"enabled":"yes","volume":"loud"}')).toEqual(DEFAULT_AUDIO);
  });

  test("keep what the player chose, with volume inside 0..1", () => {
    expect(parseAudioSettings('{"enabled":false,"volume":0.4}')).toEqual({ enabled: false, volume: 0.4 });
    expect(parseAudioSettings('{"enabled":true,"volume":7}').volume).toBe(1);
    expect(parseAudioSettings('{"enabled":true,"volume":-1}').volume).toBe(0);
  });

  test("volume steps stop at silence and at full", () => {
    expect(stepVolume(0.8, 1)).toBe(1);
    expect(stepVolume(1, 1)).toBe(1);
    expect(stepVolume(0.2, -1)).toBe(0);
    expect(stepVolume(0, -1)).toBe(0);
  });
});

describe("machine sounds", () => {
  test("all six machines have an engine, and every one of the 23 clips is used", () => {
    expect(CLIPS).toHaveLength(23);
    const used = new Set<string>();
    for (const { id } of VEHICLES) {
      const own = machineClips(id);
      expect(own).toContain(MACHINE_SOUNDS[id].engine);
      for (const clip of own) used.add(clip);
      const drive = MACHINE_SOUNDS[id].drive;
      if (drive) expect(own).toContain(drive);
    }
    expect(used.size).toBe(23);
  });

  test("a machine only ever plays clips from its own folder", () => {
    for (const { id } of VEHICLES) {
      const own = machineClips(id);
      for (const kind of ["fell", "level", "dig", "quarry", "tunnel", "load", "haul", "pave", "build", "bridge"] as const) {
        const { start, loop, end } = workSounds(id, kind);
        for (const clip of [start, loop, end]) if (clip) expect(own).toContain(clip);
      }
    }
  });

  test("the dump truck tips its bed only when unloading", () => {
    expect(workSounds("dump", "load").start).toBeNull();
    expect(workSounds("dump", "haul").start).toBe("dump_truck/bed_lift");
  });
});

describe("mix", () => {
  test("a standing machine only idles", () => {
    const m = mix(0, 0, false);
    expect(m.driveVolume).toBe(0);
    expect(m.engineRate).toBe(1);
  });

  test("the engine revs and the ground gets louder with speed", () => {
    const slow = mix(0.3, 1, false);
    const fast = mix(1, 1, false);
    expect(fast.engineRate).toBeGreaterThan(slow.engineRate);
    expect(fast.driveVolume).toBeGreaterThan(slow.driveVolume);
    expect(fast.engineVolume).toBeLessThanOrEqual(1);
    expect(fast.driveVolume).toBeLessThanOrEqual(1);
  });

  test("the engine works harder during a job", () => {
    expect(mix(0, 0, true).engineRate).toBeGreaterThan(mix(0, 0, false).engineRate);
  });
});
