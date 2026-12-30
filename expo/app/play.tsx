import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SymbolView } from "expo-symbols";
import { useEffect, useRef, useState } from "react";
import { Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HoldButton } from "@/components/HoldButton";
import { BuildingPicker } from "@/components/BuildingPicker";
import { useToast } from "@/components/ui/Toast";
import { Valley3D } from "@/components/Valley3D";
import { ValleyMap } from "@/components/ValleyMap";
import { machineAudio } from "@/lib/audio/machine-audio";
import { setAudioSettings, useAudioSettings } from "@/lib/audio/settings";
import { actionFor, workSeconds } from "@/lib/game/engine";
import type { BuildingType } from "@/lib/game/building-catalog";
import { step, targetTile, type Body } from "@/lib/game/physics";
import { ACTS, CHAPTERS, FINALE, MACHINE_FOR } from "@/lib/game/story";
import { speedBoost, vehicle } from "@/lib/game/vehicles";
import { getTile, SPAWN } from "@/lib/game/world";
import { impact, success, tick } from "@/lib/haptics";
import type { ValleyView } from "@/lib/scene/valley3d";
import { ACTION, HINT, MACHINE_NAME, OBJECTIVE } from "@/lib/i18n";
import { DISPLAY, DISPLAY_MEDIUM, MACHINE_SPRITE } from "@/lib/sprites";
import { useGame } from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { GROUND, HUD, TILE } from "@/lib/terrain";

const ROMAN = ["", "I", "II", "III", "IV"];
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export default function PlayScreen() {
  const { save, t, work, setMachine, setPose, restartChapter } = useGame();
  const router = useRouter();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const lang = save.lang;
  const landscape = width > height;

  const body = useRef<Body>({ ...save.pose, speed: 0, steer: 0 });
  const input = useRef({ throttle: 0, steer: 0 });
  const heldControls = useRef({ forward: false, reverse: false, left: false, right: false });
  const live = useRef({ grid: save.grid, buildingTypes: save.buildingTypes, machine: save.machine, level: save.upgrades[save.machine] ?? 0, halted: false, loaded: save.loaded, canWork: false });
  // The job in hand, for the tool's swing in 3D.
  const job = useRef<{ start: number; ms: number } | null>(null);
  // Try the 3D scene on every platform; fall back to the map only if the renderer fails.
  const [view3D, setView3D] = useState(true);
  const [target, setTarget] = useState(() => targetTile(body.current));
  const [speed, setSpeed] = useState(0);
  const [working, setWorking] = useState(false);
  const [buildingPickerOpen, setBuildingPickerOpen] = useState(false);
  // The chapter just finished, shown on the board until the player goes on.
  const [finished, setFinished] = useState<number | null>(null);
  const audioSettings = useAudioSettings();

  const chapter = CHAPTERS[save.chapter];
  const [timeLeft, setTimeLeft] = useState(chapter?.timeLimit ?? 0);

  live.current.grid = save.grid;
  live.current.buildingTypes = save.buildingTypes;
  live.current.machine = save.machine;
  live.current.level = save.upgrades[save.machine] ?? 0;
  live.current.halted = working || finished !== null;
  live.current.loaded = save.loaded;

  const x = useSharedValue(body.current.x);
  const y = useSharedValue(body.current.y);
  const heading = useSharedValue(body.current.heading);
  const progress = useSharedValue(0);

  // The cab sits a little above the middle, clear of the controls.
  const cx = width / 2;
  const cy = height * 0.42;

  const shown = useRef({ x: -1, y: -1, hudAt: 0 });
  // One step of the game; the 3D scene calls it from its frame loop, the view from above from its own.
  const advance = useRef((dt: number): ValleyView => {
    const state = live.current;
    if (dt > 0) {
      const controls = state.halted ? { throttle: 0, steer: 0 } : input.current;
      const laden = state.loaded && state.machine === "dump";
      const result = step(body.current, controls, vehicle(state.machine), speedBoost(state.level), state.grid, dt, laden);
      if (state.halted) {
        result.body.speed = 0;
        result.body.slip = 0;
      }
      if (result.bumped) impact();
      machineAudio.drive(result.body.speed / (vehicle(state.machine).maxSpeed * speedBoost(state.level)), controls.throttle);
      body.current = result.body;
      const ahead = targetTile(result.body);
      if (ahead.x !== shown.current.x || ahead.y !== shown.current.y) {
        shown.current.x = ahead.x;
        shown.current.y = ahead.y;
        setTarget(ahead);
      }
      const now = Date.now();
      if (now - shown.current.hudAt > 250) {
        shown.current.hudAt = now;
        setSpeed(Math.round(Math.abs(result.body.speed) * 9));
      }
    }
    const work = job.current ? Math.min(1, (Date.now() - job.current.start) / job.current.ms) : 0;
    return { body: body.current, grid: state.grid, buildingTypes: state.buildingTypes, machine: state.machine, loaded: state.loaded, canWork: state.canWork && !state.halted, work };
  });

  useEffect(() => {
    if (view3D) return;
    let frame = 0;
    let last = Date.now();
    const loop = () => {
      const now = Date.now();
      const { body: b } = advance.current(Math.min(0.05, (now - last) / 1000));
      last = now;
      x.value = b.x;
      y.value = b.y;
      heading.value = b.heading;
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
    // The loop reads everything through refs.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [view3D]);

  // Desktop fallback: keyboard controls mirror the on-screen pedals.
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const pressed = new Set<string>();
    const sync = () => {
      input.current.throttle = pressed.has("ArrowUp") || pressed.has("w") || pressed.has("W") ? 1
        : pressed.has("ArrowDown") || pressed.has("s") || pressed.has("S") ? -1 : 0;
      input.current.steer = pressed.has("ArrowLeft") || pressed.has("a") || pressed.has("A") ? -1
        : pressed.has("ArrowRight") || pressed.has("d") || pressed.has("D") ? 1 : 0;
    };
    const down = (event: KeyboardEvent) => {
      if (["INPUT", "TEXTAREA"].includes((event.target as HTMLElement | null)?.tagName ?? "")) return;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "w", "W", "a", "A", "s", "S", "d", "D"].includes(event.key)) {
        event.preventDefault();
        machineAudio.unlock();
        pressed.add(event.key);
        sync();
      }
    };
    const up = (event: KeyboardEvent) => {
      pressed.delete(event.key);
      sync();
    };
    const clear = () => { pressed.clear(); sync(); };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", clear);
      clear();
    };
  }, []);

  useEffect(
    () => () => {
      const { x: px, y: py, heading: ph } = body.current;
      setPose({ x: px, y: py, heading: ph });
    },
    // Saved once, on the way out of the cab.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  // The machine in hand is the one heard; the one before it is stopped and freed.
  useEffect(() => {
    machineAudio.select(save.machine);
  }, [save.machine]);
  // Leaving the cab silences and frees every sound.
  useEffect(() => () => machineAudio.release(), []);

  useEffect(() => {
    setTimeLeft(CHAPTERS[save.chapter]?.timeLimit ?? 0);
  }, [save.chapter]);

  const timed = Boolean(chapter?.timeLimit);
  const paused = finished !== null;
  useEffect(() => {
    if (!timed || paused) return;
    const id = setInterval(() => setTimeLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [timed, paused, save.chapter]);

  useEffect(() => {
    if (!timed || timeLeft > 0 || paused) return;
    restartChapter();
    setTimeLeft(CHAPTERS[save.chapter]?.timeLimit ?? 0);
    toast.show({ message: t.timeUp });
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft]);

  const mapStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: cx - x.value * TILE }, { translateY: cy - y.value * TILE }],
  }));
  const machineStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${heading.value}rad` }] }));
  const progressStyle = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  const action = actionFor(save.machine, getTile(save.grid, target.x, target.y), save.loaded);
  live.current.canWork = action !== null;
  const objective = chapter?.objectives.find((o) => (save.counts[o.kind] ?? 0) < o.count);
  const wanted = objective ? MACHINE_FOR[objective.kind] : null;

  const holdControl = (axis: "throttle" | "steer", value: number, down: boolean) => {
    if (down) machineAudio.unlock();
    const key = axis === "throttle" ? (value > 0 ? "forward" : "reverse") : (value < 0 ? "left" : "right");
    heldControls.current[key] = down;
    input.current.throttle = heldControls.current.forward ? 1 : heldControls.current.reverse ? -1 : 0;
    input.current.steer = heldControls.current.left ? -1 : heldControls.current.right ? 1 : 0;
  };

  const performWork = (buildingType?: BuildingType) => {
    if (!action || working) return;
    const at = target;
    const kind = action.kind;
    const ms = workSeconds(live.current.level) * 1000;
    setWorking(true);
    machineAudio.unlock();
    job.current = { start: Date.now(), ms };
    tick();
    machineAudio.workStart(kind);
    progress.value = 0;
    progress.value = withTiming(1, { duration: ms, easing: Easing.linear });
    setTimeout(() => {
      const before = save.chapter;
      const result = work(at.x, at.y, buildingType);
      cancelAnimation(progress);
      progress.value = 0;
      job.current = null;
      machineAudio.workEnd();
      setWorking(false);
      if (!result) return;
      if (result.completed) {
        success();
        setFinished(before);
      } else {
        impact();
      }
    }, ms);
  };

  const startWork = () => {
    if (!action || working) return;
    if (action.kind === "build") {
      setBuildingPickerOpen(true);
      return;
    }
    performWork();
  };

  let workLabel: string = t.noJob;
  if (action) workLabel = ACTION[action.kind][lang];
  else if (wanted && wanted !== save.machine) {
    const name = MACHINE_NAME[wanted][lang];
    workLabel = save.owned.includes(wanted) ? t.switchTo(name) : t.needMachine(name);
  }

  const done = finished !== null ? CHAPTERS[finished] : null;
  const upcoming = finished !== null ? CHAPTERS[finished + 1] : null;

  return (
    <View style={{ flex: 1, backgroundColor: GROUND.m, overflow: "hidden" }}>
      <StatusBar style="light" />

      {view3D ? (
        <Valley3D advance={advance} label={t.name} lang={lang} onReturnToBase={() => { input.current = { throttle: 0, steer: 0 }; heldControls.current = { forward: false, reverse: false, left: false, right: false }; body.current = { ...SPAWN, speed: 0, steer: 0, slip: 0 }; setPose({ ...SPAWN }); }} onFail={() => setView3D(false)} />
      ) : (
        <>
          <Animated.View style={[{ position: "absolute", left: 0, top: 0 }, mapStyle]}>
            <ValleyMap grid={save.grid} />
            {action ? (
              <View
                pointerEvents="none"
                style={{
                  position: "absolute",
                  left: target.x * TILE,
                  top: target.y * TILE,
                  width: TILE,
                  height: TILE,
                  borderWidth: 3,
                  borderColor: HUD.yellow,
                  borderRadius: 8,
                }}
              />
            ) : null}
          </Animated.View>

          <View pointerEvents="none" style={{ position: "absolute", left: cx - 40, top: cy - 40, width: 80, height: 80 }}>
            <View style={{ position: "absolute", left: 14, top: 18, width: 56, height: 56, borderRadius: 28, backgroundColor: HUD.shadow }} />
            <Animated.View style={[{ width: 80, height: 80 }, machineStyle]}>
              <Image source={MACHINE_SPRITE[save.machine]} contentFit="contain" style={{ width: 80, height: 80 }} />
            </Animated.View>
          </View>
        </>
      )}

      {/* Top: the way back, the job in hand, the coins. */}
      <View style={{ position: "absolute", left: 12 + insets.left, right: 12 + insets.right, top: insets.top + 8, flexDirection: "row", gap: 8, alignItems: "flex-start" }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.back}
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
          className="items-center justify-center active:opacity-60"
          style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: HUD.panel }}
        >
          <SymbolView {...symbolProps("chevron.left")} size={22} tintColor={HUD.ink} />
        </Pressable>

        <View style={{ flex: 1, backgroundColor: HUD.panel, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10 }}>
          {objective ? (
            <>
              <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
                <Text style={{ flex: 1, color: HUD.ink, fontFamily: DISPLAY_MEDIUM, fontSize: 17, lineHeight: 22 }}>
                  {OBJECTIVE[objective.kind][lang]}
                </Text>
                <Text style={{ color: HUD.yellow, fontFamily: DISPLAY, fontSize: 17, lineHeight: 22, fontVariant: ["tabular-nums"] }}>
                  {save.counts[objective.kind] ?? 0}/{objective.count}
                </Text>
              </View>
              <Text style={{ color: HUD.inkSoft, fontSize: 13, lineHeight: 17, marginTop: 2 }}>{HINT[objective.kind][lang]}</Text>
            </>
          ) : (
            <Text style={{ color: HUD.ink, fontFamily: DISPLAY_MEDIUM, fontSize: 17, lineHeight: 22 }}>{t.free}</Text>
          )}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={audioSettings.enabled ? t.muteSound : t.unmuteSound}
          accessibilityState={{ checked: audioSettings.enabled }}
          onPress={() => {
            const enabled = !audioSettings.enabled;
            setAudioSettings({ enabled });
            if (enabled) machineAudio.unlock();
          }}
          className="items-center justify-center active:opacity-60"
          style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: HUD.panel }}
        >
          <SymbolView {...symbolProps(audioSettings.enabled ? "speaker.wave.2.fill" : "speaker.slash.fill")} size={21} tintColor={HUD.ink} />
        </Pressable>
        <View style={{ minWidth: 64, height: 48, borderRadius: 16, backgroundColor: HUD.panel, alignItems: "center", justifyContent: "center", paddingHorizontal: 10 }}>
          <Text style={{ color: HUD.yellow, fontFamily: DISPLAY, fontSize: 17, lineHeight: 20, fontVariant: ["tabular-nums"] }}>
            {timed ? clock(timeLeft) : save.coins}
          </Text>
          <Text style={{ color: HUD.inkSoft, fontSize: 11, lineHeight: 13 }}>{timed ? `${save.coins}` : t.coins}</Text>
        </View>
      </View>

      {/* Bottom: the machines you own, the tool, the pedals. */}
      <View style={{ position: "absolute", left: 12 + insets.left, right: 12 + insets.right, bottom: insets.bottom + 12, gap: landscape ? 8 : 12, flexDirection: landscape ? "row" : "column", alignItems: landscape ? "flex-end" : "stretch" }}>
        <View style={{ flex: 1, minWidth: 0, maxWidth: landscape ? 520 : undefined, flexDirection: "row", alignItems: "center", gap: 8 }}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator
            directionalLockEnabled
            style={{ flex: 1, minWidth: 0 }}
            contentContainerStyle={{ gap: landscape ? 6 : 8, paddingRight: landscape ? 4 : 12, alignItems: "center" }}
          >
            {save.owned.map((id) => {
              const selected = id === save.machine;
              return (
                <Pressable
                  key={id}
                  accessibilityRole="button"
                  accessibilityLabel={MACHINE_NAME[id][lang]}
                  accessibilityState={{ selected }}
                  onPress={() => {
                    if (working || selected) return;
                    tick();
                    // Select and unlock synchronously in the machine-button gesture.
                    machineAudio.select(id);
                    machineAudio.unlock();
                    setMachine(id);
                  }}
                  className="items-center justify-center active:opacity-70"
                  style={{
                    width: landscape ? 40 : 52,
                    height: landscape ? 40 : 52,
                    borderRadius: 14,
                    backgroundColor: selected ? HUD.yellow : HUD.panel,
                    borderWidth: 1,
                    borderColor: selected ? HUD.yellow : HUD.track,
                  }}
                >
                  <Image source={MACHINE_SPRITE[id]} contentFit="contain" style={{ width: landscape ? 32 : 40, height: landscape ? 32 : 40 }} />
                </Pressable>
              );
            })}
          </ScrollView>
          <View style={{ backgroundColor: HUD.panel, borderRadius: 14, height: landscape ? 46 : 52, paddingHorizontal: 10, justifyContent: "center", alignItems: "flex-end" }}>
            <Text style={{ color: HUD.ink, fontFamily: DISPLAY, fontSize: 20, lineHeight: 24, fontVariant: ["tabular-nums"] }}>{speed}</Text>
            <Text style={{ color: HUD.inkSoft, fontSize: 11, lineHeight: 13 }}>{t.speed}</Text>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !action || working }}
          onPress={startWork}
          className="active:opacity-80"
          style={{
            minHeight: landscape ? 44 : 52,
            width: landscape ? 132 : undefined,
            flexShrink: 0,
            borderRadius: 16,
            overflow: "hidden",
            alignItems: "center",
            justifyContent: "center",
            paddingHorizontal: 16,
            backgroundColor: action ? HUD.yellow : HUD.panel,
          }}
        >
          <Animated.View style={[{ position: "absolute", left: 0, top: 0, bottom: 0, backgroundColor: HUD.shadow }, progressStyle]} />
          <Text
            style={{ color: action ? HUD.onYellow : HUD.inkSoft, fontFamily: DISPLAY, fontSize: landscape ? 13 : action ? 20 : 15, lineHeight: landscape ? 17 : 26, textAlign: "center" }}
          >
            {workLabel}
          </Text>
        </Pressable>

        <View style={{ flexDirection: "row", justifyContent: "space-between", gap: landscape ? 6 : 12, flexShrink: 0 }}>
          <View style={{ flexDirection: "row", gap: landscape ? 6 : 12, flexShrink: 0 }}>
            <HoldButton icon="arrow.left" label={t.left} compact={landscape} onHold={(down) => holdControl("steer", -1, down)} />
            <HoldButton icon="arrow.right" label={t.right} compact={landscape} onHold={(down) => holdControl("steer", 1, down)} />
          </View>
          <View style={{ flexDirection: "row", gap: landscape ? 6 : 12, flexShrink: 0 }}>
            <HoldButton icon="arrow.down" label={t.brake} compact={landscape} onHold={(down) => holdControl("throttle", -1, down)} />
            <HoldButton icon="arrow.up" label={t.gas} compact={landscape} onHold={(down) => holdControl("throttle", 1, down)} />
          </View>
        </View>
      </View>

      <BuildingPicker
        visible={buildingPickerOpen}
        lang={lang}
        onClose={() => setBuildingPickerOpen(false)}
        onSelect={(type) => {
          setBuildingPickerOpen(false);
          performWork(type);
        }}
      />

      {done ? (
        <View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "#121518" }}>
          <ScrollView
            contentContainerStyle={{ paddingTop: insets.top + 48, paddingBottom: insets.bottom + 120, paddingHorizontal: 20, maxWidth: 640, width: "100%", alignSelf: "center" }}
          >
            <Text style={{ color: HUD.inkSoft, fontSize: 15, lineHeight: 20 }}>{t.chapterDone}</Text>
            <Text style={{ color: HUD.ink, fontFamily: DISPLAY, fontSize: 34, lineHeight: 42, marginTop: 4 }}>{done.title[lang]}</Text>
            <View style={{ flexDirection: "row", alignItems: "baseline", gap: 6, marginTop: 12 }}>
              <Text style={{ color: HUD.yellow, fontFamily: DISPLAY, fontSize: 56, lineHeight: 66, fontVariant: ["tabular-nums"] }}>+{done.reward}</Text>
              <Text style={{ color: HUD.inkSoft, fontSize: 17, lineHeight: 22 }}>{t.coins}</Text>
            </View>
            <View style={{ marginTop: 32 }}>
              <Text style={{ color: HUD.inkSoft, fontSize: 15, lineHeight: 20 }}>
                {upcoming ? `${t.nextChapter} · ${t.act} ${ROMAN[upcoming.act]}. ${ACTS[upcoming.act][lang]}` : t.free}
              </Text>
              {upcoming ? (
                <Text style={{ color: HUD.ink, fontFamily: DISPLAY, fontSize: 22, lineHeight: 28, marginTop: 4 }}>{upcoming.title[lang]}</Text>
              ) : null}
              <Text style={{ color: HUD.ink, fontSize: 17, lineHeight: 25, marginTop: 12 }}>{upcoming ? upcoming.text[lang] : FINALE[lang]}</Text>
            </View>
          </ScrollView>
          <View style={{ position: "absolute", left: 20, right: 20, bottom: insets.bottom + 16 }}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setFinished(null)}
              className="items-center justify-center active:opacity-80"
              style={{ minHeight: 56, borderRadius: 16, backgroundColor: HUD.yellow, maxWidth: 600, width: "100%", alignSelf: "center" }}
            >
              <Text style={{ color: HUD.onYellow, fontFamily: DISPLAY, fontSize: 20, lineHeight: 26 }}>{t.next}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}
