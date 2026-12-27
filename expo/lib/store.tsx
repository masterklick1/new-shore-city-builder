import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { applyWork, buyVehicle, newGame, upgradeVehicle, type GameState } from "./game/engine";
import type { VehicleId } from "./game/vehicles";
import { N, SPAWN } from "./game/world";
import { STRINGS, type Lang } from "./i18n";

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
  work: (x: number, y: number) => ReturnType<typeof applyWork>;
  buy: (id: VehicleId) => boolean;
  upgrade: (id: VehicleId) => boolean;
  restartChapter: () => void;
}

const StoreContext = createContext<Store | null>(null);

export function GameProvider({ children }: { children: ReactNode }) {
  const [save, setSave] = useState<Save>(fresh);
  const [ready, setReady] = useState(false);
  const latest = useRef(save);

  const commit = useCallback((next: Save) => {
    latest.current = next;
    setSave(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (!raw) return;
        const stored = JSON.parse(raw) as Partial<Save>;
        if (typeof stored.grid !== "string" || stored.grid.length !== N * N) return;
        const next = { ...fresh(), ...stored };
        latest.current = next;
        setSave(next);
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
      work: (x, y) => {
        const result = applyWork(latest.current, latest.current.machine, x, y);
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

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>;
}

export function useGame(): Store {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useGame needs GameProvider");
  return store;
}
