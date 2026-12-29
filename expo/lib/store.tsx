import AsyncStorage from "@react-native-async-storage/async-storage";
import { useGlobalSearchParams } from "expo-router";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { applyWork, buyVehicle, newGame, upgradeVehicle, type GameState } from "./game/engine";
import type { VehicleId } from "./game/vehicles";
import type { BuildingType } from "./game/building-catalog";
import { getTile, isBlocking, N, SPAWN } from "./game/world";
import { STRINGS, type Lang } from "./i18n";
import { readSampleParam, SAMPLE_PARAM, sampleGame } from "./sample-data";
import { shouldApplyHydratedSave } from "./persistence";

const KEY = "newshore.save.v1";

interface Save extends GameState {
  lang: Lang;
  /** The machine the player is sitting in. */
  machine: VehicleId;
  pose: { x: number; y: number; heading: number };
}

const fresh = (): Save => ({ ...newGame(), lang: "ru", machine: "tractor", pose: { ...SPAWN } });

interface Store {
  save: Save;
  /** False until the saved game has been read from the phone. */
  ready: boolean;
  t: (typeof STRINGS)[Lang];
  setLang: (lang: Lang) => void;
  setMachine: (id: VehicleId) => void;
  setPose: (pose: Save["pose"]) => void;
  work: (x: number, y: number, buildingType?: BuildingType) => ReturnType<typeof applyWork>;
  buy: (id: VehicleId) => boolean;
  upgrade: (id: VehicleId) => boolean;
  restartChapter: () => void;
}

const StoreContext = createContext<Store | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const [own, setOwn] = useState<Save>(fresh);
  // The made-up game shown for store screenshots; it never reaches the phone's storage.
  const [sample, setSample] = useState<Save>(() => ({ ...fresh(), lang: "en", ...sampleGame() }));
  const [ready, setReady] = useState(false);
  const sampleOn = readSampleParam(useGlobalSearchParams()[SAMPLE_PARAM]);
  const save = sampleOn ? sample : own;
  const latest = useRef(save);
  const sampleMode = useRef(sampleOn);
  // Any player action wins over a storage read that started before that action.
  const mutationRevision = useRef(0);
  if (sampleMode.current !== sampleOn) {
    sampleMode.current = sampleOn;
    latest.current = save;
  }

  const commit = useCallback((next: Save) => {
    mutationRevision.current += 1;
    latest.current = next;
    if (sampleMode.current) {
      setSample(next);
      return;
    }
    setOwn(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  useEffect(() => {
    const revisionAtStart = mutationRevision.current;
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        // A player may act while AsyncStorage is reading. Never replace newer in-memory state.
        if (!shouldApplyHydratedSave(revisionAtStart, mutationRevision.current)) return;
        if (!raw) return;
        const stored = JSON.parse(raw) as Partial<Save>;
        if (typeof stored.grid !== "string" || stored.grid.length !== N * N) return;
        const next = { ...fresh(), ...stored };
        const pose = next.pose;
        const poseIsValid =
          Number.isFinite(pose?.x) &&
          Number.isFinite(pose?.y) &&
          Number.isFinite(pose?.heading) &&
          !isBlocking(getTile(next.grid, Math.floor(pose.x), Math.floor(pose.y)));
        // Old saves can leave the machine inside a tree, rock, river or building.
        // Recover to the known clear starting pad instead of spawning permanently blocked.
        if (!poseIsValid) next.pose = { ...SPAWN };
        if (!sampleMode.current) latest.current = next;
        setOwn(next);
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  const store = useMemo<Store>(
    () => ({
      save,
      ready,
      t: STRINGS[save.lang],
      setLang: (lang) => commit({ ...latest.current, lang }),
      setMachine: (machine) => commit({ ...latest.current, machine }),
      setPose: (pose) => commit({ ...latest.current, pose }),
      work: (x, y, buildingType) => {
        const result = applyWork(latest.current, latest.current.machine, x, y, buildingType);
        if (result) commit({ ...latest.current, ...result.state });
        return result;
      },
      buy: (id) => {
        const next = buyVehicle(latest.current, id);
        if (next) commit({ ...latest.current, ...next });
        return next !== null;
      },
      upgrade: (id) => {
        const next = upgradeVehicle(latest.current, id);
        if (next) commit({ ...latest.current, ...next });
        return next !== null;
      },
      restartChapter: () => commit({ ...latest.current, counts: {} }),
    }),
    [save, ready, commit],
  );

  return <StoreContext.Provider value={store}>{ready ? children : null}</StoreContext.Provider>;
}

export function useGame(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useGame needs GameProvider");
  return store;
}
